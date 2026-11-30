// Realistic procedural spiral galaxies for the drives page (pixel generator is pure; drawing helpers use the 2D context).
// Physically-motivated look: old yellow bulge, young blue arms along logarithmic spirals, dust lanes, pink HII knots, field stars.
import { makeNoise, smooth } from './noise.js';
import { rng, hash, hexToHsl } from './util.js';

const TAU = Math.PI * 2;
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hslToRgb = (h, s, l) => { h = ((h % 360) + 360) % 360 / 360; s /= 100; l /= 100; const f = (p, q, t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255]; };

// parameters are derived from the drive (name/colour/usage), so every drive has its own recognisable galaxy
export function galaxyParams(name, color, frac) {
  const R = rng(Math.floor(hash(name + 'galaxy') * 1e9) | 0);
  const [hue] = hexToHsl(color), age = Math.min(1, Math.max(0, (frac - .55) / .45)); // nearly full drives look old and red
  return {
    seed: Math.floor(hash(name + 'g') * 1e9) | 0, arms: [2, 2, 3, 4][Math.floor(R() * 4)], dir: R() < .5 ? -1 : 1, pitch: .2 + R() * .13,
    rot0: R() * TAU, bar: R() < .42 ? .55 + R() * .4 : 0, barAng: R() * TAU, bulge: .75 + R() * .5, age,
    tint: hslToRgb(hue, 85, 62), cosI: .48 + R() * .32, pa: R() * Math.PI, omega: (.014 + R() * .018) * (R() < .5 ? -1 : 1), twinkle: R() * 9
  };
}

