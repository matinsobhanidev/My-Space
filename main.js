// Desktop shell (Electron). It starts the local server and displays the app in its own window.
const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

process.env.PE_DESKTOP = '1';
process.env.PE_PORT = '0';
process.env.PE_DATA_DIR = app.getPath('userData');

// Migrate pins from the previous application folder once, without overwriting current data.
try {
  const oldDir = path.join(app.getPath('appData'), 'planet-explorer');
  const newDir = app.getPath('userData');
  const oldPins = path.join(oldDir, 'pins.json');
  const newPins = path.join(newDir, 'pins.json');
  if (oldDir !== newDir && fs.existsSync(oldPins) && !fs.existsSync(newPins)) {
    fs.mkdirSync(newDir, { recursive: true });
    fs.copyFileSync(oldPins, newPins);
  }
} catch (error) {
  console.warn('Could not migrate previous Quick access pins:', error.message);
}

if (process.argv.includes('--safe')) {
  app.disableHardwareAcceleration();
} else {
  app.commandLine.appendSwitch('ignore-gpu-blocklist');
  app.commandLine.appendSwitch('enable-gpu-rasterization');
  app.commandLine.appendSwitch('enable-zero-copy');
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

let win = null;
let appOrigin = null;

function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function openExternalSafely(value) {
  if (isHttpUrl(value)) {
    shell.openExternal(value).catch(error => {
      console.warn('Could not open external link:', error.message);
    });
  }
}

function openWindow(url) {
  appOrigin = new URL(url).origin;

  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#101010',
    autoHideMenuBar: true,
    title: 'My Space',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    webPreferences: {
      backgroundThrottling: false,
      spellcheck: false,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  });

  win.setMenuBarVisibility(false);

  // Do not allow the main window to navigate away from the trusted local app.
  win.webContents.on('will-navigate', (event, targetUrl) => {
    let target;
    try {
      target = new URL(targetUrl);
    } catch {
      event.preventDefault();
      return;
    }

    if (target.origin !== appOrigin) {
      event.preventDefault();
      openExternalSafely(target.href);
    }
  });

  // Prevent embedded browser views from being attached by page content.
  win.webContents.on('will-attach-webview', event => event.preventDefault());

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F12') win.webContents.toggleDevTools();
    else if (input.control && input.key.toLowerCase() === 'r') win.webContents.reload();
  });

  // Only windows on the exact local app origin may be opened inside Electron.
  // All other HTTP(S) links go to the system browser; non-web protocols are blocked.
  win.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    try {
      const target = new URL(targetUrl);
      if (target.origin === appOrigin) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 1300,
            height: 840,
            autoHideMenuBar: true,
            icon: path.join(__dirname, 'build', 'icon.ico'),
            webPreferences: {
              nodeIntegration: false,
              contextIsolation: true,
              sandbox: true,
              webSecurity: true,
              allowRunningInsecureContent: false
            }
          }
        };
      }
      openExternalSafely(target.href);
    } catch {
      // Invalid URLs and non-HTTP protocols are intentionally ignored.
    }
    return { action: 'deny' };
  });

  win.on('closed', () => {
    win = null;
  });

  win.loadURL(url);
}

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  const { ready } = require('./server.js');
  openWindow(await ready);
}).catch(error => {
  console.error('My Space failed to start:', error);
  app.quit();
});

app.on('window-all-closed', () => app.quit());
