// The terminal as a grid: what stands where, what is allowed, and shared route maps. No DOM, no drawing.
// The security room is x 0 to 7, y 0 to 7. The hall starts at x 8, and its rows are y 0 and up.
// Gate rooms lie behind the runway wall: rows y -1 (next to the hall) to y -DEEP (the door to the plane).
import { N } from './numbers.js';
// The ticket hall, once there is one, lies in front of security: x -TW to -1, y 0 to 7. Its counters are row 0 and its machines row 7, with a row in front of each that no line may cover.
export const STRIDE = N.maxLong + 20, ROWS = 8, HX = 8, DEEP = N.gateDeep, SIZE = STRIDE * (ROWS + DEEP), TW = 10, XM = STRIDE - TW, DY = 4;
// A tile's number is its row times STRIDE, plus x. Saves hold these numbers, and STRIDE follows the longest hall, so every save says which one it was made with (see `modern` in game.js).
// Gate rows are numbered after the hall's. The ticket hall uses the last columns of a row, which no hall ever reaches, so nothing else had to be numbered again.
export const T = (x, y) => (y < 0 ? 7 - y : y) * STRIDE + (x < 0 ? x + STRIDE : x), X = (t) => { const c = t % STRIDE; return c < XM ? c : c - STRIDE; }, Y = (t) => { const r = (t / STRIDE) | 0; return r < ROWS ? r : 7 - r; };
export const refile = (t, from) => ((t / from) | 0) * STRIDE + (from > 60 && t % from >= from - TW ? t % from - from + STRIDE : t % from); // a tile number from a save made with another STRIDE
export const KINDS = {
  gate: { name: 'Gate', side: 'run', size: 5 }, window: { name: 'Big window', side: 'run', size: 5 },
  bath: { name: 'Bathroom', side: 'wall', size: 4 }, cafe: { name: 'Café', side: 'wall', size: 4 }, shop: { name: 'Shop', side: 'wall', size: 3 },
  seats: { name: 'Seats', side: 'floor', size: 2, deep: 1 }, lounge: { name: 'Lounge', side: 'wall', size: 6 },
  // On the floor, like the seats: `size` tiles along the hall and `deep` across it. `line`: people line up at it. `old`: was here before the airport, so nobody can buy, move or sell it. New kinds go at the end: the order of this list is the order of pieces in saves.
  cart: { name: 'Coffee cart', side: 'floor', size: 2, deep: 1, line: true }, plant: { name: 'Plant', side: 'floor', size: 1, deep: 1 }, flowers: { name: 'Flower box', side: 'floor', size: 2, deep: 1 }, statue: { name: 'Statue', side: 'floor', size: 1, deep: 1 },
  fountain: { name: 'Fountain', side: 'floor', size: 2, deep: 2, old: true }, clock: { name: 'Old clock', side: 'floor', size: 1, deep: 1, old: true },
};
export const onFloor = (p) => KINDS[p.k].side === 'floor', lined = (k) => KINDS[k].side !== 'floor' || !!KINDS[k].line, stays = (p) => !!p.keep || !!KINDS[p.k].old; // stands on the floor; can have a line (a piece without one has no `rope`); can't be moved or sold
export const fresh = (k, x, y) => ({ k, x, ...(KINDS[k].side === 'floor' ? { y } : {}), ...(lined(k) ? { rope: [] } : {}) }); // a new piece
export const cartEnds = (p) => { const a = [p.x, p.y], b = [p.x + 1, p.y]; return p.flip ? [b, a] : [a, b]; }; // where the stand is, and the tile in front of it, where its line starts
const footOf = (p) => { const { size, deep } = KINDS[p.k], o = []; for (let y = 0; y < deep; y++) for (let x = 0; x < size; x++) o.push([p.x + x, p.y + y]); return o; }; // every tile it needs
export const solidOf = (p) => (p.k === 'cart' ? [cartEnds(p)[0]] : footOf(p)); // the tiles nobody can walk on. In front of a cart there is a line, which has its own rules
// What stands in every gate room, counted from its left end: the door in the middle of the far wall, the desk beside it, seats along both sides. Two people sit on a seat tile.
export const GATE = { door: [2, -DEEP], desk: [[0, -DEEP], [1, -DEEP]], seats: [[0, -3], [4, -3], [0, -2], [4, -2]] };
const PATHS = [[[2, -3], [2, -2], [2, -1]], [[3, -4], [4, -4], [4, -3], [3, -3], [2, -3], [2, -2], [3, -2]]];
export const gatePath = (gx, n) => (n > 3 ? PATHS[1] : PATHS[0]).slice(0, n).map(([a, b]) => T(gx + a, b)); // a sound line of n tiles: straight when short, folded when long
const ORDER = Object.keys(KINDS);
// The three lines of the ticket hall: where each starts, and where people stand while they are helped.
export const COUNTERS = { desk: { front: T(-7, 2), y: 1.45, x: [-7, -6, -8, -5, -9], n: 'desks' }, kiosk: { front: T(-7, 5), y: 6.55, x: [-7, -6, -8, -5, -9, -4], n: 'machines' }, drop: { front: T(-2, 2), y: 1.45, x: [-2, -1, -3], n: 'drops' } };
const KEEP = [T(-TW, DY), T(-TW, DY + 1), T(-1, DY), T(-1, DY + 1)]; // both doors of the ticket hall are two tiles wide
export const CHUTE = -3.5, ENTRY = T(-TW, DY), tix = (S) => S.ups?.tickets || null; // where the belts end: the way down to the baggage level (baggage.js)
export const DOOR = T(0, DY), LANES = [2, 1, 3, 0, 4], FASTROW = 6;
export const keyOf = (p) => p.k + p.x + (onFloor(p) ? '_' + p.y : ''), kindOf = (key) => /^[a-z]+/i.exec(key)[0];
export const sortPieces = (list) => list.sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k) || a.x - b.x || (a.y || 0) - (b.y || 0));
export function isFloor(S, x, y) {
  if (y >= ROWS) return false; if (x < 0) return x >= -TW && y > 0 && y < ROWS - 1 && !!tix(S); if (y < 0) return y >= -DEEP && S.pieces.some((p) => p.k === 'gate' && x >= p.x && x < p.x + 5);
  if (x < HX) return x !== 5;
  return x < HX + S.L && y < S.w;
}
export const lounges = (S) => S.pieces.filter((p) => p.k === 'lounge');
export function ends(S, p) { // where a line starts, and where people come out
  const y = S.w - 1, a = T(p.x, y), b = T(p.x + KINDS[p.k].size - 1, y);
  return p.flip ? [b, a] : [a, b];
}
export function linesOf(S) { // everything that serves people one after another
  const out = [{ key: 'main', k: 'main', x: 4, front: T(4, 2), rope: [T(4, 2), ...S.main] }];
  if (S.fast) out.push({ key: 'fast', k: 'fast', x: 4, front: T(4, FASTROW), rope: [T(4, FASTROW), ...S.fastRope] });
  const h = tix(S); if (h) for (const k in COUNTERS) if (h[COUNTERS[k].n] > 0) out.push({ key: k, k, x: X(COUNTERS[k].front), front: COUNTERS[k].front, rope: [COUNTERS[k].front, ...h.lines[k]] });
  for (const p of S.pieces) {
    if (p.k === 'gate') out.push({ key: keyOf(p), k: 'gate', x: p.x, p, front: T(p.x + GATE.door[0], GATE.door[1]), rope: [T(p.x + GATE.door[0], GATE.door[1]), ...(p.rope || [])] });
    else if (p.k === 'cafe' || p.k === 'shop' || p.k === 'bath' || p.k === 'lounge') { const [a, b] = ends(S, p); out.push({ key: keyOf(p), k: p.k, x: p.x, p, front: a, exit: b, rope: [a, ...(p.rope || [])] }); }
    else if (p.k === 'cart') { const [, [x, y]] = cartEnds(p); out.push({ key: keyOf(p), k: 'cart', x: p.x, p, front: T(x, y), dir: p.flip ? 1 : -1, rope: [T(x, y), ...(p.rope || [])] }); } // `dir`: which way they look while they order. They leave the way they came
  }
  return out;
}
const near4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const NO = {
  wall: 'It has to fit along the wall', floor: 'That is not free floor', taken: 'Something is already there', start: 'Keep this free: a line for other counters starts here',
  stays: 'This stays: it\'s older than the airport',
  cut: 'People could not get past', curl: 'Leave a way in to the end of the line', security: 'Keep the security exit clear', rope: 'A line can only turn on free floor', room: 'This line stays inside its gate', aisle: 'Keep the space at the counters clear', hall: 'This line stays in the ticket hall',
};
const roomsOf = (S) => { const r = new Uint8Array(STRIDE); let n = 1; for (const p of S.pieces) if (p.k === 'gate') { r.fill(n, Math.max(0, p.x), Math.max(0, p.x + 5)); n++; } return r; };
export const walled = (room, x0, y0, x1, y1) => ((y0 < 0 || y1 < 0) && room[x0] !== room[x1]) || (x0 < 0 !== x1 < 0 && (y0 < DY || y1 < DY || y0 > DY + 1 || y1 > DY + 1)); // a gate's side wall is between these two tiles, or the wall between tickets and security
// Returns null when the terminal works, or the reason it doesn't.
export function check(S) {
  const taken = new Uint8Array(SIZE), run = new Set(), wall = new Set(), lines = linesOf(S);
  for (const p of S.pieces) {
    const { side, size } = KINDS[p.k];
    if (p.x < HX || p.x + size > HX + S.L) return 'wall';
    if (side === 'floor') { for (const [x, y] of footOf(p)) if (!(y >= 0) || !isFloor(S, x, y)) return 'floor'; for (const [x, y] of solidOf(p)) { const t = T(x, y); if (taken[t]) return 'taken'; taken[t] = 1; } } else {
      const used = side === 'run' ? run : wall;
      for (let i = 0; i < size; i++) { if (used.has(p.x + i)) return 'taken'; used.add(p.x + i); }
    }
  }
  for (const l of lines) for (let i = 0; i < l.rope.length; i++) {
    const t = l.rope[i], x = X(t), y = Y(t), sec = l.k === 'main' || l.k === 'fast', t0 = l.k in COUNTERS;
    if (l.k === 'gate' && (y >= 0 || x < l.x || x >= l.x + 5)) return 'room';
    if (t0) { if (x >= 0 || x < -TW) return 'hall'; if (y < 2 || y > 5) return 'aisle'; if (Object.keys(COUNTERS).some((k) => k !== l.k && COUNTERS[k].front === t && !tix(S)[COUNTERS[k].n])) return 'start'; }
    if ((l.k !== 'gate' && y < 0) || !isFloor(S, x, y) || (sec ? x > 4 || x < 0 : !t0 && x < HX)) return i ? 'rope' : 'floor';
    if (i && Math.abs(x - X(l.rope[i - 1])) + Math.abs(y - Y(l.rope[i - 1])) !== 1) return 'rope';
    if (taken[t] || t === DOOR || KEEP.includes(t) || (l.k === 'gate' && GATE.desk.some(([a, b]) => x === l.x + a && y === b))) return 'taken'; taken[t] = 1;
  }
  for (const l of lines) if (l.exit !== undefined && taken[l.exit]) return 'taken';
  const { seen, stuck, touch } = layout(S, lines); if (stuck) return stuck;
  if (tix(S)) for (const t of [ENTRY, T(-5, 1), T(-5, 6)]) if (!seen[t]) return 'cut';
  if (!seen[T(HX, 0)] && !seen[T(HX, 1)] && !seen[T(HX, 2)] && !seen[T(HX, 3)]) return 'security';
  for (const l of lines) { if (!touch(l.rope.at(-1))) return 'cut'; if (l.exit !== undefined && !seen[l.exit]) return 'cut'; }
  for (const p of S.pieces) if (p.k === 'seats' && !touch(T(p.x, p.y)) && !touch(T(p.x + 1, p.y))) return 'cut';
  return null;
}
// Where people can walk, and which gate seats are left. A line takes the seats it lies on, and any seat between its end and the way in.
// Floor that nobody can reach any more is closed: whoever stands there steps out, so no shape can lock anyone in.
export function layout(S, lines = linesOf(S)) {
  const solid = new Uint8Array(SIZE).fill(1), room = roomsOf(S), seats = {}, gates = lines.filter((l) => l.k === 'gate');
  for (let y = -DEEP; y < ROWS; y++) for (let x = -TW; x < XM; x++) if (y < 0 ? room[x] : isFloor(S, x, y)) solid[T(x, y)] = 0;
  for (const p of S.pieces) if (onFloor(p)) for (const [x, y] of solidOf(p)) solid[T(x, y)] = 1;
  for (const l of gates) for (const [a, b] of GATE.desk) solid[T(l.x + a, b)] = 1;
  for (const l of lines) for (const t of l.rope) solid[t] = 1;
  for (const l of gates) { seats[l.key] = GATE.seats.map(([a, b]) => T(l.x + a, b)).map((t) => (l.rope.includes(t) ? -1 : t)); for (const t of seats[l.key]) if (t >= 0) solid[t] = 1; }
  let seen = null, stuck = null; // or why: the line curls around its own end, or something else is across the way in
  const next = (t) => { const o = [], x0 = X(t), y0 = Y(t); for (const [a, b] of near4) { const x = x0 + a, y = y0 + b; if (x >= -TW && x < XM && y >= -DEEP && y < ROWS && !walled(room, x0, y0, x, y)) o.push(T(x, y)); } return o; }, touch = (t) => next(t).some((j) => seen[j]);
  const flood = () => { // the hall first, on its own: a gate room is not a way around something. Then into the rooms.
    seen = new Uint8Array(SIZE); const run = (stack, ok) => { while (stack.length) for (const j of next(stack.pop())) if (!solid[j] && !seen[j] && ok(j)) { seen[j] = 1; stack.push(j); } };
    const from = [DOOR, T(6, 0)].filter((t) => !solid[t]), hall = ROWS * STRIDE; for (const t of from) seen[t] = 1; run(from, (j) => j < hall); const top = []; for (let x = HX; x < XM; x++) if (seen[x]) top.push(x); run(top, (j) => j >= hall);
  };
  flood();
  for (const l of gates) if (!touch(l.rope.at(-1))) { // the shortest way out, through the gate's own seats
    const from = new Map([[l.rope.at(-1), -1]]), q = [l.rope.at(-1)], mine = seats[l.key]; let out = -1;
    while (q.length && out < 0) { const c = q.shift(); for (const j of next(c)) if (!from.has(j) && (!solid[j] || mine.includes(j))) { from.set(j, c); if (seen[j]) { out = j; break; } q.push(j); } }
    if (out < 0) { stuck = [...from.keys()].some((t) => Y(t) === -1) ? 'cut' : 'curl'; continue; } for (let t = out; t >= 0; t = from.get(t)) { const i = mine.indexOf(t); if (i >= 0) { mine[i] = -1; solid[t] = 0; } } flood();
  }
  const shut = []; for (const l of gates) seats[l.key] = seats[l.key].map((t) => { if (t < 0 || touch(t)) return t; shut.push(t); return -1; });
  for (let t = 0; t < SIZE; t++) if (!solid[t] && !seen[t]) { shut.push(t); solid[t] = 1; }
  return { solid, room, seats, seen, shut, stuck, touch };
}
export const ropeOf = (S, key) => (key === 'main' ? S.main : key === 'fast' ? S.fastRope : key in COUNTERS ? tix(S)?.lines[key] : S.pieces.find((p) => keyOf(p) === key)?.rope) || [];
export function setRope(S, key, r) { if (key === 'main') S.main = r; else if (key === 'fast') S.fastRope = r; else if (key in COUNTERS) tix(S).lines[key] = r; else S.pieces.find((p) => keyOf(p) === key).rope = r; }
// Draw on from the end of a rope toward a tile, or rub back along it. Changes `rope` (without its front) in place.
export function drawTo(S, key, rope, front, to) {
  const setR = (r) => setRope(S, key, r);
  let why = null;
  for (let guard = 0; guard < 60; guard++) {
    const full = [front, ...rope], end = full.at(-1); if (end === to) break;
    const back = full.indexOf(to); if (back >= 0) { rope.length = back; break; }
    const dx = X(to) - X(end), dy = Y(to) - Y(end), a = [Math.sign(dx), 0], b = [0, Math.sign(dy)];
    const tries = (Math.abs(dx) >= Math.abs(dy) ? [a, b] : [b, a]).filter(([p, q]) => p || q); let moved = false;
    for (const [p, q] of tries) {
      const x = X(end) + p, y = Y(end) + q, t = T(x, y); if (x < -TW || y < -DEEP || y >= ROWS || full.includes(t)) continue;
      rope.push(t); setR(rope); const bad = check(S); if (!bad) { moved = true; why = null; break; } why = bad; rope.pop();
    }
    if (!moved) break;
  }
  setR(rope); return why;
}
const withLine = (S, key, r) => ({ ...S, ups: { ...S.ups, tickets: { ...tix(S), lines: { ...tix(S).lines, [key]: r } } } });
export function canGrow(S, key) { // is there room for one more tile at the end of this line?
  const l = linesOf(S).find((q) => q.key === key); if (!l) return false; const e = l.rope.at(-1), put = (r) => (key in COUNTERS ? withLine(S, key, r) : key === 'main' ? { ...S, main: r } : key === 'fast' ? { ...S, fastRope: r } : { ...S, pieces: S.pieces.map((p) => (keyOf(p) === key ? { ...p, rope: r } : p)) });
  return near4.some(([a, b]) => { const x = X(e) + a, y = Y(e) + b; return x >= -TW && x < XM && y >= -DEEP && y < ROWS && !check(put([...l.rope.slice(1), T(x, y)])); });
}
// Widening or moving can leave a rope lying across something. Shorten it until everything works.
export function settle(S) {
  const gone = [];
  for (let i = 0; i < 80 && check(S); i++) {
    const all = [...S.pieces.filter((p) => p.rope?.length).map((p) => p.rope), S.main, S.fastRope, ...Object.values(tix(S)?.lines || {})].filter((r) => r.length).sort((a, b) => b.length - a.length);
    if (!all.length) break; let cut = null;
    for (const r of all) { const t = r.pop(); if (!check(S)) { cut = r; break; } r.push(t); }
    if (!cut) gone.push([all[0], all[0].pop()]);
  }
  if (!check(S)) { const stay = new Set(); for (const [r, t] of gone.reverse()) if (!stay.has(r)) { r.push(t); if (check(S)) { r.pop(); stay.add(r); } } } // the guess was the longest line, so another may have been cut for nothing: that one gets its end back
  return !check(S);
}
// The hall gets a tile wider and its wall side steps back. What stands on that half of the floor goes with it, but old things stay where they are, and so does whatever would end up on top of something that stays.
export function stepBack(S, half) {
  const all = S.pieces.filter(onFloor), go = new Set(all.filter((p) => p.y >= half && !stays(p))), at = (p, by) => footOf(p).map(([x, y]) => T(x, y + by));
  for (let again = true; again;) { again = false; const full = new Set(all.flatMap((p) => (go.has(p) ? [] : at(p, 0)))); for (const p of go) if (at(p, 1).some((t) => full.has(t))) { go.delete(p); again = true; } }
  for (const p of go) { p.y++; if (p.rope) p.rope = p.rope.map((t) => t + STRIDE); }
}
export function spots(S, k, like = null) { // every place this piece could go. `like`: more about the piece, such as { flip: true }
  const out = [], { side, size } = KINDS[k];
  for (let y = 0; y < (side === 'floor' ? S.w : 1); y++) for (let x = HX; x + size <= HX + S.L; x++) {
    const p = { k, x }; if (side === 'floor') p.y = y; if (like) Object.assign(p, like); const s = { ...S, pieces: [...S.pieces, p] }; if (!check(s)) out.push(p);
  }
  return out;
}
// ---------- route maps: distance times ten to a goal, for every tile ----------
export function makeWorld(S) {
  const lines = linesOf(S), { solid, room, seats } = layout(S, lines);
  const w = { solid, room, gateSeats: seats, lines, byKey: Object.fromEntries(lines.map((l) => [l.key, l])), fields: new Map(), standCache: new Map(), hall: S.L * S.w };
  for (const l of lines) l.cap = l.rope.length * 2; w.lounges = lines.filter((l) => l.k === 'lounge');
  w.free = new Uint8Array(STRIDE); for (let x = HX; x < HX + S.L; x++) for (let y = 0; y < S.w; y++) if (!solid[T(x, y)]) w.free[x]++; // open floor in each column of the hall
  return w;
}
const DIRS = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
export function field(w, goals) { // goals: one tile or a list
  const id = Array.isArray(goals) ? goals.join() : goals, had = w.fields.get(id); if (had) return had;
  const d = new Int16Array(SIZE).fill(-1), list = [].concat(goals); let q = list.slice(); for (const t of list) d[t] = 0;
  while (q.length) { const next = []; for (const c of q) for (const [a, b, cost] of DIRS) {
    const x = X(c) + a, y = Y(c) + b; if (x < -TW || y < -DEEP || x >= XM || y >= ROWS) continue; const j = T(x, y); if (w.solid[j] || walled(w.room, X(c), Y(c), x, y)) continue;
    if (cost === 14 && (w.solid[T(X(c), y)] || w.solid[T(x, Y(c))])) continue;
    const v = d[c] + cost; if (d[j] < 0 || v < d[j]) { d[j] = v; next.push(j); } } q = next; }
  w.fields.set(id, d); return d;
}
export function standing(w, tile) { // open tiles near a goal, nearest first: where people bunch up
  let s = w.standCache.get(tile); if (s) return s; const f = field(w, tile); s = [];
  for (let t = 0; t < SIZE; t++) if (f[t] > 0) s.push(t); s.sort((a, b) => f[a] - f[b] || a - b); w.standCache.set(tile, s); return s;
}
// Where people without a seat wait in a gate room, one to a tile. The row by the hall stays clear, so others can get in.
export const nooks = (w, gx) => { const o = []; for (let y = -DEEP; y < -1; y++) for (let x = gx; x < gx + 5; x++) if (!w.solid[T(x, y)]) o.push(T(x, y)); return o; };