export function createGalaxyGen(S, P) {
  const N = makeNoise(P.seed), R = rng(P.seed * 7 + 1), fb = N.fbm;
  const buf = new Uint8ClampedArray(S * S * 4), c = S / 2, Rpx = S / 2 * .96, b = P.pitch;
  const youngBase = mixc([150, 186, 255], P.tint, .22), old = mixc([255, 216, 156], [255, 160, 100], P.age), pink = [255, 120, 170];
  const armAngle = (r, i) => Math.log(Math.max(r, .02) / .05) / b * P.dir + P.rot0 + i * TAU / P.arms;
  let y = 0, stage = 0;
  function rows(n) {
    const end = Math.min(S, y + n);
    for (; y < end; y++) for (let x = 0; x < S; x++) {
      const dx = (x - c) / Rpx, dy = (y - c) / Rpx, r = Math.hypot(dx, dy), idx = (y * S + x) * 4;
      if (r > 1.03) continue;
      const th0 = Math.atan2(dy, dx);
      const warp = fb(dx * 2.6 + 4.1, dy * 2.6 - 1.7, .9, 3) * .55 * smooth(.12, .5, r); // arms wander, split and branch
      const th = th0 + warp, wd = .07 + .1 * r;
      let Ab = 0, An = 0, dust = 0;
      for (let i = 0; i < P.arms; i++) {
        let d = th - armAngle(r, i); d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
        const arc = d * r, arc2 = (d - .055 * P.dir) * r;
        Ab += Math.exp(-(arc * arc) / (wd * wd * 2.6)); An += Math.exp(-(arc * arc) / (wd * wd * .3));
        dust += Math.exp(-(arc2 * arc2) / (wd * wd * .2));
      }
      const c1n = fb(dx * 8 + 1.7, dy * 8 - 3.1, .5, 4) * .5 + .5, c2n = fb(dx * 19 - 2, dy * 19 + 5, 1.3, 3) * .5 + .5, c3n = fb(dx * 5 + 7, dy * 5 + 2, 2.1, 3) * .5 + .5;
      const clump = Math.pow(.2 + 1.5 * (c1n * .55 + c2n * .45), 1.5);
      const armFade = smooth(.04, .18, r) * (1 - smooth(.78, 1.02, r));
      const A = Math.min(2, Ab * .75 + An * .95) * armFade * clump;
      dust = Math.min(1.3, dust) * smooth(.08, .26, r) * (1 - smooth(.72, .95, r)) * smooth(.34, .7, c3n * .6 + c2n * .4) * .8;
      const disk = Math.exp(-r * 4.4), armProf = Math.exp(-r * 2.1);
      let bulge = P.bulge * (Math.exp(-r * r / (2 * .075 * .075)) * 1.15 + .3 * Math.exp(-r / .17));
      if (P.bar) { const cb = Math.cos(P.barAng), sb = Math.sin(P.barAng), u = dx * cb + dy * sb, v = -dx * sb + dy * cb; bulge += P.bar * Math.exp(-Math.pow(Math.abs(u) / .26, 3)) * Math.exp(-(v * v) / (.06 * .06)) * .9; }
      const att = 1 - Math.min(.6, dust * .6);
      const Lold = (bulge * 1.5 + disk * (.22 + .3 * P.age)) * (1 - .6 * (1 - att));
      const Lyoung = armProf * A * (1.15 - .6 * P.age) * att;
      const hiiN = Math.max(0, (fb(dx * 15 + 9, dy * 15 + 4, 2, 3) * .5 + .5) - .52) * 3;
      const hii = armProf * A * smooth(.18, .7, r) * hiiN * hiiN * (1 - P.age) * att * 1.8;
      const er = old[0] / 255 * Lold + youngBase[0] / 255 * Lyoung + pink[0] / 255 * hii;
      const eg = old[1] / 255 * Lold + youngBase[1] / 255 * Lyoung + pink[1] / 255 * hii;
      const eb = old[2] / 255 * Lold + youngBase[2] / 255 * Lyoung + pink[2] / 255 * hii;
      const edge = 1 - smooth(.88, 1.03, r);
      const mr = 1 - Math.exp(-1.7 * er * edge), mg = 1 - Math.exp(-1.7 * eg * edge), mb = 1 - Math.exp(-1.7 * eb * edge), a = Math.max(mr, mg, mb);
      if (a > .002) { buf[idx] = mr / a * 255; buf[idx + 1] = mg / a * 255; buf[idx + 2] = mb / a * 255; buf[idx + 3] = a * 255; }
    }
    if (y >= S && stage === 0) { stage = 1; stars(); gen.done = true; }
    return gen.done;
  }
  const addPre = (x, y2, r, g, bl) => { // add light (premultiplied) to a pixel
    if (x < 0 || y2 < 0 || x >= S || y2 >= S) return;
    const i = (y2 * S + x) * 4, a = buf[i + 3] / 255;
    const pr = Math.min(1, buf[i] / 255 * a + r), pg = Math.min(1, buf[i + 1] / 255 * a + g), pb = Math.min(1, buf[i + 2] / 255 * a + bl), na = Math.max(pr, pg, pb);
    if (na > 0) { buf[i] = pr / na * 255; buf[i + 1] = pg / na * 255; buf[i + 2] = pb / na * 255; buf[i + 3] = na * 255; }
  };
  function stars() { // thousands of individual stars sampled from the same structure
    const total = 9000, gaussR = () => (R() + R() + R() + R() - 2) * .9;
    for (let k = 0; k < total; k++) {
      const bul = k < 1500; let r, th;
      if (bul) { r = Math.abs(gaussR()) * .09; th = R() * TAU; }
      else {
        r = -Math.log(1 - R() * (1 - Math.exp(-3.6))) / 3.6 * 1.05; if (r > .98) continue;
        if (R() < .72) { const i = Math.floor(R() * P.arms), wd = .07 + .1 * r; th = armAngle(r, i) + gaussR() * wd / Math.max(r, .05) * 1.5; } else th = R() * TAU;
      }
      const px = Math.round(c + Math.cos(th) * r * Rpx), py = Math.round(c + Math.sin(th) * r * Rpx);
      const youngW = bul ? 0 : Math.min(1, r * 1.6) * (1 - P.age) * (.5 + R() * .5);
      const col = mixc(old, mixc(youngBase, [235, 242, 255], R() * .6), youngW), br = Math.pow(R(), 3.4) * (bul ? .7 : 1) * .95;
      addPre(px, py, col[0] / 255 * br, col[1] / 255 * br, col[2] / 255 * br);
      if (br > .55) { const g = br * .3; addPre(px + 1, py, col[0] / 255 * g, col[1] / 255 * g, col[2] / 255 * g); addPre(px - 1, py, col[0] / 255 * g, col[1] / 255 * g, col[2] / 255 * g); addPre(px, py + 1, col[0] / 255 * g, col[1] / 255 * g, col[2] / 255 * g); addPre(px, py - 1, col[0] / 255 * g, col[1] / 255 * g, col[2] / 255 * g); }
    }
    const cr = 26; // bright nucleus
    for (let yy = -cr; yy <= cr; yy++) for (let xx = -cr; xx <= cr; xx++) { const d = Math.hypot(xx, yy) / cr; if (d < 1) { const g = Math.pow(1 - d, 2.2) * .55; addPre(Math.round(c) + xx, Math.round(c) + yy, g, g * .92, g * .78); } }
  }
  const gen = { S, buf, done: false, rows };
  // sparse foreground stars that shimmer (positions in galaxy polar coordinates, rotating with differential speed)
  gen.sparkles = Array.from({ length: 34 }, () => { const r = Math.pow(R(), .8) * .9 + .04, i = Math.floor(R() * P.arms); return { r, th: R() < .6 ? armAngle(r, i) + (R() - .5) * .12 : R() * TAU, ph: R() * TAU, sz: .6 + R() * 1.2, w: 1 / Math.sqrt(r + .12) }; });
  return gen;
}

