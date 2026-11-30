# My Space as a desktop program

My Space supports a local browser window and a standalone Electron desktop app.

## Requirements

- Windows 10 or later
- Node.js 22.12.0 or later
- npm (included with Node.js)

## Option 1: Desktop shortcut (without Electron)

1. Double-click `create-shortcut.bat`.
2. A **My Space** shortcut is created on the Desktop and in the Start Menu.
3. Launch it from either shortcut. The local server runs in the background and closes after the app window is closed.

`start.bat` is also available when you want to run the local server in a visible terminal.

## Option 2: Electron desktop app

1. Run `setup-desktop.bat` once. It installs the project dependencies and launches My Space.
2. For later launches, use `run-desktop.bat`.

To create a portable Windows x64 application folder, run:

```bat
build-exe.bat
```

The result is created at:

```text
dist\My Space-win32-x64\My Space.exe
```

Copy the **entire** `My Space-win32-x64` folder when moving the portable app to another computer. The target computer does not need Node.js.

## Notes

- The Electron window and browser version use the same application interface.
- If the window is blank or flickers on an older graphics driver, run:

  ```bash
  npm run desktop -- --safe
  ```

- Quick access pins in Electron mode are stored in the user's application data directory and survive app updates.
- `Ctrl+R` reloads the app. `F12` opens developer tools.
- Electron is downloaded from its official npm/Electron distribution by default. If installation fails, check your network connection and retry.
