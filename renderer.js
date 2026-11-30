// My Space v4: Explorer-style dark UI + spinning spherical planets + real file operations
import { clamp, lerp, fmt, hash, rng, esc, rgba } from './util.js';
import { t, tryT, LANG, DIR, dateStr, applyStatic } from './i18n.js';
import { getTex, CLOUDS, planetInfo } from './textures.js';
import { galaxyParams, createGalaxyGen, drawGalaxySprite, drawSparkles, buildDeepSpace } from './galaxy.js';
import { enqueue, isBusy } from './jobs.js';
import { makeExplosion, advanceExplosions, drawExplosions } from './explosionFx.js';

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const short = s => s.length > 16 ? s.slice(0, 14) + '…' : s;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = '"Segoe UI Variable Text","Segoe UI",Tahoma,sans-serif';
const TOKEN = new URLSearchParams(location.search).get('t') || '';

// ---------- icons ----------
const ICON = {
  sidebar: 'M3 5h18v14H3zM9 5v14', back: 'M15 5l-7 7 7 7', fwd: 'M9 5l7 7-7 7', chev: 'M9 6l6 6-6 6', up: 'M12 19V5M6 11l6-6 6 6',
  refresh: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  newfolder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 10v6M9 13h6',
  cut: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12',
  copy: 'M9 9h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  paste: 'M9 4h6v3H9zM8 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2',
  rename: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 11v6M12 7.5v.5', pc: 'M3 4h18v12H3zM8 20h8M12 16v4', pin: 'M12 17v5M8 3h8l-1 6 3 3v2H6v-2l3-3z',
  open: 'M3 19V6a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v2M3 19l3-9h16l-3 9z', tab: 'M3 6h18v13H3zM3 10h18M8 6v4', window: 'M3 5h18v14H3zM3 9h18M7 7h.01',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16', terminal: 'M3 5h18v14H3zM7 10l3 2-3 2M12 15h5',
  zip: 'M5 3h14v18H5zM12 3v4M12 9h2M10 11h2M12 13h2M10 15h2', extract: 'M12 3v12M7 10l5 5 5-5M5 21h14', more: 'M5 12h.01M12 12h.01M19 12h.01',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', notepad: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4', refresh2: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5'
};
const svg = (k, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[k]}"/></svg>`;
for (const el of document.querySelectorAll('[data-ic]')) el.insertAdjacentHTML('afterbegin', svg(el.dataset.ic, el.classList.contains('sep') ? 14 : 18));
applyStatic();

// ---------- file types: every type is a planet with its own personality ----------
const TYPES = {
  folder:  { c1: '#ffb454', c2: '#b45309', kind: 'bands',  ring: true },
  image:   { c1: '#38bdf8', c2: '#1e3a8a', kind: 'bands',  halo: true },
  video:   { c1: '#ff5a5f', c2: '#7f1d1d', kind: 'lava' },
  audio:   { c1: '#a78bfa', c2: '#4c1d95', kind: 'ripple', pulse: true },
  doc:     { c1: '#f5ead0', c2: '#a8956a', kind: 'paper' },
  code:    { c1: '#34d399', c2: '#064e3b', kind: 'grid' },
  archive: { c1: '#a5f3fc', c2: '#0e7490', kind: 'ice',    ring: true },
  app:     { c1: '#fb923c', c2: '#7c2d12', kind: 'bands' },
  other:   { c1: '#94a3b8', c2: '#334155', kind: 'rock' }
};
const EXT = {
  image: 'png jpg jpeg bmp gif ico webp svg tif tiff', video: 'mp4 mkv avi mov wmv webm flv',
  audio: 'mp3 wav flac aac ogg m4a wma', doc: 'pdf doc docx txt rtf xls xlsx ppt pptx md csv odt',
  code: 'js ts jsx tsx py html css json java c cpp h cs php go rs sql xml yml yaml',
  archive: 'zip rar 7z tar gz iso', app: 'exe msi bat cmd ps1 vbs scr lnk'
};
// extension-specific looks, so planets resemble the real file icons
const EXT_LOOK = {
  zip: { kind: 'zip', c1: '#f2c14e', c2: '#9a6b0a', zipper: true, ring: false },
  rar: { kind: 'books', c1: '#2563eb', c2: '#991b1b', ring: false },
  '7z': { c1: '#9be7c4', c2: '#14532d' },
  pdf: { c1: '#ef4444', c2: '#7f1d1d' }, doc: { c1: '#3b82f6', c2: '#1e3a8a' }, docx: { c1: '#3b82f6', c2: '#1e3a8a' },
  xls: { c1: '#22c55e', c2: '#14532d' }, xlsx: { c1: '#22c55e', c2: '#14532d' }, csv: { c1: '#22c55e', c2: '#14532d' },
  ppt: { c1: '#f97316', c2: '#7c2d12' }, pptx: { c1: '#f97316', c2: '#7c2d12' }, txt: { c1: '#d4d7e0', c2: '#6b7280' }, md: { c1: '#d4d7e0', c2: '#6b7280' }
};
const EXT_MAP = {};
for (const [k, list] of Object.entries(EXT)) list.split(' ').forEach(e => EXT_MAP[e] = k);
const typeOf = it => it.isDir ? 'folder' : (EXT_MAP[it.ext] || 'other');
const DRIVE_COLORS = [['#3b82f6', '#1e3a8a'], ['#f97316', '#7c2d12'], ['#10b981', '#064e3b'], ['#f43f5e', '#881337'], ['#a855f7', '#4c1d95'], ['#eab308', '#713f12'], ['#06b6d4', '#164e63']];
const QA_COLORS = { desktop: ['#4aa3ff', '#12306b'], downloads: ['#2dd4bf', '#0f4c5c'], documents: ['#f5ead0', '#a8956a'], pictures: ['#38bdf8', '#1e3a8a'], music: ['#a78bfa', '#4c1d95'], videos: ['#ff5a5f', '#7f1d1d'] };
const RUNAS = new Set(['exe', 'bat', 'cmd', 'msi', 'ps1', 'vbs']);
const NOTEPAD = new Set(['txt', 'md', 'json', 'js', 'ts', 'py', 'html', 'css', 'xml', 'yml', 'yaml', 'csv', 'log', 'ini', 'bat', 'cmd', 'sql', 'c', 'cpp', 'h', 'cs', 'java', 'php', 'go', 'rs']);
const isRootPath = p => /^[A-Za-z]:[\\/]?$/.test(p) || p === '/';

// ---------- canvas and state ----------
const canvas = $('c'); let ctx = canvas.getContext('2d'); // `let`: briefly swapped for a sprite context while body sprites are painted
let W = innerWidth, H = innerHeight, DPR = 1, DPRcap = 1.5, QL = 2; // QL = adaptive quality level (0 low .. 2 high)
const cam = { x: 0, y: 0, s: 1, tx: 0, ty: 0, ts: 1 };
let planets = [], allEntries = [], pageIndex = 0, hovered = null, stack = [{ path: null, label: 'This PC' }], busy = false, dive = null, token = 0, refreshing = false;
let query = '', focusType = null, userMoved = false, fadeAll = false, ENV = { platform: '', code: false };
let histArr = [[{ path: null, label: 'This PC' }]], hpos = 0;
let places = { special: [], pins: [] }, drivesInfo = [];
let sel = new Set(), clip = null, renaming = null, modalOpen = false, selectMode = false, lastSelectedPath = null;
const mouse = { x: -999, y: -999, in: false, wx: 0, wy: 0, speed: 0, fx: -999, fy: -999, down: null };
const ripples = [], particles = [], ribbon = [], explosions = [];
const RIBBON_LIFE = 650; // ms a trail segment lives
// Paths stay hidden only while their confirmed delete request is pending. The
// stored planet reference ties rollback to the captured scene object; path keys
// also keep a quick refresh of that exact item hidden without matching basenames.
const pendingDeletes = new Map();
let deleteSequence = 0;
const explosionTest = (snapshot, result, reducedMotion = calm) => { if (!result?.ok) return 0; return makeExplosion(explosions, snapshot, { quality: QL, reducedMotion }); };
let lastMoveTs = 0, nextShoot = 5, shoot = null;
const curPath = () => stack[stack.length - 1].path;
const inDir = () => curPath() !== null;

const TOP = 100, BOTTOM = 36, SB_W = 260;
const area = () => { const l = document.body.classList.contains('nosb') ? 0 : SB_W, m = pageCountCur > 1 ? 84 : 0; /* room for the page arrows */ return { w: W - l - 2 * m, h: H - TOP - BOTTOM, cx: l + (W - l) / 2, cy: TOP + (H - TOP - BOTTOM) / 2 }; };
function resize() {
  DPR = Math.min(devicePixelRatio || 1, DPRcap); W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR); // deepSpace/folderBg depend only on W/H (CSS px), so a DPR change no longer rebuilds them
  if (planets.length && !userMoved) fitTargets();
}
let deepSpace = null, pendingResize = false;
// Setting canvas.width CLEARS the canvas. Doing that at the end of a frame (quality change) or between frames (window resize)
// presents one blank frame = a black flash. So the resize is deferred to the start of the next frame, right before drawing.
addEventListener('resize', () => { pendingResize = true; });

// ---------- layout: organic cluster, biggest planets in the middle ----------
let layoutMode = 'grid'; // folder navigation never changes the user's explicit layout choice
function layout(ps) {
  if (layoutMode === 'cluster') {
    // Deterministic golden-angle grouping; stable between visits, with generous label clearance.
    const drives = ps.some(p => p.e.type === 'drive'), step = drives ? 440 : 210;
    ps.forEach((p, i) => {
      const angle = i * Math.PI * (3 - Math.sqrt(5)), radius = step * Math.sqrt(i);
      p.hx = Math.cos(angle) * radius; p.hy = Math.sin(angle) * radius;
    });
    return;
  }
  // Familiar, readable non-cluster grid is the default.
  const drives = ps.some(p => p.e.type === 'drive');
  const cellX = drives ? 520 : 240, cellY = drives ? 420 : 240;
  const cols = Math.max(1, Math.ceil(Math.sqrt(ps.length * (drives ? 1.45 : 1.6))));
  const rows = Math.ceil(ps.length / cols);
  ps.forEach((p, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    p.hx = (col - (cols - 1) / 2) * cellX + (drives ? (hash(p.e.name + 'x') - .5) * 70 : 0);
    p.hy = (row - (rows - 1) / 2) * cellY + (drives ? (hash(p.e.name + 'y') - .5) * 50 + (col % 2 ? 26 : -26) : 0);
  });
}
function fitTargets() {
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  for (const p of planets) { mnx = Math.min(mnx, p.hx - p.pr); mxx = Math.max(mxx, p.hx + p.pr); mny = Math.min(mny, p.hy - p.pr); mxy = Math.max(mxy, p.hy + p.pr); }
  if (mnx > mxx) return;
  const a = area(), s = clamp(Math.min((a.w - 80) / (mxx - mnx), (a.h - 40) / (mxy - mny)), 0.12, 1.15);
  cam.ts = s; cam.tx = a.cx - (mnx + mxx) / 2 * s; cam.ty = a.cy - (mny + mxy) / 2 * s;
}