// ---- drawing helpers (browser) ----
// draw one galaxy sprite with inclination, position angle and slow rotation
export function drawGalaxySprite(ctx, spr, P, x, y, R, now, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(P.pa); ctx.scale(1, P.cosI);
  ctx.rotate(now * P.omega); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'lighter';
  const s = R / .96; ctx.drawImage(spr, -s, -s, 2 * s, 2 * s);
  ctx.restore();
}
export function drawSparkles(ctx, gen, P, x, y, R, now, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(P.pa); ctx.scale(1, P.cosI); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgb(235,240,255)';
  for (const s of gen.sparkles) {
    const th = s.th + now * P.omega * 1.0 * (1 + .6 * s.w), a = (.35 + .65 * (.5 + .5 * Math.sin(now * 1.7 + s.ph))) * alpha;
    ctx.globalAlpha = a; const sx = Math.cos(th) * s.r * R, sy = Math.sin(th) * s.r * R; ctx.fillRect(sx - s.sz / 2, sy - s.sz / 2, s.sz, s.sz);
  }
  ctx.restore();
}

// ---- deep-space backdrop for the drives page: nebula clouds, distant galaxies, extra faint stars (built once per window size) ----
export function buildDeepSpace(W, H) {
  const M = 48, cw = W + M * 2, ch = H + M * 2, cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; cv.M = M; cv.W = W; cv.H = H;
  const g = cv.getContext('2d'), R = rng(31337), N = makeNoise(9001);
  const bg = g.createRadialGradient(cw * .5, ch * .5, 40, cw * .5, ch * .5, Math.max(cw, ch) * .75);
  bg.addColorStop(0, '#0b0d17'); bg.addColorStop(.6, '#07080f'); bg.addColorStop(1, '#040509'); g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
  const lw = Math.ceil(cw / 6), lh = Math.ceil(ch / 6), low = document.createElement('canvas'); low.width = lw; low.height = lh;
  const img = new ImageData(lw, lh);
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
    const u = x / lw * 3.2, v = y / lh * 2.0, n1 = N.fbm(u, v, .3, 5) * .5 + .5, n2 = N.fbm(u * 1.3 + 5, v * 1.3 - 2, 1.1, 4) * .5 + .5;
    const a1 = smooth(.5, .82, n1) * .17, a2 = smooth(.55, .86, n2) * .13, a3 = smooth(.6, .9, n1 * n2 * 1.6) * .09, i = (y * lw + x) * 4;
    img.data[i] = Math.min(255, (90 * a1 + 30 * a2 + 180 * a3) * 255 / 100 * 1.2); img.data[i + 1] = Math.min(255, (60 * a1 + 150 * a2 + 50 * a3) * 255 / 100 * 1.2); img.data[i + 2] = Math.min(255, (190 * a1 + 170 * a2 + 140 * a3) * 255 / 100 * 1.2); img.data[i + 3] = 255;
  }
  low.getContext('2d').putImageData(img, 0, 0);
  g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(low, 0, 0, cw, ch);
  for (let i = 0; i < 70; i++) { // far-away galaxies: tiny tilted glows
    const x = R() * cw, y = R() * ch, s = 2.5 + R() * 6.5, warm = R() < .5, a = .1 + R() * .35;
    g.save(); g.translate(x, y); g.rotate(R() * Math.PI); g.scale(1, .3 + R() * .5);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, s * 2.2); gr.addColorStop(0, warm ? `rgba(255,226,180,${a})` : `rgba(190,210,255,${a})`); gr.addColorStop(.35, warm ? `rgba(255,200,150,${a * .4})` : `rgba(160,185,255,${a * .4})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, s * 2.2, 0, TAU); g.fill(); g.restore();
  }
  for (let i = 0; i < 320; i++) { g.fillStyle = `rgba(200,210,255,${.12 + R() * .4})`; const z = .5 + R() * 1.0; g.fillRect(R() * cw, R() * ch, z, z); }
  g.globalCompositeOperation = 'source-over';
  return cv;
}
