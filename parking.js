// Parking and shuttles: the day in front of the terminal, in fixed steps. Same airport, seed and actions: same day. No screen, no clock, no storage, no Math.random.
// It takes a list of people (when each wants to be at the door, and when their plane's door shuts) and says, step by step, who reaches the door and who gives up.
// Places are in tiles, with the terminal's door at (0, 4.5) and everything out here at x below 0. How to join it to the game: docs/PARKING-SHUTTLES.md
import { PARK as K, N } from './numbers.js';
import { makeRng } from './rng.js';

const DT = N.tick, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), r1 = (v) => Math.round(v * 10) / 10;
export const lot = (S) => S.ups?.parking || null, bus = (S) => S.ups?.shuttle || null; // what the player owns
export const closed = (u) => !!u.shut && u.shut !== 'soon'; // 'soon': closes tonight
export const lotOn = (S) => !!lot(S) && !closed(lot(S)), busOn = (S) => !!bus(S) && !closed(bus(S));
export const outsideOn = (S) => lotOn(S) || busOn(S); // with neither, everybody comes to the door by themselves, exactly as before

// ---------- the ground ----------
export const DOOR = [-0.6, 4.5], WEST = -62, ROAD_Y = -10, ROAD_END = -9, IN_Y = -5.6, OUT_Y = 9.9, PATH_Y = 2.2, KERB_X = -1.5, PASS_X = -2.8, SOUTH = 21; // the road in runs along the top, the kerb road down past the door
export const NEAR = { side: 10, row: 20, x: (i) => -8 - 5.4 * i, y: (j) => (j < 5 ? -4 + 1.25 * j : 3.4 + 1.25 * (j - 5)) }; // two sides of ten, with a footpath through the middle
export const FAR = { side: 9, row: 18, front: 100, x: (i) => -37.5 - 5.4 * i, y: (j) => -4 + 1.25 * j, inY: -6, outY: 8.1 }; // slots from `front` on are the six in front of the bus stop
export const GATE_X = [-8, -5.9], GATE_Y = -7.7, kerbY = (i) => 1.2 + 2.15 * i;
export const STOP = { x: -40, y: 9, w: 6, h: 3, front: 17 }, stopXY = (t) => [STOP.x + t % STOP.w, STOP.y + Math.floor(t / STOP.w)]; // the floor where the line may lie. The last row is pavement, the two above it are six parking spaces
const LOOP = [[-33.6, 12.7], [-4.6, 12.7], [-3.8, 13.6], [-4.6, 14.5], [-41, 14.5], [-41.8, 13.6], [-41, 12.7], [-33.6, 12.7]], LEGS = LOOP.slice(1).map((p, i) => Math.hypot(p[0] - LOOP[i][0], p[1] - LOOP[i][1]));
export const LAP = LEGS.reduce((a, b) => a + b, 0), DOORSTOP = LEGS[0];
export function onLoop(s) { let i = 0; s = ((s % LAP) + LAP) % LAP; while (s > LEGS[i] && i < LEGS.length - 1) s -= LEGS[i++]; const [a, b] = LOOP[i], [c, e] = LOOP[i + 1], f = s / LEGS[i]; return [a + (c - a) * f, b + (e - b) * f, (c - a) / LEGS[i], (e - b) / LEGS[i]]; }
export function slotAt(far, n) { // where a car stands, which way it points, and the lane it stands on
  if (far && n >= FAR.front) { const x = STOP.x + (n - FAR.front) + 0.5; return { x, y: 10, hx: 0, hy: 1, lane: FAR.x(0) }; }
  const q = far ? FAR : NEAR, i = Math.floor(n / q.row), k = n % q.row, right = k < q.side; return { x: q.x(i) + (right ? 1.75 : -1.75), y: q.y(k % q.side), hx: right ? 1 : -1, hy: 0, lane: q.x(i) };
}
const footing = (n) => { const s = slotAt(false, n); return -s.x + Math.abs(s.y - PATH_Y); };
const NEAR_ORDER = Array.from({ length: K.most.rows * NEAR.row }, (_, n) => n).sort((a, b) => footing(a) - footing(b) || a - b), FAR_ORDER = [...Array.from({ length: STOP.w }, (_, n) => FAR.front + STOP.w - 1 - n), ...Array.from({ length: K.most.frows * FAR.row }, (_, n) => n)];
const underLine = (S, n) => n >= FAR.front && (bus(S).line || []).some((t) => t < STOP.w * 2 && t % STOP.w === n - FAR.front); // a line across a space closes it
const real = (S, far, n) => (far ? !!bus(S) && (n >= FAR.front ? n < FAR.front + STOP.w : n < bus(S).rows * FAR.row) : !!lot(S) && n >= 0 && n < lot(S).rows * NEAR.row);
export const stays = (S, far) => ((far ? bus(S) : lot(S))?.over || []).filter(([n]) => real(S, far, n)); // the cars that stay the night, in rows that are there
export function spaces(S, far) { return (far ? FAR_ORDER : NEAR_ORDER).filter((n) => real(S, far, n) && !(far && underLine(S, n))); }

