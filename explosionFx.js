// Screen-space planetary disintegration bursts. Coordinates and sizes are CSS pixels;
// the renderer switches to the DPR-only transform before drawing these effects.
const MAX_BURSTS = 8;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);

// Two tiny offscreen glow sprites are initialized once and reused for every burst/frame.
let warmCore = null, iceCore = null;
function coreSprite(icy) {
  let sprite = icy ? iceCore : warmCore;
  if (sprite) return sprite;
  const size = 128, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(.18, icy ? 'rgba(137,229,255,.58)' : 'rgba(255,204,116,.58)');
  gradient.addColorStop(1, icy ? 'rgba(80,180,255,0)' : 'rgba(255,103,48,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, size, size);
  sprite = icy ? (iceCore = canvas) : (warmCore = canvas);
  return sprite;
}

export function makeExplosion(active, snapshots, options = {}) {
  if (!Array.isArray(active) || !Array.isArray(snapshots) || !snapshots.length) return 0;
  const quality = clamp(Number.isFinite(options.quality) ? options.quality : 2, 0, 2);
  const gentle = Boolean(options.reducedMotion);
  let created = 0;
  for (const point of snapshots.slice(0, MAX_BURSTS)) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    const r = Number.isFinite(point.r) ? clamp(point.r, 8, 180) : 24;
    const icy = Boolean(point.icy);
    const max = gentle ? .9 : .88; // finite, sub-second burst
    const shardCount = gentle ? 7 : [12, 16, 20][quality];
    const dustCount = gentle ? 12 : [20, 27, 34][quality];
    const rayCount = gentle ? 4 : [6, 8, 10][quality];
    const palette = icy
      ? ['#dffaff', '#9deaff', '#6abbd4', '#f5ffff', '#70d6e5']
      : ['#ffd59b', '#db8550', '#a94f36', '#f8b95d', '#d9c4a0'];
    const shards = Array.from({ length: shardCount }, (_, i) => {
      const angle = (i / shardCount) * Math.PI * 2 + rand(-.16, .16);
      const speed = r * rand(gentle ? .8 : 1.35, gentle ? 1.7 : 3.1);
      const sides = 5 + Math.floor(Math.random() * 4);
      const verts = Array.from({ length: sides }, (_, k) => {
        const a = k / sides * Math.PI * 2;
        const d = rand(.62, 1.15);
        return [Math.cos(a) * d, Math.sin(a) * d];
      });
      return {
        x: Math.cos(angle) * r * rand(.08, .38), y: Math.sin(angle) * r * rand(.08, .38),
        vx: Math.cos(angle) * speed + rand(-r * .24, r * .24),
        vy: Math.sin(angle) * speed + rand(-r * .24, r * .24),
        rot: rand(0, Math.PI * 2), spin: rand(-5.5, 5.5),
        w: r * rand(.12, .31), h: r * rand(.09, .24), verts,
        color: palette[Math.floor(Math.random() * palette.length)], ice: icy
      };
    });
    const dust = Array.from({ length: dustCount }, () => {
      const a = rand(0, Math.PI * 2), speed = r * rand(.8, 4.1);
      return { x: rand(-r * .18, r * .18), y: rand(-r * .18, r * .18),
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        size: rand(gentle ? 1.0 : 1.1, gentle ? 2.2 : 3.2),
        life: 0, max: rand(.85, 2.15), hue: icy ? rand(178, 205) : rand(17, 46), ember: Math.random() < .2 };
    });
    const rays = Array.from({ length: rayCount }, (_, i) => ({
      a: i / rayCount * Math.PI * 2 + rand(-.12, .12),
      length: r * rand(.55, 1.65), width: rand(1.1, Math.max(2, r * .055))
    }));
    active.push({ x: point.x, y: point.y, r, life: 0, max, gentle, icy, shards, dust, rays });
    created++;
  }
  // Bound memory/overdraw if many successful deletes arrive in quick succession.
  if (active.length > MAX_BURSTS) active.splice(0, active.length - MAX_BURSTS);
  return created;
}

