// The land side: the headland in front of the terminal, with its roads, the car park, the far lot and the shuttle buses. Reads the game, never changes it. Where everything is comes from parking.js, in its own tiles: x below 0, the door at (0, 4.5).
//   landside    what stands still (place.js puts it on the stage). `off` moves it all along x, by the length of the ticket hall
//   traffic     cars, buses and people, for one frame
//   signs       what lies on top and always keeps its size
import { toScreen, axes } from './view.js';
import { PARK as K, N } from './numbers.js';
import { NEAR, FAR, STOP, ROAD_Y, IN_Y, OUT_Y, PATH_Y, KERB_X, PASS_X, SOUTH, GATE_X, GATE_Y, kerbY, slotAt, spaces, stays, stopXY, onLoop, lineHolds, lot, bus, closed, CAR, YARD, PARKED, AWAY, STOPPED, LINE } from './parking.js';
import { way } from './way.js';
import { BAD, INK, begin, measure, notice, pill, cash, ringAt } from './marks.js';

const dice = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
export const EDGE = { north: -12, south: 25, west: -61 }; // where the headland ends. In the west the roads come out of a stone bank
const COAST_Y = 22, PARKC = '#2b5aa0', BUSC = '#8a5a00', GONE = '#5c667d'; // COAST_Y: the road along the sea, by which everyone leaves
const nearWest = (S) => Math.floor(NEAR.x(lot(S).rows - 1) - 2.9), farWest = (S) => Math.floor(FAR.x(bus(S).rows - 1) - 2.9);