// ---------- the player's side: prices, buying, drawing ----------
const KEYS = { price: 'parking', rows: 'parking', gates: 'parking', kerb: 'parking', fprice: 'shuttle', frows: 'shuttle', buses: 'shuttle' }, FIELD = { fprice: 'price', frows: 'rows' }, field = (k) => FIELD[k] || k;
export const amount = (S, k) => S.ups[KEYS[k]]?.[field(k)];
export const WHY = { gone: 'You do not have that yet', limit: 'That is the limit', money: 'Not enough money', evening: 'That has to wait for the evening', space: 'The line has no room there', knot: 'A line cannot cross itself' };
// One action. `pay(n)` takes n dollars, or says false. Money back comes as a negative n. Returns null, or why not. { a: 'park', k, n }, or { a: 'park', k: 'line', tiles }
// `busy`: the outside of the day that is going on (or true, for a day without one).
export function actOutside(S, a, pay, busy = false) {
  const { k, n } = a;
  if (KEYS[k]) {
    const u = S.ups[KEYS[k]]; if (!u) return 'gone'; if (!Number.isInteger(n) || n < K.least[k] || n > K.most[k]) return 'limit'; const more = n - u[field(k)], cost = K.buy[k] || 0;
    if (more < 0 && busy && (k === 'rows' || k === 'frows')) return 'evening'; if (more > 0 && cost && !pay(cost * more)) return 'money'; if (more < 0 && cost) pay(-Math.round(cost * K.back) * -more); u[field(k)] = n; return null;
  }
  if (k === 'every') { if (!bus(S)) return 'gone'; if (!K.every.includes(n)) return 'limit'; bus(S).every = n; return null; }
  if (k === 'quick') { if (!lot(S)) return 'gone'; lot(S).quick = !lot(S).quick; return null; }
  if (k === 'shut' || k === 'fshut') { const u = k === 'shut' ? lot(S) : bus(S); if (!u) return 'gone'; if (u.shut) delete u.shut; else u.shut = busy?.people ? 'soon' : true; return null; } // in the middle of a day it closes tonight: who is on the way still gets in
  if (k === 'line') { if (!bus(S) || !Array.isArray(a.tiles)) return 'gone'; const why = checkLine(a.tiles); if (why) return why; bus(S).line = a.tiles.slice(); return null; }
  return 'gone';
}
export function checkLine(tiles) { // from the bus back: every tile next to the one before it, none twice
  const all = [STOP.front, ...tiles]; if (new Set(all).size !== all.length) return 'knot';
  for (let i = 1; i < all.length; i++) { const t = all[i], [x, y] = stopXY(t), [u, v] = stopXY(all[i - 1]); if (!Number.isInteger(t) || t < 0 || t >= STOP.w * STOP.h || Math.abs(x - u) + Math.abs(y - v) !== 1) return 'space'; } return null;
}
export function drawLine(rope, x, y) { // draw on from the end of the line toward a floor tile, or rub back along it. Changes `rope`
  const u = clamp(Math.floor(x) - STOP.x, 0, STOP.w - 1), v = clamp(Math.floor(y) - STOP.y, 0, STOP.h - 1), to = v * STOP.w + u;
  for (let guard = 0; guard < 20; guard++) {
    const all = [STOP.front, ...rope], end = all.at(-1); if (end === to) return null; const back = all.indexOf(to); if (back >= 0) { rope.length = back; return null; }
    const dx = u - end % STOP.w, dy = v - Math.floor(end / STOP.w), a = [Math.sign(dx), 0], b = [0, Math.sign(dy)]; let moved = false;
    for (const [p, q] of Math.abs(dx) >= Math.abs(dy) ? [a, b] : [b, a]) { const t = end + p + q * STOP.w; if ((p || q) && !all.includes(t)) { rope.push(t); moved = true; break; } } if (!moved) return 'knot';
  } return null;
}
export const lineHolds = (S) => ((bus(S)?.line || []).length + 1) * 2;
export function runningOutside(S, most = null) { // what a day costs before the buses' fuel. `most`: the most of each thing that was in use, once the day is over
  const p = most ? most.parking : lotOn(S) ? lot(S) : null, s = most ? most.shuttle : busOn(S) ? bus(S) : null, c = K.daily; let places = 0, staff = 0;
  if (p) { places += K.ups.parking.day + c.rows * p.rows; staff += c.gates * p.gates; } if (s) { places += K.ups.shuttle.day + c.frows * s.rows; staff += c.buses * s.buses; } return { places, staff, total: places + staff };
}

// ---------- who drives ----------
const word = (u) => Math.min(1, K.word[0] + K.word[1] * u.days), share = (purse) => clamp((K.purse[1] - purse) / (K.purse[1] - K.purse[0])), // the share of drivers with at least this to spend
  busWorth = (p, S) => p - (K.bother[0] + K.bother[1] * (p - K.purse[0])) - K.distrust * (1 - bus(S).trust); // what the far lot is worth to a driver: less than a space by the door, above all to people with money
const pull = (S, k) => { const u = S.ups?.[k]; return !u || u.shut ? 0 : K.more[k] * word(u) * u.trust ** 2 * share(k === 'shuttle' ? (u.price + K.bother[0] - K.bother[1] * K.purse[0]) / (1 - K.bother[1]) : u.price); };
const room = (S) => { const h = (S.history || []).slice(-2), m = h.reduce((a, r) => a + (r?.missed || 0), 0), n = h.reduce((a, r) => a + (r?.flown || 0), m); return n ? 1 - clamp((m / n - K.crowded[0]) / (K.crowded[1] - K.crowded[0])) : 1; }; // people talk: nobody new comes to an airport where people miss their planes
export const moreComing = (S) => (pull(S, 'parking') + pull(S, 'shuttle')) * room(S); // add this to how full planes are, 0 to 1. Zero without the upgrades
export function drivers(S) { const u = lotOn(S) ? lot(S) : busOn(S) ? bus(S) : null, more = moreComing(S) / 0.75; return u ? clamp((K.own * word(u) * (K.stick + (1 - K.stick) * u.trust) + more) / (1 + more)) : 0; }

