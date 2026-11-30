// Procedural, physically-inspired planet textures (pure functions, no DOM).
// Equirectangular maps sampled on the sphere with 3D noise, so they wrap seamlessly and never pinch at the poles.
import { makeNoise, smooth } from './noise.js';
import { rng, hash, hexToHsl } from './util.js';

const TAU = Math.PI * 2;
const hex2rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const WHITE = [255, 255, 255];

// which natural generator a (kind, colour) pair uses
export function resolveStyle(kind, c1) {
  const [h, s, l] = hexToHsl(c1);
  if (kind === 'bands') return h > 175 && h < 265 ? 'neptune' : 'jupiter';
  if (kind === 'ripple') return 'ripple';
  if (kind === 'lava' || kind === 'ice' || kind === 'rock') return kind;
  if (kind === 'grid') return 'jungle';
  if (kind === 'paper') { // documents: pick a world that matches the colour of the file type
    if (s < 18) return 'rock';
    if (h > 75 && h < 175) return 'jungle';
    if (h >= 175 && h < 265) return 'ocean';
    return 'desert';
  }
  return 'rock';
}
export const hasAtmosphere = style => ['jupiter', 'neptune', 'ripple', 'ocean', 'jungle', 'desert', 'ice'].includes(style);
export const atmosphereColor = (style, c1) => ({ ocean: '#8fc4ff', jungle: '#9fe0c8', desert: '#f0b080', ice: '#cfeeff', lava: '#ff7a3a', neptune: '#9fc8ff', ripple: '#c9b0ff' }[style] || c1);
export const wantsClouds = style => ['ocean', 'jungle'].includes(style);

