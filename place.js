// Which picture stands where, for a terminal of any size. Reads the game, never changes it. Tile coordinates are the game's own.
import * as World from './world.js';
import { HX, KINDS, X, Y, T, LANES, FASTROW, DEEP, GATE, linesOf, keyOf, onFloor, cartEnds } from './world.js';
import { landside, EDGE } from './parking-view.js';
import { CHALLENGES } from './numbers.js';
const D = -DEEP, dirOf = (dx, dy) => (dx > 0 ? 'x+' : dx < 0 ? 'x-' : dy > 0 ? 'z+' : 'z-');
const { TW = 10, COUNTERS = {} } = World; export const hallOf = (S) => S.ups?.tickets || null; // the ticket hall, in front of security, once there is one
export const later = (S, p) => p.from > S.day, off = (S, p) => p.shut || later(S, p);
export const airline = (pal, n, S) => { const own = S && CHALLENGES[S.ch]?.airline && pal.own, a = own ? own[n % own.length] : pal.air[n % pal.air.length]; /* one challenge has an airline of its own: all planes are its */ return { name: a.name, id: (turn) => `plane:${a.shape}-${turn}~${a.colours}~${a.name}` }; };
// How a room looks right now. The game says which of its rooms are busy, dirty or shut.
export const looks = { cafe: ['cafe-busy', 'cafe-shut'], shop: ['shop-busy', 'shop-shut'], bath: ['bath-dirty', 'bath-shut'], lounge: ['lounge-busy'] }; // nothing ever closes a lounge
// Where things outside are, for a hall that ends at `last`: the end of the apron, and both ends of the taxi lane and of the runway. life.js drives by the same numbers.
export const BAYS = [-21.2, -19.7, -18.2], grounds = (last) => { const far = -34 + 8 * Math.ceil((last + 58) / 8); return { apron: 8 * Math.ceil((last + 5) / 8), lane: [-40, far], run: [-48, far + 18], piers: [4, 52].filter((x) => x < last + 4) }; }, frontOf = (S) => (hallOf(S) || (S.pend.tickets && !S.ups?.parking && !S.ups?.shuttle) ? -TW : 0);
export function place(S, plan, pal, o = {}) {
  const out = [], put = (id, x, y, layer = 1) => out.push([id, x, y, layer]), hall = hallOf(S), W0 = frontOf(S), site = !hall && W0 < 0, end = HX + S.L, last = end + (S.pend.long || 0), w = S.w, gates = S.pieces.filter((p) => p.k === 'gate'), run = new Map(), side = new Map(), lines = linesOf(S), left = (p) => plan.seats[keyOf(p)];
  for (const p of S.pieces) { const k = KINDS[p.k]; if (k.side !== 'floor') for (let i = 0; i < k.size; i++) (k.side === 'run' ? run : side).set(p.x + i, p); }
  outside(put, S, pal, W0, last, end, gates, o);
  // ---------- floors ----------
  for (let y = 0; y < 8; y++) for (let x = 0; x < HX; x++) put(`floor-security:${x % 4}:${y % 4}`, x, y); for (let y = 0; y < w; y++) for (let x = HX; x < end; x++) put(`floor-hall:${x % 4}:${y % 4}`, x, y);
  if (hall || site) for (let y = 0; y < 8; y++) for (let x = -TW; x < 0; x++) put(hall ? `floor-ticket:${(x + 12) % 4}:${y % 4}` : y === 4 || y === 5 ? `floor-hall:${(x + 12) % 4}:${y % 4}` : 'floor-new', x, y);
  gates.forEach((p, i) => { for (let y = D; y < 0; y++) for (let x = p.x; x < p.x + 5; x++) put('carpet~' + (off(S, p) || plan.shut.includes(T(x, y)) ? pal.rugShut : pal.rugs[i % 12]), x, y); });
  // ---------- a part that opens in the morning: a bare floor inside its new walls, or a fence outside where the hall gets wider ----------
  for (let x = end; x < last; x++) { for (let y = 0; y < w; y++) put('floor-new', x, y); put('barrier-x', x, 0); put('wall-front:boards', x, w); if ((x - end) % 5 === 1 && x + 2 <= last) put('site:' + ((x >> 2) % 2 ? 'planks' : 'ladder'), x, 1); if ((x - end) % 5 === 3 && x + 2 <= last && w > 4) put('site:' + ((x >> 2) % 2 ? 'ladder' : 'planks'), x - 1, 3); } if (last > end) { for (let y = 0; y < w; y++) put('wall-east:boards', last, y); put('corner', last, w); }
  if (S.pend.wide) { for (let x = HX; x < end; x++) put('barrier-x-out', x, w + 3.2); for (const x of [HX, end]) for (let y = w; y < w + 3; y++) if (x > HX || y >= 8) put('barrier-z-out', x, y + 0.2); }
  // ---------- lines ----------
  const roomAt = (x) => gates.findIndex((p) => x >= p.x && x < p.x + 5), inside = (x, y) => (y < 0 ? y >= D && roomAt(x) >= 0 : x < HX ? y < 8 && x >= (hall ? -TW : 0) : x < end && (y < w || (y < w + 2 && side.has(x)))), wall = (x, y, a, b) => inside(x, y) !== inside(a, b) || (y < 0 && b < 0 && roomAt(x) !== roomAt(a)) || x < 0 !== a < 0 || (x < HX !== a < HX && y >= w) || (y >= w && b >= w && side.get(x) !== side.get(a)) || (x >= HX && y < w !== b < w); // is there one, or the counter of a room, between these two tiles?
  const half = (t) => { const x = X(t), y = Y(t); // all but a splinter of an arrow would lie behind a wall here, and none is better: next to the wall of the ticket hall (its door is in rows 4 and 5), at the far side of a gate's room, right behind the counters, and along the hall's last wall
    if (x < 0) return x > -3 && y !== 4 && y !== 5; if (y < 0) return x === run.get(x)?.x + 4 && (o.slant || run.get(x + 1)?.k !== 'gate'); return o.slant ? x >= HX && y === w - 1 : x === end - 1 || (x === HX - 1 && y >= w); };
  for (const l of lines) {
    const live = o.lineKey === l.key, tail = l.rope.length - 1, t0 = l.k in COUNTERS, wallside = l.k === 'gate' || l.k === 'desk' || l.k === 'drop' ? [0, -1] : l.k === 'main' || l.k === 'fast' ? [1, 0] : l.dir ? [l.dir, 0] : [0, 1], dye = l.k === 'cart' ? 'cafe' : l.k; /* a cart has the colours of a café */ if (l.k === 'gate' && off(S, l.p)) continue; if (l.k !== 'bath' && (tail || live)) for (const t of l.rope) put(live ? 'line-live' : 'carpet~' + pal.lineRugs[dye], X(t), Y(t));
    l.rope.forEach((t, i) => half(t) || put('arrow:' + dirOf(...(i ? [X(l.rope[i - 1]) - X(t), Y(l.rope[i - 1]) - Y(t)] : wallside)), X(t), Y(t))); if (l.exit !== undefined && !half(l.exit)) put('arrow:z-', X(l.exit), Y(l.exit)); if (l.k === 'bath' || !tail) continue; void t0;
    const post = (u, v) => { if (![[u - 1, v - 1, u - 1, v], [u, v - 1, u, v], [u - 1, v - 1, u, v - 1], [u - 1, v, u, v]].some((q) => wall(...q))) put('post:' + (live ? 'live' : 'gold'), u, v); };
    l.rope.forEach((t, i) => { const x = X(t), y = Y(t), joins = [l.rope[i - 1], l.rope[i + 1]], first = i ? '' : dirOf(...wallside), way = i === tail ? dirOf(x - X(l.rope[i - 1]), y - Y(l.rope[i - 1])) : ''; // people come in at the tail
      for (const [n, a, b, id, u, v, u2, v2] of [['z-', x, y - 1, 'rope-x', x, y, x + 1, y], ['z+', x, y + 1, 'rope-x', x, y + 1, x + 1, y + 1], ['x-', x - 1, y, 'rope-z', x, y, x, y + 1], ['x+', x + 1, y, 'rope-z', x + 1, y, x + 1, y + 1]]) { if (n === first || n === way || joins.includes(T(a, b)) || wall(x, y, a, b)) continue; put(`${id}~${pal.lines[dye]}`, u, v); post(u, v); post(u2, v2); } }); // along a wall there is no rope, and one that ends at a wall hangs on it
  }
  put('arrow:x+', W0, 4);
  // ---------- security ----------
  for (let x = 0; x < HX; x++) { put(['wall-back:plain', 'wall-back:window', 'wall-back:poster', 'wall-back:window'][x % 4], x, 0); put(x % 3 === 1 ? 'wall-front:arch' : x % 3 ? 'wall-front:window' : 'wall-front:boards', x, 8); if ((x === 1 && W0) || x === 5) put('awning~' + pal.awnings[x === 1 ? 0 : 1], x, 8); }
  for (let y = 0; y < 8; y++) { const door = y === 4 || (hall && y === 5); put('wall-west:' + west(y, door, o.low && !W0), 0, y); if (y >= w && !(y < w + 2 && side.has(HX))) put('wall-east:' + (y < w + 2 && side.has(HX + 1) ? ['boards-by', 'window-by'][y - w] : 'window'), HX, y); const i = LANES.indexOf(y), fast = y === FASTROW; if (fast ? !S.fast : i < 0) put('lane-wall', 5.5, y); else { const on = fast || i < S.lanes; put('lane:' + (fast ? 'fast' : S.scanner ? (on ? 'better' : 'better-shut') : on ? 'open' : 'shut'), 5, y); } }
  put('corner', HX, 8); if (hall || site) hallWalls(put, o.low); if (hall) tickets(S, hall, put, pal);
  if (site) { for (let x = -TW; x < 0; x++) for (const y of [4, 6]) put('barrier-x', x, y); put('site:planks', -8, 1); put('site:ladder', -4, 1); put('site:ladder', -9, 6); put('site:planks', -5, 6); } // still being built: a way through the middle
  // ---------- the hall's own walls ----------
  for (let x = HX; x < end; x++) { if (!run.has(x)) put(['wall-back:plain', 'wall-back:window', 'wall-back:plain', 'wall-back:poster', 'wall-back:plain', 'wall-back:window'][x % 6], x, 0); if (!side.has(x)) { put(side.has(x + 2) && !side.has(x + 1) ? 'wall-front:boards-to' : (x % 3 ? 'wall-front:boards' : 'wall-front:window') + (side.has(x + 1) ? '-in' : ''), x, w); if (x % 6 === 2 && x > HX && x + 2 <= end && ![-1, 1, 2].some((k) => side.has(x + k)) && !S.pend.wide) put('awning~' + pal.awnings[((x / 6) | 0) % 4], x, w); } } for (let y = 0; y < w; y++) put(last > end ? 'room-side' : y % 2 ? 'wall-east:window' : 'wall-east:boards', end, y); if (!side.has(end - 1) && last === end) put('corner', end, w);
  let n = 0; for (const p of S.pieces) piece(S, p, p.k === 'gate' ? n++ : 0, pal, { put, left: p.k === 'gate' ? left(p).map((t) => t >= 0) : null, off: off(S, p), east: p.k === 'gate' ? run.get(p.x + 5)?.k === 'gate' : side.has(p.x + KINDS[p.k].size), by: p.k !== 'gate' && side.has(p.x + KINDS[p.k].size + 1), state: o.states?.[keyOf(p)] });
  return out;
}
// ---------- outside: the same for both floors. `yard`: how much room the baggage carts need next to the building ----------
const AWNING = { cafe: 0, shop: 2, lounge: 3 }; // the rooms with an awning over the promenade, and its colour
function outside(put, S, pal, W0, last, end, gates, o, yard = 0) {
  // ---------- grass, apron, the two strips with their ends, the beach and the sea ----------
  const { apron, lane, run: strip, piers } = grounds(last), west = W0 + EDGE.west, dry = (x) => x + 8 <= W0 && x >= west; for (let x = -112; x < end + 136; x += 8) {
    for (let y = -110; y < 0; y += 8) if (!dry(x) || y < -12) put('grass', x, y, 0); if (x >= -16 && x < apron) for (const y of [-24, -16, -8]) if (x + 8 > W0 || y < -8) put('apron', x, y, 0);
    if (x < west || x + 8 > last) put('grass', x, 0); if (x + 8 > W0) { put('deck', x, 2); put('promenade', x, 8); put('sand', x, 11); put('shore', x, 13); } for (let y = x + 8 > W0 ? 15 : 23; y < 144; y += 8) put('sea', x, y);
  }
  for (let x = W0 - 8; x > -120; x -= 8) { put('sand', x, EDGE.south); put('shore', x, EDGE.south + 4); if (x + 8 < west) for (const y of [1, 9, 17]) put('grass', x, y); } landside(put, S, W0, { ...o, pal }); // around the headland the beach goes on, farther out
  for (let x = lane[0] + 6; x < lane[1]; x += 8) put('taxiway', x, -30, 0); for (let x = strip[0]; x < strip[1]; x += 8) { put('runway', x, -41, 0); if (x >= strip[0] + 16 && x < strip[1] - 16) put('runway-line', x, -41, 0); } put('runway-end:w', strip[0], -41, 0); put('runway-end:e', strip[1] - 16, -41, 0); for (const [x, k] of [[lane[0], 'w'], [lane[1], 'e']]) { put('taxi-end:' + k, x, -30, 0); put('taxi-link:' + k, x, -35, 0); } for (let x = lane[0] + 6; x < lane[1]; x += 4) { put('edge:taxi', x, -24.2, 0); if (x + 2 < lane[1] - 2) put('edge:taxi', x + 2, -30, 0); }
  put('windsock', -14, -34, 0); put('lane-sign:A', 5, -31.4, 0); put('lane-sign:B', lane[0] + 6.6, -31.4, 0); put('lane-sign:09-27', lane[0] + 6.4, -33.4, 0); put('lane-sign:09-27', lane[1] - 2.2, -33.4, 0);
  gates.forEach((p, i) => { put('stand', p.x, D, 0); put(`stand-number:${(i % 12) + 1}`, p.x, D, 0); }); for (let x = -8; x < apron; x += 8) put('tug-lane', x, -24, 0);
  // ---------- the work side, next to security: tugs, the hangar, fuel, and what is parked between two planes ----------
  for (const y of BAYS) put('bay:x', -6.6, y, 0); for (let y = -24; y < 0; y++) { if (y < EDGE.north) put('net-z', -16.4, y, 0); if (apron > last) put('net-z', apron + 0.2, y); } for (let x = last; x < apron; x++) put('net-x', x, 0);
  put('hangar', -16.15, -21.6, 0); put('fuel-tanks', -21.6, -20.4, 0); put('lighthouse', -27, -18.4, 0); if (S.ups?.tower) put('control-tower', -7.6, -16.6, 0); put('small-plane', 1.6, -13.4); (W0 ? ['meals', 'fuel', 'stairs', 'belt'] : ['fuel', 'stairs', 'belt']).forEach((k, i) => { const x = (W0 ? -4.4 : 0.1) + i * 2.25; put('bay:z', x, -6.2 - yard, 0); put('truck:' + k, x, -6.2 - yard, 0); }); ['meals', 'stairs'].forEach((k, i) => { const x = apron - 2.6 - i * 2.4; put('bay:z', x, -5.2 - yard, 0); put('truck:' + k, x, -5.2 - yard); });
  // ---------- trees, and everything along the beach ----------
  const kinds = ['pine-a', 'oak-a', 'pine-b', 'oak-b', 'lime'], tree = (i, x, y) => put('tree:' + kinds[((i % 5) + 5) % 5], x, y, y < -3 ? 0 : 1);
  for (let i = 0, x = -76; x < end + 44; i++, x += 3 + ((i * 7) % 4)) { tree(i, x, -45 - ((i * 5) % 7)); if (x < -29) { tree(i + 1, x + 1, -17 - ((i * 5) % 6)); if (i % 2) tree(i + 3, x, -14.5 - (i % 3)); } if (x > last + 3) tree(i + 3, x, 1 + ((i * 3) % 5)); if (x > apron + 4) tree(i, x, -4 - ((i * 7) % 16)); } for (let i = 0; i < 9; i++) tree(i, west - 5 - ((i * 5) % 7), -14 + i * 4.3);
  const sail = (i, x, y) => put(i % 3 === 1 ? `launch:${i % 2 ? 'x-' : 'x+'}~${pal.cars[(i * 2) % pal.cars.length]}` : `boat:${['x+', 'z-', 'x-'][(i + (i >> 2)) % 3]}~${pal.sails[(i >> 1) % 3]}`, x, y), birds = (x, y) => { put('gull:x+', x, y); put('gull:x-', x + 0.9, y + 0.55); }; // boats and gulls lie still, like everything on the sea
  for (let i = 0, x = W0 + 14; x < end + 52; i++, x += 13) sail(i, x, 24.6 + [2.4, 0, 6.4, 1, 11.4, 4.4][i % 6]); for (const [i, x, y] of [[0, -13, 39.5], [1, -25, 36.6], [5, -47, 34.8], [3, -58, 40.5]]) sail(i, W0 + x, y); for (let x = W0 + 18, i = 0; x < end + 40; x += 21, i++) put('gull:swim', x, 19 + (i % 3));
  const clear = (x, w) => piers.every((q) => x + w < q - 0.2 || x > q + 2.2); for (const x of piers) { put('pier-step', x, 11); for (let y = 12; y < 16; y++) put('pier', x, y); put('pier-last', x, 16); put('pier-end', x - 1, 17); put('launch:x+~' + pal.cars[1], x + 3.4, 16.6); }
  const sun = (x, y, i) => { if (i % 2 === 0) put('parasol~' + pal.awnings[(i >> 1) & 3], x, y + 0.35 + (i % 3) * 0.25); if (i % 4 === 1) put('hut~' + pal.huts[(i >> 2) & 3], x + 1, y + 0.2); };
  const shaded = (x, wide) => { const at = (a) => x < a + 2.2 && x + wide > a - 0.2; return (W0 && at(1)) || at(5) || (S.w === 6 && S.pieces.some((p) => p.k in AWNING && at(p.x + 0.5))); }; // there is an awning, so nothing under it
  for (let x = W0 + 3.4, i = 0; x < end + 38; x += 4, i++) { if (i % 2) put('lamp', x, 9.6); else put('bench', x + 1, 9.6); if (i % 3 === 0 && !shaded(x + 1.5, 2)) put('flowers:' + 'ab'[i & 1], x + 1.5, 8.6); if (i % 3 === 1 && !shaded(x + 1.3, 1.4)) put('tree:ball', x + 1, 8); if (clear(x, 3)) { sun(x, 11, i); if (i % 8 === 3) birds(x + 0.3, 11.9); } if (i % 5 === 1) put('buoy:' + (i % 2 ? 'red' : 'green'), x, 21 + (i % 3)); }
  for (let x = W0 - 5, i = 0; x > west - 12; x -= 4, i++) sun(x, EDGE.south + 1.2, i); for (const [x, y, k] of [[-6, 35, 'green'], [-34, 34, 'red']]) put('buoy:' + k, W0 + x, y);
  for (let x = W0; x < end + 38; x++) if ((x + 400) % 6 && clear(x, 1)) put('fence', x, 11);
}
// ---------- the baggage level: the same place, with the floor above lifted off. `n`: the belts (net in baggage.js). `o`: { picked, machines, racks } ----------
export const RUBBER = { live: '#3b414c', dead: '#868d92', picked: '#e8a01c' }; // a belt that runs, one that goes nowhere, one you have tapped
const armsOf = (n, t) => { const at = [...(n.outs.get(t) || []), ...(n.ins.get(t) || [])].map((o) => o - t), has = { e: at.includes(1), w: at.includes(-1) || n.mouths.includes(t), s: at.includes(100), n: at.includes(-100) }; return [...'ewsn'].filter((k) => has[k]).join(''); };
export function placeLow(S, n, pal, o = {}) {
  const out = [], put = (id, x, y, layer = 1) => out.push([id, x, y, layer]), hall = hallOf(S), W0 = frontOf(S), end = HX + S.L, gates = S.pieces.filter((p) => p.k === 'gate'), R = o.rows, dockAt = (x) => gates.some((p) => x >= p.x && x < p.x + 5), picked = o.picked || [];
  outside(put, S, pal, W0, end, end, gates, o, 2.3); for (let x = 0; x < end; x += 8) put('tug-lane', x, -4.1, 0); // the carts' road, between the docks and the planes
  // The ticket hall next door still stands. Under its floor: the wall the bags come through.
  if (hall) { for (let y = 0; y < 8; y++) for (let x = -TW; x < 0; x++) put(`floor-ticket:${(x + 12) % 4}:${y % 4}`, x, y); put('arrow:x+', W0, 4); hallWalls(put); tickets(S, hall, put, pal); }
  for (let y = 0; y < 8; y++) put('wall-east:boards', 0, y); put('corner', 0, 8);
  for (let y = 0; y < R; y++) { for (let x = 0; x < HX; x++) put(`floor-works:${x % 2}:${y % 2}`, x, y); for (let x = HX; x < end; x++) put(`floor-low:${x % 4}:${y % 4}`, x, y); if (!n.mouths.includes((y + 1) * 100 + HX)) put('safety:z', HX, y); put('stub-z', end, y); }
  for (let x = 0; x < end; x++) { put('stub-x', x, R); if (x % 5 === 2) put('flowers:' + 'ab'[x & 1], x, R + 1.15); if (x % 10 === 4) put('bench', x + 0.15, R + 1.2); if (dockAt(x)) put('safety:x', x, 0); else if (x < 5 || x >= HX) put('stub-x', x, 0); }
  gates.forEach((p, i) => { const shut = off(S, p); put(`dock:${shut ? 'shut' : 'open'}~${shut ? pal.rugShut : pal.rugs[i % 12]}`, p.x, -2); if (shut) for (let x = p.x; x < p.x + 5; x++) put('barrier-x-out', x, -1.95); for (const x of [p.x, p.x + 5]) put('dock-post', x, 0); if (o.racks?.includes(p.x)) for (const x of [0.25, 2.95]) put('rack', p.x + x, -1.93); if (i % 2 && !shut) { put('dolly:2', p.x + 1.5, -5.75); put('tug:4', p.x + 3, -5.75); } }); // planes at the far stands get their bags by trailer
  // The machine room
  put('chute', 0, 1); put('heap:bags', 1.05, 2.15); put('heap:odd', 1.3, 0.1); put('lockers', 0.18, 5.05); put('works-desk', 1.5, 5); o.mouths.forEach((y, i) => { if (i >= o.machines) return put('scanner-spot', 4, y); for (let x = 4; x < HX; x++) put(`low-belt:${x > 4 ? 'ew' : 'e'}~${RUBBER.live}`, x, y); put('scanner', 4, y); });
  // The belts
  for (const t of n.tiles) { const x = t % 100, y = ((t / 100) | 0) - 1; put(`low-belt:${armsOf(n, t)}~${RUBBER[picked.includes(t) ? 'picked' : n.live.has(t) ? 'live' : 'dead']}`, x, y); if (n.sorters.has(t)) put('sorter', x, y); else if (n.joins.has(t)) put('join', x, y); }
  for (const [t, k] of n.docks) if (n.ins.has(t)) put(`belt-out~${RUBBER[n.served.has(k.g) ? 'live' : 'dead']}`, k.g + 2, -1); for (let x = HX; x < end; x++) for (let y = 0; y < R; y++) if (o.pillar(x, y)) put('pillar', x, y);
  return out;
}
// ---------- the ticket hall ----------
const west = (y, door, low) => (low ? (door ? 'low-door' : 'low') : door ? 'door' : y % 3 === 1 ? 'window' : 'plain');
function hallWalls(put, low) { // low: the wall toward the car park, for the view of it
  for (let x = -TW; x < 0; x++) { put(x === -TW ? 'wall-back:window' : 'wall-back:plain', x, 0); put(x % 3 ? 'wall-front:window' : 'wall-front:boards', x, 8); }
  for (let y = 0; y < 8; y++) put('wall-west:' + west(y, y === 4 || y === 5, low), -TW, y);
}
export const staffed = (h, k) => (h.shut ? 0 : h[COUNTERS[k].n]); // how many counters of a kind have someone at them
function tickets(S, h, put, pal) {
  for (let x = 1 - TW; x < 0; x++) put(x === -4 ? 'belt-hatch' : 'belt:' + (x === 1 - TW ? 'l' : x === -1 ? 'r' : 'm'), x, 0);
  for (const [k, id] of [['desk', 'desk'], ['drop', 'bag-drop']]) COUNTERS[k].x.forEach((x, i) => put(i < staffed(h, k) ? `${id}:open~${pal.lines[k]}` : `${id}:shut~${pal.shut}`, x, 0));
  COUNTERS.kiosk.x.forEach((x, i) => put(i >= h.machines ? 'machine-spot' : h.shut ? `ticket-machine:shut~${pal.shut}` : `ticket-machine:open~${pal.lines.kiosk}`, x, 7)); put('timetable', -TW, 7); put('trolleys', -3, 7); put('plant:teal', -1, 7); put('plant:red', -TW, 0);
  for (const k in COUNTERS) if (!h[COUNTERS[k].n]) put('arrow:' + (k === 'kiosk' ? 'z+' : 'z-'), X(COUNTERS[k].front), Y(COUNTERS[k].front)); // not open yet, but its line will start here
}
// Everything one built thing needs. Also used for the see-through piece while placing.
export function piece(S, p, n, pal, { put, left = GATE.seats.map(() => true), off = false, east = false, by = false, state = {} }) {
  const { x } = p, w = S.w, end = x + KINDS[p.k].size; if (p.k === 'cart') return put('cart:' + (state.cart || 'quiet'), ...cartEnds(p)[0]); if (onFloor(p)) return put(p.k, x, p.y); if (p.k === 'window') return put('window', x, 0);
  if (p.k === 'gate') { const c = off ? pal.shut : pal.gates[n % 12]; put(`gate-wall:${state.door ? 'open' : 'shut'}~${c},${pal.cream}~${(n % 12) + 1}`, x, D); put('gate-desk~' + c, x, D); GATE.seats.forEach(([a, b], i) => { if (left[i]) put('gate-seats~' + c, x + a, b); }); for (let y = D; y < 0; y++) { put('gate-rail', x, y); if (!east) put('wall-east:' + (y % 2 ? 'boards' : 'window') + (y > -3 && end < HX + S.L ? '-in' : ''), end, y); } if (later(S, p)) put('gate-building', x, D); if (off) put('gate-shut', x, 0); return; }
  const f = { cafe: 'floor-cafe', shop: 'floor-shop', bath: 'floor-bath', lounge: 'floor-lounge' }[p.k], ab = p.flip ? 'b' : 'a'; for (let y = 0; y < 2; y++) { for (let i = x; i < end; i++) put(`${f}:${i % 2}:${y}`, i, w + y); put('room-side', x, w + y); if (!east) put('wall-east:' + (y ? 'window' : 'boards') + (by ? '-by' : ''), end, w + y); }
  for (let i = x; i < end; i++) put((i - x) % 3 === 1 ? 'wall-front:window' : 'wall-front:boards', i, w + 2); put(`${p.k}:${ab}`, x, w); if (p.k === 'lounge') put('lounge-bar:' + ab, x, w); /* the food, in front of the guests */ if (state.more) put(`${state.more}:${ab}`, x, w); if (!east) put('corner', end, w + 2); if (p.k in AWNING) put('awning~' + pal.awnings[AWNING[p.k]], x + 0.5, w + 2);
}