// ---------- a day ----------
// Where a person is. HOME: not set out. OWN: comes by themselves, as before. TOWN: found no space, walks in from a side street.
export const HOME = 0, OWN = 1, CAR = 2, WALKING = 3, LINE = 4, BUS = 5, TOWN = 6, IN = 7, LOST = 8;
// Where a car is. YARD: waits to come onto the map. AWAY: driving off.
export const YARD = 0, ROAD = 1, PAY = 2, DRIVE = 3, PARKED = 4, KERB = 5, STOPPED = 6, AWAY = 7;
// `list`: [{ at, dep }], in seconds, `at` when they want to be at the door and `dep` when their plane's door shuts. `now` is always when the doors open, second 0.
export function makeOutside(S, list) {
  const o = { t: -K.before, tick: Math.round(-K.before / DT), people: [], cars: [], yard: [], road: [], lanes: [], kerbQ: [], kerb: [], near: {}, far: {}, q: [], buses: [], lastBus: -99, halted: 0, home: [], active: [], soon: 0, door: [], miss: [], ids: 0, events: [],
    log: { near: 0, far: 0, kerb: 0, own: 0, town: 0, full: 0, dear: 0, fees: 0, ffees: 0, trips: 0, rode: 0, wait: 0, waitN: 0, worst: 0, late: 0, lateN: 0, missed: 0, why: {}, came: 0, mostNear: 0, mostFar: 0, road: 0, kerbJam: 0, spill: 0, fullFor: 0, goodNear: 0, allNear: 0, goodFar: 0, allFar: 0, parked: 0, jamAt: 0, use: { parking: null, shuttle: null } } };
  const part = drivers(S), seed = S.seed * 53 + S.day * 7907, group = [];
  list.forEach((q, id) => {
    const r = makeRng(seed + id * 613), p = { id, at: q.at, dep: q.dep, r, look: Math.floor(r() * 1e6), pace: K.pace[0] + (K.pace[1] - K.pace[0]) * r(), purse: K.purse[0] + (K.purse[1] - K.purse[0]) * r(), drives: r() < part, st: HOME, mode: null, x: 0, y: 0, px: 0, py: 0, hx: 1, hy: 0, path: null, car: null, wait: 0, timer: 0, moving: false, eta: q.at };
    o.people.push(p); if (p.drives) group.push(p);
  });
  // People for the same plane who drive share cars.
  group.sort((a, b) => a.dep - b.dep || a.at - b.at || a.id - b.id); o.trips = [];
  for (let i = 0; i < group.length;) { const g = group[i], roll = g.r(), n = roll < K.party[0] ? 1 : roll < K.party[1] ? 2 : 3, who = []; while (who.length < n && group[i] && group[i].dep === g.dep) who.push(group[i++].id); o.trips.push({ at: Math.min(...who.map((k) => o.people[k].at)), who }); }
  for (const p of o.people) if (!p.drives) { p.st = OWN; p.mode = 'own'; o.log.own++; }
  o.trips.sort((a, b) => a.at - b.at || a.who[0] - b.who[0]); o.next = 0; o.owners = o.people.filter((p) => !p.drives).sort((a, b) => a.at - b.at || a.id - b.id); o.nextOwn = 0;
  o.byDep = o.people.slice().sort((a, b) => a.dep - b.dep || a.id - b.id); o.nextDep = 0;
  for (const far of [false, true]) for (const [n, leave] of (far ? bus(S) : lot(S))?.over || []) if (real(S, far, n)) { const s = slotAt(far, n), c = newCar(o, [], far ? 'far' : 'near'); Object.assign(c, { st: PARKED, slot: n, x: s.x, y: s.y, px: s.x, py: s.y, hx: s.hx, hy: s.hy, leave }); (far ? o.far : o.near)[n] = c; }
  refitOutside(S, o); while (o.tick < 0) tickOutside(S, o, true); return o;
}
function newCar(o, who, to) { const c = { id: o.ids++, who, to, st: YARD, x: WEST, y: ROAD_Y, px: WEST, py: ROAD_Y, hx: 1, hy: 0, path: null, slot: -1, timer: 0, stuck: 0, free: 0, leave: 0, look: 0, s: 0, lane: -1, going: false, moving: false }; c.look = (c.id * 7 + 3) % 97; o.cars.push(c); return c; }
// Something was built, sold, drawn or undone, at any moment: nobody and no car is left behind.
export function refitOutside(S, o) {
  o.nearList = lot(S) ? spaces(S, false) : []; o.farList = bus(S) ? spaces(S, true) : []; const p = lot(S), s = bus(S), gates = p ? p.gates : 1, kerb = p ? p.kerb : K.least.kerb;
  while (o.lanes.length < gates) o.lanes.push({ now: null, next: null }); while (o.kerb.length < kerb) o.kerb.push(null); o.gates = gates; o.places = kerb; // fewer than before: the last ones finish what they are doing
  for (const [far, map] of [[false, o.near], [true, o.far]]) for (const n in map) { const c = map[n]; if (!real(S, far, +n)) { if (c.st === PARKED) leaveSpace(o, c); else if (!far && c.st === DRIVE) off(S, o, c); else if (!far) delete map[n]; } } // still at the pay gate: it gets another space there
  const top = (was, u, keys) => Object.fromEntries(keys.map((k) => [k, Math.max(was?.[k] || 0, u[k])]));
  if (lotOn(S)) o.log.use.parking = top(o.log.use.parking, p, ['rows', 'gates']); if (busOn(S)) o.log.use.shuttle = top(o.log.use.shuttle, s, ['rows', 'buses']);
  o.want = s ? (busOn(S) || o.q.length || o.people.some((q) => q.mode === 'far' && q.st < IN && q.st > OWN) ? s.buses : 0) : 0;
}
const freeNear = (S, o, day) => { const quick = lot(S).quick; if (day) for (const n of o.nearList) if (quick && n < NEAR.row && !o.near[n]) return n; for (const n of o.nearList) if (!(quick && n < NEAR.row) && !o.near[n]) return n; return -1; };
const freeFar = (o) => { for (const n of o.farList) if (!o.far[n]) return n; return -1; };
const say = (o, k, x, y, n) => { o.events.push({ k, x, y, n, t: o.t }); if (o.events.length > 40) o.events.shift(); };

const booked = (o) => o.active.reduce((n, a) => n + (a.mode === 'near'), 0) + o.yard.concat(o.road).reduce((n, c) => n + (c.to === 'near'), 0); // on their way to the car park. With a far lot, signs along the road send the next ones there in time
function choose(S, o, trip) { // a car load sets out: where will they park?
  const all = trip.who.map((i) => o.people[i]), p = all.find((q) => q.st === HOME); if (!p) return; const u = lot(S), s = bus(S); let near = -1, far = -1, dear = false, full = false;
  if (!outsideOn(S)) { alone(o, all); return; }
  const deal = lotOn(S) ? clamp((p.purse - u.price) / p.purse) : 0, night = p.look % 1000 / 1000 < K.night[0] + (K.night[1] - K.night[0]) * deal, swift = !night && lotOn(S) && u.quick && p.purse >= u.price + K.quickMore;
  if (lotOn(S)) { if (p.purse < u.price) dear = true; else if (freeNear(S, o, swift) < 0 || (busOn(S) && booked(o) >= o.nearList.reduce((n, k) => n + !o.near[k], 0))) full = true; else near = p.purse - u.price; }
  if (busOn(S)) { const v = busWorth(p.purse, S) - s.price; if (v >= 0) { if (freeFar(o) >= 0) far = v; else full = true; } }
  const mode = near < 0 && far < 0 ? 'kerb' : near >= far ? 'near' : 'far'; if (full) o.log.full += all.length; else if (dear && mode === 'kerb') o.log.dear += all.length; if (full && mode === 'kerb' && !lotOn(S)) o.log.allFar += all.length;
  if (mode === 'kerb' && !full && p.look % 991 / 991 < K.ride) { alone(o, all); return; } // too dear, so they take the town bus instead, as they used to
  for (const q of all) { q.mode = mode; o.log[mode]++; }
  if (mode === 'far') { const early = K.soon[0] + (K.soon[1] - K.soon[0]) * (p.look % 983 / 983); trip.at -= early; for (const q of all) { q.at -= early; q.eta = q.at; } }
  o.active.push({ go: trip.at - K.plan[mode], who: trip.who, mode, day: swift, night: mode === 'far' ? p.look % 997 / 997 < K.nightFar : night });
}
function alone(o, all) { for (const q of all) if (q.st === HOME) { q.st = OWN; q.mode = 'own'; o.log.own++; o.owners.push(q); } o.owners.sort((a, b) => a.at - b.at || a.id - b.id); o.nextOwn = o.owners.findIndex((q) => q.st === OWN); }
function setOut(S, o, a) {
  const c = newCar(o, a.who, a.mode); c.day = a.day; c.night = a.night; for (const i of a.who) if (o.people[i].st === HOME) { o.people[i].st = CAR; o.people[i].car = c; }
  if (a.mode !== 'far') { o.yard.push(c); return; }
  const n = busOn(S) ? freeFar(o) : -1; if (n < 0) { c.to = 'kerb'; for (const i of a.who) o.people[i].mode = 'kerb'; o.log.far -= a.who.length; o.log.kerb += a.who.length; o.log.full += a.who.length; o.log.allFar += a.who.length; o.yard.push(c); return; } // the far lot filled up on the way
  take(o, c, n); const s = slotAt(true, n); c.x = c.px = WEST; c.y = c.py = FAR.inY; c.st = DRIVE; c.path = n >= FAR.front ? [[s.lane, FAR.inY], [s.lane, FAR.outY], [s.x, FAR.outY], [s.x, s.y]] : [[s.lane, FAR.inY], [s.lane, s.y], [s.x, s.y]];
}
const take = (o, c, n) => { c.slot = n; (c.to === 'far' ? o.far : o.near)[n] = c; };
function leaveSpace(o, c) {
  const far = c.to === 'far', s = slotAt(far, c.slot), map = far ? o.far : o.near; if (map[c.slot] === c) delete map[c.slot];
  c.st = AWAY; c.going = false; c.path = far ? [[s.lane, Math.min(s.y, FAR.outY)], [s.lane, FAR.outY], [WEST, FAR.outY]] : [[s.lane, s.y], [s.lane, OUT_Y], [PASS_X, OUT_Y], [PASS_X, SOUTH]]; if (far && c.slot >= FAR.front) c.path = [[s.x, FAR.outY], [WEST, FAR.outY]];
}
const riders = (o, c) => c.who.map((i) => o.people[i]).filter((p) => p.st === CAR);
function getOut(o, c, path) { for (const p of riders(o, c)) { p.st = WALKING; p.x = p.px = c.x + (p.id % 3) * 0.3 - 0.3; p.y = p.py = c.y; p.path = path(p); p.car = null; } }
const wob = (p) => (p.look % 7 - 3) * 0.12;
const toDoor = (p, ...way) => [...way, DOOR].map(([x, y], i, all) => [x + (i < all.length - 1 ? wob(p) : 0), y + wob(p)]);

