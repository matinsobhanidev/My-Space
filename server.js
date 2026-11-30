const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { exec, execFile } = require('child_process');

const PORT = process.env.PE_PORT !== undefined ? +process.env.PE_PORT : 3737, HOST = '127.0.0.1', WIN = process.platform === 'win32';
const DESKTOP = !!process.env.PE_DESKTOP;                                    // started by main.js (Electron): no browser window, no console text
const AUTOEXIT = process.argv.includes('--autoexit') || !!process.env.PE_AUTOEXIT; // started by the shortcut launcher: quit when the window closes
const TOKEN = crypto.randomBytes(16).toString('hex'); // only our own page knows this code
const DATA_DIR = process.env.PE_DATA_DIR || __dirname; // installed apps keep user data (pins) outside the program folder
try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {}
const PINS = path.join(DATA_DIR, 'pins.json');
const FA = String((Intl.DateTimeFormat().resolvedOptions().locale) || 'en').toLowerCase().startsWith('fa');

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'], '/renderer.js': ['renderer.js', 'text/javascript'], '/api-web.js': ['api-web.js', 'text/javascript'],
  '/util.js': ['util.js', 'text/javascript'], '/i18n.js': ['i18n.js', 'text/javascript'], '/textures.js': ['textures.js', 'text/javascript'],
  '/explosionFx.js': ['explosionFx.js', 'text/javascript'], '/noise.js': ['noise.js', 'text/javascript'], '/jobs.js': ['jobs.js', 'text/javascript'],
  '/planetgen.js': ['planetgen.js', 'text/javascript'], '/galaxy.js': ['galaxy.js', 'text/javascript']
};
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', ico: 'image/x-icon' };
const TOOLS = { code: false };

const json = (res, o, code = 200) => {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(o));
};
const readBody = req => new Promise((res, rej) => {
  let d = ''; req.on('data', c => { d += c; if (d.length > 1e6) { req.destroy(); rej(new Error('big')); } });
  req.on('end', () => { try { res(JSON.parse(d || '{}')); } catch (e) { rej(e); } });
});
const exists = p => { try { fs.accessSync(p); return true; } catch { return false; } };
const abs = p => typeof p === 'string' && path.isAbsolute(p);
const which = cmd => new Promise(res => execFile(WIN ? 'where' : 'which', [cmd], e => res(!e)));
which('code').then(v => { TOOLS.code = v; });

// ---------- drives, folders, places ----------
async function drives() {
  const out = [];
  const add = async (name, p) => {
    try {
      const s = await fs.promises.statfs(p);
      const total = s.blocks * s.bsize, free = s.bavail * s.bsize;
      if (total > 0) out.push({ name, path: p, total, used: total - free });
    } catch { /* empty or inaccessible drive */ }
  };
  if (WIN) for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') await add(l + ':', l + ':\\');
  else await add('/', '/');
  return out;
}
const visible = e => !e.name.startsWith('$') && e.name !== 'System Volume Information';

async function list(dir) {
  try {
    let ents = (await fs.promises.readdir(dir, { withFileTypes: true })).filter(visible);
    ents.sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name));
    const items = [];
    for (const e of ents) {
      const full = path.join(dir, e.name);
      let size = 0, modified = 0, created = 0;
      try { const st = await fs.promises.stat(full); if (e.isFile()) size = st.size; modified = st.mtimeMs; created = st.birthtimeMs; } catch {}
      items.push({ name: e.name, path: full, isDir: e.isDirectory(), size, modified, created, ext: path.extname(e.name).slice(1).toLowerCase() });
    }
    return { items, total: ents.length };
  } catch (err) { return { items: [], total: 0, error: err.message }; }
}

// sub-folders only (for the navigation tree), with a flag telling whether each has sub-folders itself
async function tree(dir) {
  try {
    const dirs = (await fs.promises.readdir(dir, { withFileTypes: true })).filter(e => e.isDirectory() && visible(e)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 400);
    const out = [];
    for (let i = 0; i < dirs.length; i += 24) {
      out.push(...await Promise.all(dirs.slice(i, i + 24).map(async d => {
        const full = path.join(dir, d.name); let has = false;
        try { has = (await fs.promises.readdir(full, { withFileTypes: true })).some(e => e.isDirectory() && visible(e)); } catch {}
        return { name: d.name, path: full, has };
      })));
    }
    return { dirs: out };
  } catch { return { dirs: [] }; }
}

