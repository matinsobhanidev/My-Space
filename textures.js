import { rng, hash, shift } from './util.js';
import { createPlanetGen, createCloudGen, resolveStyle, hasAtmosphere, atmosphereColor, wantsClouds } from './planetgen.js';
import { enqueue } from './jobs.js';

// Procedural textures: 4 variants per kind, 512px drawn twice side by side for seamless rotation
const texCache = new Map();
function legacyTex(kind, c1, c2, variant) {
  const key = kind + c1 + c2 + variant;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'), R = rng(Math.floor(hash(key) * 1e9));
  const dh = (variant - 1.5) * 14, A = (a = 1, dl = 0) => shift(c1, dh, dl, a), B = (a = 1, dl = 0) => shift(c2, dh, dl, a);
  const wrap = fn => { for (const dx of [-512, 0, 512]) fn(dx); };
  const walk = (x, y, n, step) => { const pts = [[x, y]]; for (let i = 0; i < n; i++) { x += (R() - .5) * step; y += (R() - .5) * step; pts.push([x, y]); } return pts; };
  if (kind === 'bands') {
    g.fillStyle = A(); g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 34; i++) { g.fillStyle = R() < .55 ? B(.12 + R() * .3) : A(.2 + R() * .3, R() < .5 ? 15 : -12); g.fillRect(0, R() * 256, 512, 4 + R() * 26); }
    for (let i = 0; i < 14; i++) { const x = R() * 512, y = R() * 256, rx = 10 + R() * 34, ry = 3 + R() * 9; g.fillStyle = B(.28); wrap(dx => { g.beginPath(); g.ellipse(x + dx, y, rx, ry, 0, 0, 6.3); g.fill(); }); }
  } else if (kind === 'lava') {
    g.fillStyle = B(1, -8); g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 22; i++) { const x = R() * 512, y = R() * 256, r = 10 + R() * 30; g.fillStyle = A(.3); wrap(dx => { g.beginPath(); g.arc(x + dx, y, r, 0, 6.3); g.fill(); }); }
    g.shadowColor = A(1); g.shadowBlur = 9; g.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const pts = walk(R() * 512, R() * 256, 6, 60); g.strokeStyle = A(.9, 14); g.lineWidth = 2 + R() * 2; wrap(dx => { g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y)); g.stroke(); }); }
    g.shadowBlur = 0;
  } else if (kind === 'rock') {
    g.fillStyle = A(1, -10); g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 700; i++) { g.fillStyle = R() < .5 ? B(.2) : A(.15, 20); g.fillRect(R() * 512, R() * 256, 2, 2); }
    for (let i = 0; i < 18; i++) { const x = R() * 512, y = R() * 256, r = 6 + R() * 24; wrap(dx => { g.beginPath(); g.arc(x + dx, y, r, 0, 6.3); g.fillStyle = B(.5); g.fill(); g.strokeStyle = A(.35, 18); g.lineWidth = 1.5; g.stroke(); }); }
  } else if (kind === 'ice') {
    g.fillStyle = A(1, -5); g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 12; i++) { const x = R() * 512, y = R() * 256, rx = 20 + R() * 50, ry = 6 + R() * 16; g.fillStyle = B(.25); wrap(dx => { g.beginPath(); g.ellipse(x + dx, y, rx, ry, R() - .5, 0, 6.3); g.fill(); }); }
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1;
    for (let i = 0; i < 22; i++) { const pts = walk(R() * 512, R() * 256, 5, 70); wrap(dx => { g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y)); g.stroke(); }); }
  } else if (kind === 'grid') {
    g.fillStyle = B(1, -12); g.fillRect(0, 0, 512, 256);
    g.strokeStyle = A(.22); g.lineWidth = 1;
    for (let x = 0; x <= 512; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    for (let y = 0; y <= 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    g.shadowColor = A(1); g.shadowBlur = 8;
    for (let i = 0; i < 60; i++) { g.fillStyle = A(.9, 14); g.fillRect(Math.floor(R() * 16) * 32 - 2, Math.floor(R() * 8) * 32 - 2, 5, 5); }
    for (let i = 0; i < 10; i++) { g.fillStyle = A(.55); g.fillRect(R() * 440, Math.floor(R() * 8) * 32 + 15, 30 + R() * 60, 2); }
    g.shadowBlur = 0;
  } else if (kind === 'ripple') {
    g.fillStyle = B(1, -6); g.fillRect(0, 0, 512, 256); g.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const y0 = 12 + i * 21, f = 2 + i % 4, amp = 6 + (i % 5) * 3; g.strokeStyle = A(.5 + R() * .3, i % 2 ? 12 : 0); g.beginPath();
      for (let x = 0; x <= 512; x += 4) { const y = y0 + Math.sin(x / 512 * Math.PI * 2 * f + i) * amp; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
  } else if (kind === 'zip') {
    g.fillStyle = A(); g.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 6) { g.fillStyle = (y / 6) % 2 ? B(.12) : A(.12, 12); g.fillRect(0, y, 512, 6); }
    for (let i = 0; i < 8; i++) { g.fillStyle = B(.2); g.fillRect(0, R() * 256, 512, 8 + R() * 20); }
  } else if (kind === 'books') {
    // WinRAR-like stack of blue, green, and red volumes with an orange strap and buckle.
    g.fillStyle = '#173c73'; g.fillRect(0, 0, 512, 256);
    const rows = [
      { y: 18, h: 66, c: '#2d70c8' },
      { y: 88, h: 70, c: '#2a9b52' },
      { y: 162, h: 72, c: '#c83b42' }
    ];
    for (const row of rows) {
      g.fillStyle = row.c; g.fillRect(0, row.y, 512, row.h);
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, row.y, 512, 5);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, row.y + row.h - 6, 512, 6);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(22, row.y + 9, 468, 2);
    }
    // Orange band runs down the center of the stack; an outlined buckle is prominent.
    g.fillStyle = '#f28b22'; g.fillRect(230, 0, 52, 256);
    g.fillStyle = '#ffb34d'; g.fillRect(237, 0, 8, 256);
    g.fillStyle = '#d66c13'; g.fillRect(270, 0, 8, 256);
    g.fillStyle = '#f6c15d'; g.fillRect(231, 105, 50, 48);
    g.fillStyle = '#6b4218'; g.fillRect(240, 113, 32, 32);
    g.fillStyle = '#efaa3b'; g.fillRect(246, 119, 20, 20);
  } else { // paper
    g.fillStyle = A(); g.fillRect(0, 0, 512, 256);
    for (let y = 14; y < 250; y += 12) { let x = R() * 512; while (x < 1024) { const w = 30 + R() * 150; g.fillStyle = B(.32); wrap(dx => g.fillRect(x + dx - 512, y, w, 3)); x += w + 20 + R() * 50; } }
    for (let i = 0; i < 6; i++) { g.fillStyle = B(.5); g.fillRect(R() * 480, R() * 230, 24 + R() * 40, 14 + R() * 20); }
  }
  const d = document.createElement('canvas'); d.width = 1024; d.height = 256;
  const dg = d.getContext('2d'); dg.drawImage(c, 0, 0); dg.drawImage(c, 512, 0);
  texCache.set(key, d); return d;
}