function go(q, speed) { // along a path. True at its end
  let by = speed * DT; q.moving = false;
  while (q.path.length && by > 0) { const [x, y] = q.path[0], dx = x - q.x, dy = y - q.y, n = Math.hypot(dx, dy); if (n > 0.02) { q.hx = dx / n; q.hy = dy / n; q.moving = true; } if (n <= by) { q.x = x; q.y = y; by -= n; q.path.shift(); } else { q.x += dx / n * by; q.y += dy / n * by; by = 0; } }
  return !q.path.length;
}
function drive(S, o, c, speed) { // among other cars: wait behind one that is close ahead, but never for long
  if (c.free > 0) c.free -= DT; else for (const e of o.movers) if (e !== c) { const dx = e.x - c.x, dy = e.y - c.y, n = dx * dx + dy * dy; if (n < 4 && n > 0.0001 && (dx * c.hx + dy * c.hy) > Math.sqrt(n) * 0.75 && e.hx * c.hx + e.hy * c.hy > -0.5) { c.stuck += DT; c.moving = false; if (c.stuck > K.blocked) { c.stuck = 0; c.free = 1; } return false; } }
  return go(c, speed);
}
function arrived(o, c) { // in its space
  const far = c.to === 'far', s = slotAt(far, c.slot); c.st = PARKED; c.x = s.x; c.y = s.y; c.hx = s.hx; c.hy = s.hy; c.moving = false; const [a, b] = K.stay; c.leave = c.night ? 1e6 : o.t + a + (b - a) * ((c.id * 37 % 100) / 100);
  if (!riders(o, c).length) { c.leave = o.t + 1; return; } // everyone gave up on the way: home again
  if (far) { o.log.ffees += c.fee; say(o, 'cash', c.x, c.y, c.fee); getOut(o, c, (p) => (c.slot >= FAR.front ? [[s.x + 0.5, s.y - 1.4], tail(o)] : [[s.lane + wob(p), s.y], [s.lane + wob(p), FAR.outY + 0.4], tail(o)])); } else getOut(o, c, (p) => toDoor(p, [s.lane, s.y], [s.lane, PATH_Y], [-4, PATH_Y]));
}
const tail = (o) => { const t = o.rope.at(-1), [x, y] = stopXY(t); return [x + 0.5, y + 0.5]; };
const drop = (o, p) => { const k = o.q.indexOf(p); if (k >= 0) o.q.splice(k, 1); };
function reach(o, p) { const l = o.log, late = o.t - p.at; p.st = IN; p.doorAt = o.t; p.moving = false; o.door.push(p.id); l.came++; if (p.mode !== 'own') { l.late += clamp(late - K.late, 0, 30); if (late > K.late) l.lateN++; const good = late <= K.late; if (p.mode !== 'far') { l.allNear++; if (good && !p.towned) { l.goodNear++; if (p.mode === 'near') l.parked++; } } else { l.allFar++; if (good) { l.goodFar++; l.parked++; } } } }
function giveUp(o, p) {
  const l = o.log, why = p.mode === 'far' ? 'shuttle' : p.towned ? 'full' : p.mode === 'kerb' ? 'kerb' : 'gate'; drop(o, p); for (const b of o.buses) b.on = b.on.filter((i) => i !== p.id); // the car drives on to its place, and home again
  if (p.st !== HOME && p.st !== OWN) say(o, 'miss', p.st === CAR && p.car ? p.car.x : p.x, p.st === CAR && p.car ? p.car.y : p.y, why); p.st = LOST; p.why = why; l.missed++; l.why[why] = (l.why[why] || 0) + 1; if (p.mode === 'far') l.allFar++; else if (p.mode !== 'own') l.allNear++; o.miss.push(p.id);
}