const loadPins = () => { try { return JSON.parse(fs.readFileSync(PINS, 'utf8')).filter(p => typeof p === 'string'); } catch { return []; } };
const savePins = a => fs.writeFileSync(PINS, JSON.stringify(a, null, 1));
function places() {
  const home = os.homedir(), od = process.env.OneDrive || process.env.OneDriveConsumer;
  const defs = [['Desktop', 'desktop'], ['Downloads', 'downloads'], ['Documents', 'documents'], ['Pictures', 'pictures'], ['Music', 'music'], ['Videos', 'videos']];
  const special = [];
  for (const [n, key] of defs) {
    const p = [od && path.join(od, n), path.join(home, n)].filter(Boolean).find(exists);
    if (p) special.push({ key, path: p });
  }
  return { special, pins: loadPins().filter(exists).map(p => ({ name: path.basename(p) || p, path: p })) };
}

// ---------- embedded cover art (MP3 / FLAC / M4A) ----------
const SYNC = b => ((b[0] & 0x7f) << 21) | ((b[1] & 0x7f) << 14) | ((b[2] & 0x7f) << 7) | (b[3] & 0x7f);
async function readAt(p, len, pos = 0) {
  const fh = await fs.promises.open(p, 'r');
  try { const buf = Buffer.alloc(len); const { bytesRead } = await fh.read(buf, 0, len, pos); return buf.subarray(0, bytesRead); } finally { await fh.close(); }
}
function sniff(b) {
  if (b.length < 4) return null;
  if (b[0] === 0xFF && b[1] === 0xD8) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50) return 'image/png';
  if (b[0] === 0x47 && b[1] === 0x49) return 'image/gif';
  if (b[0] === 0x42 && b[1] === 0x4D) return 'image/bmp';
  if (b.toString('latin1', 0, 4) === 'RIFF') return 'image/webp';
  return null;
}
const wrapImg = img => { const mime = sniff(img); return mime ? { mime, buf: img } : null; };
function unsync(b) { const out = []; for (let i = 0; i < b.length; i++) { out.push(b[i]); if (b[i] === 0xFF && b[i + 1] === 0) i++; } return Buffer.from(out); }
function apicImage(d, v2) {
  const enc = d[0]; let i = 1;
  if (v2) i += 3; else { while (i < d.length && d[i] !== 0) i++; i++; }
  i++; // picture type
  if (enc === 1 || enc === 2) { while (i + 1 < d.length && !(d[i] === 0 && d[i + 1] === 0)) i += 2; i += 2; }
  else { while (i < d.length && d[i] !== 0) i++; i++; }
  return wrapImg(d.subarray(i));
}
async function mp3Cover(p) {
  const h = await readAt(p, 10);
  if (h.length < 10 || h.toString('latin1', 0, 3) !== 'ID3') return null;
  const ver = h[3], flags = h[5], size = SYNC(h.subarray(6, 10));
  if (size > 12e6) return null;
  let buf = await readAt(p, size, 10);
  if (flags & 0x80) buf = unsync(buf);
  let off = 0;
  if (flags & 0x40) { if (buf.length < 4) return null; off = ver === 4 ? SYNC(buf.subarray(0, 4)) : buf.readUInt32BE(0) + 4; }
  const idLen = ver === 2 ? 3 : 4, hdr = ver === 2 ? 6 : 10;
  while (off + hdr <= buf.length) {
    const id = buf.toString('latin1', off, off + idLen);
    if (!/^[A-Z0-9]+$/.test(id)) break;
    const fsz = ver === 2 ? (buf[off + 3] << 16) | (buf[off + 4] << 8) | buf[off + 5] : ver === 4 ? SYNC(buf.subarray(off + 4, off + 8)) : buf.readUInt32BE(off + 4);
    if (fsz <= 0) break;
    let data = buf.subarray(off + hdr, off + hdr + fsz);
    if (id === 'APIC' || id === 'PIC') { if (ver === 4 && (buf[off + 9] & 0x01)) data = data.subarray(4); return apicImage(data, ver === 2); }
    off += hdr + fsz;
  }
  return null;
}
async function flacCover(p) {
  const buf = await readAt(p, 8 * 1024 * 1024);
  if (buf.toString('latin1', 0, 4) !== 'fLaC') return null;
  let off = 4;
  while (off + 4 <= buf.length) {
    const h = buf[off], last = h & 0x80, type = h & 0x7f, len = (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3];
    off += 4;
    if (type === 6) {
      const d = buf.subarray(off, off + len); let i = 4;
      const ml = d.readUInt32BE(i); i += 4 + ml;
      const dl = d.readUInt32BE(i); i += 4 + dl + 16;
      const n = d.readUInt32BE(i); i += 4;
      return wrapImg(d.subarray(i, i + n));
    }
    off += len; if (last) break;
  }
  return null;
}
async function m4aCover(p) {
  const buf = await readAt(p, 6 * 1024 * 1024), i = buf.indexOf('covr');
  if (i < 4) return null;
  const j = i + 4; if (j + 16 > buf.length) return null;
  const size = buf.readUInt32BE(j);
  if (buf.toString('latin1', j + 4, j + 8) !== 'data') return null;
  return wrapImg(buf.subarray(j + 16, j + size));
}
// Small process cache for Windows associated executable icons; extraction uses a literal environment value, never interpolated into PowerShell code.
const iconCache = new Map();
async function exeIcon(p) {
  const ext = path.extname(p).toLowerCase();
  if (!WIN || !['.exe', '.lnk'].includes(ext) || !abs(p) || !exists(p)) return null;
  let st; try { st = await fs.promises.stat(p); } catch { return null; }
  const key = `${p}|${st.size}|${st.mtimeMs}`; if (iconCache.has(key)) return iconCache.get(key);
  const job = ps("Add-Type -AssemblyName System.Drawing; $q=$env:PE_ICON_PATH; if ([IO.Path]::GetExtension($q).ToLowerInvariant() -eq '.lnk') { $w=New-Object -ComObject WScript.Shell; $sc=$w.CreateShortcut($q); $ip=$sc.IconLocation; if ($ip) { $q=($ip -split ',')[0].Trim('\"'); if (-not [IO.Path]::IsPathRooted($q)) { $q=$sc.TargetPath } }; if (-not (Test-Path -LiteralPath $q)) { $q=$sc.TargetPath } }; $i=[System.Drawing.Icon]::ExtractAssociatedIcon($q); if ($i) { $b=New-Object System.IO.MemoryStream; $i.ToBitmap().Save($b,[System.Drawing.Imaging.ImageFormat]::Png); [Convert]::ToBase64String($b.ToArray()); $b.Dispose(); $i.Dispose() }", { PE_ICON_PATH: p }).then(out => {
    const raw = String(out).trim(); if (!raw || raw.length > 2000000) return null;
    return Buffer.from(raw, 'base64');
  }).catch(() => null);
  iconCache.set(key, job); if (iconCache.size > 256) iconCache.delete(iconCache.keys().next().value);
  const buf = await job; if (!buf) iconCache.delete(key); return buf;
}
async function coverOf(p) {
  const ext = path.extname(p).slice(1).toLowerCase();
  if (ext === 'mp3') return mp3Cover(p);
  if (ext === 'flac') return flacCover(p);
  if (ext === 'm4a' || ext === 'mp4' || ext === 'm4b') return m4aCover(p);
  return null;
}