export function createPlanetGen(kind, w, h, c1, c2, variant) {
  const style = resolveStyle(kind, c1);
  const seed = Math.floor(hash(kind + c1 + c2 + variant) * 1e9) | 0;
  const N = makeNoise(seed), R = rng(seed ^ 0x5bd1e995);
  const ox = R() * 40, oy = R() * 40, oz = R() * 40;
  const A = hex2rgb(c1), B = hex2rgb(c2);
  const color = new Uint8ClampedArray(w * h * 4);
  const lit = style === 'lava' || style === 'ocean' || style === 'jungle';
  const emissive = lit ? new Uint8ClampedArray(w * h * 4) : null;
  const put = (arr, idx, c, a = 255) => { arr[idx] = c[0]; arr[idx + 1] = c[1]; arr[idx + 2] = c[2]; arr[idx + 3] = a; };
  const fb = N.fbm;

  // ---------- gas giants ----------
  const storms = [];
  const gasLight = mix(A, WHITE, style === 'neptune' ? .38 : .24), gasMid = A, gasDark = mul(mix(B, A, style === 'neptune' ? .45 : .28), .86), cream = mix([255, 248, 235], A, .5);
  if (style === 'jupiter') for (let i = 0, n = 1 + Math.floor(R() * 2); i < n; i++) storms.push({ lon: R() * TAU, lat: (R() - .5) * 1.1, rx: .16 + R() * .12, ry: .07 + R() * .05, col: mix(cream, [220, 120, 90], R() * .7) });
  const bandF = style === 'neptune' ? 2.4 + R() * 1.6 : 4 + R() * 4.5, warpAmp = style === 'ripple' ? 3.2 : style === 'neptune' ? .9 : 1.0 + R() * .5;
  function gasPx(x, y, z, lat, lon, idx) {
    const warp = fb(x * 1.3 + ox, y * 6 + oy, z * 1.3 + oz, 4);
    let v = Math.sin(y * bandF * Math.PI + warp * warpAmp * 2 + Math.sin(y * 11 + ox) * .4) * .5 + .5;
    const d = fb(x * 3 + ox, y * 26 + oy, z * 3 + oz, 3) * .5 + .5;
    v = v * .78 + d * .22;
    if (style === 'neptune') v = .5 + (v - .5) * .62;
    let c = v < .5 ? mix(gasDark, gasMid, v * 2) : mix(gasMid, gasLight, (v - .5) * 2);
    if (v > .86) c = mix(c, cream, Math.min(1, (v - .86) * 4) * .55);
    for (const s of storms) {
      let dl = ((lon - s.lon + 3 * Math.PI) % TAU) - Math.PI; dl *= Math.cos(lat);
      const dy = lat - s.lat, e = (dl * dl) / (s.rx * s.rx) + (dy * dy) / (s.ry * s.ry);
      if (e < 1.5) { const t = smooth(1.5, .2, e), sw = .5 + .5 * Math.sin(Math.atan2(dy / s.ry, dl / s.rx) * 3 + Math.sqrt(e) * 7); c = mix(c, mul(s.col, .8 + sw * .3), t * .85); }
    }
    if (style === 'neptune') { const ci = fb(x * 3 + ox, y * 22 + oy, z * 3 + oz, 3); if (ci > .3) c = mix(c, WHITE, Math.min(.7, (ci - .3) * 2.2)); }
    c = mul(c, 1 - .3 * Math.pow(Math.abs(y), 3));
    put(color, idx, c);
  }

  // ---------- terrestrial worlds ----------
  const pal = (() => {
    if (style === 'ocean') return { sea: .6 + R() * .06, deep: [8, 30, 78], shal: [24, 108, 168], beach: [150, 160, 110], low: [58, 128, 62], dry: [136, 132, 74], high: [102, 86, 64], rock: [140, 136, 130], ice: [244, 249, 255], cityOn: true };
    if (style === 'jungle') return { sea: .4 + R() * .06, deep: [8, 52, 62], shal: [28, 138, 134], beach: [90, 150, 100], low: [28, 112, 48], dry: [88, 140, 48], high: [44, 86, 52], rock: [120, 120, 96], ice: [236, 246, 244], cityOn: true };
    const low = mix(B, A, .55), dry = mix(A, [216, 178, 112], .3); // desert / rust world: colours come from the file type
    return { sea: .3 + R() * .06, deep: mul(B, .5), shal: mul(mix(B, A, .2), .75), beach: mix(A, WHITE, .2), low, dry, high: mul(mix(B, A, .2), .85), rock: mix([90, 80, 74], A, .15), ice: [246, 240, 236], cityOn: false };
  })();
  function terranPx(x, y, z, lat, lon, idx) {
    let hgt = fb(x * 1.5 + ox, y * 1.5 + oy, z * 1.5 + oz, 5) * .5 + .5;
    hgt = (hgt - .5) * 1.5 + .5 + (fb(x * 7 + oz, y * 7 + ox, z * 7 + oy, 3)) * .05;
    const sea = pal.sea; let c, land = false, a = 0;
    if (hgt < sea) { const dp = (sea - hgt) / sea; c = mix(pal.shal, pal.deep, smooth(0, .55, dp)); }
    else {
      land = true; a = (hgt - sea) / (1 - sea);
      const m = fb(x * 2.4 + oy, y * 2.4 + oz, z * 2.4 + ox, 4) * .5 + .5;
      if (a < .03) c = mix(pal.shal, pal.beach, smooth(0, .03, a));
      else if (a < .32) c = mix(pal.beach, mix(pal.low, pal.dry, smooth(.35, .7, m)), smooth(.03, .16, a));
      else if (a < .66) c = mix(mix(pal.low, pal.dry, smooth(.35, .7, m)), pal.high, smooth(.32, .66, a));
      else c = mix(pal.high, pal.rock, smooth(.66, .9, a));
      c = mul(c, .9 + (fb(x * 24 + ox, y * 24 + oy, z * 24 + oz, 2)) * .12);
    }
    const ay = Math.abs(y), line = .84 + fb(x * 3 + oz, y * 2, z * 3 + oy, 3) * .08 - (land ? 0 : 0);
    if (ay > line - .02) c = mix(c, pal.ice, smooth(line - .02, line + .05, ay));
    else if (land && a > .78) c = mix(c, pal.ice, smooth(.78, .95, a) * .8);
    put(color, idx, c);
    if (emissive && pal.cityOn) {
      if (land && a < .55 && ay < .72) {
        const dn = fb(x * 8 + oy, y * 8 + ox, z * 8 + oz, 3) * .5 + .5, sp = fb(x * 60 + ox, y * 60 + oz, z * 60 + oy, 1) * .5 + .5;
        const I = Math.max(0, dn - .6) * 3.2 * Math.max(0, sp - .45) * 3.4;
        if (I > .02) put(emissive, idx, [255 * Math.min(1, I), 200 * Math.min(1, I), 120 * Math.min(1, I)], 255);
      }
    }
  }

  // ---------- volcanic ----------
  const crust = mul(B, .32), lavaCol = mix(A, [255, 190, 70], .55);
  function lavaPx(x, y, z, lat, lon, idx) {
    const n = fb(x * 2.3 + ox, y * 2.3 + oy, z * 2.3 + oz, 5), n2 = fb(x * 5 + oy, y * 5 + oz, z * 5 + ox, 3);
    const cracks = Math.pow(Math.max(0, 1 - Math.abs(n) * 2.6), 5), cracks2 = Math.pow(Math.max(0, 1 - Math.abs(n2) * 3), 7) * .6;
    const pool = Math.max(0, fb(x * 1.4 + oz, y * 1.4 + ox, z * 1.4 + oy, 3) - .32) * 3.2;
    const m = Math.min(1, cracks * 1.25 + cracks2 + pool);
    const alb = .8 + fb(x * 14 + ox, y * 14 + oy, z * 14 + oz, 3) * .35;
    put(color, idx, mix(mul(crust, alb), lavaCol, Math.min(1, m * .85)));
    put(emissive, idx, mul(mix(A, lavaCol, m * .6), Math.min(1.1, m * 1.15)), 255);
  }

  // ---------- rocky / icy ----------
  const rockLight = mix(A, [200, 195, 186], .55), rockDark = mul(mix(B, [90, 86, 82], .5), .75);
  function rockPx(x, y, z, lat, lon, idx) {
    const v = fb(x * 2.6 + ox, y * 2.6 + oy, z * 2.6 + oz, 5) * .5 + .5, g = fb(x * 30 + oy, y * 30 + oz, z * 30 + ox, 2) * .5 + .5;
    const maria = smooth(.52, .66, fb(x * 1.2 + oz, y * 1.2 + ox, z * 1.2 + oy, 3) * .5 + .5);
    let c = mix(rockLight, rockDark, Math.min(1, v * .7 + maria * .45));
    put(color, idx, mul(c, .86 + g * .24));
  }
  const iceLight = mix(A, [236, 246, 255], .6), iceMid = mix(A, B, .25);
  function icePx(x, y, z, lat, lon, idx) {
    const v = fb(x * 2 + ox, y * 2 + oy, z * 2 + oz, 4) * .5 + .5;
    let c = mix(iceLight, iceMid, smooth(.35, .8, v) * .65);
    const lin = Math.pow(Math.max(0, 1 - Math.abs(fb(x * 3.2 + oz, y * 3.2 + ox, z * 3.2 + oy, 4)) * 2.6), 16) * .55;
    c = mix(c, mix([150, 100, 70], B, .4), lin);
    put(color, idx, mul(c, .92 + fb(x * 30 + ox, y * 30 + oz, z * 30 + oy, 2) * .1));
  }

  const px = { jupiter: gasPx, neptune: gasPx, ripple: gasPx, ocean: terranPx, jungle: terranPx, desert: terranPx, lava: lavaPx, rock: rockPx, ice: icePx }[style];
  const cosLat = new Float32Array(h), sinLat = new Float32Array(h), cosLon = new Float32Array(w), sinLon = new Float32Array(w);
  for (let j = 0; j < h; j++) { const lat = ((j + .5) / h - .5) * Math.PI; cosLat[j] = Math.cos(lat); sinLat[j] = Math.sin(lat); }
  for (let i = 0; i < w; i++) { const lon = (i + .5) / w * TAU; cosLon[i] = Math.cos(lon); sinLon[i] = Math.sin(lon); }

  // craters: stamped after the noise pass (wrap-aware), with lit rims and shadowed floors
  function craters(count, maxR, strength) {
    for (let k = 0; k < count; k++) {
      const cx = R() * w, cy = h * (.08 + R() * .84), rad = (2 + Math.pow(R(), 2.6) * maxR), lat = ((cy / h) - .5) * Math.PI, sx = 1 / Math.max(.25, Math.cos(lat));
      const rx = rad * sx, ry = rad;
      for (let j = Math.max(0, Math.floor(cy - ry * 1.15)); j < Math.min(h, Math.ceil(cy + ry * 1.15)); j++) {
        for (let ii = Math.floor(cx - rx * 1.15); ii < Math.ceil(cx + rx * 1.15); ii++) {
          const dx = (ii + .5 - cx) / rx, dy = (j + .5 - cy) / ry, d = Math.sqrt(dx * dx + dy * dy);
          if (d > 1.15) continue;
          const i2 = ((ii % w) + w) % w, idx = (j * w + i2) * 4; let f = 0;
          if (d < .9) f = -strength * .55 * (1 - d * d) + (dx + dy > 0 ? 0 : 0);        // darker floor
          const rim = Math.exp(-Math.pow((d - 1) / .09, 2)) * strength, face = -(dx * .7 + dy * .7);   // rim catches the light on the upper-left
          f += rim * (.5 + .5 * face) * 1.1 - rim * .25;
          const k2 = 1 + f;
          color[idx] = color[idx] * k2; color[idx + 1] = color[idx + 1] * k2; color[idx + 2] = color[idx + 2] * k2;
        }
      }
    }
  }
  let j = 0, posted = false;
  const gen = {
    w, h, color, emissive, style, done: false, mid: mix(A, B, .4),
    get row() { return j; },
    rows(n) {
      const end = Math.min(h, j + n);
      for (; j < end; j++) {
        const cl = cosLat[j], sl = sinLat[j], lat = Math.asin(sl);
        for (let i = 0; i < w; i++) px(cl * cosLon[i], sl, cl * sinLon[i], lat, (i + .5) / w * TAU, (j * w + i) * 4);
      }
      if (j >= h && !posted) { posted = true; if (style === 'rock') craters(80, 15, .55); else if (style === 'ice') craters(10, 12, .3); else if (style === 'lava') craters(6, 14, .25); gen.done = true; }
      return gen.done;
    }
  };
  return gen;
}

// soft cloud layer (alpha only matters); stretched along latitude like real zonal clouds
export function createCloudGen(w, h) {
  const N = makeNoise(4242), fb = N.fbm, color = new Uint8ClampedArray(w * h * 4); let j = 0;
  return {
    w, h, color, done: false,
    get row() { return j; },
    rows(n) {
      const end = Math.min(h, j + n);
      for (; j < end; j++) {
        const lat = ((j + .5) / h - .5) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
        for (let i = 0; i < w; i++) {
          const lon = (i + .5) / w * TAU, x = cl * Math.cos(lon), z = cl * Math.sin(lon);
          const warp = fb(x * 1.6, sl * 2, z * 1.6, 3) * .6;
          const v = fb(x * 2.4 + warp, sl * 4.2 + warp, z * 2.4 - warp, 5) * .5 + .5, a = smooth(.5, .72, v), idx = (j * w + i) * 4;
          color[idx] = 255; color[idx + 1] = 255; color[idx + 2] = 255; color[idx + 3] = a * 235;
        }
      }
      if (j >= h) this.done = true; return this.done;
    }
  };
}