// ---------- what stands still ----------
// o: { day: a day is going on, live: the line for the bus is being drawn, pal }
export function landside(put, S, off, o) {
  const u = lot(S), b = bus(S), at = (id, x, y, layer) => put(id, x + off, y, layer), { pal } = o;
  const fill = (id, x0, y0, x1, y1) => { const n = Math.min(x1 - x0, y1 - y0) >= 4 ? 4 : 2; for (let y = y0; y < y1; y += n) for (let x = x0; x < x1; x += n) at(`${id}-${n}`, Math.min(x, x1 - n), Math.min(y, y1 - n)); }; // big patches; the last one of a row overlaps the one before
  const row = (id, a, b2, y, step = 1) => { for (let x = a; x < b2 - 0.01; x += step) at(id, Math.min(x, b2 - step), y); }, col = (id, x, a, b2, step = 1) => { for (let y = a; y < b2 - 0.01; y += step) at(id, x, Math.min(y, b2 - step)); }, edgeX = (a, b2, y) => row('kerb:x', a, b2, y, 2), edgeZ = (x, a, b2) => col('kerb:z', x, a, b2, 2);
  // ---------- the ground: grass on top, and the sea wall and the bank around it ----------
  for (let x = -64; x < 0; x += 4) for (const y of [-12, -8, -4, 0, 4, 8, 12, 16, 20, 21]) at('land', x, y); for (let x = -60; x < -8; x += 8) for (const y of [-8, 0, 8, 15]) at('grass^', x, y); // the second layer hides the seams of the first
  for (const x of [-61, ...Array.from({ length: 15 }, (_, i) => -60 + i * 4)]) at('quay:x', x, EDGE.south); for (const y of [-12, -8, -4, 8, 12, 16, 20, 21]) at('quay:z', 0, y, y < 0 ? 0 : 1); /* beside the planes it lies under the floors */ at('quay-corner', 0, EDGE.south); at('groyne', -1.6, EDGE.south);
  for (const y of [-12, 20, ...(b ? [-8, 6.1] : [])]) at('bank:arch', -63, y); for (const y of b ? [-4, -2, 0, 2, 4, 4.1, 10.1, 12.1, 14.1, 16, 18] : [-8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12, 14, 16, 18]) at('bank:plain', -63, y); at('bank-end', -63, 24);
  at('stairs', 0, 8.6); for (const y of [8.8, 10.8]) at('quay-corner', 0, y); col('rail:z', -0.1, 11, 25, 2); row('rail:x', -61, 0, 24.9, 2); for (let y = EDGE.north; y < 0; y++) at('net-z^', -0.1, y); for (let x = EDGE.west; x < 0; x++) at('net-x^', x, EDGE.north + 0.1);
  // ---------- the roads: in along the top, down past the door, and away along the sea ----------
  fill('tar', -62, -11, -1, -9); fill('tar', -4, -11, -1, 23); fill('tar', -62, COAST_Y - 1, -1, COAST_Y + 1); at('corner-tar:3', -6, COAST_Y - 3); at('corner-tar:1', -6, -9);
  edgeX(-61, -1, -11); edgeX(-61, u ? (u.gates > 1 ? -9 : -9) : -6, -9); edgeX(-61, -6, COAST_Y - 1); edgeX(-61, -1, COAST_Y + 1); edgeZ(-1, -11, COAST_Y + 1); for (let x = -58; x < -5; x += 6) at('arrow:x+', x, ROAD_Y - 0.5); for (let x = -56; x < -6; x += 8) at('arrow:x-', x, COAST_Y - 0.5); for (const y of [-5, 7.5, 17]) at('arrow:z+', PASS_X - 0.5, y);
  for (let y = -4; y < 24; y++) at('slab', -1, y); for (const x of [-4, -3, -2]) at('zebra', x, PATH_Y - 0.5); const places = u ? u.kerb : K.least.kerb; for (let i = 0; i < places; i++) at('drop-spot', KERB_X - 0.62, kerbY(i) - 1);
  if (S.pend.tickets && (u || b)) { at('site:planks', -2, -3.4); at('site:ladder', -2, -5.6); } // for the ticket hall, which stands here in the morning
  // ---------- the car park ----------
  if (u) {
    const x0 = nearWest(S), shut = closed(u), g0 = GATE_X[0] - 1, g1 = u.gates > 1 ? -5 : -7; fill('tar', x0, -7, -5, 11); fill('tar', g0, -9, g1, -7); fill('tar', -6, 9, -4, 11);
    edgeX(x0, g0, -7); if (g1 < -5) edgeX(g1, -5, -7); edgeZ(g0, -9, -7); edgeZ(g1, -9, -7); edgeZ(x0, -7, 1.7); edgeZ(x0, 2.7, 11); edgeX(x0, -5, 11); edgeZ(-5, -7, 1.7); edgeZ(-5, 2.7, 9);
    for (let i = 0, to = -4; i <= u.rows; i++) { const x = i < u.rows ? NEAR.x(i) : x0 - 1; row('slab', i < u.rows ? x + 0.95 : x0, to, PATH_Y - 0.5); if (i < u.rows) { at('zebra', x - 1, PATH_Y - 0.5); at('zebra', x, PATH_Y - 0.5); } to = x - 0.95; }
    for (let i = 0; i < u.rows; i++) { const x = NEAR.x(i), q = u.quick && !i; for (const s of [0.8, -2.7]) for (let j = 0; j < 10; j++) { at('bay-line:' + (q ? 'quick' : 'x'), x + s, NEAR.y(j) - 0.62); if (j % 5 === 4) at('bay-line:' + (q ? 'quick' : 'x'), x + s, NEAR.y(j) + 0.62); } if (q) { at('quick-mark', x - 1, -2.6); at('quick-mark', x - 1, 5.2); at('stop-sign:quick', x + 1.2, 1.15); at('stop-sign:quick', x - 2.2, 1.15); } else { at('arrow:z+', x - 0.5, -2.2); at('arrow:z+', x - 0.5, 5.6); } }
    at('arrow:x+', -6.6, OUT_Y - 0.5); for (let i = 0; i < u.gates; i++) { at('pay-booth', GATE_X[i] + 0.62, GATE_Y - 0.5); if (shut) at('shut-board', GATE_X[i] - 1, GATE_Y + 1.1); } if (shut) for (let i = 0; i < u.rows; i++) at('shut-board', NEAR.x(i) - 1, IN_Y + 0.2); at('stop-sign:park', -10.2, -9);
    for (let i = 0; i < u.rows; i++) for (const y of [0.6, 3]) at('lamp^', NEAR.x(i) - 3.2, y); if (!(b && u.rows > 3)) for (const y of [-5.6, -2.6, 0.2, 4.2, 7.2, 10]) at('hedge:z', x0 - 1.7, y - 0.6);
    if (u.rows < K.most.rows && !o.day) next(at, x0 - 5.4, -6.6, x0 - 0.3, 10.6);
  } else { row('slab', -15, -4, PATH_Y - 0.5); for (let x = -18; x < -15; x++) for (const y of [0.7, 1.7, 2.7]) at('slab', x, y); at('island^', -18, 0.7); for (const y of [-0.7, 4]) at('bench^', -17, y); for (const y of [0.4, 3.6]) { at('flowers:' + (y > 1 ? 'a' : 'b') + '^', -8.6, y); at('flowers:a^', -12.5, y); } for (const x of [-9.4, -14]) { at('bench^', x, 0.9); at('lamp^', x + 1.2, 3.1); } }
  for (const y of [u ? -6.6 : -7.6, -5.2, -3, -0.4, 2.9, 4.9, 7]) at('hedge:z', -5.5, u ? Math.min(y, 6.9) : y); if (!u) at('hedge:z', -5.5, 9); for (const y of [-1.6, 7.6]) at('lamp^', -0.9, y);
  // ---------- the far lot, its buses and their stops ----------
  if (b) {
    const x0 = farWest(S), shut = closed(b); fill('grit', x0, -7, -34, 9); fill('tar', -62, -7, x0, -5); fill('tar', -62, 7, x0, 9); fill('grit', STOP.x - 1, 9, -33, 11); fill('tar', -43, 12, -3, 16);
    edgeX(-61, -34, -7); edgeX(-61, x0, -5); edgeX(-61, x0, 7); edgeX(-61, STOP.x - 1, 9); edgeZ(-34, -7, 9); edgeZ(x0, -5, 7); edgeX(-34, -33, 9); edgeZ(-43, 12, 16); edgeX(-43, -6, 16); edgeX(-33, -4, 12); at('corner-tar:1', -6, 16);
    for (let i = 0; i < b.rows; i++) { for (const s of [0.8, -2.7]) for (let j = 0; j < 10; j++) at('bay-line:x', FAR.x(i) + s, FAR.y(j) - 0.62); at('arrow:z+', FAR.x(i) - 0.5, 1); } at('arrow:x+', x0 - 2, -6.5); at('arrow:x-', x0 - 2, 7.6);
    for (let x = -27; x < -7; x += 4) at('median', x, 13.1); for (let x = -39.6; x < -28; x += 3) at('bay-line:x', x, 13.6); /* a painted line beside the stop, where the buses stand a little further out */ for (const [x, y, s] of [[-28, 12.2, '+'], [-16, 12.2, '+'], [-28, 14, '-'], [-16, 14, '-']]) at('arrow:x' + s, x, y); row('slab', PAVED, STOP.x + STOP.w + 1, 11); row('slab', -7, -4, 11); at('stop-sign:bus', STOP.x + STOP.w + 0.6, 11.1); at('stop-sign:bus', -7.6, 10.9); at('shelter^', -44.4, 9.4); at('lamp^', -41.4, 10.1); at('lamp^', -33.4, 9.6); at('stop-sign:park', -61 + 1.2, -4.9);
    for (let x = -27; x < -9; x += 9) at('lamp^', x, 16.1); if (shut) { at('shut-board', x0 - 2.4, -6.5); for (const x of [-40, -37]) at('shut-board', x, 10.2); } if (b.rows < K.most.frows && !o.day) next(at, x0 - 5.4, -4.8, x0 - 0.3, 6.8);
    stop(at, b, o, pal);
  }
  for (let i = 0; i < 40; i++) { const x = -60 + dice(i, 81) * 58, y = -10 + dice(i, 82) * 32, tar = (y > -10.9 && y < -9.4) || (y > 20.8 && y < 22) || (x > -4 && x < -2.6) || (u && x > nearWest(S) && x < -6 && y > -6 && y < 9 && Math.abs(y - PATH_Y + 1) > 1.8) || (b && x > -42 && x < -7 && y > 12 && y < 14.6); if (tar) at('wear:' + 'abc'[i % 3], x, y); }
  green(at, S);
}
function next(at, x0, y0, x1, y1) { for (let x = x0 + 0.3; x < x1 - 0.8; x += 1.5) for (const y of [y0, y1]) at('dash:x', x, y); for (let y = y0 + 0.3; y < y1 - 0.8; y += 1.5) for (const x of [x0, x1]) at('dash:z', x, y); for (const x of [x0, x1]) for (const y of [y0, y1]) at('peg', x, y); } // where one more row would go
function stop(at, b, o, pal) { // the six spaces in front of the stop, and the line across them, with ropes like the lines in the hall
  const rope = [STOP.front, ...(b.line || [])], taken = new Set(rope.filter((t) => t < STOP.w * 2).map((t) => t % STOP.w)), dirOf = (dx, dy) => (dx > 0 ? 'x+' : dx < 0 ? 'x-' : dy > 0 ? 'z+' : 'z-');
  for (let i = 0; i <= STOP.w; i++) at('bay-line:z', STOP.x + i, 9); for (const c of taken) for (const y of [9, 10]) at('slab', STOP.x + c, y); if (o.live) for (let t = 0; t < STOP.w * STOP.h; t++) if (!rope.includes(t)) at('line-free', ...stopXY(t));
  rope.forEach((t, i) => {
    const [x, y] = stopXY(t), tail = rope.length - 1, near = [rope[i - 1], rope[i + 1]], [u, v] = i ? stopXY(rope[i - 1]) : [x, y + 1]; at(o.live ? 'line-live' : 'carpet~' + pal.lineRugs.bus, x, y); at('arrow:' + dirOf(u - x, v - y), x, y); if (!tail) return; const way2 = i === tail ? dirOf(x - u, y - v) : '', inside = (a, c) => a >= STOP.x && a < STOP.x + STOP.w && c >= STOP.y && c < STOP.y + STOP.h, id = (a, c) => (c - STOP.y) * STOP.w + a - STOP.x;
    for (const [n, a, c, r, x0, y0, x1, y1] of [['z-', x, y - 1, 'rope-x', x, y, x + 1, y], ['z+', x, y + 1, 'rope-x', x, y + 1, x + 1, y + 1], ['x-', x - 1, y, 'rope-z', x, y, x, y + 1], ['x+', x + 1, y, 'rope-z', x + 1, y, x + 1, y + 1]]) { if (n === way2 || (!i && n === 'z+') || (inside(a, c) && near.includes(id(a, c)))) continue; at(`${r}~${pal.lines.bus}`, x0, y0); for (const q of [[x0, y0], [x1, y1]]) at('post:' + (o.live ? 'live' : 'gold'), ...q); }
  });
}
// ---------- what grows and stands on the rest of the headland ----------
const KINDS = ['pine-a', 'oak-a', 'pine-b', 'oak-b', 'lime'];
function green(at, S) {
  const u = lot(S), b = bus(S), x0 = u ? nearWest(S) - (u.rows < K.most.rows ? 5.8 : 0) : -4.5, x1 = b ? farWest(S) - (b.rows < K.most.frows ? 5.8 : 0) : 1; // room for the next row stays free
  const busy = [[-62, -11.6, 0, -8.6], [-62, 20.4, 0, 25], [-7, -12, 0, 25], ...(u ? [[x0 - 1, -8, -4, 12]] : [[-19.5, -1.5, -4, 6]]), ...(b ? [[x1 - 1, -8, -33, 12], [-62, -7.6, -33, -4.6], [-62, 6.4, -33, 9.6], [PAVED - 0.5, 8.6, -2, 16.6]] : []), [-12.5, 16.8, -6, 21]], free = (x, y, m = 0.6) => !busy.some(([a, c, d, e]) => x > a - m && x < d + m && y > c - m && y < e + m);
  const hides = (x, y) => [1, 2, 3].some((d) => !free(x - d, y - d, -0.4) && y - d > -8) || [1, 2, 3].some((d) => !free(x - d, y - d / 4, -0.4) && y > -8); // a tree here would stand in front of a road or a space, in one of the two cameras
  for (let i = 0; i < 20; i++) for (let j = 0; j < 10; j++) { const x = -60 + i * 3 + dice(i, j) * 2, y = -7.6 + j * 2.9 + dice(j, i + 40) * 1.6; if (!free(x + 0.5, y + 0.5) || y > 15.2) continue; const n = dice(i + 7, j * 3); if (n < 0.62 && !hides(x + 0.5, y + 0.5)) at(`tree:${KINDS[Math.floor(dice(j, i) * 5)]}^`, x, y); else if (n > 0.8 && free(x + 1, y + 0.5, 1)) at('hedge:x', x, y - 0.5); }
  for (let i = 0; i < 26; i++) { const x = -59 + dice(i, 71) * 50, y = -7 + dice(i, 72) * 26; if (free(x + 1.5, y + 1.5, 1.1)) at('meadow:' + 'abc'[i % 3], x, y); }
  for (let x = -58, i = 0; x < -14; x += 5.5, i++) if (free(x + 2.5, 18.4, 0.4)) at('dune:' + 'ab'[i & 1], x + dice(i) * 0.6, 17.4 + dice(i, 3) * 0.5); at('island^', -10.6, 17.3); // sand between the bus road and the sea road, and the flag
  for (let x = -60; x < 0; x++) at('slab', x, 23.9); for (let x = -58, i = 0; x < -3; x += 4, i++) { at(i % 2 ? 'lamp^' : 'bench^', x, 22.95); if (i % 3 === 1) at('flowers:' + 'ab'[i & 1] + '^', x + 1.4, 22.95); }
}