// ---------- file operations ----------
function uniqueName(dir, name, { copy = false, isDir = false } = {}) {
  let target = path.join(dir, name);
  if (!exists(target)) return target;
  const ext = isDir ? '' : path.extname(name), stem = ext ? name.slice(0, -ext.length) : name;
  for (let i = 1; ; i++) {
    const n = copy ? `${stem} - Copy${i > 1 ? ` (${i})` : ''}${ext}` : `${stem} (${i + 1})${ext}`;
    target = path.join(dir, n);
    if (!exists(target)) return target;
  }
}
const ps = (script, env) => new Promise((resolve, reject) => {
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { env: { ...process.env, ...env }, windowsHide: true, maxBuffer: 4e6 },
    (err, so, se) => err ? reject(new Error(String(se || err.message).split('\n')[0])) : resolve(String(so)));
});
function recycle(paths) { // move to the Recycle Bin (never a permanent delete)
  if (!WIN) {
    let chain = Promise.resolve();
    for (const p of paths) chain = chain.then(() => new Promise((res, rej) => execFile('gio', ['trash', p], e => e ? rej(new Error('no_recycle')) : res())));
    return chain;
  }
  return ps("Add-Type -AssemblyName Microsoft.VisualBasic; $items = $env:PE_PATHS | ConvertFrom-Json; foreach ($i in $items) { if (Test-Path -LiteralPath $i -PathType Container) { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($i, 'OnlyErrorDialogs', 'SendToRecycleBin') } else { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($i, 'OnlyErrorDialogs', 'SendToRecycleBin') } }", { PE_PATHS: JSON.stringify(paths) });
}
async function dirStats(root, deadline) {
  let size = 0, files = 0, folders = 0, partial = false; const st = [root];
  while (st.length) {
    if (Date.now() > deadline) { partial = true; break; }
    const d = st.pop(); let ents;
    try { ents = await fs.promises.readdir(d, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) { folders++; st.push(f); }
      else if (e.isFile()) { files++; try { size += (await fs.promises.stat(f)).size; } catch {} }
    }
  }
  return { size, files, folders, partial };
}
function openPath(p) {
  if (!exists(p)) return;
  if (WIN) { if (!p.includes('"')) exec(`start "" "${p}"`, () => {}); }
  else execFile(process.platform === 'darwin' ? 'open' : 'xdg-open', [p], () => {});
}

