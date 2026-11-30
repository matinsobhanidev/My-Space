// Tiny cooperative scheduler: heavy procedural generation (planet textures, galaxies) runs in small slices
// between frames, so navigation never freezes. job.step() does a little work and returns true when finished.
const q = []; let running = false;
export const isBusy = () => running; // true while textures/galaxies are being generated
export function enqueue(job, first = false) { first ? q.unshift(job) : q.push(job); if (!running) { running = true; setTimeout(tick, 0); } }
function tick() {
  const t0 = performance.now();
  while (q.length && performance.now() - t0 < 7) { if (q[0].step()) q.shift(); }
  if (q.length) setTimeout(tick, 0); else running = false;
}