// ---------- the people at the stop ----------
// The rules put everyone past the end of the line on the same few spots. Here each has a place of their own: two loose rows on the pavement, from the end of the line away from the bus. Only for the eye: who is next, and how fast, is up to the rules.
export const CROWD = 40, BACK = 0.3, OUT = 0.15; const PAVED = STOP.x - 10.5; // CROWD: more than this are not drawn, a sign says how many. BACK: people in line stand this far back in their tile, and OUT: the bus stops this far from the kerb, so that it hides fewer of them
export function crowd(rope) {
  const w = STOP.w, end = stopXY(rope.at(-1))[0], x = Math.min(end + 1, ...rope.filter((t) => t >= w * (STOP.h - 1)).map((t) => STOP.x + (t % w))); // the last row of the floor is pavement, and the line may lie on it
  return Array.from({ length: CROWD }, (_, i) => { const n = i >> 1, back = i & 1; return [x - 0.35 - n * 0.5 - (back ? 0.2 : 0) + (dice(n, back + 5) - 0.5) * 0.1, STOP.y + STOP.h - (back ? 0.31 : 0.73) + (dice(n, back + 9) - 0.5) * 0.08]; });
}
const stood = new WeakMap(); let queue = { rope: '', spots: [] }; // where each of them is drawn, and which way they look
function waits(p, n, cap, spots, x, y, at) { // the person as drawn: like the one in the rules, but in this place. `at`: the moment. Looked at twice, it is the same picture
  const goal = n < cap ? [x, y - BACK] : spots[n - cap]; let q = stood.get(p); if (!goal) { stood.set(p, { away: true }); return null; } if (!q || q.away) { const there = !!q || p.wait > 0.5; /* whoever has been waiting for a while already stands there */ stood.set(p, (q = { x: there ? goal[0] : x, y: there ? goal[1] : y, at, who: Object.create(p, { moving: { value: !there, writable: true }, hx: { value: p.hx, writable: true }, hy: { value: p.hy, writable: true } }) })); }
  if (at !== q.at) { const dx = goal[0] - q.x, dy = (n >= cap && Math.abs(dx) > 1.2 ? STOP.y + STOP.h - 0.06 : goal[1]) - q.y, /* a long way to the end: along the kerb, not through the others */ m = Math.hypot(dx, dy), by = Math.max(0, at - q.at) * K.linePace * 1.25, k = m <= by ? 1 : by / m; q.at = at; q.x += dx * k; q.y += dy * k; q.who.moving = m > 0.02; if (m > 0.02) { q.who.hx = dx / m; q.who.hy = dy / m; } else if (n >= cap) { q.who.hx = p.look % 3 ? 1 : 0; q.who.hy = p.look % 3 ? 0 : 1; } } // most look along the line, some at the road
  return q;
}
const ease = (v, a, b) => { const k = Math.max(0, Math.min(1, (a - v) / (a - b))); return k * k * (3 - 2 * k); };
const lane = (s) => { // the way of the buses. At the stop they stand OUT from the kerb, and the bend west of it is a little wider than in the rules, or a bus would swing over the people
  const [x, y] = onLoop(s), bend = ease(x, -37, -41); return [x - 0.5 * ease(x, -39.5, -41.6), y + 0.55 * bend + OUT * Math.max(0, Math.min(1, (13.6 - y) / 0.9)) * ease(x, -28.8, -32.8) * (1 - bend)];
};
const busAt = (s) => { const [a, b] = lane(s + 1), [c, d] = lane(s - 1), n = Math.hypot(a - c, b - d); return [(a + c) / 2, (b + d) / 2, (a - c) / n, (b - d) / n]; }; // both axles on the road

