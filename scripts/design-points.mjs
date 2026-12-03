// Design helper: given a level draft (rooms, guests, solution, clues, allowed point kinds),
// find small sets of listening points that make the solution unique.
// Small pools: exhaustive search. Large pools: randomised greedy pruning.
// Usage: node scripts/design-points.mjs <levelIndex> [tries]
import { levels } from '../src/levels.js';
import { allSolutions, areAdjacent } from '../src/puzzle.js';

const idx = Number(process.argv[2] ?? 0);
const tries = Number(process.argv[3] ?? 30);
const base = levels[idx];
const kinds = base.design?.kinds ?? ['door', 'wall', 'vent'];
const noDoor = new Set(base.design?.noDoor ?? []);

const pool = [];
for (const r of base.rooms) if (kinds.includes('door') && !noDoor.has(r.id)) pool.push({ id: `door-${r.id}`, kind: 'door', rooms: [r.id] });
for (const a of base.rooms) for (const b of base.rooms) {
  if (a.id >= b.id || !areAdjacent(base, a.id, b.id)) continue;
  const kind = a.floor === b.floor ? 'wall' : 'vent';
  if (kinds.includes(kind)) pool.push({ id: `${kind}-${a.id}-${b.id}`, kind, rooms: [a.id, b.id] });
}
const cost = { door: 3, wall: 1, vent: 1 };
const unique = (pts) => allSolutions({ ...base, points: pts }, 2).length === 1;
const score = (pts) => pts.reduce((s, p) => s + cost[p.kind], 0);
const seen = new Map();
if (pool.length <= 12) {
  for (let mask = 1; mask < 1 << pool.length; mask++) {
    const pts = pool.filter((_, i) => mask & (1 << i));
    if (unique(pts)) seen.set(pts.map((p) => p.id).join(' '), score(pts));
  }
} else {
  if (!unique(pool)) { console.log('even the full pool is not unique'); process.exit(1); }
  for (let t = 0; t < tries; t++) {
    let pts = [...pool];
    const order = [...pool].sort(() => Math.random() - 0.5).sort((a, b) => cost[b.kind] - cost[a.kind]);
    for (const p of order) {
      const next = pts.filter((x) => x !== p);
      if (unique(next)) pts = next;
    }
    seen.set(pts.map((p) => p.id).join(' '), score(pts));
  }
}
const res = [...seen].sort((a, b) => a[1] - b[1]);
console.log(`pool ${pool.length}, unique sets found ${res.length}`);
for (const [ids, c] of res.slice(0, 10)) console.log(c, ids);