// ---- natural, noise-based planets (generated in small slices between frames; a flat placeholder shows until a texture is ready) ----
const NW = 384, NH = 192, natCache = new Map();
const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function runGen(gen, cv, ecv, placeholder) {
  const g = cv.getContext('2d'), eg = ecv ? ecv.getContext('2d') : null;
  if (placeholder) { g.fillStyle = placeholder; g.fillRect(0, 0, gen.w, gen.h); }
  const img = new ImageData(gen.color, gen.w, gen.h), eimg = gen.emissive ? new ImageData(gen.emissive, gen.w, gen.h) : null;
  let from = 0;
  enqueue({ step() {
    gen.rows(8); const to = gen.row, n = to - from;
    if (n > 0) { g.putImageData(img, 0, 0, 0, from, gen.w, n); if (eg && eimg) eg.putImageData(eimg, 0, 0, 0, from, gen.w, n); from = to; }
    const fin = gen.done && from >= gen.h; if (fin) cv.ready = true; return fin;
  } });
}
export function getTex(kind, c1, c2, variant) {
  if (kind === 'zip' || kind === 'books') return legacyTex(kind, c1, c2, variant);
  const key = kind + c1 + c2 + variant; let cv = natCache.get(key); if (cv) return cv;
  const gen = createPlanetGen(kind, NW, NH, c1, c2, variant), ecv = gen.emissive ? makeCanvas(NW, NH) : null;
  cv = makeCanvas(NW, NH); cv.emissive = ecv; cv.styleName = gen.style; cv.ready = false;
  runGen(gen, cv, ecv, `rgb(${gen.mid.map(Math.round).join(',')})`);
  natCache.set(key, cv); return cv;
}
// what the renderer needs to know about a planet's kind: atmosphere colour, cloud layer, ...
export function planetInfo(kind, c1) {
  if (kind === 'zip' || kind === 'books') return { style: kind, atmo: null, clouds: false };
  const style = resolveStyle(kind, c1);
  return { style, atmo: hasAtmosphere(style) ? atmosphereColor(style, c1) : null, clouds: wantsClouds(style) };
}
export const CLOUDS = (() => { const gen = createCloudGen(512, 256), cv = makeCanvas(512, 256); cv.ready = false; runGen(gen, cv, null, null); return cv; })();