// ---------- what moves ----------
// How each car and bus points: its tail follows where it goes, so it swings through a bend. Backing out of a space, it keeps its nose where it was.
const seen = new WeakMap();
function nose(q, x, y, hx, hy, still, L, at) { // `at`: the moment. Looked at twice, it is the same picture
  let r = seen.get(q); const set = () => { r.u = hx; r.v = hy; r.back = 0; }; if (!r) { seen.set(q, (r = { x, y })); set(); } else if (r.at === at) return [r.u, r.v]; r.at = at; const dx = x - r.x, dy = y - r.y, m = Math.hypot(dx, dy); r.x = x; r.y = y;
  if (m > 1.6) set(); else if (still || m < 1e-4) { if (still || r.back < 0.1) { r.u += (hx - r.u) * 0.2; r.v += (hy - r.v) * 0.2; } } else if ((dx * r.u + dy * r.v) / m < -0.3 && r.back < 3) r.back += m; else { const q = Math.min(1, m * 1.3); r.back = 0; r.u += dx / L + (dx / m - r.u) * q; r.v += dy / L + (dy / m - r.v) * q; }
  const n = Math.hypot(r.u, r.v) || 1; r.u /= n; r.v /= n; return [r.u, r.v];
}
const turn = (u, v, n) => Math.round((Math.atan2(u, v) / Math.PI / 2) * n + n) % n; // 0 along y, a quarter of n along x
export function car(x, y, u, v, look, pal, taxi, still) { const n = turn(u, v, 16), at = { x: x - 1, y: y - 1, still }, out = [{ id: `car:${n}~${taxi ? '#e8b01c' : pal.cars[look % pal.cars.length]}`, ...at, shade: true }]; if (taxi) out.push({ id: 'taxi-lamp:' + (n & 7), ...at }); else if (look % 6 === 1) out.push({ id: 'roof-bags:' + (n & 7), ...at }); return out; }
const DROP = way([[-64, ROAD_Y], [PASS_X, ROAD_Y, 1.7], [PASS_X, 0, 1.4], [KERB_X, kerbY(0) - 0.2, 1.2], [KERB_X, kerbY(1) + 1, 1.2], [PASS_X, kerbY(2) + 1.6, 1.4], [PASS_X, COAST_Y, 1.8], [-64, COAST_Y]], [KERB_X, kerbY(1)], 4.4, 7, 3), LEAVE = way([[PASS_X, SOUTH - 0.8], [PASS_X, COAST_Y, 1.8], [-64, COAST_Y]], null, 0, K.road, 5), GAP = 9, coming = new Map(), left = { o: null, was: new Map(), on: [] }, gone = (x) => Math.max(0, Math.min(1, (x - EDGE.west + 2.2) / 1.6)); // `gone`: into the dark of the tunnel
// Cars for the look of it, while there is no car park to drive to: in, a stop at the door, and away.
export function passing(t, off, busy, pal, calm) {
  const out = [], show = (k, i) => { const [x, y] = DROP.spot(i), [a, c] = DROP.spot(i - 4), [d, e] = DROP.spot(i + 4); for (const q of car(x + off, y, d - a, e - c, Math.floor(dice(k, 3) * 97), pal, k % 3 === 0)) out.push({ ...q, alpha: gone(x) }); };
  if (calm) { show(0, DROP.halt); return out; } const k1 = Math.floor(t / GAP); // before the doors open only a few come. Who is on the road already drives on
  for (let k = k1 - Math.ceil(DROP.total / GAP) - 1; k <= k1; k++) { if (!coming.has(k)) coming.set(k, busy || ((k % 4) + 4) % 4 === 0); const a = t - k * GAP - dice(k) * 1.6; if (coming.get(k) && a > 0 && a < DROP.total) show(((k % 997) + 997) % 997, DROP.along(a)); } for (const k of coming.keys()) if (k < k1 - 20 || k > k1) coming.delete(k); return out;
}
// o: the outside of the day, or null in the evening. `person(p, x, y)`: someone out here, as the hall draws them.
export function traffic(S, o, off, s, pal, person) {
  const things = [], people = [], u = lot(S), b = bus(S), k = s.alpha ?? 1, add = (x, y, a, c, look, taxi, alpha, still) => { for (const q of car(x + off, y, a, c, look, pal, taxi, still)) things.push(alpha < 1 ? { ...q, alpha } : q); };
  if (u) for (let i = 0; i < u.gates; i++) { const c = o?.lanes[i]?.now, up = !!c && !closed(u) && (!c.path?.length && c.timer < 0.35); things.push({ id: 'pay-arm:' + (up || (o && leaving(o, i)) ? 'up' : 'down'), x: GATE_X[i] - 0.85 + off, y: GATE_Y + 1.15, shade: true }); }
  if (!o) { for (const far of [false, true]) for (const [n] of stays(S, far)) { const q = slotAt(far, n); add(q.x, q.y, q.hx, q.hy, n * 7 + 3); } return { things, people }; } // the evening: the cars that stay the night
  for (const c of o.cars) { if (c.st === YARD) continue; const x = c.px + (c.x - c.px) * k, y = c.py + (c.y - c.py) * k, [a, e] = nose(c, x, y, c.hx, c.hy, c.st === PARKED || c.st === STOPPED, 0.95, o.t + k * N.tick); add(x, y, a, e, c.look, c.to === 'kerb' && c.look % 4 === 0, x < EDGE.west ? gone(x) : 1, c.st === PARKED); }
  // Who has left the kerb road drives on along the sea. The rules have forgotten them by then
  if (left.o !== o) { left.o = o; left.was = new Map(); left.on = []; } const now = new Map(); for (const c of o.cars) if (c.st === AWAY && c.x > PASS_X - 1.2 && c.y > SOUTH - 3) now.set(c.id, c); for (const [id, c] of left.was) if (!now.has(id) && left.on.length < 12) left.on.push({ c, t: o.t }); left.was = now; left.on = left.on.filter((q) => { const t = o.t - q.t + (k - 1) * N.tick; if (t < 0 || t > LEAVE.total) return false; const i = LEAVE.along(t + 0.09), [x, y] = LEAVE.spot(i), [a, c] = LEAVE.spot(i - 4), [d, e] = LEAVE.spot(i + 4); add(x, y, d - a || -1, e - c, q.c.look, q.c.to === 'kerb' && q.c.look % 4 === 0, gone(x)); return true; });
  for (const q of o.buses) {
    const [x, y, a, c] = busAt(q.ps + (q.s - q.ps) * k), n = turn(a, c, 8), f = [Math.sin(n * Math.PI / 4), Math.cos(n * Math.PI / 4)], side = f[1] * axes.x[1] - f[0] * axes.y[1] > 0 ? 1 : -1, r = [f[1] * side, -f[0] * side]; things.push({ id: 'bus:' + n, x: x - 2 + off, y: y - 2, shade: true });
    q.on.forEach((id, i) => { if (i > 9) return; const w = 1.03 - Math.floor(i / 2) * 0.62 + (i % 2 ? -0.14 : 0.14), l = 0.4; things.push({ id: 'rider:' + ((id * 7 + 3) % 6), x: x + f[0] * w + r[0] * l + off, y: y + f[1] * w + r[1] * l, up: s.up, on: [x - 0.48 + off, y - 0.48] }); }); // heads at the windows on this side
  }
  const key = o.rope.join(); if (key !== queue.rope) queue = { rope: key, spots: crowd(o.rope) }; const place = new Map(o.q.map((p, i) => [p, i])), cap = o.rope.length * 2;
  for (const p of [...o.people, ...o.home]) { if (p.car === undefined || (p.st !== undefined && (p.st < CAR + 1 || p.st > 4))) continue; const x = p.px + (p.x - p.px) * k, y = p.py + (p.y - p.py) * k; if (p.st === LINE && place.has(p)) { const q = waits(p, place.get(p), cap, queue.spots, x, y, o.t + k * N.tick); if (q) people.push(person(q.who, q.x + off, q.y)); } else { if (stood.has(p)) stood.delete(p); people.push(person(p, x + off, y)); } }
  return { things, people };
}
const leaving = (o, i) => o.cars.some((c) => c.st > 2 && c.st !== PARKED && c.st !== AWAY && Math.abs(c.x - GATE_X[i] + 0.4) < 1.1 && c.y > GATE_Y && c.y < GATE_Y + 2.7); // the arm stays up until the car is through