// ---------- planets ----------
function mixHex(a, b, t) { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), f = (s) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t); return '#' + ((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1); }
// Each drive is a procedurally generated spiral galaxy (cached, so coming back to This PC is instant)
const galCache = new Map();
function startGalaxy(p, e) {
  p.gP = galaxyParams(e.name, e.color, e.frac); p.gx = null; p.gxA = 0;
  p.haloR = p.r * clamp(1 / Math.sqrt(Math.max(.05, e.frac)), 1.1, 1.5); p.gvert = p.haloR * p.gP.cosI; p.galaxy = true;
  const key = e.name + e.color + Math.round(e.frac * 100), hit = galCache.get(key);
  if (hit && hit.cv) { p.gx = hit; p.gxA = 1; return; }
  if (hit) { hit.waiters.push(p); return; }
  const gen = createGalaxyGen(512, p.gP), cv = document.createElement('canvas'), entry = { cv: null, gen, waiters: [p] }; cv.width = cv.height = 512;
  galCache.set(key, entry);
  enqueue({ step() {
    gen.rows(8); if (!gen.done) return false;
    cv.getContext('2d').putImageData(new ImageData(gen.buf, 512, 512), 0, 0); entry.cv = cv;
    for (const w of entry.waiters) w.gx = entry; entry.waiters = []; return true;
  } }, true);
}
function makePlanet(e) {
  const T = e.type === 'drive' ? null : TYPES[e.type], rnd = rng(Math.floor(hash(e.name + e.path) * 1e9));
  const p = {
    e, r: e.r * 1.08, pr: e.type === 'drive' ? e.r * 1.62 + 40 : Math.max(e.r * 1.08, 32) + 18, c1: e.color, c2: e.accent, kind: e.kind,
    tex: e.type === 'drive' ? null : getTex(e.kind, e.color, e.accent, Math.floor(rnd() * 4)),
    ring: !!e.ring, tilt: (rnd() - .5) * 1.1, ringBands: [], zipper: !!e.zipper, audio: e.type === 'audio',
    turns: (0.018 + rnd() * 0.05) * (rnd() < .2 ? -1 : 1), rot: rnd(),
    clouds: false, atmo: null, ringCol: mixHex(e.color, '#e8dcc0', .5),
    bob: { ax: 5 + rnd() * 10, ay: 5 + rnd() * 10, fx: .35 + rnd() * .6, fy: .35 + rnd() * .6, p1: rnd() * 6.28, p2: rnd() * 6.28 },
    z: .6 + rnd() * 1.0, hx: 0, hy: 0, x: 0, y: 0, vx: 0, vy: 0, rx: 0, ry: 0, sc: 0, sv: 0, born: 0, alpha: 1, aT: 1, hover: 0, frost: 0,
    moons: [], img: null, imgA: 0, pulse: !!(T && T.pulse), halo: !!e.halo, tw: 0, prog: 0
  };
  for (let i = 0; i < 13; i++) p.ringBands.push({ k: 1.32 + i * .055 + rnd() * .015, w: .028 + rnd() * .04, a: (.12 + rnd() * .38) * (i === 7 ? .12 : 1) }); // many fine ring bands with a Cassini-like gap
  if (e.type !== 'drive') { const info = planetInfo(e.kind, e.color); p.atmo = info.atmo; p.clouds = info.clouds; }
  else startGalaxy(p, e);
  const nm = e.type === 'folder' ? 1 : 0;
  for (let i = 0; i < nm; i++) p.moons.push({ a: rnd() * 6.28, w: (0.5 + rnd() * 0.9) * (rnd() < .3 ? -1 : 1), k: 1.5 + rnd() * .55 + i * .12, s: Math.max(2.4, e.r * (.05 + rnd() * .05)) });
  return p;
}
let pageCountCur = 1, pageDir = 0;
function goPage(d) { const np = pageIndex + d; if (np < 0 || np >= pageCountCur) return; pageDir = d; pageIndex = np; buildLevel(null, 'soft'); }
function updatePager(total, pages, pageSize = 40) {
  pageCountCur = pages;
  const edges = [[$('pgPrev'), pageIndex > 0, -1], [$('pgNext'), pageIndex < pages - 1, 1]];
  for (const [el, show, d] of edges) {
    if (!el) continue;
    el.classList.toggle('on', total > pageSize && show); el.onclick = () => goPage(d);
    el.querySelector('small').textContent = `${pageIndex + 1 + d}/${pages}`;
    el.title = t(d < 0 ? 'page_prev' : 'page_next');
  }
  const box = $('pager'); if (!box) return;
  box.replaceChildren();
  if (total <= pageSize) return;
  const prev = document.createElement('button'); prev.type = 'button'; prev.textContent = '‹'; prev.title = t('page_prev'); prev.setAttribute('aria-label', t('page_prev')); prev.disabled = pageIndex <= 0;
  prev.onclick = () => goPage(-1);
  const info = document.createElement('span'); info.className = 'pageinfo'; info.textContent = `${pageIndex * pageSize + 1}–${Math.min((pageIndex + 1) * pageSize, total)} of ${total}`;
  const next = document.createElement('button'); next.type = 'button'; next.textContent = '›'; next.title = t('page_next'); next.setAttribute('aria-label', t('page_next')); next.disabled = pageIndex >= pages - 1;
  next.onclick = () => goPage(1);
  box.append(prev, info, next);
}
function buildLevel(entries, arrive) {
  if (entries) allEntries = entries;
  const filtered = sortEntries(allEntries).filter(e => !query || `${e.name} ${e.ext || ''}`.toLowerCase().includes(query));
  const pageSize = 40, pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  pageIndex = clamp(pageIndex, 0, pageCount - 1);
  entries = filtered.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);
  updatePager(filtered.length, pageCount, pageSize);
  token++;
  const prev = arrive === 'soft' ? new Map(planets.map(p => [p.e.path, p])) : null;
  planets = entries.map(makePlanet);
  layout(planets);
  planets.sort((a, b) => Math.hypot(a.hx, a.hy) - Math.hypot(b.hx, b.hy));
  const now = performance.now() / 1000;
  planets.forEach((p, i) => {
    const old = prev && prev.get(p.e.path);
    if (old) Object.assign(p, { x: old.x, y: old.y, vx: old.vx, vy: old.vy, sc: old.sc, sv: 0, born: 0, prog: 1, img: old.img, imgA: old.imgA, rot: old.rot });
    else if (prev) { p.x = p.hx + pageDir * 420; p.y = p.hy; p.born = now + 0.05 + Math.min(i * 0.01, 0.4); } // new page glides in from the side the arrow points to
    else { p.born = now + 0.08 + Math.min(i * 0.014, 0.9); p.x = p.hx * 0.15; p.y = p.hy * 0.15; }
  });
  pageDir = 0;
  if (arrive === 'soft') { if (!userMoved) fitTargets(); }
  else {
    userMoved = false; fitTargets();
    const a = area(), s2 = cam.ts * (arrive === 'out' ? 2.2 : 0.4);
    cam.s = s2; cam.x = a.cx - (a.cx - cam.tx) / cam.ts * s2; cam.y = a.cy - (a.cy - cam.ty) / cam.ts * s2;
  }
  hovered = null; hideCard();
  sel = new Set([...sel].filter(pth => planets.some(p => p.e.path === pth)));
  loadThumbs(planets.filter(p => (p.e.type === 'image' || p.e.type === 'audio' || (p.e.type === 'app' && ['exe', 'lnk'].includes(p.e.ext))) && !p.img), token);
}
async function loadThumbs(list, tk) { // bounded concurrency prevents icon/thumbnail request storms
  let next = 0;
  const worker = async () => {
    while (next < list.length && tk === token) {
      const p = list[next++];
      const url = await (p.e.type === 'audio' ? window.api.cover(p.e.path) : p.e.type === 'app' ? window.api.icon(p.e.path) : window.api.thumb(p.e.path));
      if (!url || tk !== token) continue;
      await new Promise(res => { const im = new Image(); im.onload = () => { if (tk === token) p.img = im; res(); }; im.onerror = res; im.src = url; });
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, list.length) }, worker));
}

// ---------- data and navigation ----------
async function render(arrive) {
  const top = stack[stack.length - 1];
  let entries = [], msg = '';
  try {
    if (top.path === null) {
      const ds = await window.api.drives(); drivesInfo = ds;
      const maxUsed = Math.max(...ds.map(d => d.used), 1);
      entries = ds.map((d, i) => {
        const [c1, c2] = DRIVE_COLORS[i % DRIVE_COLORS.length];
        return { name: d.name, label: d.name, path: d.path, enter: true, type: 'drive', kind: 'galaxy', used: d.used, total: d.total, ext: '',
          r: 70 + 80 * Math.sqrt(d.used / maxUsed), color: c1, accent: c2, ring: false, frac: d.used / d.total };
      });
      if (!entries.length) msg = t('no_drives');
    } else {
      const res = await window.api.list(top.path);
      entries = res.items.map(it => {
        const type = typeOf(it), T = TYPES[type], lk = it.isDir ? {} : (EXT_LOOK[it.ext] || {});
        return { name: it.name, label: short(it.name), path: it.path, enter: it.isDir, type, ext: it.ext, size: it.size, modified: it.modified || 0, created: it.created || 0, kind: lk.kind || T.kind,
          r: it.isDir ? 34 + 14 * hash(it.name) : clamp(16 + 3.4 * Math.log10(it.size + 1), 20, 50),
          color: lk.c1 || T.c1, accent: lk.c2 || T.c2, ring: lk.ring ?? T.ring, halo: T.halo, zipper: lk.zipper,
          tag: it.isDir || !it.ext ? '' : it.ext.slice(0, 4).toUpperCase() };
      });
      if (res.error) msg = t('no_access') + ': ' + res.error;
      else if (!entries.length) msg = t('empty');

    }
  } catch (err) { entries = []; msg = t('server_err'); }
  if (arrive !== 'soft') { $('q').value = ''; query = ''; pageIndex = 0; }
  allEntries = entries;
  buildLevel(entries, arrive);
  const hud = $('hud'); hud.textContent = msg; hud.style.display = msg ? 'block' : 'none';
  renderCrumbs(); renderSidebar(); revealCurrent(); touchUI();
}
function renderCrumbs() {
  const box = $('crumbs'); box.innerHTML = '';
  stack.forEach((s, i) => {
    if (!i) return;
    if (i > 1) { const sp = document.createElement('span'); sp.className = 'sep'; sp.innerHTML = svg('chev', 14); box.appendChild(sp); }
    const c = document.createElement('span'); c.className = 'crumb' + (i === stack.length - 1 ? ' cur' : ''); c.textContent = s.label;
    if (i < stack.length - 1) { c.tabIndex = 0; c.onclick = ev => { ev.stopPropagation(); go(stack.slice(0, i + 1), { arrive: 'out' }); }; c.onkeydown = ev => { if (ev.key === 'Enter') c.onclick(ev); }; }
    box.appendChild(c);
  });
  if (stack.length === 1) { const c = document.createElement('span'); c.className = 'crumb cur'; c.textContent = t('this_pc'); box.appendChild(c); }
}
function stackFromPath(p) {
  const st = [{ path: null, label: 'This PC' }];
  if (/^[A-Za-z]:/.test(p)) {
    const parts = p.split(/[\\/]+/).filter(Boolean); let cur = parts[0] + '\\';
    st.push({ path: cur, label: parts[0] });
    for (let i = 1; i < parts.length; i++) { cur = cur.endsWith('\\') ? cur + parts[i] : cur + '\\' + parts[i]; st.push({ path: cur, label: parts[i] }); }
  } else {
    st.push({ path: '/', label: '/' }); let cur = '';
    for (const s of p.split('/').filter(Boolean)) { cur += '/' + s; st.push({ path: cur, label: s }); }
  }
  return st;
}
const veil = $('veil');
async function go(newStack, { arrive = 'in', color = '#4a5a7a', diveP = null, hist = true } = {}) {
  if (busy) return; busy = true; hideCard(); hideMenu(); closeSort(); cancelRename();
  if (hist) { histArr.splice(hpos + 1); histArr.push(newStack.map(s => ({ ...s }))); hpos = histArr.length - 1; }
  if (diveP) { dive = { p: diveP, t: 0 }; color = diveP.c1; await sleep(520); } else { fadeAll = true; await sleep(180); }
  veil.style.background = `radial-gradient(circle at 50% 50%, ${rgba(color, .7)}, #141414 72%)`;
  veil.classList.add('on'); await sleep(240);
  stack = newStack; dive = null; sel.clear();
  await render(arrive);
  fadeAll = false; veil.classList.remove('on'); busy = false; touchUI();
}
const histGo = d => { const k = hpos + d; if (busy || k < 0 || k >= histArr.length) return; hpos = k; go(histArr[k].map(s => ({ ...s })), { hist: false, arrive: d < 0 ? 'out' : 'in' }); };
const goUp = () => { if (stack.length > 1) go(stack.slice(0, -1), { arrive: 'out' }); };
async function refresh() { if (busy || refreshing) return; refreshing = true; invalidateTree(); await render('soft'); refreshing = false; }
const enterPlanet = p => go([...stack, { path: p.e.path, label: p.e.name }], { diveP: p });
async function activate(p) {
  if (p.e.enter) return enterPlanet(p);
  if (p.e.type === 'app') {
    const v = await modal({ title: t('run_title'), body: t('run_body', { name: esc(p.e.name) }), buttons: [{ label: t('run'), value: 'run', primary: true }, { label: t('cancel'), value: null }] });
    if (v !== 'run') return;
  }
  window.api.open(p.e.path);
}

// ---------- navigation tree (like Explorer's pane, with planets as icons) ----------
const tree = { open: new Set(), kids: new Map(), has: new Map() };
let loadingTree = false;
const mini = (c1, c2, ring) => `<i class="mp${ring ? ' ring' : ''}" style="--c1:${c1};--c2:${c2}"></i>`;
const folderMini = () => mini('#ffb454', '#b45309', true);
async function loadPlaces() {
  try { places = await window.api.places(); drivesInfo = await window.api.drives(); ENV = await window.api.env(); } catch {}
  renderSidebar(); revealCurrent();
}
async function loadKids(path) {
  try {
    const r = await window.api.tree(path);
    tree.kids.set(path, r.dirs.map(d => ({ name: d.name, path: d.path, has: d.has })));
    for (const d of r.dirs) tree.has.set(d.path, d.has);
    if (!r.dirs.length) tree.has.set(path, false);
  } catch { tree.kids.set(path, []); }
}
const kidsOf = path => path === '' ? drivesInfo.map((d, i) => ({ path: d.path, name: t('local_disk', { n: d.name }), mp: `<i class="gx" style="--c1:${DRIVE_COLORS[i % DRIVE_COLORS.length][0]}"></i>`, has: true })) : tree.kids.get(path);
function treeNode(n, depth, pre) {
  const key = pre + n.path, open = tree.open.has(key), cur = curPath();
  const act = n.path === '' ? cur === null : cur === n.path;
  const has = n.path === '' ? true : (n.has !== false && tree.has.get(n.path) !== false);
  let h = `<div class="tn${act ? ' act' : ''}" style="--d:${depth}" data-path="${esc(n.path)}" data-key="${esc(key)}" ${n.pinned ? 'data-pinned="1"' : ''} tabindex="0" role="treeitem"><span class="chev${has ? '' : ' none'}${open ? ' open' : ''}" data-tog="1">${svg('chev', 12)}</span>${n.mp || folderMini()}<span class="nm">${esc(n.name)}</span>${n.pinned ? `<span class="pin">${svg('pin', 12)}</span>` : ''}</div>`;
  if (open && has) { const ks = kidsOf(n.path); if (ks) for (const k of ks) h += treeNode(k, depth + 1, pre); }
  return h;
}
function renderSidebar() {
  const sb = $('sidebar'), top = sb.scrollTop, left = sb.scrollLeft; let h = '';
  h += `<div class="sbh">${esc(t('quick_access'))}</div>`;
  for (const s of places.special) h += treeNode({ path: s.path, name: t('place_' + s.key), mp: mini(...(QA_COLORS[s.key] || QA_COLORS.desktop), false) }, 0, 'qa:');
  for (const p of places.pins) h += treeNode({ path: p.path, name: p.name, pinned: true }, 0, 'qa:');
  h += '<div class="sbsep"></div>';
  h += treeNode({ path: '', name: t('this_pc'), mp: mini('#4aa3ff', '#1d6b3a', false) }, 0, '');
  sb.innerHTML = h; sb.scrollTop = top; sb.scrollLeft = left;
  const need = [...tree.open].map(k => k.replace(/^qa:/, '')).filter(p => p && !tree.kids.has(p));
  if (need.length && !loadingTree) { loadingTree = true; Promise.all([...new Set(need)].map(loadKids)).finally(() => { loadingTree = false; renderSidebar(); }); }
}
async function revealCurrent() { // highlight and scroll to the current item without changing explicit tree expansion
  renderSidebar();
  const act = $('sidebar').querySelector('.tn.act:not([data-key^="qa:"])') || $('sidebar').querySelector('.tn.act');
  if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
}
const invalidateTree = () => { tree.kids.clear(); tree.has.clear(); };
$('sidebar').addEventListener('click', async e => {
  const n = e.target.closest('.tn'); if (!n) return;
  const key = n.dataset.key, path = n.dataset.path;
  if (e.target.closest('[data-tog]')) {
    if (tree.open.has(key)) tree.open.delete(key); else { tree.open.add(key); if (path && !tree.kids.has(path)) await loadKids(path); }
    return renderSidebar();
  }
  go(path === '' ? [{ path: null, label: 'This PC' }] : stackFromPath(path));
});
$('sidebar').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.click?.(); });
$('sidebar').addEventListener('contextmenu', e => {
  const n = e.target.closest('.tn'); if (!n) return; e.preventDefault();
  const path = n.dataset.path;
  if (path === '') return showMenu([{ ic: 'open', label: t('m_open'), action: () => n.click() }], e.clientX, e.clientY);
  showMenu(menuFor([{ path, name: path.split(/[\\/]/).filter(Boolean).pop() || path, isDir: true, isDrive: isRootPath(path), ext: '' }]), e.clientX, e.clientY);
});
$('n-sb').onclick = toggleSidebar;
function toggleSidebar() {
  const closed = document.body.classList.toggle('nosb');
  $('n-sb').setAttribute('aria-expanded', String(!closed));
  if (!userMoved) fitTargets();
}