export function advanceExplosions(active, dt) {
  if (!Array.isArray(active) || !Number.isFinite(dt) || dt <= 0) return;
  const step = Math.min(dt, .1); // bound motion integration; age still follows elapsed wall-clock time
  for (let i = active.length - 1; i >= 0; i--) {
    const b = active[i];
    if (!b || !Number.isFinite(b.life) || !Number.isFinite(b.max) || b.max <= 0) { active.splice(i, 1); continue; }
    b.life += dt;
    const drag = Math.pow(.994, step * 60);
    for (const p of b.dust || []) {
      p.life += dt; p.x += p.vx * step; p.y += p.vy * step;
      p.vx *= drag; p.vy *= drag;
    }
    for (const s of b.shards || []) {
      s.x += s.vx * step; s.y += s.vy * step;
      s.vx *= Math.pow(.997, step * 60); s.vy = s.vy * Math.pow(.997, step * 60) + step * b.r * .11;
      s.rot += s.spin * step;
    }
    if (b.life >= b.max) active.splice(i, 1);
  }
}

export function drawExplosions(active, ctx) {
  if (!Array.isArray(active) || !ctx) return;
  for (const b of active) {
    const t = clamp(b.life / b.max, 0, 1), fade = (1 - t) ** 1.35;
    const gentle = b.gentle, r = b.r, cx = b.x, cy = b.y;
    // Expanding, soft shockwave and a broken secondary ring.
    const wave = r * (.35 + 4.9 * (1 - Math.exp(-t * 2.8)));
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(${b.icy ? '166,235,255' : '255,205,147'},${fade * (gentle ? .32 : .58)})`;
    ctx.lineWidth = Math.max(1, r * .075 * (1 - t) + .7);
    ctx.beginPath(); ctx.arc(cx, cy, wave, 0, Math.PI * 2); ctx.stroke();
    if (!gentle && t > .12) {
      ctx.strokeStyle = `rgba(255,245,219,${fade * .2})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, wave * .78, .2, 2.1); ctx.stroke();
    }
    // Radial light fissures peel outward from the collapsing surface.
    const rayFade = fade * (1 - clamp(t / .72, 0, 1));
    for (const ray of b.rays) {
      const reach = r * (.2 + (ray.length / r) * Math.min(1, t * 2.7));
      const inner = r * .09;
      ctx.strokeStyle = `rgba(${b.icy ? '197,246,255' : '255,232,183'},${rayFade * (gentle ? .24 : .72)})`;
      ctx.lineWidth = ray.width * (1 - t * .55); ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ray.a) * inner, cy + Math.sin(ray.a) * inner);
      ctx.lineTo(cx + Math.cos(ray.a) * reach, cy + Math.sin(ray.a) * reach); ctx.stroke();
    }
    // A full-opacity core at t=0 makes the first post-delete frame read as an instant burst.
    const core = gentle ? Math.sin(Math.PI * Math.min(1, t * 1.45)) : Math.exp(-t * 7) * (1 - t * .35);
    const coreR = r * (gentle ? .55 : .92) * (1 - Math.min(t, .8) * .58);
    if (core > .015) {
      ctx.globalAlpha = core * (gentle ? .58 : 1);
      ctx.drawImage(coreSprite(b.icy), cx - coreR * 2.1, cy - coreR * 2.1, coreR * 4.2, coreR * 4.2);
      ctx.globalAlpha = 1;
    }
    // Irregular, rotating crust slabs with shaded faces, bright molten/frosted edges.
    for (const s of b.shards) {
      const x = cx + s.x, y = cy + s.y;
      const shardFade = fade * (gentle ? .72 : .96);
      ctx.save(); ctx.translate(x, y); ctx.rotate(s.rot);
      ctx.fillStyle = s.color; ctx.strokeStyle = `rgba(255,250,227,${shardFade * .84})`;
      ctx.lineWidth = Math.max(.7, r * .018);
      ctx.beginPath();
      s.verts.forEach(([vx, vy], i) => { const px = vx * s.w, py = vy * s.h; if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // A lit fracture facet gives the debris a rocky, three-dimensional read.
      ctx.fillStyle = `rgba(255,255,235,${shardFade * .3})`; ctx.beginPath();
      ctx.moveTo(-s.w * .24, -s.h * .16); ctx.lineTo(s.w * .22, -s.h * .38); ctx.lineTo(s.w * .08, s.h * .08); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // Dragged dust cloud plus a few hot/cold embers.
    for (const p of b.dust) {
      const life = p.life / p.max; if (life >= 1) continue;
      const alpha = (1 - life) * fade * (p.ember ? .9 : .55);
      const size = p.size * (p.ember ? 1.7 : 1.0) * (1 - life * .45);
      ctx.fillStyle = `hsla(${p.hue},100%,${p.ember ? 72 : 78}%,${alpha})`;
      ctx.beginPath(); ctx.arc(cx + p.x, cy + p.y, size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