function roads(S, o) {
  const u = lot(S), L = ROAD_END - WEST, l = o.log;
  while (o.yard.length && (!o.road.length || o.road.at(-1).s > K.gap)) { const c = o.yard.shift(); c.st = ROAD; c.s = 0; c.y = c.py = ROAD_Y; o.road.push(c); }
  for (let i = 0; i < o.road.length; i++) { const c = o.road[i], was = c.s; c.s = Math.max(c.s, Math.min(c.s + K.road * DT, i ? o.road[i - 1].s - K.gap : L)); c.x = WEST + c.s; c.moving = c.s > was + 0.001; }
  const c = o.road[0]; if (c && c.s >= L - 0.01) dispatch(S, o, c, u);
  // The pay gates
  o.lanes.forEach((lane, i) => {
    if (!lane.now && lane.next) { lane.now = lane.next; lane.next = null; lane.now.path = [[GATE_X[i], GATE_Y]]; lane.now.timer = K.pay; }
    if (lane.next) go(lane.next, K.lot); const c = lane.now; if (!c) return; if (c.path.length) { go(c, K.lot); return; } c.moving = false; c.timer -= DT; if (c.timer > 0) return; lane.now = null; if (c.fee) { l.fees += c.fee; say(o, 'cash', c.x, c.y, c.fee); }
    if (o.near[c.slot] !== c) { const n = lotOn(S) ? freeNear(S, o, c.day) : -1; if (n < 0) { off(S, o, c); return; } take(o, c, n); } const s = slotAt(false, c.slot); c.st = DRIVE; c.path = [[c.x, IN_Y], [s.lane, IN_Y], [s.lane, s.y], [s.x, s.y]];
  });
  if (o.lanes.length > o.gates && !o.lanes.at(-1).now && !o.lanes.at(-1).next) o.lanes.pop();
  // The drop-off by the door
  o.kerbQ.forEach((c, i) => { c.path = [...(c.x < PASS_X - 0.01 && c.y < ROAD_Y + 0.5 ? [[PASS_X, ROAD_Y]] : []), [PASS_X + 0.5, -1.2 - 2.1 * i]]; if (Math.hypot(c.path.at(-1)[0] - c.x, c.path.at(-1)[1] - c.y) > 0.05) go(c, K.lot); else c.moving = false; });
  const first = o.kerbQ[0]; if (first && first.y > -1.4) { let at = -1; for (let i = 0; i < o.places; i++) if (!o.kerb[i]) at = i; else if (o.kerb[i].st === KERB) { at = -1; break; } if (at >= 0) { o.kerbQ.shift(); o.kerb[at] = first; first.lane = at; first.path = [[PASS_X + 0.4, kerbY(at) - 1.1], [KERB_X, kerbY(at)]]; first.timer = K.drop + K.dropMore * (first.who.length - 1); } }
  o.kerb.forEach((c, i) => { if (!c) return; if (c.st === KERB) { if (go(c, K.lot)) { c.st = STOPPED; c.hx = 0; c.hy = 1; } return; } c.moving = false; c.timer -= DT; if (c.timer <= 0) { getOut(o, c, (p) => toDoor(p, [-0.7, c.y])); o.kerb[i] = null; c.st = AWAY; c.path = [[PASS_X, c.y + 1.8], [PASS_X, SOUTH]]; } });
  if (o.kerb.length > o.places && !o.kerb.at(-1)) o.kerb.pop();
}
function off(S, o, c) { // no space after all: they find one in town, and walk back
  const who = riders(o, c); if (o.near[c.slot] === c) delete o.near[c.slot]; for (const p of who) { p.st = TOWN; p.towned = true; p.timer = K.town[0] - 7 + (K.town[1] - K.town[0]) * (p.look % 100 / 100); p.car = null; o.log.town++; } if (who.length) say(o, 'full', c.x, c.y);
  c.st = AWAY; c.path = c.y > ROAD_Y + 1 ? [[c.x, IN_Y], [-3.6, IN_Y], [PASS_X, OUT_Y], [PASS_X, SOUTH]] : [[PASS_X, ROAD_Y], [PASS_X, SOUTH]];
}
function dispatch(S, o, c, u) { // the front car on the road: into a gate lane, to the drop-off, or on into town. While it has to wait, so does everyone behind it
  if (!riders(o, c).length) { o.road.shift(); off(S, o, c); return; }
  if (c.to === 'near') {
    const n = lotOn(S) ? freeNear(S, o, c.day) : -1; if (n < 0) { o.road.shift(); off(S, o, c); return; }
    for (let i = 0; i < o.gates; i++) if (!o.lanes[i].next) return enter(); return;
    function enter() { let i = -1; const empty = (j) => !o.lanes[j].now && !o.lanes[j].next; /* a car that waits there goes first */ for (let j = 0; j < o.gates && i < 0; j++) if (empty(j)) i = j; for (let j = 0; j < o.gates && i < 0; j++) if (!o.lanes[j].next) i = j; o.road.shift(); take(o, c, n); c.fee = u.price + (u.quick && n < NEAR.row ? K.quickMore : 0); c.st = PAY; c.path = [[GATE_X[i], ROAD_Y + 0.5]]; if (empty(i)) { o.lanes[i].now = c; c.path.push([GATE_X[i], GATE_Y]); c.timer = K.pay; } else o.lanes[i].next = c; }
  }
  if (o.kerbQ.length < 4) { o.road.shift(); c.st = KERB; o.kerbQ.push(c); }
}
function shuttles(S, o) {
  const s = bus(S), l = o.log, B = K.bus, step = B.speed * DT;
  // More or fewer buses than there should be
  if (o.buses.length > o.want) { const i = o.buses.findLastIndex((b) => !b.on.length && b.st !== 'out'); if (i >= 0) o.buses.splice(i, 1); }
  const ahead = (from, me) => { let m = LAP; for (const b of o.buses) if (b !== me) { const n = ((b.s - from) % LAP + LAP) % LAP; if (n === 0 && me && b.id > me.id) continue; m = Math.min(m, n); } return m; };
  if (o.buses.length < o.want) { const at = o.buses.length ? LAP - 9 : 0; if (ahead(at) > B.gap && !o.buses.some((b) => ((at - b.s) % LAP + LAP) % LAP < B.gap)) o.buses.push({ id: o.ids++, s: at, ps: at, st: at ? 'back' : 'load', on: [], open: false, timer: 0, moving: false }); }
  // The line
  const cap = o.rope.length * 2, over = Math.max(0, o.q.length - cap); if (over) l.spill += over * DT;
  o.q.forEach((p, k) => {
    p.wait += DT; let x, y; if (k < cap) { [x, y] = stopXY(o.rope[k >> 1]); x += k & 1 ? 0.72 : 0.28; y += 0.5; } else { const m = k - cap, [a, b] = stopXY(o.rope.at(-1)); x = a - 0.4 - (m % 4) * 0.5; y = b + 0.2 + (Math.floor(m / 4) % 4) * 0.45 - (b > 10 ? 1 : 0); }
    const dx = x - p.x, dy = y - p.y, n = Math.hypot(dx, dy), by = K.linePace * DT; p.moving = n > by; if (n > by) { p.x += dx / n * by; p.y += dy / n * by; p.hx = dx / n; p.hy = dy / n; } else { p.x = x; p.y = y; }
  });
  for (const b of o.buses) {
    b.ps = b.s; b.moving = false;
    if (b.st === 'load') {
      b.timer -= DT; const p = o.q[0], [x, y] = stopXY(STOP.front), ready = p && (Math.hypot(p.x - x - 0.5, p.y - y - 0.5) < 0.8 || p.wait > 6);
      if (!b.open) { if (o.q.length >= B.seats || (o.q.length && o.t - o.lastBus >= (s?.every || 8))) b.open = true; else continue; } // the doors open when it is time to go, or when the line would fill it
      if (b.on.length < B.seats && ready) { if (b.timer <= 0) { o.q.shift(); p.st = BUS; p.moving = false; b.on.push(p.id); b.timer = B.on * (o.q.length > cap ? B.crowd : 1); l.wait += p.wait; l.waitN++; l.worst = Math.max(l.worst, p.wait); } } else if (b.on.length && b.timer <= 0) { b.st = 'out'; b.open = false; o.lastBus = o.t; l.trips++; l.rode += b.on.length; }
      continue;
    }
    if (b.st === 'off') { b.timer -= DT; if (b.timer <= 0) { const p = o.people[b.on.shift()]; if (p) { p.st = WALKING; p.x = p.px = -5; p.y = p.py = 11.8; p.path = toDoor(p, [-3.4, 8]); b.timer = B.off; } else b.st = 'back'; } continue; }
    const to = b.st === 'out' ? DOORSTOP : LAP, by = Math.min(step, to - b.s, Math.max(0, ahead(b.s, b) - B.gap)); if (by > 0) { b.s += by; b.moving = true; }
    if (b.s >= to - 0.001) { if (b.st === 'out') { b.st = 'off'; b.timer = 0.4; } else { b.s = b.ps = 0; b.st = 'load'; b.timer = 0.3; } }
  }
}
// One step. Returns the ids of the people who reach the door now (`door`) and of those who gave up (`miss`).
export function tickOutside(S, o, early = false) {
  o.tick++; o.t = r1(o.tick * DT); const t = o.t; if (early || !o.held) { o.door = o.held ? o.door : []; o.miss = o.held ? o.miss : []; o.held = early; } else { o.held = false; } // whoever gets here before the doors open waits for them
  for (const p of o.people) if (p.st > OWN && p.st < IN) { p.px = p.x; p.py = p.y; } for (const c of o.cars) { c.px = c.x; c.py = c.y; }
  o.rope = [STOP.front, ...(bus(S)?.line || [])];
  while (o.next < o.trips.length && o.trips[o.next].at - K.plan.far - K.soon[1] <= t) choose(S, o, o.trips[o.next++]);
  for (let i = 0; i < o.active.length; i++) if (o.active[i].go <= t) { setOut(S, o, o.active[i]); const c = o.cars.at(-1); if (c.to === 'far') c.fee = bus(S)?.price || 0; o.active.splice(i--, 1); }
  while (o.nextOwn >= 0 && o.nextOwn < o.owners.length && o.owners[o.nextOwn].at <= t) { const p = o.owners[o.nextOwn++]; if (p.st === OWN) reach(o, p); }
  roads(S, o); o.movers = o.cars.filter((c) => c.st === DRIVE || (c.st === AWAY && c.path)); const near = o.nearList.length, used = Object.keys(o.near).length, farUsed = Object.keys(o.far).length, slow = near ? 1 - K.search * clamp(used / near) ** 6 : 1;
  for (const c of o.movers) if (c.st === DRIVE) { if (drive(S, o, c, K.lot * (c.to === 'near' ? slow : 1))) arrived(o, c); } else if (drive(S, o, c, K.road)) c.st = -1;
  for (const c of o.cars) if (c.st === PARKED && c.leave <= t && !c.going) { c.going = true; const s = slotAt(c.to === 'far', c.slot); if (c.to === 'far' || c.who.some((i) => o.people[i].st === LOST && o.people[i].car === c)) leaveSpace(o, c); else o.home.push({ x: DOOR[0], y: DOOR[1], px: DOOR[0], py: DOOR[1], hx: -1, hy: 0, look: c.look * 31, car: c, moving: true, path: [[-4, PATH_Y], [s.lane, PATH_Y], [s.lane, s.y]] }); } // its owner lands, and walks to it
  for (const h of o.home) { h.px = h.x; h.py = h.y; if (go(h, 2.3)) { h.done = true; if (h.car.st === PARKED) leaveSpace(o, h.car); } } o.home = o.home.filter((h) => !h.done); if (o.cars.some((c) => c.st === -1)) o.cars = o.cars.filter((c) => c.st !== -1);
  for (const p of o.people) if (p.st === WALKING) { if (go(p, p.pace)) { if (p.mode === 'far' && p.wait === 0 && p.x < -20) { p.st = LINE; p.wait = DT; o.q.push(p); } else reach(o, p); } } else if (p.st === TOWN) { p.timer -= DT; if (p.timer <= 0) { p.st = WALKING; p.x = p.px = -1; p.y = p.py = 19; p.path = toDoor(p, [-0.9, 8]); } }
  shuttles(S, o);
  if (o.sky) { for (const p of o.byDep) if (p.st < IN && p.dep <= t) giveUp(o, p); } /* with a control tower planes don't leave in order */ else while (o.nextDep < o.byDep.length && o.byDep[o.nextDep].dep <= t) { const p = o.byDep[o.nextDep++]; if (p.st < IN) giveUp(o, p); }
  const l = o.log; l.mostNear = Math.max(l.mostNear, used); l.mostFar = Math.max(l.mostFar, farUsed); if (o.kerbQ.length > 2) l.kerbJam += DT; o.halted = o.road.reduce((n, c) => n + !c.moving, 0); if (o.halted > 2) l.road += DT; if (near && lotOn(S) && used >= near) l.fullFor += DT;
  if (o.want === 0 && busOn(S)) refitOutside(S, o); return o;
}
export const roadsClear = (o) => !o.yard.length && !o.road.length && !o.kerbQ.length && !o.kerb.some(Boolean) && !o.cars.some((c) => c.st !== PARKED);
// When a person will be at the door, as it looks now. For the forecast at security.
export function eta(o, p) { const left = p.st === CAR ? 11 + (p.car?.st === ROAD ? o.road.indexOf(p.car) * 0.8 : 0) + (p.mode === 'far' ? 24 : 0) : p.st === WALKING ? (p.mode === 'far' && p.x < -20 ? 28 : Math.hypot(p.x, p.y - 4.5) / p.pace) : p.st === LINE ? 16 + Math.floor(o.q.indexOf(p) / K.bus.seats) * 12 : p.st === BUS ? 9 : p.st === TOWN ? p.timer + 7 : 0; return Math.max(p.at, o.t + left); }