// ---------- signs ----------
export function signs(ctx, v, S, o, off, s, W, H, dpr) { // signs never cover each other
  begin(ctx, dpr); const u = lot(S), b = bus(S), put = [], top = s.top || 0, sign = (x, y, z, text, w, draw) => { let [a, c] = toScreen(v, x + off, y, z); if (a < -30 || a > W + 30 || c < top - 10 || c > H + 30) return null; a = Math.max(w / 2 + 3, Math.min(W - w / 2 - 3, a)); c = Math.max(top + 26, Math.min(H - 2, c)); for (let i = 0; i < 6; i++) for (const q of put) if (Math.abs(q.a - a) < (q.w + w) / 2 + 3 && Math.abs(q.c - c) < 31) c = q.c + 31; put.push({ a, c, w }); draw(text, a, c); return [a, c - 12, w]; };
  for (const w of s.outWarn || []) if (w.ref !== 'parking') { const l = Math.ceil(measure(w.text)) + 44; w.at = sign(w.x, w.y, 34, w.text, l, (t, a, c) => notice(t, w.level < 2, l, a, c - 12)); }
  const free = (far, list, map) => list.reduce((n, k) => n + !(map ? map[k] : (far ? b : u).over.some((q) => q[0] === k)), 0), plate = (x, y, text, color) => sign(x, y, 0, text, Math.ceil(measure(text)) + 20, (t, a, c) => pill(t, a, c, color));
  if (u) { const n = free(false, spaces(S, false), o?.near); plate(NEAR.x((u.rows - 1) / 2), OUT_Y + 1.6, closed(u) ? 'Car park closed' : n ? `Car park: ${n} free` : 'Car park: full', closed(u) ? GONE : n ? PARKC : BAD); }
  if (b) { const n = free(true, spaces(S, true), o?.far); plate(FAR.x((b.rows - 1) / 2) - 1, -7.2, closed(b) ? 'Far lot closed' : n ? `Far lot: ${n} free` : 'Far lot: full', closed(b) ? GONE : n ? BUSC : BAD); if (o && o.q.length) { const t = `${o.q.length} in line, holds ${lineHolds(S)}`; sign(-37, 9.4, 30, t, Math.ceil(measure(t)) + 20, (q, a, c) => pill(q, a, c, '#fff6de', INK)); const more = o.q.length - lineHolds(S) - CROWD; if (more > 0) { const [x, y] = crowd(o.rope).at(-1), l = `+${more} more`; sign(x, y, 34, l, Math.ceil(measure(l)) + 20, (q, a, c) => pill(q, a, c, '#fff6de', INK)); } } }
  if (s.lineKey === 'shuttle') { const [x, y] = stopXY(b.line?.at(-1) ?? STOP.front); ringAt(...toScreen(v, x + 0.5 + off, y + 0.5), 17 + (s.calm ? 3 : Math.sin(s.t * 4) * 4)); }
  for (const f of s.outFloats || []) { const [a, c] = toScreen(v, f.x + off, f.y, 26), y = c - f.age * 16; ctx.globalAlpha = Math.max(0, Math.min(1, (1.6 - f.age) * 2)); if (f.k === 'cash') cash(`+$${f.n}`, a, y); else pill(f.k === 'full' ? 'No space' : 'Too late', a, y, BAD); ctx.globalAlpha = 1; }
}
// The parts of the map worth going to, for fit() in view.js.
export const AREAS = { all: (S) => (bus(S) ? { x0: FAR.x(bus(S).rows - 1) - 4, x1: 0, y0: -11, y1: 15.5 } : { x0: NEAR.x(3) - 3, x1: 0, y0: -11, y1: 13 }), parking: (S) => ({ x0: NEAR.x((lot(S)?.rows || 1) - 1) - 3.2, x1: 0, y0: -11, y1: 11 }), kerb: () => ({ x0: -11, x1: 1, y0: -10, y1: 12 }), shuttle: (S) => ({ x0: FAR.x((bus(S)?.rows || 1) - 1) - 3, x1: -31, y0: -7, y1: 15.5 }), stop: () => ({ x0: -40.5, x1: -33.6, y0: 8.6, y1: 12.5 }), gates: () => ({ x0: -22, x1: -1, y0: -11.5, y1: 0 }) };