// ---------- legend, info card, toast, dialog, context menu ----------
$('legend').innerHTML = Object.entries(TYPES).map(([k, T]) => `<div class="chip" data-t="${k}"><i style="background:${T.c1}"></i>${esc(t('type_' + k))}</div>`).join('');
// hover = temporary focus; click = pinned focus (everything else stays dimmed until you click the chip again / press Esc)
let hoverType = null, pinnedType = null;
const syncFocus = () => {
  focusType = hoverType || pinnedType;
  document.querySelectorAll('#legend .chip').forEach(c => c.classList.toggle('pinned', c.dataset.t === pinnedType));
};
$('legend').addEventListener('pointerover', e => { const c = e.target.closest('.chip'); hoverType = c ? c.dataset.t : null; syncFocus(); });
$('legend').addEventListener('pointerleave', () => { hoverType = null; syncFocus(); });
$('legend').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; pinnedType = pinnedType === c.dataset.t ? null : c.dataset.t; syncFocus(); });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && pinnedType && !modalOpen && !ctxEl.classList.contains('on')) { pinnedType = null; syncFocus(); } });
const card = $('card');
function showCard(p) {
  const e = p.e; let meta;
  if (e.type === 'drive') meta = t('drive_meta', { pct: Math.round(e.frac * 100), used: fmt(e.used), total: fmt(e.total) });
  else meta = e.enter ? t('type_folder') : `${t('type_' + e.type)} · ${fmt(e.size)}`;
  card.innerHTML = `<b>${esc(e.name)}</b><div class="meta">${esc(meta)}</div><div class="path">${esc(e.path)}</div><div class="hint">${esc(t(e.enter ? 'hint_folder' : 'hint_file'))}</div>`;
  card.classList.add('on'); cardW = card.offsetWidth; cardH = card.offsetHeight; moveCard();
}
let cardW = 0, cardH = 0;
function moveCard() {
  const w = cardW, h = cardH; let x = mouse.x + 18, y = mouse.y + 18;
  if (x + w > W - 8) x = mouse.x - w - 18; if (y + h > H - 8) y = mouse.y - h - 18;
  card.style.transform = `translate(${Math.max(8, x)}px, ${Math.max(8, y)}px)`;
}
const hideCard = () => card.classList.remove('on');
let toastT = 0;
function toast(msg, err = false) { const el = $('toast'); el.textContent = msg; el.className = 'on' + (err ? ' err' : ''); clearTimeout(toastT); toastT = setTimeout(() => { el.className = ''; }, 2800); }
function modal({ title, body, buttons }) {
  return new Promise(res => {
    const m = $('modal'); m.innerHTML = `<div class="dlg" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><div class="body">${body}</div><div class="btns"></div></div>`;
    const box = m.querySelector('.btns'); let primary = null;
    const done = v => { m.classList.remove('on'); modalOpen = false; removeEventListener('keydown', onKey, true); res(v); };
    for (const b of buttons) {
      const el = document.createElement('button'); el.textContent = b.label; if (b.primary) { el.className = b.danger ? 'danger' : 'primary'; primary = el; }
      el.onclick = () => done(b.value); box.appendChild(el);
    }
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); }
      else if (e.key === 'Enter' && primary && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); e.stopPropagation(); primary.click(); }
    };
    addEventListener('keydown', onKey, true); modalOpen = true; m.classList.add('on'); (primary || box.lastChild)?.focus();
  });
}
const ctxEl = $('ctx');
function showMenu(items, x, y) {
  hideCard(); ctxEl.innerHTML = '';
  for (const it of items) {
    if (it.sep) { const s = document.createElement('div'); s.className = 'msep'; ctxEl.appendChild(s); continue; }
    if (it.row) { // Windows 11 style icon row (cut, copy, rename, delete)
      const r = document.createElement('div'); r.className = 'mrow';
      for (const b of it.row) { const el = document.createElement('button'); el.className = 'ib'; el.title = b.tip; el.setAttribute('aria-label', b.tip); el.innerHTML = svg(b.ic, 19); el.onclick = () => { hideMenu(); b.action(); }; r.appendChild(el); }
      ctxEl.appendChild(r); continue;
    }
    const b = document.createElement('button'); b.className = 'mi' + (it.danger ? ' danger' : ''); b.disabled = !!it.disabled;
    b.innerHTML = `<span class="l">${it.ic ? svg(it.ic, 17) : '<span style="width:17px"></span>'}<span>${esc(it.label)}</span></span><kbd>${esc(it.key || '')}</kbd>`;
    b.onclick = () => { hideMenu(); it.action(); }; ctxEl.appendChild(b);
  }
  ctxEl.classList.add('on');
  const w = ctxEl.offsetWidth, h = ctxEl.offsetHeight;
  ctxEl.style.transform = `translate(${Math.max(6, Math.min(x, W - w - 6))}px, ${Math.max(6, Math.min(y, H - h - 6))}px)`;
}
const hideMenu = () => ctxEl.classList.remove('on');
addEventListener('pointerdown', e => { if (!ctxEl.contains(e.target)) hideMenu(); }, true);
addEventListener('blur', hideMenu);

// ---------- file operations ----------
const errText = r => { const k = r && r.code && tryT('err_' + r.code); if (k && r.code === 'native_failed' && r.error) return k + ' (' + String(r.error).slice(0, 140) + ')'; return k || (r && r.error) || t('toast_failed'); };
async function run(op, data, okMsg) {
  try {
    const r = await window.api.op(op, data);
    if (!r.ok) { toast(errText(r), true); return r; }
    if (okMsg) toast(okMsg); return r;
  } catch { toast(t('toast_server'), true); return { ok: false }; }
}
const planetOf = pth => planets.find(p => p.e.path === pth);
const targetsOf = () => sel.size ? [...sel] : hovered ? [hovered.e.path] : [];
const isPinned = pth => places.pins.some(p => p.path === pth);
const baseName = pth => planetOf(pth)?.e.name || pth.split(/[\\/]/).filter(Boolean).pop() || pth;
async function doNewFolder() {
  if (!inDir()) return;
  const r = await run('newFolder', { dir: curPath() }); if (!r.ok) return;
  invalidateTree(); await refresh(); const np = planetOf(r.path); if (np) { sel = new Set([r.path]); touchUI(); startRename(np); }
}
function doClip(mode, paths) { if (!paths.length) return; clip = { mode, paths: [...paths] }; toast(t(mode === 'cut' ? 'toast_cut' : 'toast_copied', { n: paths.length })); touchUI(); }
async function doPaste() {
  if (!inDir() || !clip) return;
  const r = await run('paste', { dest: curPath(), mode: clip.mode, paths: clip.paths }); if (!r.ok) return;
  if (clip.mode === 'cut') clip = null; toast(t('toast_pasted', { n: r.count })); await refresh(); touchUI();
}
async function doDelete(paths) {
  // The exact (case-sensitive) API paths are the transaction keys: duplicate
  // selections collapse, drive roots are excluded, and names are never matched.
  paths = [...new Set(paths.filter(p => !isRootPath(p) && !pendingDeletes.has(p)))];
  if (!paths.length) return;
  const body = paths.length === 1 ? t('del_one', { name: esc(baseName(paths[0])) }) : t('del_many', { n: paths.length });
  const v = await modal({ title: t('del_title'), body, buttons: [{ label: t('del'), value: 'del', primary: true, danger: true }, { label: t('cancel'), value: null }] });
  if (v !== 'del') return;
  // Capture positions and exact scene objects before any async work. Registering
  // these paths hides the spheres/labels in the very next frame with the burst.
  const targets = paths.map(path => ({ path, planet: planetOf(path) })).filter(x => x.planet);
  const snapshot = targets.slice(0, 8).map(({ path, planet: p }) => ({ x: p.rx * cam.s + cam.x, y: p.ry * cam.s + cam.y, r: Math.max(18, p.r * p.sc * cam.s), icy: sel.has(path) || p.frost > .35 || p.kind === 'ice' }));
  const tx = ++deleteSequence;
  for (const target of targets) pendingDeletes.set(target.path, { tx, planet: target.planet });
  if (hovered && targets.some(x => x.planet === hovered)) { hovered = null; hideCard(); }
  makeExplosion(explosions, snapshot, { quality: QL, reducedMotion: calm });
  touchUI();
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const r = await run('delete', { paths }, t('toast_trashed'));
  if (!r.ok) {
    // Roll back only this transaction. The original objects, or exact-path
    // replacements produced by a refresh during the request, become visible.
    for (const path of paths) if (pendingDeletes.get(path)?.tx === tx) pendingDeletes.delete(path);
    touchUI(); return;
  }
  sel.clear(); if (clip) clip.paths = clip.paths.filter(x => !paths.includes(x));
  // A navigation/refresh can be in flight while the API responds. Wait until it
  // settles and fetch once more while the exact paths remain hidden, then release.
  while (busy || refreshing) await sleep(40);
  await refresh();
  for (const path of paths) if (pendingDeletes.get(path)?.tx === tx) pendingDeletes.delete(path);
  touchUI();
}
async function doCopyPath(paths) { try { await navigator.clipboard.writeText(paths.map(x => `"${x}"`).join('\n')); toast(t('toast_path')); } catch { toast(t('toast_path_fail'), true); } }
async function pin(pth, on) { const r = await run('pin', { path: pth, pin: on }, t(on ? 'toast_pinned' : 'toast_unpinned')); if (r.ok) loadPlaces(); }
async function doCompress(paths) { const r = await run('compress', { paths }, t('toast_compressed')); if (r.ok) await refresh(); }
async function doExtract(pth) { const r = await run('extract', { path: pth }, t('toast_extracted')); if (r.ok) await refresh(); }
function openNew(path, popup) {
  const url = `${location.origin}/?t=${TOKEN}&path=${encodeURIComponent(path)}`;
  window.open(url, '_blank', popup ? 'popup=yes,width=1300,height=840' : '');
}
async function nativeMenu(paths) { // the real Windows context menu (WinRAR, Open with Code, Send to, ...)
  if (!paths.length) return;
  const r = await run('nativeMenu', { paths }); if (!r.ok) return;
  if (r.invoked) return void setTimeout(refresh, 1200);
  switch (r.verb) {
    case 'cut': return doClip('cut', paths);
    case 'copy': return doClip('copy', paths);
    case 'delete': return doDelete(paths);
    case 'rename': return startRename(planetOf(paths[0]));
    case 'properties': return showProps(paths[0]);
  }
}
async function showProps(pth) {
  const row = (k, v, ltr) => `<tr><td>${esc(t(k))}</td><td${ltr ? ' class="ltr"' : ''}>${v}</td></tr>`;
  const drive = drivesInfo.find(d => d.path === pth);
  if (drive) {
    const pct = Math.round(drive.used / drive.total * 100);
    return modal({ title: t('props_of', { name: drive.name }), body: `<table>${row('f_type', esc(t('v_drive')))}${row('f_path', esc(drive.path), true)}${row('f_used', `${fmt(drive.used)} (${pct}%)`)}${row('f_free', fmt(drive.total - drive.used))}${row('f_capacity', fmt(drive.total))}</table><div class="usebar"><i style="width:${pct}%${pct > 90 ? ';background:#e5484d' : ''}"></i></div>`, buttons: [{ label: t('close'), value: null, primary: true }] });
  }
  toast(t('calculating'));
  const r = await run('props', { path: pth }); if (!r.ok) return;
  let rows = row('f_name', esc(r.name)) + row('f_type', esc(r.isDir ? t('v_folder') : r.ext ? t('v_file_ext', { ext: r.ext.toUpperCase() }) : t('v_file'))) + row('f_path', esc(r.path), true);
  rows += row('f_size', `${fmt(r.size)} (${r.size.toLocaleString()} ${esc(t('bytes'))})${r.partial ? ' +' : ''}`);
  if (r.isDir) rows += row('f_contains', esc(t('f_contains_v', { files: r.files.toLocaleString(), folders: r.folders.toLocaleString() }) + (r.partial ? t('f_partial') : '')));
  rows += row('f_created', esc(dateStr(r.created))) + row('f_modified', esc(dateStr(r.modified))) + row('f_accessed', esc(dateStr(r.accessed)));
  modal({ title: t('props_title'), body: `<table>${rows}</table>`, buttons: [{ label: t('close'), value: null, primary: true }] });
}
function startRename(p) { // in-place rename on the planet itself
  if (!p || !inDir() || busy) return; cancelRename();
  const el = document.createElement('input'); el.className = 'ren'; el.value = p.e.name; el.spellcheck = false; document.body.appendChild(el);
  renaming = { p, el }; el.focus();
  const dot = p.e.name.lastIndexOf('.'); el.setSelectionRange(0, p.e.enter || dot < 1 ? p.e.name.length : dot);
  el.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); commitRename(); } else if (ev.key === 'Escape') { ev.preventDefault(); cancelRename(); } };
  el.onblur = () => commitRename();
}
function cancelRename() { if (!renaming) return; const { el } = renaming; renaming = null; el.remove(); }
async function commitRename() {
  if (!renaming) return; const { p, el } = renaming, nn = el.value.trim(); renaming = null; el.remove();
  if (!nn || nn === p.e.name) return;
  const r = await run('rename', { path: p.e.path, newName: nn }, t('toast_renamed')); if (r.ok) { sel = new Set([r.path]); await refresh(); }
}

