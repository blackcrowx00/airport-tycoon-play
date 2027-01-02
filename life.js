// Life outside: the tugs. (Planes: planes.js. Cars: parking-view.js.) Only for the eye. Nothing here reads or changes the rules, and with `calm` nothing moves.
// The sea is still, by the owner's wish: boats, gulls and the light on the water are part of the ground (place.js), so they cost nothing while you play.
import { N } from './numbers.js';
import { BAYS } from './place.js';
import { holds } from './planes.js';
import { way } from './way.js';
import { ahead } from './tower.js';
const STEP = 0.12;
const turnOf = (w, k) => { const [x, y] = w.spot(k - 3), [u, v] = w.spot(k + 3); return Math.round(Math.atan2(u - x, v - y) / (Math.PI / 8)) & 15; }; // of sixteen: 0 along y, 4 along x

// ---------- tugs: each brings its bags to a plane that has just come in, waits behind it, and drives back to its own place ----------
// They never cross behind a plane that is about to move: every trip is looked through before it starts, against the day's flights and the other tugs.
const EAST = -22.55, WEST = -23.45, trips = new Map(), CARTS = [0, 1.5 / STEP, 2.85 / STEP], STAY = 5, rows = new WeakMap();
function trip(bay, gx, far) {
  const id = `${bay} ${gx} ${far}`; let w = trips.get(id); if (w) return w; const y = BAYS[bay] + 0.6, [a, b, low] = [gx + 1.4, gx + 3.9, far ? -16.6 : -14.6], r = (y - WEST) / 2;
  trips.set(id, (w = way([[-2, y], [0.6, y, 1.2], [3.4, EAST, 1.6], [a, EAST, 0.9], [a, low, 1.1], [b, low, 1.1], [b, WEST, 0.9], [-5.2 - r, WEST, r], [-5.2 - r, y, r], [-2, y]], [a + 1.7, low], STAY, 5, 2.4))); return w;
}
const train = (w, t) => { const k = w.along(t); return CARTS.map((c) => { const i = k - c; return i >= 0 ? [...w.spot(i), turnOf(w, Math.max(3, i))] : [w.spot(0)[0] + i * STEP, w.spot(0)[1], 4]; }); };
const parked = (bay) => CARTS.map((c) => [-2 - c * STEP, BAYS[bay] + 0.6, 4]);
export function tugs(d, t, gates, calm) { // d: the day, or null. gates: { x, far } in order. Returns [x, y, turn, cart?] and beside which gate it is, if any
  const now = BAYS.map((_, i) => parked(i)); if (d && !calm) {
    let q = rows.get(d); const sky = d.air ? [d.air.n, d.air.rule, ...d.air.first].join() : ''; if (!q || t < q.t - 0.5 || t > q.t + 3 || q.sky !== sky) { const all = times(d), wait = holds(all, (gx) => !!gates.find((p) => p.x === gx)?.far); rows.set(d, (q = { t, next: t, sky, all, on: q && q.sky !== sky ? q.on : [null, null, null], done: q?.done || new Set(), busy: gates.flatMap((p) => all.filter((f) => f.g === p.x).flatMap((f) => [[p, f.dep - 0.6, f.dep + (wait.get(f) || 0) + 3.4, true], ...(f.at > 0 ? [[p, f.at - 0.6, f.at + 4.2, false]] : [])])) })); } q.t = t;
    q.on.forEach((o, i) => { if (o && t - o.t0 > o.w.total) q.on[i] = null; }); if (t >= q.next) { q.next = t + 0.8; const i = q.on.findIndex((o) => !o); if (i >= 0) plan(d, q, gates, i, t); } q.on.forEach((o, i) => { if (o) now[i] = train(o.w, t - o.t0); });
  }
  return now.flatMap((l) => l.map(([x, y, n], i) => ({ id: i ? 'cart:' + (n & 7) : 'tug:' + n, x: x - 1, y: y - 1, at: y < -21.9 || x < 7 ? -1 : gates.filter((p) => p.x + 4.6 < x).length })).reverse());
}
// When each plane comes to its gate and leaves it. With a control tower that is as things stand now, and it is asked again whenever the order changes.
const times = (d) => { if (d.air) return ahead(d.flights, d.air, d.t).map((f) => ({ i: f.i, g: f.g, at: f.land ?? 999, dep: f.off ?? 999 })); const seen = new Set(); return d.flights.map((f) => { const first = !seen.has(f.g); seen.add(f.g); return { i: f.i, g: f.g, at: first ? -99 : f.dep - N.planeIn, dep: f.dep }; }); };
function plan(d, q, gates, i, t) {
  const seen = new Set(); for (const f of q.all) { if (f.dep < t + 9 || seen.has(f.g)) continue; seen.add(f.g); const p = gates.find((o) => o.x === f.g); if (!p || q.done.has(f.i)) continue; const w = trip(i, p.x, p.far), here = f.at > 0 ? f.at + 4.5 : -99, at = t + w.there; if (at < here || at + STAY > f.dep - 1) continue;
    let ok = true; for (let a = 0; a < w.total && ok; a += 0.3) { const all = train(w, a), [x0, x1] = [Math.min(all[0][0], all[2][0]) - 0.8, Math.max(all[0][0], all[2][0]) + 0.8]; for (const [g, from, to, out] of q.busy) if (t + a > from && t + a < to && x1 > g.x + (out ? -3.4 : -1.2) && x0 < g.x + 4.4 && Math.min(all[0][1], all[2][1]) < (g.far ? -14.6 : -12.6)) { ok = false; break; } if (ok) for (const o of q.on) if (o && t + a - o.t0 < o.w.total) for (const [x, y] of train(o.w, t + a - o.t0)) if (all.some(([u, v]) => Math.abs(u - x) < 1.15 && Math.abs(v - y) < 0.85)) ok = false; }
    if (ok) { q.on[i] = { w, t0: t }; q.done.add(f.i); return; } }
}
