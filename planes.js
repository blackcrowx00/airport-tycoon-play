// Where every plane is right now. Only for drawing: the game decides when a plane leaves, and in a rush planes leave close together on purpose.
// So that they never touch: they turn towards the side where the gates have already gone, those from the far stands use a second lane, and one waits a moment where it would still brush another.
import { N } from './numbers.js';
import { DEEP } from './world.js';
import { airline, off } from './place.js';
export const FAR = 2, OUT = 9, LANES_AT = [-18.15, -29.1]; // every second stand is this many tiles farther out, so wing tips are never side by side. OUT: how far out a plane comes into view. The two lanes, in tiles from the gates' wall
const PUSH = 2.4, TURN = 1, SPEED = 3.6, LIFT = 1, CLIMB = 60, MOST = 3; // seconds, tiles, picture points. MOST: nobody waits longer than this
const ease = (k) => k * k * (3 - 2 * k), clamp = (v) => Math.max(0, Math.min(1, v));
// `a`: seconds since it began to leave. x: from its stand, y: from the gates' wall, turn: 0 at the gate, to a quarter turn on the lane.
export function leaving(far, a) {
  const y0 = far ? -FAR : 0, c = Math.max(0, a - PUSH - TURN * 0.7); return { x: -SPEED * c * c, y: y0 + (LANES_AT[far ? 1 : 0] - y0) * ease(clamp(a / PUSH)), turn: ease(clamp((a - PUSH) / TURN)), up: Math.max(0, c - LIFT) ** 2 * CLIMB };
}
// Do two planes touch? Each is a body, a wing and a tail, seen from above: how far toward the tail its middle is, how wide, how long. At the gate the tail points away from the building, on the lane along the hall.
const PARTS = [[0, 1.3, 7.8], [-0.6, 5, 2.4], [3.3, 3.2, 1.6]];
function touch(p, q) {
  if (Math.hypot(p.x - q.x, p.y - q.y) > 9) return false; const boxes = (o) => { const r = (o.turn * Math.PI) / 2, c = Math.cos(r), s = Math.sin(r); return PARTS.map(([k, w, l]) => [o.x + k * s, o.y - k * c, c, s, w / 2, l / 2]); }, B = boxes(q);
  const half = (o, ux, uy) => Math.abs(o[2] * ux + o[3] * uy) * o[4] + Math.abs(o[3] * ux - o[2] * uy) * o[5];
  return boxes(p).some((a) => B.some((b) => [a, b].every(([, , c, s]) => [[c, s], [s, -c]].every(([ux, uy]) => Math.abs((a[0] - b[0]) * ux + (a[1] - b[1]) * uy) < half(a, ux, uy) + half(b, ux, uy)))));
}
export function holds(flights, isFar) { // how long each waits at its stand: as short as it can be, worked out in the order they leave
  const out = new Map(), done = []; for (const f of [...flights].sort((a, b) => a.dep - b.dep || a.g - b.g)) {
    const near = done.filter((q) => q.f.dep + q.wait + 9 > f.dep), at = (o, t) => { const a = t - o.f.dep - o.wait; if (a <= 0) return null; const p = leaving(isFar(o.f.g), a); return p.up > 45 ? null : { ...p, x: p.x + o.f.g }; }, me = { f, wait: 0 };
    for (; me.wait < MOST; me.wait += 0.25) { let ok = true; for (let a = 0.2; a < 6 && ok; a += 0.2) { const p = at(me, f.dep + me.wait + a); if (!p) break; ok = !near.some((q) => { const o = at(q, f.dep + me.wait + a); return o && touch(p, o); }); } if (ok) break; }
    out.set(f, me.wait); done.push(me); } return out;
}
const known = new WeakMap(); function holdOf(d, f, isFar) { let h = known.get(d); if (!h) known.set(d, (h = holds(d.flights, isFar))); return h.get(f) || 0; }
// The plane of the gate at gx. far: does it stand farther out? null: nobody there. here: seconds since it stopped. coming, gone: on its way in or out.
export function planeAt(d, gx, isFar = () => false) {
  const far = isFar(gx), home = { x: gx + 2.5, y: -DEEP - (far ? FAR : 0), turn: 0, up: 0 }; if (!d) return home; const t = d.t, f = d.flights.find((q) => q.g === gx && t < q.dep + 9); if (!f) return null;
  if (t >= f.dep) { const a = t - f.dep - holdOf(d, f, isFar); if (a <= 0) return { ...home, gone: 0 }; const p = leaving(far, a); return { x: home.x + p.x, y: -DEEP + p.y, turn: p.turn, up: p.up, gone: a }; }
  if (!d.flights.some((q) => q.g === gx && q.dep < f.dep)) return { ...home, f, here: 99 }; const come = t - (f.dep - N.planeIn); if (come < 0) return null; if (come < 4) { const k = 1 - (1 - come / 4) ** 2; return { ...home, y: home.y - OUT * (1 - k), coming: k }; } return { ...home, f, here: come - 4 };
}
// Everything beside the gates, from back to front: { id, x, y, up } or { who }, someone of the ground crew. `fly`: [gate, where its plane is, number] for every plane there is. away: the planes on their way, which go behind the ones at their gates. stands: what belongs to each gate.
// `bridges`: false when the floor they hang on is lifted off. `loader`: which kind of person the crew is.
export function stands(S, d, gates, fly, pal, { t = 0, calm = false, bridges = true, loader = 0 } = {}) {
  const away = [], list = gates.map((p, i) => { const home = [], far = i % 2 ? FAR : 0, kind = far ? 'far' : 'near', a = fly.find((q) => q[0] === p)?.[1], shut = off(S, p); let reach = 0;
    if (a) { (a.y < -DEEP - far - 0.01 ? away : home).push({ id: airline(pal, i, S).id(Math.round(a.turn * 3) * 30), x: a.x - 2.5, y: a.y, up: a.up }); reach = shut || a.here === undefined ? 0 : clamp(a.here / 1.4) * (d && a.f ? clamp((a.f.dep - d.t - 0.2) / 1.2) : 1); }
    if (bridges) home.push({ id: 'bridge:' + kind, x: p.x, y: -DEEP }, { id: 'bridge-head:' + kind, x: p.x, y: -DEEP + (1 - ease(reach)) * (far ? 0.9 : 0.1) }); // the end drives up to the plane and back
    if (!d || !a || shut) return home; const y0 = -DEEP - far, crew = (dx, dy, pose, dir, set, step = 0) => home.push({ who: { x: p.x + dx, y: y0 - dy, z: -2.1, type: loader, set: (i + set) % 4, pose, dir, step } });
    if (a.here !== undefined && a.here > 1) { crew(3.05, 5.9, !calm && Math.floor(t * 1.4 + i) % 2 ? 'work' : 'stand', 6, 0); crew(3.75, 6.35, !calm && Math.floor(t * 1.1 + i * 2) % 3 === 0 ? 'work' : 'stand', 5, 1); } else if (a.coming !== undefined) crew(0.5, 1.2, 'wave', 4, 2, calm ? 1 : Math.floor(t * 3) & 1); return home; // two by the hold, or one who waves the plane in
  }); return { away: away.sort((a, b) => a.y - b.y), list };
}