// ---------- menus (Windows 11 style, ending with "Show more options" = the real native menu) ----------
const infoOf = p => ({ path: p.e.path, name: p.e.name, isDir: !!p.e.enter, isDrive: p.e.type === 'drive', ext: p.e.ext || '' });
function openInfo(i) { const p = planetOf(i.path); if (p) return activate(p); if (i.isDir) return go(stackFromPath(i.path)); window.api.open(i.path); }
function menuFor(infos) {
  const one = infos.length === 1 ? infos[0] : null, win = ENV.platform === 'win32', paths = infos.map(i => i.path), drive = !!(one && one.isDrive);
  const items = [];
  if (!drive) {
    const row = [{ ic: 'cut', tip: t('m_cut'), action: () => doClip('cut', paths) }, { ic: 'copy', tip: t('m_copy'), action: () => doClip('copy', paths) }];
    if (one && planetOf(one.path)) row.push({ ic: 'rename', tip: t('m_rename'), action: () => startRename(planetOf(one.path)) });
    row.push({ ic: 'trash', tip: t('m_delete'), action: () => doDelete(paths) });
    items.push({ row });
  }
  if (one) items.push({ ic: 'open', label: t('m_open'), key: 'Enter', action: () => openInfo(one) });
  if (one && one.isDir) items.push({ ic: 'tab', label: t('m_open_tab'), action: () => openNew(one.path, false) }, { ic: 'window', label: t('m_open_window'), action: () => openNew(one.path, true) });
  if (one && win && !one.isDir && RUNAS.has(one.ext)) items.push({ ic: 'shield', label: t('m_runas'), action: () => run('runas', { path: one.path }) });
  if (one && win && !one.isDir && NOTEPAD.has(one.ext)) items.push({ ic: 'notepad', label: t('m_notepad'), action: () => run('notepad', { path: one.path }) });
  if (one && one.isDir && !drive) items.push({ ic: 'pin', label: t(isPinned(one.path) ? 'm_unpin' : 'm_pin'), action: () => pin(one.path, !isPinned(one.path)) });
  if (!drive && win) items.push({ ic: 'zip', label: t('m_compress'), action: () => doCompress(paths) });
  if (one && win && one.ext === 'zip') items.push({ ic: 'extract', label: t('m_extract'), action: () => doExtract(one.path) });
  items.push({ ic: 'link', label: t('m_copy_path'), key: 'Ctrl+Shift+C', action: () => doCopyPath(paths) });
  items.push({ ic: 'info', label: t('m_props'), key: 'Alt+Enter', disabled: !one, action: () => showProps(one.path) });
  const tail = [];
  if (one && one.isDir && win) tail.push({ ic: 'terminal', label: t('m_terminal'), action: () => run('terminal', { dir: one.path }) });
  if (tail.length) items.push({ sep: true }, ...tail);
  if (win) items.push({ sep: true }, { ic: 'more', label: t('m_more'), key: 'Shift+F10', action: () => nativeMenu(paths) });
  return items;
}
function menuForEmpty() {
  if (!inDir()) return [{ ic: 'refresh2', label: t('m_refresh'), key: 'F5', action: refresh }];
  const win = ENV.platform === 'win32';
  const items = [{ ic: 'newfolder', label: t('m_new_folder'), key: 'Ctrl+Shift+N', action: doNewFolder }, { ic: 'paste', label: t('m_paste'), key: 'Ctrl+V', disabled: !clip, action: doPaste },
    { sep: true }, { ic: 'refresh2', label: t('m_refresh'), key: 'F5', action: refresh }, { ic: 'open', label: t('m_open_explorer'), action: () => window.api.open(curPath()) }];
  if (win) items.push({ ic: 'terminal', label: t('m_terminal'), action: () => run('terminal', { dir: curPath() }) });
  items.push({ sep: true }, { ic: 'info', label: t('m_folder_props'), action: () => showProps(curPath()) });
  return items;
}

// ---------- toolbar and keyboard ----------
const setDis = (id, v) => { $(id).disabled = !!v; };
function touchUI() {
  const clusterButton = $('c-cluster');
  if (clusterButton) { clusterButton.classList.toggle('active', layoutMode === 'cluster'); clusterButton.setAttribute('aria-pressed', String(layoutMode === 'cluster')); }
  const d = inDir(), n = sel.size;
  setDis('n-back', hpos <= 0); setDis('n-fwd', hpos >= histArr.length - 1); setDis('n-up', stack.length < 2);
  $('c-clear').disabled = !n; $('c-select').setAttribute('aria-pressed', String(selectMode));
  $('c-select').classList.toggle('active', selectMode); $('c-select').textContent = selectMode ? 'Exit Select' : 'Select';
  $('selection-count').textContent = n ? `${n} selected` : (selectMode ? 'Select items' : '');
  setDis('c-new', !d); setDis('c-cut', !d || !n); setDis('c-copy', !d || !n); setDis('c-paste', !d || !clip);
  setDis('c-ren', !d || n !== 1); setDis('c-del', !d || !n); setDis('c-props', !(d || n === 1));
  let s = t('items_n', { n: planets.length });
  if (n) { const sz = [...sel].reduce((a, pth) => a + (planetOf(pth)?.e.size || 0), 0); s += ' · ' + t('selected_n', { n }) + (sz ? ` (${fmt(sz)})` : ''); }
  if (clip) s += ' · ' + t('clip_n', { n: clip.paths.length, mode: t(clip.mode === 'cut' ? 'mode_cut' : 'mode_copy') });
  $('st-left').textContent = s;
}
$('c-cluster').onclick = () => { layoutMode = layoutMode === 'cluster' ? 'grid' : 'cluster'; userMoved = false; layout(planets); fitTargets(); touchUI(); };

// ---------- sort order (top bar) ----------
const SORT_KEYS = ['name', 'modified', 'created', 'size', 'type'];
let sortKey = 'name', sortDir = 'asc', foldersFirst = true;
try {
  const sv = JSON.parse(localStorage.getItem('ms.sort') || 'null');
  if (sv && SORT_KEYS.includes(sv.k)) { sortKey = sv.k; sortDir = sv.d === 'desc' ? 'desc' : 'asc'; foldersFirst = sv.f !== false; }
} catch {}
const saveSort = () => { try { localStorage.setItem('ms.sort', JSON.stringify({ k: sortKey, d: sortDir, f: foldersFirst })); } catch {} };
const sortCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
function sortEntries(list) {
  if (!list.length || list[0].type === 'drive') return list; // the "This PC" drive view keeps its own order
  const dir = sortDir === 'asc' ? 1 : -1;
  const num = e => sortKey === 'modified' ? e.modified || 0 : sortKey === 'created' ? e.created || 0 : e.enter ? 0 : e.size || 0;
  return list.slice().sort((a, b) => {
    if (foldersFirst && a.enter !== b.enter) return a.enter ? -1 : 1;
    let c = 0;
    if (sortKey === 'name') c = sortCollator.compare(a.name, b.name);
    else if (sortKey === 'type') c = sortCollator.compare(a.type, b.type) || sortCollator.compare(a.ext || '', b.ext || '');
    else c = num(a) - num(b);
    return c * dir || sortCollator.compare(a.name, b.name);
  });
}
const sortBtn = $('c-sort'), sortMenu = $('sortmenu');
const SORT_LABEL = { name: 'sort_name', modified: 'sort_modified', created: 'sort_created', size: 'sort_size', type: 'sort_type' };
function closeSort() { sortMenu.classList.remove('on'); sortBtn.setAttribute('aria-expanded', 'false'); }
function updateSortBtn() { $('sortLabel').textContent = `${t('sort_by')}: ${t(SORT_LABEL[sortKey])} ${sortDir === 'asc' ? '↑' : '↓'}`; }
function buildSortMenu() {
  sortMenu.innerHTML = '';
  const add = (label, on, fn, role = 'menuitemradio') => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mi'; b.setAttribute('role', role); b.setAttribute('aria-checked', String(on));
    b.innerHTML = `<span class="l"><span class="ck">${on ? '✓' : ''}</span>${esc(label)}</span>`;
    b.onclick = () => { closeSort(); fn(); sortBtn.focus(); }; sortMenu.appendChild(b);
  };
  const sep = () => { const d = document.createElement('div'); d.className = 'msep'; sortMenu.appendChild(d); };
  SORT_KEYS.forEach(k => add(t(SORT_LABEL[k]), sortKey === k, () => { sortKey = k; applySort(); }));
  sep();
  add(t('sort_asc'), sortDir === 'asc', () => { sortDir = 'asc'; applySort(); });
  add(t('sort_desc'), sortDir === 'desc', () => { sortDir = 'desc'; applySort(); });
  sep();
  add(t('sort_folders_first'), foldersFirst, () => { foldersFirst = !foldersFirst; applySort(); }, 'menuitemcheckbox');
}
function applySort() { saveSort(); updateSortBtn(); buildSortMenu(); pageIndex = 0; buildLevel(null, 'soft'); touchUI(); }
sortBtn.onclick = () => {
  if (sortMenu.classList.contains('on')) { closeSort(); return; }
  hideMenu(); hideCard(); buildSortMenu();
  const r = sortBtn.getBoundingClientRect();
  sortMenu.classList.add('on'); sortBtn.setAttribute('aria-expanded', 'true');
  const w = sortMenu.offsetWidth;
  sortMenu.style.transform = `translate(${Math.max(6, Math.min(r.left, W - w - 6))}px, ${r.bottom + 4}px)`;
  (sortMenu.querySelector('[aria-checked="true"]') || sortMenu.firstChild)?.focus();
};
addEventListener('pointerdown', e => { if (!sortMenu.contains(e.target) && !sortBtn.contains(e.target)) closeSort(); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && sortMenu.classList.contains('on')) { e.stopImmediatePropagation(); closeSort(); sortBtn.focus(); } }, true);
updateSortBtn();
$('n-back').onclick = () => histGo(-1); $('n-fwd').onclick = () => histGo(1); $('n-up').onclick = goUp; $('n-ref').onclick = refresh;
$('c-select').onclick = () => { selectMode = !selectMode; $('c-select').classList.toggle('active', selectMode); $('c-select').setAttribute('aria-pressed', String(selectMode)); if (!selectMode) lastSelectedPath = null; touchUI(); };
$('c-clear').onclick = () => { sel.clear(); lastSelectedPath = null; touchUI(); };
$('c-new').onclick = doNewFolder; $('c-cut').onclick = () => doClip('cut', targetsOf()); $('c-copy').onclick = () => doClip('copy', targetsOf());
$('c-paste').onclick = doPaste; $('c-ren').onclick = () => startRename(planetOf(targetsOf()[0])); $('c-del').onclick = () => doDelete(targetsOf());
$('c-props').onclick = () => { const x = targetsOf(); showProps(x.length === 1 ? x[0] : curPath()); };
$('q').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); pageIndex = 0; buildLevel(null, 'soft'); });
const addrIn = $('addr-input');
$('address').addEventListener('click', e => {
  if (e.target.closest('.crumb') || !addrIn.hidden) return;
  $('crumbs').style.display = 'none'; addrIn.hidden = false; addrIn.value = curPath() || ''; addrIn.focus(); addrIn.select();
});
const closeAddr = () => { addrIn.hidden = true; $('crumbs').style.display = 'flex'; };
addrIn.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeAddr();
  if (e.key === 'Enter') { const v = addrIn.value.trim(); closeAddr(); go(v ? stackFromPath(v) : [{ path: null, label: 'This PC' }]); }
});
addrIn.addEventListener('blur', closeAddr);
addEventListener('keydown', e => {
  if (modalOpen) return;
  const ae = document.activeElement, typing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA');
  if (e.key === 'Escape') { hideMenu(); if (ae === $('q')) { $('q').value = ''; query = ''; pageIndex = 0; buildLevel(null, 'soft'); $('q').blur(); } else if (!typing && sel.size) { sel.clear(); touchUI(); } return; }
  if (typing) return;
  const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
  let handled = true;
  if (ctrl && e.shiftKey && k === 'c') doCopyPath(targetsOf());
  else if (ctrl && e.shiftKey && k === 'n') doNewFolder();
  else if (ctrl && k === 'a') { sel = new Set(planets.map(p => p.e.path)); touchUI(); }
  else if (ctrl && k === 'c') doClip('copy', targetsOf());
  else if (ctrl && k === 'x') doClip('cut', targetsOf());
  else if (ctrl && k === 'v') doPaste();
  else if (ctrl && k === 'b') toggleSidebar();
  else if (ctrl && k === 'f') $('q').focus();
  else if (e.shiftKey && k === 'f10' || k === 'contextmenu') nativeMenu(targetsOf());
  else if (k === 'f2') startRename(planetOf(targetsOf()[0]));
  else if (k === 'f5') refresh();
  else if (k === 'delete') doDelete(targetsOf());
  else if (e.altKey && k === 'enter') { const x = targetsOf(); showProps(x.length === 1 ? x[0] : curPath()); }
  else if (e.altKey && k === 'arrowleft') histGo(-1);
  else if (e.altKey && k === 'arrowright') histGo(1);
  else if (e.altKey && k === 'arrowup') goUp();
  else if (k === 'backspace') histGo(-1);
  else if (e.shiftKey && !ctrl && k === 'q') cycleQuality();
  else if (k === 'pagedown' || (!ctrl && !e.altKey && !e.shiftKey && k === 'arrowright')) goPage(1);
  else if (k === 'pageup' || (!ctrl && !e.altKey && !e.shiftKey && k === 'arrowleft')) goPage(-1);
  else handled = false;
  if (handled) e.preventDefault();
});