// ---------- the evening ----------
export function closeOutside(S, o) { // the day is over: money, trust, and the cars that stay the night. Changes S.ups. Call it once
  const l = o.log, smooth = l.goodNear + l.goodFar, use = l.use, cost = runningOutside(S, use), fuel = l.trips * K.trip, all = Math.max(1, l.came + l.missed), keep = (map) => Object.entries(map).map(([n, c]) => [+n, c.night ? r1(-K.before + 8 + (c.id * 53 % 100) * 1.6) : r1(-K.before + 4 + c.id * 29 % 40)]).sort((a, b) => a[0] - b[0]);
  const r = { near: l.near, far: l.far, kerb: l.kerb, own: l.own, town: l.town, full: l.full, dear: l.dear, fees: l.fees, ffees: l.ffees, fuel, trips: l.trips, rode: l.rode, wait: l.waitN ? r1(l.wait / l.waitN) : 0, worst: r1(l.worst), late: l.lateN, missed: l.missed, why: { ...l.why }, mostNear: l.mostNear, mostFar: l.mostFar, spaces: o.nearList.length, fspaces: o.farList.length, places: cost.places, staff: cost.staff, income: l.fees + l.ffees, profit: Math.round(l.fees + l.ffees - fuel - cost.total), off: r1(clamp(l.late / all * K.offFor, 0, K.offEase) - K.lift * Math.min(1, l.parked / all / K.liftAt) * clamp(1 - 3 * (1 - smooth / Math.max(1, l.allNear + l.allFar))) + 0) };
  const next = (u, good, n) => { if (n) u.trust = Math.round(clamp(u.trust + (good / n - u.trust) * K.drift) * 1000) / 1000; u.days++; };
  if (lot(S)) { lot(S).over = keep(o.near).filter(([n]) => real(S, false, n)); if (use.parking) next(lot(S), l.goodNear, l.allNear); } if (bus(S)) { bus(S).over = keep(o.far).filter(([n]) => real(S, true, n)); if (use.shuttle) next(bus(S), l.goodFar, l.allFar); }
  for (const u of [lot(S), bus(S)]) if (u?.shut) u.shut = true;
  r.trust = [lot(S)?.trust ?? null, bus(S)?.trust ?? null]; r.notes = notes(S, o, r); return r;
}
function notes(S, o, r) { // what helped and what hurt, worst first, each with a place and something that can still be done. The same shape as the evening's own list
  const out = [], u = lot(S), s = bus(S), l = o.log, add = (v, good, text, fix, x, y, ref) => v > 0 && out.push({ v, good, text, fix, x, y, ref }), n = (k, one) => `${k} ${k === 1 ? 'person' : 'people'} ${one}`, tight = o.nearList.length && l.fullFor > 15;
  const grow = u && u.rows < K.most.rows ? 'add a row' : '', dearer = u && u.price < 12 ? 'ask a higher price' : '', far = s || (S.flown ?? 1e9) < K.ups.shuttle.at.flown ? '' : 'get shuttles', or = (...list) => { const q = list.filter(Boolean).slice(0, 2).join(', or '); return q ? q[0].toUpperCase() + q.slice(1) : 'It was as good as it gets'; };
  if (u) {
    add(l.town * 0.9 + (tight ? 4 : 0) + l.full * 0.25, false, l.town ? `The car park was full. ${n(l.town, 'had to park in town')}` : 'The car park was full for a while', or(grow, s ? (s.trust < 0.6 && 'make the shuttles better') : far, dearer), NEAR.x(0), 2, 'parking');
    add(l.kerbJam * 0.7 + (l.why.kerb || 0) * 3, false, 'Cars jammed at the drop-off', or(l.dear > l.full && u.price > 4 && 'lower the parking price', u.kerb < K.most.kerb && 'add a drop-off place', grow), KERB_X, -2, 'kerb');
    add(l.road * 0.6 + (l.why.gate || 0) * 3, false, 'Cars waited on the road', or(l.kerbJam > l.road && u.kerb < K.most.kerb && 'add a drop-off place', u.gates < K.most.gates && 'add a pay gate', u.kerb < K.most.kerb && 'add a drop-off place'), ROAD_END, ROAD_Y, 'gates');
    if (!u.shut) add(l.mostNear < r.spaces * 0.5 ? 7 : 0, false, 'Half the car park stayed empty', or(u.price > 4 && 'lower the price', u.quick && 'open the short-stay row to all', u.rows > 1 && 'sell a row'), NEAR.x(u.rows - 1), 2, 'parking');
    add(l.fees / 30, true, `The car park earned $${l.fees}`, '', NEAR.x(0), 2, 'parking');
  }
  if (s && l.waitN) {
    add(Math.max(0, r.wait - 11) * 1.6 + (l.why.shuttle || 0) * 2.5, false, l.why.shuttle ? `${n(l.why.shuttle, 'missed planes on the way from the far lot')}` : `People waited ${Math.round(r.wait)} seconds for a shuttle`, or(s.buses < K.most.buses && 'buy a bus', s.every > 8 && 'send buses more often', l.spill > 30 && 'draw a longer line at the stop'), -35, 11, 'shuttle');
    add(l.spill / 14, false, 'People crowded around the shuttle, so getting on was slow', or((s.line || []).length < 17 && 'draw a longer line at the stop', s.buses < K.most.buses && 'buy a bus'), -37, 10, 'stop'); if (r.wait < 9) add(l.rode / 9, true, `Shuttles brought ${n(l.rode, 'without long waits')}`, '', -35, 11, 'shuttle');
    if (l.trips > 12 && l.rode / l.trips < 4) add(5, false, `Buses were nearly empty: ${r1(l.rode / l.trips)} people each`, or(s.every < 25 && 'send them less often', s.buses > 1 && 'sell a bus', s.price > 2 && 'lower the far price'), -20, 12.7, 'shuttle');
  }
  return out.filter((q) => q.v > 1).sort((a, b) => b.v - a.v);
}
// What a save says about parking, made safe: anything missing, broken or out of range becomes what a new one has. Returns only `parking` and `shuttle`, and only if they were there.
// A car left overnight in a row that was sold while the lot was closed stays in the save: it counts again if the row is bought back.
export function cleanOutside(ups) {
  const out = {}, whole = (v, a, b, or) => (Number.isInteger(v) && v >= a && v <= b ? v : or), few = (list, far, u) => (Array.isArray(list) ? list : []).filter((q, i, all) => Array.isArray(q) && Number.isInteger(q[0]) && Number.isFinite(q[1]) && real({ ups: { parking: { ...u, rows: K.most.rows }, shuttle: { ...u, rows: K.most.frows } } }, far, q[0]) && all.findIndex((e) => e?.[0] === q[0]) === i).map(([n, t]) => [n, t]);
  for (const k of ['parking', 'shuttle']) { const q = ups?.[k]; if (!q || typeof q !== 'object') continue; const u = JSON.parse(JSON.stringify(K.ups[k].start)); for (const [id, of] of Object.entries(KEYS)) if (of === k) u[field(id)] = whole(q[field(id)], K.least[id], K.most[id], u[field(id)]);
    u.days = whole(q.days, 0, 1e6, 0); if (Number.isFinite(q.trust)) u.trust = clamp(q.trust); if (q.shut) u.shut = true; if (k === 'parking') u.quick = !!q.quick; else { if (K.every.includes(q.every)) u.every = q.every; if (Array.isArray(q.line) && !checkLine(q.line)) u.line = q.line.slice(); } u.over = few(q.over, k === 'shuttle', u); out[k] = u; } return out;
}
// During the day: trouble right now, worst first. level 1 is yellow, 2 is red.
export function warnOutside(S, o) {
  const out = [], u = lot(S), s = bus(S), cap = lineHolds(S), oldest = o.q.reduce((m, p) => Math.max(m, p.wait), 0), add = (level, text, x, y, ref) => out.push({ level, text, x, y, ref });
  if (o.kerbQ.length > 2) add(o.kerbQ.length > 3 ? 2 : 1, 'Drop-off is jammed', KERB_X, -2, 'kerb'); if (o.halted > 5) add(o.halted > 13 ? 2 : 1, 'Cars are backing up', ROAD_END, ROAD_Y, 'gates');
  if (lotOn(S)) { const free = o.nearList.reduce((n, k) => n + !o.near[k], 0); if (!free) add(o.road.some((c) => c.to === 'near') ? 2 : 1, 'Car park is full', NEAR.x(0), 2, 'parking'); }
  if (s && o.q.length) { if (oldest > 22) add(oldest > 32 ? 2 : 1, 'Long wait for a shuttle', -35, 11, 'shuttle'); else if (o.q.length > cap + 4) add(1, 'The shuttle line is too short', -37, 10, 'stop'); } return out.sort((a, b) => b.level - a.level);
}
// Tomorrow, as it looks this evening: plays the whole day through with the list you give it. `level` 0 copes, 1 is tight, 2 is trouble. About as much work as the day itself, so call it once and keep the answer.
export function outlookOutside(S, list) {
  const s = JSON.parse(JSON.stringify({ seed: S.seed, day: S.day, flown: S.flown, history: S.history, ups: S.ups })); if (!outsideOn(s)) return { level: 0, text: '', fix: '', report: null }; const o = makeOutside(s, list), end = Math.max(0, ...list.map((p) => p.dep)) + 1; while (o.t < end) tickOutside(s, o); const r = closeOutside(s, o), bad = r.notes.find((q) => !q.good), hurt = r.missed + r.town, level = r.off >= 2 || hurt > Math.max(4, o.people.length * 0.02) || (bad?.ref === 'shuttle' && bad.v > 25) ? 2 : hurt > 3 || (bad && bad.v > 9) ? 1 : 0;
  const what = { parking: 'The car park will be too full', kerb: 'The drop-off will jam', gates: 'Cars will back up on the road', shuttle: 'The shuttles will not keep up', stop: 'The shuttle line will be too short' }; return { level, text: level ? what[bad?.ref] || '' : '', fix: level ? bad?.fix || '' : '', ref: bad?.ref, report: r };
}