async function handleOp(b) {
  const ok = (x = {}) => ({ ok: true, ...x }), fail = (code, error) => ({ ok: false, code, error });
  try {
    switch (b.op) {
      case 'newFolder': {
        if (!abs(b.dir) || !exists(b.dir)) return fail('bad_path');
        const t = uniqueName(b.dir, 'New folder', { isDir: true });
        await fs.promises.mkdir(t); return ok({ path: t });
      }
      case 'rename': {
        const name = String(b.newName || '').trim();
        if (!abs(b.path) || !exists(b.path)) return fail('not_found');
        if (!name || /[\\/:*?"<>|]/.test(name) || /[. ]$/.test(name)) return fail('bad_name');
        const t = path.join(path.dirname(b.path), name);
        if (t.toLowerCase() !== b.path.toLowerCase() && exists(t)) return fail('exists');
        await fs.promises.rename(b.path, t); return ok({ path: t });
      }
      case 'delete': {
        const list_ = (b.paths || []).filter(p => abs(p) && exists(p));
        if (!list_.length) return fail('nothing');
        await recycle(list_); return ok();
      }
      case 'paste': {
        if (!abs(b.dest) || !exists(b.dest) || !Array.isArray(b.paths)) return fail('bad_request');
        let n = 0;
        for (const src of b.paths) {
          if (!abs(src) || !exists(src)) continue;
          const st = await fs.promises.stat(src), isDir = st.isDirectory(), base = path.basename(src);
          const rel = path.relative(src, b.dest);
          if (isDir && (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel)))) return fail('into_self');
          const sameDir = path.resolve(path.dirname(src)) === path.resolve(b.dest);
          if (b.mode === 'cut') {
            if (sameDir) continue;
            const t = uniqueName(b.dest, base, { copy: true, isDir });
            try { await fs.promises.rename(src, t); }
            catch (e) { if (e.code !== 'EXDEV') throw e; await fs.promises.cp(src, t, { recursive: true }); await fs.promises.rm(src, { recursive: true, force: true }); }
          } else await fs.promises.cp(src, uniqueName(b.dest, base, { copy: true, isDir }), { recursive: true });
          n++;
        }
        return ok({ count: n });
      }
      case 'props': {
        if (!abs(b.path) || !exists(b.path)) return fail('not_found');
        const st = await fs.promises.stat(b.path), r = { name: path.basename(b.path) || b.path, path: b.path, isDir: st.isDirectory(), size: st.size, ext: path.extname(b.path).slice(1), created: st.birthtimeMs, modified: st.mtimeMs, accessed: st.atimeMs };
        if (r.isDir) Object.assign(r, await dirStats(b.path, Date.now() + 2500));
        return ok(r);
      }
      case 'reveal': {
        if (!abs(b.path) || !exists(b.path)) return fail('not_found');
        if (WIN && !b.path.includes('"')) exec(`explorer /select,"${b.path}"`, () => {}); else openPath(path.dirname(b.path));
        return ok();
      }
      case 'terminal': {
        if (!abs(b.dir) || !exists(b.dir)) return fail('bad_path');
        if (!WIN || b.dir.includes('"')) return fail('win_only');
        exec(`start "" /D "${b.dir}" cmd.exe`, () => {}); return ok();
      }
      case 'runas': {
        if (!WIN) return fail('win_only'); if (!abs(b.path) || !exists(b.path)) return fail('not_found');
        ps('Start-Process -FilePath $env:PE_P -Verb RunAs', { PE_P: b.path }).catch(() => {}); return ok();
      }
      case 'notepad': {
        if (!WIN) return fail('win_only'); if (!abs(b.path) || !exists(b.path)) return fail('not_found');
        execFile('notepad.exe', [b.path], () => {}); return ok();
      }
      case 'code': {
        if (!abs(b.path) || !exists(b.path) || b.path.includes('"')) return fail('not_found');
        exec(`code "${b.path}"`, { windowsHide: true }, () => {}); return ok();
      }
      case 'compress': {
        if (!WIN) return fail('win_only');
        const items = (b.paths || []).filter(p => abs(p) && exists(p)); if (!items.length) return fail('nothing');
        const dir = path.dirname(items[0]), stem = items.length === 1 ? path.basename(items[0], path.extname(items[0])) || 'Archive' : path.basename(dir) || 'Archive';
        const dest = uniqueName(dir, stem + '.zip');
        await ps('$items = $env:PE_PATHS | ConvertFrom-Json; Compress-Archive -LiteralPath $items -DestinationPath $env:PE_DEST', { PE_PATHS: JSON.stringify(items), PE_DEST: dest });
        return ok({ path: dest });
      }
      case 'extract': {
        if (!WIN) return fail('win_only'); if (!abs(b.path) || !exists(b.path)) return fail('not_found');
        const dest = uniqueName(path.dirname(b.path), path.basename(b.path, path.extname(b.path)), { isDir: true });
        await ps('Expand-Archive -LiteralPath $env:PE_SRC -DestinationPath $env:PE_DEST', { PE_SRC: b.path, PE_DEST: dest });
        return ok({ path: dest });
      }
      case 'pin': {
        if (!abs(b.path)) return fail('bad_path');
        const pins = loadPins().filter(p => p !== b.path);
        if (b.pin) pins.push(b.path);
        savePins(pins); return ok();
      }
      case 'nativeMenu': { // the real Windows shell context menu (WinRAR, Open with Code, Send to, ...)
        if (!WIN) return fail('win_only');
        const items = (b.paths || []).filter(p => abs(p) && exists(p)); if (!items.length) return fail('not_found');
        const out = await new Promise(res => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'shellmenu.ps1')],
          { env: { ...process.env, PE_PATHS: items.join('\n') }, windowsHide: true, maxBuffer: 1e6 },
          (err, so, se) => res({ so: String(so || '').trim(), se: String(se || '').trim() })));
        let j = null; try { j = JSON.parse(out.so.split('\n').pop()); } catch {}
        return j && j.ok ? ok(j) : fail('native_failed', (j && j.error) || out.se.split('\n')[0] || 'no output');
      }
      default: return fail('unknown');
    }
  } catch (err) { return fail(err.message === 'no_recycle' ? 'no_recycle' : 'failed', err.message); }
}