// ---------- mouse ----------
const pickAt = (wx, wy) => {
  for (let i = planets.length - 1; i >= 0; i--) {
    const p = planets[i];
    if (p.aT < .5 || p.sc < .5) continue;
    if (Math.hypot(wx - p.rx, wy - p.ry) <= p.r * p.sc + 6) return p;
  }
  return null;
};
const pickPlanet = () => (!mouse.in || busy || renaming || mouse.down?.moved) ? null : pickAt(mouse.wx, mouse.wy);
addEventListener('pointermove', e => {
  const wasOutside = !mouse.in;
  const ts = e.timeStamp / 1000, dtm = Math.max(.008, ts - lastMoveTs), first = mouse.x < -500;
  const dx = first ? 0 : e.clientX - mouse.x, dy = first ? 0 : e.clientY - mouse.y;
  lastMoveTs = ts; mouse.in = e.clientX >= 0 && e.clientY >= 0 && e.clientX < innerWidth && e.clientY < innerHeight;
  if (first || wasOutside) { mouse.fx = e.clientX; mouse.fy = e.clientY; }
  if (!mouse.in) { hideCard(); return; }
  const dist = Math.hypot(dx, dy);
  mouse.speed = lerp(mouse.speed, dist / dtm, .35); mouse.x = e.clientX; mouse.y = e.clientY;
  if (mouse.down) {
    const d = mouse.down; d.dist += dist; if (d.dist > 5) d.moved = true;
    if (d.moved) { cam.tx += dx; cam.ty += dy; cam.x += dx; cam.y += dy; userMoved = true; }
  }
  if (!calm && dist > 0 && mouse.in) { // glowing aurora trail + particles: lighter versions at lower quality, never switched off
    const now = performance.now(), hue = 195 + 70 * (0.5 + 0.5 * Math.sin(now * 0.0015));
    ribbon.push({ x: mouse.x, y: mouse.y, t: now, h: hue }); while (ribbon.length > [24, 36, 48][QL]) ribbon.shift();
    const n = clamp(Math.ceil(dist / 8), 1, [1, 3, 5][QL]), cap = [28, 90, 200][QL];
    for (let i = 0; i < n; i++) {
      if (particles.length > cap) particles.shift();
      const k = i / n;
      particles.push({ x: mouse.x - dx * k, y: mouse.y - dy * k, vx: (Math.random() - .5) * 60 + dx * 1.1, vy: (Math.random() - .5) * 60 + dy * 1.1 - 10,
        life: 0, max: .6 + Math.random() * .6, size: 1.4 + Math.random() * 3, h: hue + (Math.random() - .5) * 40 });
    }
  }
});
canvas.addEventListener('pointerdown', e => {
  mouse.x=e.clientX; mouse.y=e.clientY; mouse.fx=e.clientX; mouse.fy=e.clientY;
  mouse.in=e.clientX>=0&&e.clientY>=0&&e.clientX<innerWidth&&e.clientY<innerHeight;
  if (e.button === 0) { mouse.down = { dist: 0, moved: false }; try { canvas.setPointerCapture(e.pointerId); } catch {} }
});
addEventListener('pointerup', e => {
  if (e.button !== 0) return;
  const d = mouse.down; mouse.down = null;
  if (!d || d.moved || busy) return;
  const p = pickPlanet();
  if (p) {
    ripples.push({ x: p.rx, y: p.ry, t: 0 });
    if (selectMode || e.ctrlKey || e.metaKey) { sel.has(p.e.path) ? sel.delete(p.e.path) : sel.add(p.e.path); touchUI(); }
    else { sel.clear(); touchUI(); activate(p); }
  } else { ripples.push({ x: mouse.wx, y: mouse.wy, t: 0 }); if (!(e.ctrlKey || e.metaKey)) { sel.clear(); touchUI(); } }
});
addEventListener('mouseup', e => { if (e.button === 3) { e.preventDefault(); histGo(-1); } else if (e.button === 4) { e.preventDefault(); histGo(1); } });
addEventListener('pointerout', e => { if (!e.relatedTarget && e.clientX <= 0 || !e.relatedTarget && e.clientY <= 0 || !e.relatedTarget && e.clientX >= innerWidth || !e.relatedTarget && e.clientY >= innerHeight) { mouse.in=false; hideCard(); } }, true);
addEventListener('pointerenter', e => { if (e.clientX>=0&&e.clientY>=0&&e.clientX<innerWidth&&e.clientY<innerHeight) { mouse.x=e.clientX;mouse.y=e.clientY;mouse.fx=e.clientX;mouse.fy=e.clientY;mouse.in=true; } });
addEventListener('blur', () => { mouse.in = false; mouse.down = null; hideCard(); });
addEventListener('focus', () => { if (mouse.x>=0&&mouse.y>=0&&mouse.x<innerWidth&&mouse.y<innerHeight) mouse.in=true; });
canvas.addEventListener('dblclick', () => { if (!pickAt(mouse.wx, mouse.wy)) { userMoved = false; fitTargets(); } });
canvas.addEventListener('contextmenu', e => {
  e.preventDefault(); if (busy) return;
  const p = pickAt((e.clientX - cam.x) / cam.s, (e.clientY - cam.y) / cam.s);
  if (p) { if (!sel.has(p.e.path)) { sel = new Set([p.e.path]); touchUI(); } showMenu(menuFor([...sel].map(planetOf).filter(Boolean).map(infoOf)), e.clientX, e.clientY); }
  else { sel.clear(); touchUI(); showMenu(menuForEmpty(), e.clientX, e.clientY); }
});
canvas.addEventListener('wheel', e => {
  const s2 = clamp(cam.ts * (1 - e.deltaY * 0.0016), 0.1, 5);
  cam.tx = mouse.x - (mouse.x - cam.tx) / cam.ts * s2; cam.ty = mouse.y - (mouse.y - cam.ty) / cam.ts * s2; cam.ts = s2; userMoved = true;
}, { passive: true });

// ---------- update ----------
function update(dt, now, effectDt = dt) {
  const k = 1 - Math.exp(-dt * 9);
  if (dive) { dive.t += dt; const p = dive.p, s = Math.max(W, H) * 0.8 / p.r, a = area(); cam.ts = s; cam.tx = a.cx - p.rx * s; cam.ty = a.cy - p.ry * s; }
  cam.s += (cam.ts - cam.s) * k; cam.x += (cam.tx - cam.x) * k; cam.y += (cam.ty - cam.y) * k;
  mouse.wx = (mouse.x - cam.x) / cam.s; mouse.wy = (mouse.y - cam.y) / cam.s;
  mouse.speed *= Math.exp(-dt * 4);
  mouse.fx += (mouse.x - mouse.fx) * (1 - Math.exp(-dt * 10)); mouse.fy += (mouse.y - mouse.fy) * (1 - Math.exp(-dt * 10));
  const prev = hovered; hovered = (dive || ctxEl.classList.contains('on') || modalOpen) ? null : pickPlanet();
  if (hovered !== prev) { if (hovered) showCard(hovered); else hideCard(); canvas.style.cursor = hovered ? 'pointer' : 'default'; }
  else if (hovered) moveCard();
  if (renaming) { const p = renaming.p, sx = p.rx * cam.s + cam.x, sy = p.ry * cam.s + cam.y; renaming.el.style.transform = `translate(${sx - 90}px, ${sy + (p.r * p.sc + 10) * cam.s}px)`; }
  const q = query, amp = calm ? 0.25 : 1, R = 160 / cam.s, push = clamp(mouse.speed / 600, 0, 2.2);
  const px = (0.5 - mouse.x / W) * 26, py = (0.5 - mouse.y / H) * 26;
  for (const p of planets) {
    if (pendingDeletes.has(p.e.path)) continue;
    const born = now >= p.born;
    const tx = p.hx + Math.cos(now * p.bob.fx + p.bob.p1) * p.bob.ax * amp, ty = p.hy + Math.sin(now * p.bob.fy + p.bob.p2) * p.bob.ay * amp;
    let ax = (tx - p.x) * 14 - p.vx * 5, ay = (ty - p.y) * 14 - p.vy * 5;
    if (mouse.in && push > 0.05 && p !== hovered && !dive) { // fast mouse pushes planets away
      const dx = p.x - mouse.wx, dy = p.y - mouse.wy, d = Math.hypot(dx, dy);
      if (d < R && d > 0.01) { const f = (1 - d / R) ** 2 * push * 2200; ax += dx / d * f; ay += dy / d * f; }
    }
    if (dive && p !== dive.p) { const dx = p.x - dive.p.x, dy = p.y - dive.p.y, d = Math.hypot(dx, dy) || 1; ax += dx / d * 2600; ay += dy / d * 2600; }
    for (const r of ripples) { // click shockwave
      const dx = p.x - r.x, dy = p.y - r.y, d = Math.hypot(dx, dy) || 1, rad = r.t * 900 / Math.max(cam.s, .3), band = 90 / Math.max(cam.s, .3);
      if (Math.abs(d - rad) < band) { const f = 1 - Math.abs(d - rad) / band; ax += dx / d * f * 1800; ay += dy / d * f * 1800; }
    }
    p.vx += ax * dt; p.vy += ay * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.rx = p.x + (p.z - 1.1) * px; p.ry = p.y + (p.z - 1.1) * py;
    p.hover = lerp(p.hover, p === hovered ? 1 : 0, 1 - Math.exp(-dt * 12));
    const st = born ? 1 + 0.18 * p.hover : 0;
    p.sv += ((st - p.sc) * 150 - p.sv * 11) * dt; p.sc = Math.max(0, p.sc + p.sv * dt);
    const match = (!q || p.e.name.toLowerCase().includes(q)) && (!focusType || p.e.type === focusType);
    p.aT = dive ? (p === dive.p ? 1 : 0) : fadeAll ? 0 : (match ? 1 : 0.14);
    p.alpha = lerp(p.alpha, p.aT, 1 - Math.exp(-dt * 8));
    p.frost = lerp(p.frost, sel.has(p.e.path) ? 1 : 0, 1 - Math.exp(-dt * 4.5));
    if (!sel.has(p.e.path)) { p.rot += p.turns * dt; for (const m of p.moons) m.a += m.w * dt; }
    if (p.prog < 1 && born) p.prog = Math.min(1, p.prog + dt * 0.9);
    if (p.img) p.imgA = Math.min(1, p.imgA + dt * 2.5);
    if (p.galaxy && p.gx && p.gx.cv) p.gxA = Math.min(1, (p.gxA || 0) + dt * 1.4);
  }
  advanceExplosions(explosions, effectDt);
  for (let i = ripples.length - 1; i >= 0; i--) { ripples[i].t += dt; if (ripples[i].t > 1.3) ripples.splice(i, 1); }
  for (let i = particles.length - 1; i >= 0; i--) { const c = particles[i]; c.life += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= 0.96; c.vy *= 0.96; if (c.life > c.max) particles.splice(i, 1); }
  { const nm = performance.now(); while (ribbon.length && nm - ribbon[0].t > RIBBON_LIFE) ribbon.shift(); }
  if (!calm && QL > 0 && now > nextShoot && !shoot) { shoot = { x: Math.random() * W * .8, y: -20, vx: 700 + Math.random() * 300, vy: 380 + Math.random() * 200, life: 0 }; nextShoot = now + 8 + Math.random() * 10; }
  if (shoot) { shoot.life += dt; shoot.x += shoot.vx * dt; shoot.y += shoot.vy * dt; if (shoot.life > 1.4) shoot = null; }
}

// ---------- adaptive quality ----------
// If the machine struggles, effects get lighter (never fully off) and come back when it is fast again.
// Based on the MEDIAN frame time of 1.5 s windows (spikes are ignored), with hysteresis and back-off against flip-flopping.
// It never judges while textures/galaxies are still being generated, the tab is hidden, or a frame stalled.
// Shift+Q cycles: Auto -> Low -> Medium -> High (remembered).
const DPR_BY_QL = [1, 1.25, 1.5];
let qLock = null; // null = automatic, otherwise 0|1|2 forced by the user
try { const v = localStorage.getItem('pe.quality'); if (v !== null && v !== 'auto') qLock = clamp(+v | 0, 0, 2); } catch {}
if (qLock !== null) { QL = qLock; DPRcap = DPR_BY_QL[QL]; }
function setQL(n) {
  if (n === QL) return; QL = n; DPRcap = DPR_BY_QL[n];
  for (const p of planets) if (p.bc) p.bc.Rd = -1; // body sprites are re-rendered at the new level
  const cap = [24, 36, 48][n]; while (ribbon.length > cap) ribbon.shift();
  pendingResize = true;
}
function cycleQuality() {
  const order = [null, 0, 1, 2], next = order[(order.indexOf(qLock) + 1) % order.length];
  qLock = next; try { localStorage.setItem('pe.quality', next === null ? 'auto' : String(next)); } catch {}
  if (next !== null) setQL(next); else { gv.good = 0; gv.hold = 0; }
  toast(`Quality: ${next === null ? 'Auto' : ['Low', 'Medium', 'High'][next]}  (Shift+Q)`);
}
const gv = { buf: [], acc: 0, good: 0, hold: 0, back: 6, raisedAt: -99, dropAt: -99 };
function governor(elapsed, now) {
  if (qLock !== null) return;
  if (document.hidden || elapsed > .25 || isBusy() || now < 3) { gv.buf.length = 0; gv.acc = 0; return; }
  gv.buf.push(elapsed * 1000); gv.acc += elapsed;
  if (gv.acc < 1.5) return;
  const s = gv.buf.slice().sort((a, b) => a - b), med = s[s.length >> 1]; gv.buf.length = 0; gv.acc = 0;
  if (med > 24 && QL > 0) { // slower than ~40 fps
    gv.good = 0;
    if (now >= gv.hold) { if (now - gv.raisedAt < 25) gv.back = Math.min(60, gv.back * 2); gv.dropAt = now; setQL(QL - 1); gv.hold = now + 3; }
  } else if (med < 19.5 && QL < 2) { // ~52 fps or better (a normal 60 Hz screen measures ~16.7 ms)
    if (++gv.good >= 3 && now >= gv.hold) { gv.good = 0; setQL(QL + 1); gv.raisedAt = now; gv.hold = now + gv.back; }
  } else gv.good = 0;
  if (now - gv.raisedAt > 60 && now - gv.dropAt > 60) gv.back = 6;
}