// ---------- the buttons, as plain facts, so that any page can show them ----------
export function cardOutside(S, k, o = null) {
  const step = (id, label, small, show = (v) => v, unit = '') => { const n = amount(S, id), cost = K.buy[id], more = n < K.most[id] ? { a: 'park', k: id, n: n + 1 } : null, less = n > K.least[id] ? { a: 'park', k: id, n: n - 1 } : null; return { id, label, small, value: String(show(n)) + unit, more, less, cost: cost || 0 }; }, plus = (id) => { const d = K.daily[id]; return `$${K.buy[id]}${d ? `, $${d} a day` : ''}`; };
  if (k === 'parking') { const u = lot(S); if (!u) return null; const all = spaces(S, false).length, used = o ? Object.keys(o.near).length : stays(S, false).length;
    return { title: 'Car park', load: { text: `${Math.min(used, all)} of ${all} spaces taken`, k: used / all }, rows: [step('price', 'Price to park', u.price < 5 ? 'Cheap: fills early' : u.price < 9 ? 'Fair' : 'Dear: more drop-offs', (v) => (v ? `$${v}` : 'Free')), step('rows', 'Rows of 20', plus('rows')), step('gates', 'Pay gates', plus('gates')), step('kerb', 'Drop-off places', plus('kerb'))], toggles: [{ id: 'quick', text: u.quick ? 'Open the near row to all' : `Near row: short stays, +$${K.quickMore}`, act: { a: 'park', k: 'quick' }, on: u.quick }, { id: 'shut', text: u.shut === 'soon' ? 'Stay open tomorrow' : u.shut ? 'Open the car park' : 'Close the car park', act: { a: 'park', k: 'shut' }, on: !!u.shut }] }; }
  const u = bus(S); if (!u) return null; const all = spaces(S, true).length, used = o ? Object.keys(o.far).length : stays(S, true).length, i = K.every.indexOf(u.every);
  return { title: 'Shuttles', load: { text: `${Math.min(used, all)} of ${all} far spaces taken`, k: used / all }, rows: [step('fprice', 'Far lot price', 'Bus ride included', (v) => (v ? `$${v}` : 'Free')), step('buses', 'Buses', plus('buses')), { id: 'every', label: 'A bus every', small: `$${K.trip} a round`, value: `${u.every} s`, more: i < K.every.length - 1 ? { a: 'park', k: 'every', n: K.every[i + 1] } : null, less: i > 0 ? { a: 'park', k: 'every', n: K.every[i - 1] } : null, cost: 0 }, step('frows', 'Rows of 18', plus('frows'))], line: `Holds ${lineHolds(S)} people`, toggles: [{ id: 'fshut', text: u.shut === 'soon' ? 'Stay open tomorrow' : u.shut ? 'Open the far lot' : 'Close the far lot', act: { a: 'park', k: 'fshut' }, on: !!u.shut }] };
}