// open windows send a heartbeat; with --autoexit the server quits shortly after the last window closes
const clients = new Map(); let everPinged = false, emptySince = 0;
if (AUTOEXIT) setInterval(() => {
  const now = Date.now();
  for (const [id, t] of clients) if (now - t > 180000) clients.delete(id); // stale (a minimised window is throttled to ~1 ping/min)
  if (clients.size) { emptySince = 0; return; }
  if (!emptySince) emptySince = now;
  if (now - emptySince > (+process.env.PE_EXIT_DELAY_MS || (everPinged ? 12000 : 45000))) process.exit(0);
}, 2000).unref();
const server = http.createServer(async (req, res) => {
  // Common response hardening. The app is intentionally served only from loopback.
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Cache-Control', 'no-store');

  const u = new URL(req.url, 'http://localhost');
  const st = STATIC[u.pathname];
  if (st) {
    return fs.readFile(path.join(__dirname, st[0]), (e, d) => {
      if (e) { res.writeHead(404); return res.end('Missing file: ' + st[0]); }
      if (u.pathname === '/') {
        res.setHeader('Content-Security-Policy',
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
        res.setHeader('X-Frame-Options', 'DENY');
      }
      res.writeHead(200, { 'Content-Type': st[1] }); res.end(d);
    });
  }
  if (!u.pathname.startsWith('/api/')) { res.writeHead(404); return res.end(); }

  // Reject Host-header tricks and cross-origin browser requests before checking the per-run token.
  const expectedHost = `127.0.0.1:${server.address().port}`;
  const expectedOrigin = `http://${expectedHost}`;
  if (req.headers.host !== expectedHost) { res.writeHead(421); return res.end(); }
  const origin = req.headers.origin;
  if (origin && origin !== expectedOrigin) { res.writeHead(403); return res.end(); }

  if (u.pathname === '/api/bye') {
    if (u.searchParams.get('t') === TOKEN) clients.delete(u.searchParams.get('id'));
    res.writeHead(204); return res.end();
  }
  if (req.headers['x-token'] !== TOKEN) { res.writeHead(403); return res.end(); }
  const p = u.searchParams.get('p');
  try {
    switch (u.pathname) {
      case '/api/ping': clients.set(u.searchParams.get('id') || '?', Date.now()); everPinged = true; return json(res, { ok: true });
      case '/api/drives': return json(res, await drives());
      case '/api/list': return json(res, await list(p || ''));
      case '/api/tree': return json(res, await tree(p || ''));
      case '/api/places': return json(res, places());
      case '/api/env': return json(res, { platform: process.platform, code: TOOLS.code });
      case '/api/open': openPath(p || ''); return json(res, { ok: true });
      case '/api/op': if (req.method !== 'POST') { res.writeHead(405); return res.end(); } return json(res, await handleOp(await readBody(req)));
      case '/api/img': {
        const type = MIME[path.extname(p || '').slice(1).toLowerCase()];
        if (!type || !exists(p)) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': type });
        return fs.createReadStream(p).pipe(res);
      }
      case '/api/icon': {
        const buf = await exeIcon(p || '');
        if (!buf) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=3600' }); return res.end(buf);
      }
      case '/api/cover': {
        const c = abs(p) && exists(p) ? await coverOf(p).catch(() => null) : null;
        if (!c) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': c.mime }); return res.end(c.buf);
      }
      default: res.writeHead(404); res.end();
    }
  } catch (err) { json(res, { ok: false, code: 'failed', error: err.message }, 500); }
});

server.on('error', err => {
  console.log(err.code === 'EADDRINUSE' ? (FA ? 'پورت ' + PORT + ' پر است؛ پنجره‌ی cmd قبلی را ببند و دوباره امتحان کن.' : 'Port ' + PORT + ' is busy. Close the previous console window and try again.') : err);
});
function openUI(url) {
  if (!WIN) return execFile(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], () => {});
  const plain = () => exec(`start "" "${url}"`, () => {});
  if (process.argv.includes('--tab')) return plain();
  // standalone app-style window (no tabs or address bar) using Edge or Chrome
  exec('where msedge', e1 => {
    if (!e1) return exec(`start "" msedge --app="${url}" --window-size=1400,900`, () => {});
    exec('where chrome', e2 => e2 ? plain() : exec(`start "" chrome --app="${url}"`, () => {}));
  });
}
let resolveReady; const ready = new Promise(r => { resolveReady = r; });
server.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${server.address().port}/?t=${TOKEN}`;
  resolveReady(url);
  if (DESKTOP) return;
  console.log(FA ? '\nکاوشگر سیاره‌ای اجرا شد. اگر پنجره باز نشد این آدرس را در Chrome یا Edge بگذار:\n' + url + '\n\nبرای بستن: Ctrl+C'
                 : '\nMy Space is running. If the window did not open, paste this address into Chrome or Edge:\n' + url + '\n\nPress Ctrl+C to quit.');
  if (!process.env.PE_NO_OPEN) openUI(url);
});
module.exports = { ready };