// ---------- drawing ----------
const stars = Array.from({ length: 150 }, () => ({ x: Math.random(), y: Math.random(), z: .15 + Math.random() * .85, tw: Math.random() * 6.28, s: Math.random() * 1.2 + .3 }));
let folderBg = null;
function drawBg(now) {
  const mx = (mouse.x > -500 ? mouse.x : W / 2) / W - .5, my = (mouse.y > -500 ? mouse.y : H / 2) / H - .5;
  if (stack.length === 1) { // This PC: real-looking deep space (nebulae, distant galaxies) with gentle parallax
    if (!deepSpace || deepSpace.W !== W || deepSpace.H !== H) deepSpace = buildDeepSpace(W, H);
    ctx.drawImage(deepSpace, -deepSpace.M - mx * 16, -deepSpace.M - my * 12);
  } else { // folders: neutral dark backdrop, built once per window size instead of a full-screen gradient every frame
    if (!folderBg || folderBg.W !== W || folderBg.H !== H) {
      folderBg = document.createElement('canvas'); folderBg.width = W; folderBg.height = H; folderBg.W = W; folderBg.H = H;
      const fg = folderBg.getContext('2d'), g = fg.createRadialGradient(W * .55, H * .5, 40, W * .55, H * .5, Math.max(W, H) * .75);
      g.addColorStop(0, '#222224'); g.addColorStop(.55, '#191919'); g.addColorStop(1, '#101010'); fg.fillStyle = g; fg.fillRect(0, 0, W, H);
    }
    ctx.drawImage(folderBg, 0, 0);
  }
  ctx.fillStyle = 'rgb(205,212,235)'; // one fill colour, twinkle through globalAlpha (no per-star string building)
  const ns = QL === 0 ? 70 : stars.length;
  for (let i = 0; i < ns; i++) {
    const s = stars[i];
    const x = ((s.x * W - mx * 30 * s.z) % W + W) % W, y = ((s.y * H + now * 2 * s.z - my * 30 * s.z) % H + H) % H;
    ctx.globalAlpha = (.25 + .6 * (.5 + .5 * Math.sin(now * 1.4 + s.tw))) * s.z * .75;
    const z = s.s * s.z * 1.5 + .4; ctx.fillRect(x, y, z, z);
  }
  ctx.globalAlpha = 1;
  if (shoot) {
    ctx.globalCompositeOperation = 'lighter';
    const a = Math.sin(clamp(shoot.life / 1.4, 0, 1) * Math.PI), len = 130, m = Math.hypot(shoot.vx, shoot.vy);
    const lg = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx / m * len, shoot.y - shoot.vy / m * len);
    lg.addColorStop(0, `rgba(255,255,255,${a * .8})`); lg.addColorStop(1, 'rgba(160,180,255,0)');
    ctx.strokeStyle = lg; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - shoot.vx / m * len, shoot.y - shoot.vy / m * len); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }
}
// ---- shared pre-rendered sprites: each gradient is built once, afterwards every use is a single drawImage ----
let shadeSpr = null;
function shadeSprite() { // Lambert-like falloff: soft terminator, dark night side, limb darkening; positioned at the mouse-driven light centre
  if (shadeSpr) return shadeSpr;
  const S = 256, m = S / 2, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), sh = g.createRadialGradient(m, m, m * .05 / 1.5, m, m, m);
  sh.addColorStop(0, 'rgba(255,250,235,.16)'); sh.addColorStop(.3, 'rgba(0,0,0,0)'); sh.addColorStop(.62, 'rgba(3,5,14,.5)'); sh.addColorStop(.85, 'rgba(2,3,10,.84)'); sh.addColorStop(1, 'rgba(2,3,10,.96)');
  g.fillStyle = sh; g.fillRect(0, 0, S, S); return shadeSpr = c;
}
const rimCache = new Map();
function rimSprite(hex) { // atmosphere just inside the planet edge, already masked to a circle
  let c = rimCache.get(hex); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const fr = g.createRadialGradient(64, 64, 64 * .8, 64, 64, 64); fr.addColorStop(0, rgba(hex, 0)); fr.addColorStop(1, rgba(hex, 1));
  g.fillStyle = fr; g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.arc(64, 64, 64, 0, 6.3); g.fill();
  rimCache.set(hex, c); return c;
}
const hueCache = new Map();
function hueGlow(h) { // aurora/trail particle glow, 8-degree hue steps
  const k = Math.round(h / 8) * 8; let c = hueCache.get(k); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `hsla(${k},95%,74%,.8)`); gr.addColorStop(1, `hsla(${k},95%,60%,0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  hueCache.set(k, c); return c;
}
let mouseGlowSpr = null;
function mouseGlow() {
  if (mouseGlowSpr) return mouseGlowSpr;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(160,185,255,.1)'); gr.addColorStop(1, 'rgba(160,185,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return mouseGlowSpr = c;
}
const glowCache = new Map();
function glowSprite(hex) { // cached soft glow, drawn with one drawImage instead of building a gradient each frame
  let c = glowCache.get(hex); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 22, 64, 64, 64); gr.addColorStop(0, rgba(hex, 1)); gr.addColorStop(1, rgba(hex, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); glowCache.set(hex, c); return c;
}
// Ring halves are baked once per planet into sprites (13 stroked arcs per half were drawn every frame for every folder).
// Large on-screen rings (zoomed in) still use the live vector drawing so they stay sharp.
const RING_REF = 64, RS_W = 300, RS_H = 110;
function ringSprite(p, front) {
  const key = front ? 'rsF' : 'rsB'; if (p[key]) return p[key];
  const c = document.createElement('canvas'); c.width = RS_W; c.height = RS_H; const g = c.getContext('2d');
  g.translate(RS_W / 2, RS_H / 2); g.scale(1, .32);
  const a0 = front ? 0 : Math.PI, a1 = front ? Math.PI : Math.PI * 2;
  for (const b of p.ringBands) { g.beginPath(); g.arc(0, 0, RING_REF * b.k, a0, a1); g.strokeStyle = rgba(p.ringCol || p.c1, b.a); g.lineWidth = RING_REF * b.w; g.stroke(); }
  return p[key] = c;
}
function ringHalf(p, x, y, r, front) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(p.tilt);
  if (r * cam.s * DPR > 80) {
    ctx.scale(1, .32);
    const a0 = front ? 0 : Math.PI, a1 = front ? Math.PI : Math.PI * 2;
    for (const b of p.ringBands) { if (!b.col) b.col = rgba(p.ringCol || p.c1, b.a); ctx.beginPath(); ctx.arc(0, 0, r * b.k, a0, a1); ctx.strokeStyle = b.col; ctx.lineWidth = r * b.w; ctx.stroke(); }
  } else { const k = r / RING_REF; ctx.drawImage(ringSprite(p, front), -RS_W / 2 * k, -RS_H / 2 * k, RS_W * k, RS_H * k); }
  ctx.restore();
}
let moonSpr = null;
function moonSprite() { // one shared lit-moon sprite instead of a gradient per moon per frame
  if (moonSpr) return moonSpr;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32 - 32 * .35, 32 - 32 * .35, 3.2, 32, 32, 32); gr.addColorStop(0, '#e6e6e8'); gr.addColorStop(.55, '#8d8d92'); gr.addColorStop(1, '#26262b');
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 32, 0, 6.3); g.fill(); return moonSpr = c;
}
function moonsHalf(p, x, y, r, front) {
  const c = Math.cos(p.tilt), s = Math.sin(p.tilt);
  for (const m of p.moons) {
    const sa = Math.sin(m.a); if ((sa > 0) !== front) continue;
    const ox = Math.cos(m.a) * r * m.k, oy = sa * r * m.k * .38, mx = x + ox * c - oy * s, my = y + ox * s + oy * c;
    const mr = m.s * 1.35;
    ctx.drawImage(moonSprite(), mx - mr, my - mr, mr * 2, mr * 2);
  }
}
function sphereTex(tex, x, y, r, rot, n, alpha) { // spherical mapping: vertical slices, squeezed toward the edges
  const TW = tex.width || 512, TH = tex.height || 256, old = ctx.globalAlpha; if (alpha !== undefined) ctx.globalAlpha = old * alpha;
  let prev = -Math.PI / 2;
  for (let i = 1; i <= n; i++) {
    const a1 = Math.asin(Math.min(1, -1 + 2 * i / n)), a0 = prev; prev = a1;
    const sx = (((a0 / (Math.PI * 2) + rot) * TW) % TW + TW) % TW, sw = (a1 - a0) / (Math.PI * 2) * TW;
    const dx = x + (-1 + 2 * (i - 1) / n) * r, dw = 2 * r / n + 0.8;
    const wrappedSx = sx % TW;
    const firstSw = Math.min(sw, TW - wrappedSx);
    // Canvas drawImage clips source rectangles at the texture edge; split the
    // rare longitude slice that wraps so it never leaves a transparent stripe.
    ctx.drawImage(tex, wrappedSx, 0, firstSw, TH, dx, y - r, dw * firstSw / sw, 2 * r);
    if (firstSw < sw) ctx.drawImage(tex, 0, 0, sw - firstSw, TH, dx + dw * firstSw / sw, y - r, dw * (sw - firstSw) / sw, 2 * r);
  }
  ctx.globalAlpha = old;
}
function sphereImg(im, x, y, r, n, alpha) {
  const side = Math.min(im.width, im.height), sx0 = (im.width - side) / 2, sy0 = (im.height - side) / 2, old = ctx.globalAlpha; ctx.globalAlpha = old * alpha;
  let prev = -Math.PI / 2;
  for (let i = 1; i <= n; i++) {
    const a1 = Math.asin(Math.min(1, -1 + 2 * i / n)), a0 = prev; prev = a1;
    ctx.drawImage(im, sx0 + (a0 / Math.PI + .5) * side, sy0, (a1 - a0) / Math.PI * side, side, x + (-1 + 2 * (i - 1) / n) * r, y - r, 2 * r / n + 0.8, 2 * r);
  }
  ctx.globalAlpha = old;
}
function zipperOverlay(x, y, r) { // zip planets keep the zipper from the real icon
  const w = r * .14, top = y - r, end = y + r * .25;
  ctx.fillStyle = 'rgba(60,40,5,.55)'; ctx.fillRect(x - w * .15, top, w * .3, end - top);
  let i = 0;
  for (let yy = top; yy < end; yy += r * .11, i++) { ctx.fillStyle = i % 2 ? 'rgba(255,248,220,.95)' : 'rgba(90,60,10,.9)'; ctx.fillRect(i % 2 ? x - w : x, yy, w, r * .08); }
  ctx.fillStyle = 'rgba(235,235,240,.95)'; ctx.fillRect(x - w * 1.1, end, w * 2.2, r * .32);
  ctx.fillStyle = 'rgba(40,30,10,.8)'; ctx.fillRect(x - w * .3, end + r * .08, w * .6, r * .12);
}
function drawRarBooks(x, y, r) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-.18);
  const w=r*.92,h=r*.34,gap=r*.08;
  [['#3478df','#173d91'],['#d84a46','#8b2028'],['#41a85b','#176334']].forEach((c,i)=>{
    const yy=(i-1)*(h+gap); ctx.fillStyle='rgba(0,0,0,.35)'; ctx.fillRect(-w*.52,yy-h*.42+2,w,h);
    const g=ctx.createLinearGradient(-w/2,yy-h/2,w/2,yy+h/2);g.addColorStop(0,c[0]);g.addColorStop(1,c[1]);ctx.fillStyle=g;
    ctx.beginPath();ctx.roundRect(-w/2,yy-h/2,w,h,Math.max(2,r*.08));ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.72)';ctx.fillRect(-w*.48,yy-h*.35,w*.96,h*.10);
    ctx.fillStyle='#e8c66d';ctx.fillRect(-w*.11,yy-h*.50,w*.22,h);
    ctx.fillStyle='#fff0ad';ctx.fillRect(-w*.15,yy-h*.12,w*.30,h*.24);
    ctx.strokeStyle='#8a6727';ctx.lineWidth=Math.max(1,r*.025);ctx.strokeRect(-w*.15,yy-h*.12,w*.30,h*.24);
  }); ctx.restore();
}
function drawShortcutArrow(x,y,size) {
  ctx.save();ctx.fillStyle='rgba(255,255,255,.96)';ctx.strokeStyle='rgba(20,30,45,.9)';ctx.lineWidth=Math.max(1,size*.08);
  ctx.beginPath();ctx.arc(x,y,size*.48,0,6.3);ctx.fill();ctx.stroke();ctx.fillStyle='#17324d';
  ctx.beginPath();ctx.moveTo(x-size*.25,y);ctx.lineTo(x+size*.22,y);ctx.lineTo(x+size*.22,y-size*.16);ctx.lineTo(x+size*.48,y+size*.08);ctx.lineTo(x+size*.22,y+size*.32);ctx.lineTo(x+size*.22,y+size*.15);ctx.lineTo(x-size*.25,y+size*.15);ctx.closePath();ctx.fill();ctx.restore();
}
// Stable, size-independent cached ice shell; deterministic per planet path (bounded LRU).
// Only 8 shared ice variants (chosen per path): the old per-path cache held 24 entries, so selecting more than 24 planets
// regenerated several 384px shells EVERY frame (~3 fps with Ctrl+A on a full folder).
const fvar = seed => Math.floor(hash(seed + ':fv') * 8) % 8;
const iceCache = new Map();
function frozenShell(seed) {
  seed = 'v' + fvar(seed);
  if (iceCache.has(seed)) { const canvas = iceCache.get(seed); iceCache.delete(seed); iceCache.set(seed, canvas); return canvas; }
  const size = 384, c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), random = rng(Math.floor(hash(seed + ':frost') * 1e9));
  const wash = g.createRadialGradient(78, 62, 8, 128, 128, 176);
  wash.addColorStop(0, 'rgba(244,253,255,.98)'); wash.addColorStop(.48, 'rgba(91,190,238,.88)'); wash.addColorStop(.82, 'rgba(48,143,207,.82)'); wash.addColorStop(1, 'rgba(174,229,250,.78)');
  g.fillStyle = wash; g.fillRect(0, 0, size, size);
  // Fine, repeatable frost crystals.
  for (let i = 0; i < 4600; i++) { const x=random()*size, y=random()*size, r=.35+random()*1.5; g.fillStyle=random()<.68?'rgba(246,254,255,.32)':'rgba(44,111,166,.22)'; g.fillRect(x,y,r,r); }
  // Branching fractures, rendered once per seed rather than every frame.
  for (let i=0;i<58;i++) {
    let x=28+random()*200, y=28+random()*200, a=random()*Math.PI*2;
    g.beginPath(); g.moveTo(x,y);
    for(let j=0;j<8;j++){ a+=(random()-.5)*.72; x+=Math.cos(a)*(9+random()*20); y+=Math.sin(a)*(9+random()*20); g.lineTo(x,y); }
    g.strokeStyle='rgba(93,205,255,.42)'; g.lineWidth=4.2; g.stroke();
    g.strokeStyle='rgba(255,255,255,.98)'; g.lineWidth=2.05; g.stroke();
    g.strokeStyle='rgba(40,118,174,.88)'; g.lineWidth=1.25;
    for(let b=1;b<5;b++){ const bx=24+random()*336, by=24+random()*336, ba=random()*6.28, len=12+random()*30; g.beginPath();g.moveTo(bx,by);g.lineTo(bx+Math.cos(ba)*len,by+Math.sin(ba)*len);g.stroke(); }
  }
  // Subtle frozen glass glint across the upper hemisphere.
  const glint=g.createRadialGradient(80,58,2,95,80,115);glint.addColorStop(0,'rgba(255,255,255,.48)');glint.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=glint;g.fillRect(0,0,size,size);
  iceCache.set(seed,c); if(iceCache.size>24) iceCache.delete(iceCache.keys().next().value); return c;
}
// Cached, path-seeded icicles hang from the lower edge while selection frost melts in/out.
const fringeCache = new Map();
function frostFringe(seed) {
  if (fringeCache.has(seed)) return fringeCache.get(seed);
  const random = rng(Math.floor(hash(seed + ':icicles') * 1e9));
  const count = 27 + Math.floor(random() * 10), drops = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.PI * (.18 + .64 * ((i + .25 + random() * .5) / count));
    drops.push({ angle, len: .22 + random() * .34, width: .03 + random() * .04 });
  }
  fringeCache.set(seed, drops);
  if (fringeCache.size > 64) fringeCache.delete(fringeCache.keys().next().value);
  return drops;
}
// Icicles are baked once per path into a sprite (the old per-frame version used 30+ blurred shadows per selected planet).
const fringeSprites = new Map(), FR_REF = 72, FR_SIZE = 256;
function fringeSprite(seed) {
  seed = 'v' + fvar(seed);
  let c = fringeSprites.get(seed); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = FR_SIZE;
  const g = c.getContext('2d'), x = FR_SIZE / 2, y = FR_SIZE / 2, r = FR_REF;
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const drop of frostFringe(seed)) {
    const a = drop.angle, ca = Math.cos(a), sa = Math.sin(a);
    const bx = x + ca * r * .99, by = y + sa * r * .99;
    const len = r * drop.len, half = r * drop.width;
    g.beginPath(); g.moveTo(bx - sa * half, by + ca * half);
    g.lineTo(bx + ca * len * .12 - sa * half * .28, by + sa * len * .12 + ca * half * .28);
    g.lineTo(bx + ca * len, by + sa * len);
    g.lineTo(bx + ca * len * .12 + sa * half * .28, by + sa * len * .12 - ca * half * .28);
    g.closePath();
    const ice = g.createLinearGradient(bx, by, bx + ca * len, by + sa * len);
    ice.addColorStop(0, 'rgba(248,254,255,.99)'); ice.addColorStop(.55, 'rgba(135,215,250,.96)'); ice.addColorStop(1, 'rgba(216,246,255,.35)');
    g.fillStyle = ice; g.shadowColor = 'rgba(167,229,255,.72)'; g.shadowBlur = Math.max(3, r * .065); g.fill(); g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = Math.max(.55, r * .008); g.stroke();
  }
  fringeSprites.set(seed, c); if (fringeSprites.size > 64) fringeSprites.delete(fringeSprites.keys().next().value);
  return c;
}
function drawFrostFringe(p, x, y, r) {
  const amount = p.frost || 0;
  if (amount < .02) return;
  const o = FR_SIZE / 2 * r / FR_REF, old = ctx.globalAlpha;
  ctx.globalAlpha = old * amount; ctx.drawImage(fringeSprite(p.e.path), x - o, y - o, o * 2, o * 2); ctx.globalAlpha = old;
}
function drawGalaxy(p, now) {
  const r = p.r * p.sc, x = p.rx, y = p.ry, P = p.gP, base = p.alpha, frac = p.e.frac, red = frac > .9, R2 = p.haloR * p.sc, ready = p.gx && p.gx.cv && p.gxA > 0;
  ctx.globalCompositeOperation = 'lighter';
  const hz = (.11 + p.hover * .1 + (ready ? 0 : .3)) * (red ? .85 + .25 * Math.sin(now * 1.6) : 1); // faint haze; stronger while the galaxy is still being generated
  ctx.save(); ctx.translate(x, y); ctx.rotate(P.pa); ctx.scale(1, P.cosI);
  ctx.globalAlpha = base * hz; ctx.drawImage(glowSprite(red ? '#ff6a3a' : p.c1), -R2 * 1.5, -R2 * 1.5, R2 * 3, R2 * 3); ctx.restore();
  if (ready) {
    drawGalaxySprite(ctx, p.gx.cv, P, x, y, r, now, base * p.gxA);
    if (p.hover > .02) drawGalaxySprite(ctx, p.gx.cv, P, x, y, r, now, base * p.gxA * .3 * p.hover);
    if (QL > 0) drawSparkles(ctx, p.gx.gen, P, x, y, r, now, base * p.gxA);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.translate(x, y); ctx.rotate(P.pa); ctx.scale(1, P.cosI); // dashed ellipse = capacity, bright arc = used part (red above 90%)
  const col = red ? '#ff6a5a' : p.c1, end = -Math.PI / 2 + Math.PI * 2 * frac * (1 - (1 - p.prog) ** 3);
  ctx.globalAlpha = base; ctx.lineWidth = 1.3; ctx.setLineDash([3, 9]); ctx.strokeStyle = 'rgba(190,205,255,.3)'; ctx.beginPath(); ctx.arc(0, 0, R2, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
  ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(0, 0, R2, -Math.PI / 2, end); // soft glow = a wide faint stroke (canvas shadowBlur is very slow)
  if (QL > 0) { ctx.globalAlpha = base * .22; ctx.lineWidth = 7; ctx.stroke(); ctx.globalAlpha = base; }
  ctx.lineWidth = 2.2; ctx.stroke(); ctx.lineCap = 'butt';
  if (p.frost > .01) { ctx.strokeStyle = '#8fe3ff'; ctx.beginPath(); ctx.arc(0, 0, R2 * 1.07, 0, 6.3); if (QL > 0) { ctx.globalAlpha = base * p.frost * .25; ctx.lineWidth = 8; ctx.stroke(); } ctx.globalAlpha = base * p.frost; ctx.lineWidth = 2.6; ctx.stroke(); }
  ctx.restore(); ctx.globalAlpha = 1;
}
// ---- planet body: cached sprite + live lighting ----
// The textured sphere (texture slices, clouds, thumbnail, frost) turns very slowly, so it is rendered into a small
// per-planet sprite a few times per second and blitted every frame. Only the moving-light shading is applied live,
// and that is now a single drawImage of a shared gradient sprite.
const BODY_MAX = 150; // planets bigger than this (device px radius, e.g. while zooming in) are drawn directly
const HS = 1.18;      // hover-scale headroom: the sprite is rendered at the size of a fully hovered planet
function paintBody(p, x, y, r, sr, n, base) {
  sphereTex(p.tex, x, y, r, p.rot, n);
  if (p.clouds && sr > 24 && QL === 2) sphereTex(CLOUDS, x, y, r, p.rot * 1.8 + .3, n, .5);
  if (p.img && p.imgA > 0) sphereImg(p.img, x, y, r, n, p.imgA);
  if (p.audio && p.img && p.imgA > 0) { // music with cover art looks like a vinyl record, so it can't be mistaken for a photo
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = Math.max(.6, r * .012);
    for (const f of [.36, .5, .64, .78, .9]) { ctx.beginPath(); ctx.arc(x, y, r * f, 0, 6.3); ctx.stroke(); }
    ctx.fillStyle = 'rgba(12,8,24,.85)'; ctx.beginPath(); ctx.arc(x, y, r * .075, 0, 6.3); ctx.fill();
    ctx.strokeStyle = 'rgba(210,190,255,.8)'; ctx.lineWidth = Math.max(.8, r * .02); ctx.stroke();
  }
  if (p.frost > .01) { // selection frost fades in and thaws through the interpolated frost amount
    ctx.globalAlpha = .99 * p.frost; ctx.drawImage(frozenShell(p.e.path), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = base;
  }
  if (p.zipper && sr > 14) zipperOverlay(x, y, r);
}
function renderBody(p, bc, Rd, S, now) {
  const wantE = !!(p.tex.emissive && !p.img);
  if (bc.Rd !== Rd) { bc.cv.width = bc.cv.height = S; bc.g = bc.cv.getContext('2d'); bc.Rd = Rd; bc.S = S; if (bc.ecv) bc.ecv = null; }
  if (wantE && !bc.ecv) { bc.ecv = document.createElement('canvas'); bc.ecv.width = bc.ecv.height = S; bc.eg = bc.ecv.getContext('2d'); }
  else if (!wantE) bc.ecv = null;
  const main = ctx, c = S / 2, sr = Rd / DPR, n = clamp(Math.round(sr / (p === hovered ? 2.4 : 3)), 5, [9, 16, 28][QL]);
  try { // the existing drawing helpers use the shared `ctx`, so it is swapped for the sprite's context while painting
    ctx = bc.g; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, S, S);
    ctx.save(); ctx.beginPath(); ctx.arc(c, c, Rd, 0, 6.3); ctx.clip(); paintBody(p, c, c, Rd, sr, n, 1); ctx.restore();
    if (wantE) { // lava glow / city lights stay bright on the night side
      ctx = bc.eg; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, S, S);
      ctx.save(); ctx.beginPath(); ctx.arc(c, c, Rd, 0, 6.3); ctx.clip(); sphereTex(p.tex.emissive, c, c, Rd, p.rot, n); ctx.restore();
    }
  } finally { ctx = main; }
  bc.t = now; bc.rot = p.rot; bc.img = p.img; bc.per = [.16, .09, .05][QL] * (.8 + Math.random() * .5); // jitter spreads re-renders over frames
}
function bodyFor(p, now) {
  const R0 = Math.max(3, p.r * cam.s * DPR * HS), bucket = Math.round(Math.log(R0) / .1133);
  const Rd = Math.max(3, Math.round(Math.exp(bucket * .1133))), S = 2 * Rd + 4;
  let bc = p.bc;
  if (!bc) bc = p.bc = { cv: document.createElement('canvas'), g: null, ecv: null, eg: null, Rd: -1, S: 0, t: -9, rot: NaN, img: null, per: 0 };
  const dyn = p === hovered || (p.frost > .01 && p.frost < .995) || (p.img && p.imgA < 1);
  const texBusy = p.tex.ready === false || (p.clouds && CLOUDS.ready === false);
  const zooming = Math.abs(cam.ts - cam.s) > cam.s * .01; // while zooming keep the old sprite (it is simply scaled) unless it is far off
  const sizeOff = bc.Rd < 0 || (zooming ? (Rd / bc.Rd > 1.7 || Rd / bc.Rd < .55) : bc.Rd !== Rd);
  if (sizeOff || bc.img !== p.img || dyn || (now - bc.t >= bc.per && (bc.rot !== p.rot || texBusy))) renderBody(p, bc, Rd, S, now);
  return bc;
}
function drawPlanet(p, now) {
  const r = p.r * p.sc, x = p.rx, y = p.ry;
  if (r < 0.5 || p.alpha < 0.01) return;
  const rr = (r * 2.4 + 30) * cam.s, cx0 = x * cam.s + cam.x, cy0 = y * cam.s + cam.y;
  if (cx0 + rr < 0 || cx0 - rr > W || cy0 + rr < 0 || cy0 - rr > H) return; // off-screen: skip
  if (p.galaxy) return drawGalaxy(p, now);
  const isSel = sel.has(p.e.path), isCut = clip && clip.mode === 'cut' && clip.paths.includes(p.e.path), base = p.alpha * (isCut ? .45 : 1);
  ctx.globalAlpha = base; ctx.globalCompositeOperation = 'lighter';
  const glow = (0.5 + 0.2 * Math.sin(now * 1.3 + p.bob.p1)) * (1 + p.hover * 1.8 + (isSel ? .8 : 0)) * (p.kind === 'lava' ? 1.4 : 1) * .24;
  ctx.globalAlpha = base * clamp(glow, 0, 1); ctx.drawImage(glowSprite(p.c1), x - r * 2, y - r * 2, r * 4, r * 4); ctx.globalAlpha = base;
  if (p.pulse && QL > 0 && r * cam.s > 6) for (let i = 0; i < 3; i++) { const ph = (now * .55 + i / 3) % 1; ctx.strokeStyle = rgba(p.c1, (1 - ph) * .3); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, r * (1.08 + ph * .95), 0, 6.3); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over';
  const tiny = r * cam.s < 7;
  if (QL > 0 && !tiny) moonsHalf(p, x, y, r, false);
  if (p.ring) ringHalf(p, x, y, r, false);
  const sr = r * cam.s, n = clamp(Math.round(sr / (p === hovered ? 2.4 : 3)), 5, [9, 16, 28][QL]);
  // fixed light from the upper left (the mouse no longer moves the light; hovering enlarges and brightens the planet instead)
  const lx = -.6, ly = -.7, near = .6;
  const cx = x + lx * r * .5 * near, cy = y + ly * r * .5 * near, ac = p.atmo || p.c1, rimA = (p.atmo ? .17 : .05) + p.hover * .12;
  const bc = sr * DPR <= BODY_MAX ? bodyFor(p, now) : null;
  if (bc) {
    const hs = bc.S / 2 * r / bc.Rd;
    ctx.drawImage(bc.cv, x - hs, y - hs, hs * 2, hs * 2);
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.clip();
    ctx.drawImage(shadeSprite(), cx - r * 1.5, cy - r * 1.5, r * 3, r * 3);
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    if (bc.ecv) { ctx.globalAlpha = base * (p.kind === 'lava' ? 1 : .6); ctx.drawImage(bc.ecv, x - hs, y - hs, hs * 2, hs * 2); }
    ctx.globalAlpha = base * rimA; ctx.drawImage(rimSprite(ac), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = base; ctx.globalCompositeOperation = 'source-over';
  } else { // very large on screen (zoomed in / diving): draw the live sphere directly
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.clip();
    paintBody(p, x, y, r, sr, n, base);
    ctx.drawImage(shadeSprite(), cx - r * 1.5, cy - r * 1.5, r * 3, r * 3);
    ctx.globalCompositeOperation = 'lighter';
    if (p.tex && p.tex.emissive && !p.img) sphereTex(p.tex.emissive, x, y, r, p.rot, n, p.kind === 'lava' ? 1 : .6);
    ctx.globalAlpha = base * rimA; ctx.drawImage(rimSprite(ac), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = base;
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }
  if (p.atmo && QL > 0 && sr > 8) { // thin bright atmosphere crescent on the lit side
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createLinearGradient(x - lx * r, y - ly * r, x + lx * r, y + ly * r); lg.addColorStop(0, rgba(p.atmo, 0)); lg.addColorStop(.5, rgba(p.atmo, .08)); lg.addColorStop(1, rgba(p.atmo, .7));
    ctx.strokeStyle = lg; ctx.lineWidth = Math.max(1.2, r * .05); ctx.beginPath(); ctx.arc(x, y, r * 1.012, 0, 6.3); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
  }
  drawFrostFringe(p, x, y, r);
  ctx.globalCompositeOperation = 'lighter';
  if (p.halo) { ctx.strokeStyle = `rgba(125,211,252,${.28 + .12 * Math.sin(now * 2 + p.bob.p1)})`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, r * 1.1, 0, 6.3); ctx.stroke(); }
  if (p.audio) { ctx.strokeStyle = `rgba(190,160,255,${.4 + .15 * Math.sin(now * 2.4 + p.bob.p1)})`; ctx.lineWidth = 1.6; ctx.setLineDash([r * .18, r * .1]); ctx.beginPath(); ctx.arc(x, y, r * 1.1, now * .3, now * .3 + 6.3); ctx.stroke(); ctx.setLineDash([]); }
  ctx.globalCompositeOperation = 'source-over';
  if (p.e.frac !== undefined) { // drive: usage ring (turns red above 90%)
    const rr2 = r * 1.2, lw = Math.max(3, r * .06), red = p.e.frac > .9, col = red ? '#ff5a5f' : p.c1;
    ctx.lineCap = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.arc(x, y, rr2, 0, 6.3); ctx.stroke();
    const end = -Math.PI / 2 + Math.PI * 2 * p.e.frac * (1 - (1 - p.prog) ** 3);
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(col, .3); ctx.lineWidth = lw * 3; ctx.beginPath(); ctx.arc(x, y, rr2, -Math.PI / 2, end); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, rr2, -Math.PI / 2, end); ctx.stroke(); ctx.lineCap = 'butt';
  }
  if (p.ring) ringHalf(p, x, y, r, true);
  if (QL > 0 && !tiny) moonsHalf(p, x, y, r, true);
  ctx.globalAlpha = 1;
}
// Labels are rendered once into small cached sprites: outlined text is expensive to rasterize 40+ times per frame.
const canvasDir = getComputedStyle(canvas).direction || DIR;
function labelSprite(p, isDrive, isSel, hot, t1, t2) {
  const key = `${isSel ? 1 : 0}${hot ? 1 : 0}|${DPR}|${t1}|${t2}`;
  if (p.lbl && p.lbl.key === key) return p.lbl;
  const cv = p.lbl ? p.lbl.cv : document.createElement('canvas'), g = cv.getContext('2d');
  g.font = `${isDrive ? 600 : 500} ${isDrive ? 15 : 11.5}px ${FONT}`; const w1 = g.measureText(t1).width;
  g.font = `500 11.5px ${FONT}`; const w2 = t2 ? g.measureText(t2).width : 0;
  const w = Math.ceil(Math.max(w1, w2) + 24), h = isDrive ? 44 : 26;
  cv.width = Math.ceil(w * DPR); cv.height = Math.ceil(h * DPR); // also resets the context state
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.direction = canvasDir; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
  const cx = w / 2, ty = 4;
  g.font = `${isDrive ? 600 : 500} ${isDrive ? 15 : 11.5}px ${FONT}`;
  if (isSel && g.roundRect) { g.fillStyle = 'rgba(96,205,255,.28)'; g.beginPath(); g.roundRect(cx - w1 / 2 - 7, ty - 3, w1 + 14, 20, 5); g.fill(); }
  g.strokeStyle = 'rgba(10,10,12,.9)'; g.lineWidth = 3.5; g.fillStyle = hot || isSel ? '#fff' : 'rgba(235,235,240,.9)';
  g.strokeText(t1, cx, ty); g.fillText(t1, cx, ty);
  if (t2) { g.font = `500 11.5px ${FONT}`; g.fillStyle = 'rgba(170,175,190,.95)'; g.strokeText(t2, cx, ty + 19); g.fillText(t2, cx, ty + 19); }
  return p.lbl = { key, cv, dw: cv.width / DPR, dh: cv.height / DPR, ty };
}
function drawLabels() {
  ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round';
  const snap = v => Math.round(v * DPR) / DPR; // whole device pixels keep the cached text crisp
  for (const p of planets) {
    if (pendingDeletes.has(p.e.path) || p.alpha < .05 || p.sc < .3) continue;
    const isDrive = p.e.type === 'drive', isSel = sel.has(p.e.path), sx = p.rx * cam.s + cam.x, sy = p.ry * cam.s + cam.y, sr = p.r * p.sc * cam.s;
    if (sx < -120 || sx > W + 120 || sy < -120 || sy > H + 120) continue;
    if (renaming && renaming.p === p) continue;
    if (p.e.tag && sr > 26) { // file-type badge, like the overlay on Windows file icons
      ctx.font = `700 9.5px ${FONT}`; const tw = ctx.measureText(p.e.tag).width + 10, bx = sx + sr * .62, by = sy + sr * .62;
      ctx.globalAlpha = p.alpha; ctx.fillStyle = 'rgba(14,14,18,.9)'; ctx.fillRect(bx - tw / 2, by - 8, tw, 16);
      ctx.strokeStyle = rgba(p.c1, .9); ctx.lineWidth = 1; ctx.strokeRect(bx - tw / 2, by - 8, tw, 16);
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(p.e.tag, bx, by + .5); ctx.textBaseline = 'top';
    }
    const a = p.alpha;
    if (a < .03) continue;
    const t1 = isDrive ? p.e.name : p.e.label, t2 = isDrive ? t('free_of', { free: fmt(p.e.total - p.e.used), total: fmt(p.e.total) }) : '';
    const L = labelSprite(p, isDrive, isSel, p.hover > .3, t1, t2);
    const yy = sy + ((p.galaxy ? p.gvert * 1.04 : p.r * (isDrive ? 1.3 : 1)) * p.sc + 9) * cam.s + (p.ring ? p.r * .2 * cam.s : 0);
    ctx.globalAlpha = a; ctx.drawImage(L.cv, snap(sx - L.dw / 2), snap(yy - L.ty), L.dw, L.dh);
  }
  ctx.globalAlpha = 1;
}
function drawFx() {
  // Mouse/aurora effects stay visible at EVERY quality level (lighter versions on weak machines);
  // only prefers-reduced-motion switches them off. Deletion confirmation is always drawn.
  if (!calm) {
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const nowMs = performance.now(), nr = ribbon.length;
    // aurora trail: neighbouring segments are merged into one stroke (3 per batch) -> ~16 strokes instead of 48
    for (let i = 1; i < nr; i += 3) {
      const e = Math.min(nr - 1, i + 2), m = ribbon[(i + e) >> 1], age = (nowMs - m.t) / RIBBON_LIFE; if (age >= 1) continue;
      ctx.strokeStyle = `hsla(${m.h | 0},90%,66%,${((1 - age) ** 1.6 * .7).toFixed(3)})`; ctx.lineWidth = (1 - age) * 6 + 1;
      ctx.beginPath(); ctx.moveTo(ribbon[i - 1].x, ribbon[i - 1].y);
      for (let k = i; k <= e; k++) ctx.lineTo(ribbon[k].x, ribbon[k].y);
      ctx.stroke();
    }
    for (const q of particles) { // pre-rendered glow sprites instead of building one gradient per particle per frame
      const tt = q.life / q.max, rad = q.size * (1 - tt * .6) * 3;
      ctx.globalAlpha = 1 - tt; ctx.drawImage(hueGlow(q.h), q.x - rad, q.y - rad, rad * 2, rad * 2);
    }
    ctx.globalAlpha = 1;
    if (QL > 0 && mouse.in) ctx.drawImage(mouseGlow(), mouse.fx - 150, mouse.fy - 150, 300, 300);
  }
  drawExplosions(explosions, ctx);
  ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
}
function draw(now) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBg(now);
  ctx.setTransform(DPR * cam.s, 0, 0, DPR * cam.s, DPR * cam.x, DPR * cam.y);
  for (const r of ripples) { ctx.strokeStyle = `rgba(200,210,235,${(1 - r.t / 1.3) * .35})`; ctx.lineWidth = 2 / cam.s; ctx.beginPath(); ctx.arc(r.x, r.y, r.t * 900 / Math.max(cam.s, .3), 0, 6.3); ctx.stroke(); }
  for (const p of planets) if (!pendingDeletes.has(p.e.path) && p !== hovered) drawPlanet(p, now);
  if (hovered && !pendingDeletes.has(hovered.e.path)) drawPlanet(hovered, now);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawLabels(); drawFx();
}
let lastT = performance.now() / 1000, lastInput = 0, skipOdd = false, frames = 0;
for (const ev of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true, capture: true });
// Nothing is happening (no input for 2.5 s, no bursts/ripples/trail/camera motion): the slow bobbing and rotation look identical at
// 30 fps, so every second frame is skipped. This halves idle CPU/GPU use and instantly returns to full rate on any input.
const isIdle = ts => ts - lastInput > 2500 && !dive && !explosions.length && !ripples.length && !particles.length && !ribbon.length && !pendingDeletes.size
  && Math.abs(cam.ts - cam.s) < .002 && Math.abs(cam.tx - cam.x) < .3 && Math.abs(cam.ty - cam.y) < .3;
function frame(ts) {
  if (pendingResize) { pendingResize = false; resize(); }
  const idle = isIdle(ts); // a 30 fps idle frame must not be mistaken for a slow machine, so the governor skips idle frames
  if (idle) { skipOdd = !skipOdd; if (skipOdd) { requestAnimationFrame(frame); return; } }
  const now = ts / 1000, elapsed = Math.max(0, now - lastT), dt = Math.min(elapsed, 0.05); lastT = now;
  // Keep simulation steps stable, but let short-lived deletion FX age with real elapsed time.
  frames++; update(dt, now, elapsed); draw(now); if (!idle) governor(elapsed, now); else { gv.buf.length = 0; gv.acc = 0; }
  requestAnimationFrame(frame);
}

// ---------- start ----------
const startPath = new URLSearchParams(location.search).get('path');
if (startPath) { stack = stackFromPath(startPath); histArr = [stack.map(s => ({ ...s }))]; hpos = 0; }
resize();
loadPlaces();
render('in');
requestAnimationFrame(frame);
window.__pe = { get ql() { return QL; }, get mode() { return qLock === null ? 'auto' : qLock; }, get fx() { return ribbon.length + '/' + particles.length; }, get frames() { return frames; } };