// ---------- joining: the game's own day `d` (from makeDay in sim.js) ----------
export function joinDay(S, d) { if (!outsideOn(S)) return null; const who = d.people.slice(); who.forEach((p, i) => { p.oid = i; }); const o = makeOutside(S, who.map((p) => ({ at: p.at, dep: d.flights[p.f].dep - N.boardClose }))); o.who = who; o.sky = !!d.air; d.out = o; return o; }
// Call this first in every tick, with the time that tick will have. It puts whoever reaches the door at the front of the game's own list, which then lets them in as always.
export function stepJoined(S, d, t) {
  const o = d.out; tickOutside(S, o); const list = d.people, front = (p, i) => { const j = list.indexOf(p, i); if (j < 0) return false; const q = list[i]; list[i] = p; list[j] = q; p.id = i; q.id = j; return true; };
  for (const id of o.miss) { const p = o.who[id]; if (!front(p, d.next)) continue; d.next++; p.st = 7; p.why = 'parking'; p.x = p.px = p.tx = -1; p.y = p.py = p.ty = 4.5; d.log.missed++; d.log.why.parking = (d.log.why.parking || 0) + 1; } // 7 is GONE in sim.js
  let n = d.next; for (const id of o.door) { const p = o.who[id]; if (front(p, n)) { p.lOut = Math.max(0, o.t - o.people[id].at); p.at = t; n++; } }
  if (o.tick % 10 === 0) for (let i = n; i < list.length; i++) list[i].at = eta(o, o.people[list[i].oid]); for (let i = n; i < list.length; i++) if (list[i].at <= t) list[i].at = t + 0.5;
}
