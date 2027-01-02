// One day in the terminal, in fixed steps. Same terminal, seed and actions: same day. No DOM, no clock, no Math.random.
import { N, UPGRADES } from './numbers.js';
import { makeRng } from './rng.js';
import { moreComing, joinDay, stepJoined } from './parking.js';
import { dropBag } from './baggage.js';
import { fuller, towerOn, openSky, fly, GONE as FLOWN } from './tower.js';
import { adFill, freeDrinks, mealPays, prettyIn, notice, niceOf } from './extras.js';
import { makeWorld, field, standing, nooks, walled, T, X, Y, HX, SIZE, STRIDE, ROWS, DEEP, KINDS, ends, lounges, DOOR, LANES, FASTROW, COUNTERS, CHUTE, TW, XM, DY, tix, keyOf } from './world.js';

export const DT = N.tick;
// What a person is doing.
export const WALK = 0, LINE = 1, SERVED = 2, SIT = 3, STAND = 4, LOOK = 5, ABOARD = 6, GONE = 7;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// A big ticket hall has a helper, who gets people ready while they wait: every counter is quicker. `oldHall`: a day from a save made before there was one.
export const helped = (S) => !S.oldHall && !!tix(S) && tix(S).desks + tix(S).machines + tix(S).drops >= N.helper.from;
const hallTime = (help, k) => N[k].time * (help ? N.helper.quick : 1);
export const hallOn = (S) => !!tix(S) && !tix(S).shut; // people with bags come only while the ticket hall is open
export const wordOf = (S) => Math.min(1, N.tickets.word[0] + N.tickets.word[1] * tix(S).days); // how many know about it by now, 0 to 1
const late = (S) => (tix(S) ? N.tickets.shift : 0); // how much later planes leave when there is a hall to walk through
export const fillOf = (S, wave, g) => clamp((N.fillLow + (N.fillHigh - N.fillLow) * S.appeal / 100) * N.waves[wave].fill + (S.adsToday ? N.adsFill : 0) + adFill(S, g) + (hallOn(S) ? N.tickets.fill * wordOf(S) : 0) + moreComing(S) + fuller(S), 0, 1);

export const gapOf = (wave, gates) => N.waves[wave].gap * Math.min(1, N.spread / Math.max(1, gates - 1)); // seconds between one gate's plane and the next
export const sooner = (gx) => Math.max(0, gx + 2 - HX - N.farFrom) / N.farPace;
export function makeDay(S, only = false) { // `only`: just who flies and when they arrive, for the forecast
  const d = {
    t: 0, tick: 0, w: only ? null : makeWorld(S), flights: [], people: [], next: 0, rt: {}, seats: {}, rooms: {}, cleaners: [], call: null, over: false, hall: hallOn(S), help: helped(S), lo: tix(S) ? -TW : 0, belt: [],
    litter: new Float32Array(SIZE), crowd: new Float32Array(SIZE), flow: new Float32Array(STRIDE), slow: new Float32Array(STRIDE).fill(1), jamAt: new Float32Array(SIZE), events: [],
    log: { flown: 0, missed: 0, why: {}, fares: 0, food: 0, shop: 0, secWait: 0, secN: 0, secWorst: 0, jam: 0, walk: 0, walkN: 0, met: {}, unmet: {}, seat: 0, stand: 0, sawN: 0, dirt: 0, dirtN: 0, wcShut: 0, quit: {}, served: {}, spill: {}, full: {}, lanes: S.lanes, cleaners: S.cleaners, most: 0, bags: 0, tixWait: 0, tixN: 0, tixWorst: 0, tix: {} },
  };
  for (const [t, v] of S.litter || []) d.litter[t] = v;
  const gates = S.pieces.filter((p) => p.k === 'gate' && !p.shut).map((p) => p.x);
  N.waves.forEach((wv, w) => gates.forEach((g, i) => {
    const f = fillOf(S, w, g), n = clamp(Math.round(N.seats * f + (makeRng(S.seed + S.day * 977 + w * 71 + g * 13)() - 0.5) * 2), 0, N.seats);
    d.flights.push({ i: 0, g, w, dep: wv.at + late(S) + i * gapOf(w, gates.length), n, in: 0, left: false, shut: false });
  }));
  d.flights.sort((a, b) => a.dep - b.dep || a.g - b.g); d.flights.forEach((f, i) => { f.i = i; });
  for (const f of d.flights) for (let n = 0; n < f.n; n++) {
    const r = makeRng(S.seed * 31 + S.day * 100003 + f.w * 9176 + f.g * 523 + n * 6151), v = (a, b) => a + (b - a) * r();
    d.people.push({ at: Math.max(0.2, f.dep - v(...N.early) - sooner(f.g)), f: f.i, g: f.g, r, look: Math.floor(r() * 1e6), pace: v(...N.pace), ox: v(0.18, 0.82), oy: v(0.18, 0.82), badge: r() < N.badge, stubborn: r() < 0.4,
      food: v(0, N.hunger), wc: v(0, 0.7), rest: v(0, 0.65), shop: r() < N.shopper ? 0.75 : 0,
      x: 0, y: 0, px: 0, py: 0, tx: 0, ty: 0, st: WALK, air: false, goal: null, line: null, inR: false, pos: 0, timer: 0, wait: 0, slot: -1, seat: null, nook: -1, out: false, saw: false, trash: 0, happy: 0, say: '', sayT: 0, lSec: 0, lJam: 0, lLine: 0, lBoard: 0, lWalk: 0, skip: {}, had: {}, last: null, looked: false, hx: 0.01, hy: 0.01, fromWait: 0.01, why: null, id: 0, moving: false, lo: d.lo, ticket: false, bag: false, odd: false, big: false, lTix: 0 });
    if (d.lo) errand(S, d, d.people.at(-1), f, n);
  }
  d.people.sort((a, b) => a.at - b.at || a.f - b.f || a.look - b.look); d.people.forEach((p, i) => { p.id = i; }); if (only) return d;
  d.end = Math.max(...N.waves.map((w) => w.at)) + 24 + late(S); if (d.flights.length) d.end = d.flights.at(-1).dep + 5;
  if (towerOn(S)) d.air = openSky(S, d.flights);
  refit(S, d);
  for (const l of d.w.lines) if (l.k === 'bath') d.rt[l.key].dirt = l.p.dirt || 0;
  setCleaners(S, d); joinDay(S, d);
  return d;
}
// With a ticket hall: who needs a ticket, who has a bag to check, and how much earlier they come for it. Its own dice, so everything else about a person stays as it was.
function errand(S, d, p, f, n) {
  const c = N.tickets, r = makeRng(S.seed * 17 + S.day * 7919 + f.w * 3571 + f.g * 911 + n * 101); let early = c.walk;
  if (d.hall) { const k = wordOf(S); p.bag = p.big = r() < c.bags * k; p.ticket = r() < c.ticket[p.bag ? 0 : 1] * (p.bag ? 1 : k); p.odd = p.bag && r() < c.odd; const more = c.lead[0] + (c.lead[1] - c.lead[0]) * r(); if (p.bag || p.ticket) early += more; }
  p.at = Math.max(0.2, p.at - early); // the whole day is `shift` later, so this is hardly ever before it starts
}
export function setCleaners(S, d) {
  d.log.cleaners = Math.max(d.log.cleaners, S.cleaners);
  while (d.cleaners.length > S.cleaners) d.cleaners.pop();
  while (d.cleaners.length < S.cleaners) { const n = d.cleaners.length, x = HX + 2 + n * 6; d.cleaners.push({ n, x, y: 1.5, px: x, py: 1.5, job: null, timer: 0, moving: false, on: false, to: -1, hx: 0.01, hy: 0.01 }); }
}
// The terminal changed under everyone's feet: new route maps, and whoever lost their place thinks again.
export function refit(S, d) {
  d.w = makeWorld(S); d.pretty = prettyIn(S); d.thirst = freeDrinks(S)?.food || 0; d.meal = { cafe: mealPays(S, 'cafe'), cart: mealPays(S, 'cart') }; const live = d.people.slice(0, d.next).filter((p) => p.st < ABOARD), rt = {};
  for (const l of d.w.lines) {
    const n = l.k === 'main' ? S.lanes : l.k === 'fast' ? 1 : l.k === 'gate' ? 1 : COUNTERS[l.k] ? tix(S)[COUNTERS[l.k].n] : N[l.k].at;
    const old = d.rt[l.key] || { q: [], busy: [], dirt: 0, spill: 0, shut: false };
    old.n = n; while (old.busy.length < Math.max(n, old.busy.length)) old.busy.push(null); rt[l.key] = old;
  }
  d.rt = rt; if (d.w.lounges.length) d.log.lounge ||= { guests: 0, fees: 0, serve: 0, full: 0, dear: 0, sat: 0, most: 0 }; d.help = helped(S); d.log.lanes = Math.max(d.log.lanes, S.lanes); if (d.hall) for (const k in COUNTERS) { const { n } = COUNTERS[k]; d.log.tix[n] = Math.max(d.log.tix[n] || 0, tix(S)[n]); }
  d.seats = {}; d.rooms = {}; for (const p of S.pieces) { if (p.k === 'seats') d.seats[keyOf(p)] = { p, who: [null, null, null, null] }; if (p.k === 'gate') { const key = keyOf(p), at = d.w.gateSeats[key], tiles = nooks(d.w, p.x); d.seats[key] = { p, gate: true, at, who: at.flatMap((t) => (t < 0 ? [false, false] : [null, null])) }; d.rooms[key] = { tiles, who: tiles.map(() => null) }; } }
  for (const p of live) {
    p.nook = -1;
    if (p.st === LINE) { const l = d.w.byKey[p.line]; if (!l) { p.line = null; p.st = WALK; p.goal = null; continue; } if (p.inR && p.pos > l.rope.length - 1) p.inR = false; }
    if (p.st === SERVED && !d.rt[p.line]) { p.line = null; p.st = WALK; p.goal = null; continue; }
    if (p.seat) { const s = d.seats[p.seat]; if (s && s.who[p.slot] !== false) s.who[p.slot] = p; else { p.seat = null; if (p.st === SIT) p.st = WALK; p.goal = null; } }
    if (p.st === STAND || p.st === LOOK || p.st === WALK) { p.goal = null; if (p.st !== WALK) p.st = WALK; if (p.seat) { d.seats[p.seat].who[p.slot] = null; p.seat = null; } }
    if (p.st === WALK) { p.last = null; p.tx = p.x; p.ty = p.y; }
  }
}
export const tileOf = (p) => T(Math.max(p.lo, Math.min(STRIDE - 1, Math.floor(p.x))), Math.max(-DEEP, Math.min(7, Math.floor(p.y))));
const event = (d, o) => { o.t = d.t; d.events.push(o); if (d.events.length > 60) d.events.shift(); };
const say = (p, what) => { p.say = what; p.sayT = 6; };

// ---------- choosing (section 4 of the pitch) ----------
const walkTime = (d, p, goal) => { const f = field(d.w, goal), t = tileOf(p), v = f[t] < 0 ? f[near(d, t)] : f[t]; return v < 0 ? 99 : v / 10 / p.pace; };
const can = (d, p, goal) => { const f = field(d.w, goal), t = tileOf(p); return (f[t] < 0 ? f[near(d, t)] : f[t]) >= 0; }; // is there a way there? Never choose a place without one: they would stop and choose it again, for ever
function near(d, t) { // the closest open tile, on this side of every wall
  if (!d.w.solid[t]) return t; const x0 = X(t), y0 = Y(t); let best = t, bd = 1e9;
  for (let y = Math.max(-DEEP, y0 - 5); y < Math.min(ROWS, y0 + 6); y++) for (let x = Math.max(-TW, x0 - 5); x < Math.min(XM, x0 + 6); x++) { const j = T(x, y), q = (x - x0) ** 2 + (y - y0) ** 2; if (!d.w.solid[j] && q < bd && x0 < 5 === x < 5 && x0 < 0 === x < 0 && !walled(d.w.room, x0, y0, x, y)) { bd = q; best = j; } }
  return best;
}
export const waitingOut = (d, gx) => { let n = 0; for (let i = d.first || 0; i < d.next; i++) { const p = d.people[i]; if (p.g === gx && p.st === STAND && p.out) n++; } return n; }; // no room left in their gate
export const timeLeft = (d, p) => d.flights[p.f].dep - N.boardClose - d.t;
const toLine = (d, p, key) => { p.goal = { line: key, tile: d.w.byKey[key].rope.at(-1) }; p.st = WALK; };
function guess(d, p, l) { // how long would this place take?
  const r = d.rt[l.key], c = N[l.k]; return walkTime(d, p, l.rope.at(-1)) + l.rope.length / N.linePace * 0.6 + Math.ceil((r.q.length + 1) / c.at) * c.time * (r.q.length > l.cap ? N.muddle : 1);
}
// Where to go in the ticket hall. A desk does everything. A machine only gives tickets, the bag drop only takes bags, and odd bags need a desk.
function counterFor(d, p) {
  const guess = (k) => { const l = d.w.byKey[k], r = d.rt[k]; if (!l) return 1e6; let n = r.q.length + 1; for (let i = d.first || 0; i < d.next; i++) { const q = d.people[i]; if (q.st === WALK && q !== p && q.goal?.line === k) n++; } return walkTime(d, p, l.rope.at(-1)) + l.rope.length / N.linePace * 0.6 + n / r.n * hallTime(d.help, k) * muddled(n, l.cap) + hallTime(d.help, k); };
  if (!d.w.byKey.desk) return null; const desk = guess('desk'), quick = p.odd ? 1e6 : p.ticket ? guess('kiosk') + (p.bag ? guess('drop') : 0) : guess('drop'); return quick < desk ? (p.ticket ? 'kiosk' : 'drop') : 'desk';
}
// Lounges. What someone would pay to sit in one for this many seconds, in dollars. No dice: it follows from who they are, so nothing else about the day changes.
export const wouldPay = (S, p, stay) => N.lounge.purse[0] + (N.lounge.purse[1] - N.lounge.purse[0]) * ((p.look % 997) / 996) + N.lounge.spare * stay + (S.fast && p.badge ? N.lounge.fast : 0);
const leaveAt = (d, p) => d.flights[p.f].dep - N.boardOpen + N.lounge.back; // when a guest wants to be at the gate
const loungeLoad = (d, key, soon = 0) => { const r = d.rt[key]; let n = r.q.length; for (const p of r.busy) if (p && p.timer > soon) n++; for (let i = d.first || 0; i < d.next; i++) { const p = d.people[i]; if (p.st === WALK && p.goal?.line === key) n++; } return n; }; // inside, in line, and on the way. `soon`: whoever leaves within these seconds doesn't count
function loungeFor(S, d, p, gate) { // asked once, when someone is free to choose. A place is kept for whoever sets out for it
  let best = null, top = -1, dear = false, full = false;
  for (const l of d.w.lounges) {
    if (!can(d, p, l.rope.at(-1))) continue; const way = walkTime(d, p, l.rope.at(-1)), stay = leaveAt(d, p) - d.t - way - walkTimeFrom(d, l.exit, gate.rope.at(-1), p.pace) * N.lounge.slack; if (stay < N.lounge.least) continue;
    const joy = wouldPay(S, p, stay) - l.p.fee; if (joy < 0) dear = true; else if (loungeLoad(d, l.key, way) >= N.lounge.at) full = true; else if (joy > top) { top = joy; best = l; }
  }
  if (best) { p.lounge = 2; p.fee = best.p.fee; d.log.lounge.most = Math.max(d.log.lounge.most, loungeLoad(d, best.key) + 1); return best; } if (full || dear) { p.lounge = 1; d.log.lounge[full ? 'full' : 'dear']++; if (full) { say(p, 'lounge-full'); d.loungeFull = d.t; } } return null;
}
export const loungeSeat = (i) => [0.75 + (i >> 1) * 0.51, i & 1 ? 0.62 : 1.32]; // where guest number i sits, from the room's corner by the hall
export function decide(S, d, p) {
  const gate = d.w.byKey['gate' + p.g], f = d.flights[p.f]; leaveSeat(d, p);
  if (!p.air) {
    if (p.ticket || p.bag) { const k = counterFor(d, p); if (k) return toLine(d, p, k); p.ticket = p.bag = false; }
    const fast = d.w.byKey.fast; let key = 'main';
    if (fast && p.badge) { const a = d.rt.main.q.length * N.security / Math.max(1, S.lanes), b = d.rt.fast.q.length * N.fastTime; if (b <= a + 3) key = 'fast'; }
    return toLine(d, p, key);
  }
  if (!gate) { p.st = GONE; return; }
  if (d.t >= f.dep - N.boardOpen + (p.look % 30) / 10) return toLine(d, p, gate.key);
  const spare = timeLeft(d, p) - walkTime(d, p, gate.rope.at(-1)) - N.margin;
  if (d.w.lounges.length && !p.lounge) { const l = loungeFor(S, d, p, gate, f); if (l) return toLine(d, p, l.key); }
  const wants = p.lounge === 3 ? [] /* straight to the plane */ : [['food', 'cafe'], ['wc', 'bath'], ['shop', 'shop']].filter(([n]) => p[n] > (n === 'wc' ? N.want * 1.05 : n === 'food' && !p.had.food ? N.want - d.thirst : N.want)).sort((a, b) => p[b[0]] - p[a[0]]);
  for (const [need, k] of wants) {
    let best = null, cost = 1e9, any = false;
    for (const l of d.w.lines) if ((l.k === k || (l.k === 'cart' && k === 'cafe')) && !p.skip[l.key] && can(d, p, l.rope.at(-1))) {
      any = true; if (d.rt[l.key].shut) { say(p, 'shut'); continue; }
      if (k !== 'bath' && !p.stubborn && d.rt[l.key].q.length >= l.cap + N.mob) { p.skip[l.key] = 1; say(p, 'quit'); d.log.quit[l.key] = (d.log.quit[l.key] || 0) + 1; continue; } // nobody likes to join a crowd
      const c = guess(d, p, l), onward = walkTimeFrom(d, outOf(d, l), gate.rope.at(-1), p.pace), all = c + onward - walkTime(d, p, gate.rope.at(-1));
      if (all < spare && all < cost) { cost = all; best = l; }
    }
    if (best) return toLine(d, p, best.key);
    if (p.sayT <= 0 && p[need] > (need === 'food' ? N.want : 0)) say(p, any ? 'rush-' + need : 'no-' + need);
  }
  if (!p.looked && spare > 7 && p.lounge !== 3) for (const w of S.pieces) if (w.k === 'window') { // stop at a view that's roughly on the way
    const t = T(w.x + p.look % 5, 0), f0 = d.w.solid[t] ? -1 : field(d.w, t)[tileOf(p)]; if (f0 > 0 && f0 / 10 / p.pace < Math.min(6, spare / 2) && p.look % 3) { p.goal = { look: w.x, tile: t }; p.st = WALK; p.looked = true; return; }
  }
  const sit = (key, slot, tile) => { p.seat = key; p.slot = slot; d.seats[key].who[slot] = p; p.goal = { seat: key, tile }; p.st = WALK; };
  const mine = d.seats['gate' + p.g], free = mine ? mine.who.findIndex((q, i) => q === null && can(d, p, mine.at[i >> 1])) : -1;
  if (free >= 0) return sit(gate.key, free, mine.at[free >> 1]);
  let bs = null, bd = 1e9; for (const key in d.seats) { const s = d.seats[key]; if (s.gate) continue; const far = Math.abs(s.p.x - p.g - 2); if (far >= 9 || far >= bd) continue; const i = s.who.findIndex((q, k) => q === null && can(d, p, T(s.p.x + (k >> 1), s.p.y))); if (i >= 0) { bd = far; bs = [key, i, T(s.p.x + (i >> 1), s.p.y)]; } }
  if (bs) return sit(...bs);
  const nook = d.rooms[gate.key], n = nook.who.length; p.st = WALK; for (let i = 0; i < n; i++) { const k = (p.look + i) % n; if (!nook.who[k] && can(d, p, nook.tiles[k])) { nook.who[k] = p; p.nook = k; p.goal = { stand: true, tile: nook.tiles[k] }; return; } }
  const list = outside(d.w, gate); p.goal = { stand: true, out: true, tile: list[Math.min(list.length - 1, p.look % 12)] ?? gate.rope.at(-1) }; // no room left in the gate: wait in the hall
}
const outOf = (d, l) => l.exit ?? (l.out ??= standing(d.w, l.rope.at(-1))[0]); // where people are when they are done. Out of a cart's line there is no door: they step to the nearest open floor
const outside = (w, gate) => { const id = 'out' + gate.key; let o = w.standCache.get(id); if (!o) { o = standing(w, gate.rope.at(-1)).filter((t) => Y(t) >= 0 && X(t) >= HX); w.standCache.set(id, o); } return o; };
const walkTimeFrom = (d, from, to, pace) => { const v = field(d.w, to)[from]; return v < 0 ? 99 : v / 10 / pace; };

// ---------- moving ----------
function step(p, tx, ty, by) {
  const dx = tx - p.x, dy = ty - p.y, n = Math.sqrt(dx * dx + dy * dy); if (Math.abs(dx) + Math.abs(dy) > 0.02) { p.hx = dx; p.hy = dy; }
  if (n <= by) { p.x = tx; p.y = ty; return true; } p.x += dx / n * by; p.y += dy / n * by; p.moving = true; return false;
}
function walk(S, d, p) {
  const { w } = d, c = d.crowd[tileOf(p)], slow = Math.min(c >= N.jam[1] ? N.jamSlow[1] : c >= N.jam[0] ? N.jamSlow[0] : 1, p.y >= 0 && p.x >= HX ? d.slow[p.x | 0] : 1), by = p.pace * DT * slow;
  if (slow < 1) { const lost = DT * (1 - slow); p.lJam += lost; d.log.jam += lost; d.jamAt[tileOf(p)] += lost; if (p.lJam > 3 && p.sayT <= 0) say(p, 'jam'); }
  if (!p.goal) decide(S, d, p); if (!p.goal || p.st !== WALK) return;
  if (p.last) { if (step(p, p.last[0], p.last[1], by)) { p.last = null; arrive(d, p); } return; }
  if (!step(p, p.tx, p.ty, by)) return;
  let t = tileOf(p); if (w.solid[t]) { const o = near(d, t); p.tx = X(o) + p.ox; p.ty = Y(o) + p.oy; if (o === t) p.goal = null; return; }
  onTile(S, d, p, t, slow < 1);
  const f = field(w, p.goal.tile), here = f[t]; if (here < 0) { p.goal = null; return; }
  if (p.goal.line) {
    const l = w.byKey[p.goal.line], over = Math.max(0, d.rt[l.key].q.length - l.cap);
    if (here <= 10 + 7 * Math.sqrt(over) && (!d.lo || p.x >= 0 || COUNTERS[l.k])) { d.rt[l.key].q.push(p); p.st = LINE; p.line = l.key; p.inR = false; p.wait = 0; p.goal = null; return; }
  } else if (p.goal.seat) { const [sx, sy] = seatAt(d.seats[p.goal.seat], p.slot); if (here <= 10) { p.last = [sx, sy]; return; } } else if (here === 0) return arrive(d, p);
  let to = -1, best = 1e9;
  for (let k = 0; k < 8; k++) {
    const a = [1, -1, 0, 0, 1, 1, -1, -1][k], b = [0, 0, 1, -1, 1, -1, 1, -1][k], x = X(t) + a, y = Y(t) + b; if (x < -TW || y < -DEEP || y > 7) continue;
    const j = T(x, y); if (walled(w.room, X(t), Y(t), x, y)) continue; if (f[j] < 0 || f[j] >= here || (w.solid[j] && f[j] > 0)) continue; if (a && b && (w.solid[T(X(t), y)] || w.solid[T(x, Y(t))])) continue;
    const v = f[j] + (k > 3 ? 4 : 0) + Math.min(6, d.crowd[j]) * 3.2; if (v < best) { best = v; to = j; }
  }
  if (to < 0) { p.goal = null; return; } p.tx = X(to) + p.ox; p.ty = Y(to) + p.oy;
}
export function seatAt(s, i) { const t = s.gate ? s.at[i >> 1] : 0; return s.gate ? [X(t) + 0.28 + (i & 1) * 0.46, Y(t) + 0.5] : [s.p.x + 0.28 + (i % 4) * 0.48, s.p.y + 0.5]; }
function onTile(S, d, p, t, stuck) { // `stuck`: in a crowd, with no eye for plants
  if (X(t) < HX) return;
  if (p.r() < N.litterWalk + p.trash) { d.litter[t] = Math.min(1, d.litter[t] + N.litterDrop); p.trash = 0; }
  if (d.pretty.length && !stuck) { const k = notice(d.pretty, p, X(t)); if (k && p.sayT <= 0) say(p, k); }
  if (!p.saw) for (const w of S.pieces) if (w.k === 'window' && X(t) >= w.x - 2 && X(t) < w.x + 7) { p.saw = true; p.happy += 0.6; }
}
function arrive(d, p) {
  p.moving = false;
  if (p.goal.seat) { p.st = SIT; p.timer = 3 + (p.look % 20) / 10; } else if (p.goal.look !== undefined) { p.st = LOOK; p.timer = 3.5; p.saw = true; p.happy += 1; say(p, 'view'); } else { p.st = STAND; p.timer = 2; p.out = !!p.goal.out; if (p.out) say(p, 'full'); }
  p.goal = null;
}
function leaveSeat(d, p) { // or a standing place
  if (p.seat) { const s = d.seats[p.seat]; if (s?.who[p.slot] === p) s.who[p.slot] = null; p.seat = null; }
  if (p.nook >= 0) { const r = d.rooms['gate' + p.g]; if (r?.who[p.nook] === p) r.who[p.nook] = null; p.nook = -1; } p.out = false;
}

// ---------- lines ----------
// How long a check at security takes, against a calm day. Staff hurry as the line fills up, so a busy line shows long before it breaks.
// Once people stand outside the line, checks slow down again: the larger the share outside, the more.
export const muddled = (n, cap) => (n <= cap ? 1 - N.hurry * clamp((n / cap - N.hurryFrom) / (1 - N.hurryFrom)) : (1 - N.hurry) * (1 + N.swamp * (n - cap) / n));
const sideOf = (w, l, tickets) => { const id = `side${l.key}`; let o = w.standCache.get(id); if (!o) { o = standing(w, l.rope.at(-1)).filter((t) => X(t) < 0 === tickets); w.standCache.set(id, o); } return o; }; // a crowd stays on its own side of the wall between tickets and security
function runLine(S, d, l) {
  const r = d.rt[l.key], q = r.q, cap = l.cap, over = q.length - cap, desk = COUNTERS[l.k], room = l.k === 'main' || l.k === 'fast', spots = over > 0 ? (d.lo && (room || desk) ? sideOf(d.w, l, !!desk) : standing(d.w, l.rope.at(-1))) : null;
  if (over > 0) { r.spill += DT * over; d.log.spill[l.key] = (d.log.spill[l.key] || 0) + DT * over; }
  for (let k = 0; k < q.length; k++) {
    const p = q[k]; p.moving = false; p.wait += DT; if (room) { if (p.wait > 5) p.lSec += DT; } else if (desk) { if (p.wait > 5) p.lTix += DT; } else if (l.k === 'gate') p.lBoard += DT; else if (p.wait > 5) p.lLine += DT;
    if (k < cap) {
      const want = k >> 1, tail = l.rope.length - 1, side = k & 1 ? 0.24 : -0.24;
      if (!p.inR) { const t = l.rope[tail]; if (step(p, X(t) + 0.5, Y(t) + 0.5, N.linePace * DT) || (p.x - X(t) - 0.5) ** 2 + (p.y - Y(t) - 0.5) ** 2 < 0.2) { p.inR = true; p.pos = tail; } } else {
        p.pos = Math.max(want, Math.min(tail, p.pos) - N.linePace * DT); const [x, y] = onRope(l.rope, p.pos, side); step(p, x, y, N.linePace * DT * 1.8);
      }
    } else { const t = spots[Math.min(spots.length - 1, (k - cap) >> 1)]; if (t !== undefined) step(p, X(t) + 0.3 + (k & 1) * 0.4, Y(t) + p.oy, N.linePace * DT); p.inR = false; }
  }
  const muddle = room || desk ? muddled(q.length, cap) : over > 0 ? N.muddle : 1;
  for (let i = 0; i < r.busy.length; i++) {
    const p = r.busy[i];
    if (p) { p.timer -= DT; p.moving = false; if (l.k === 'lounge') { d.log.seat += DT; d.log.lounge.sat += DT; } const [x, y] = serveAt(l, i, p); step(p, x, y, 2.2 * DT); if (p.timer <= 0) { r.busy[i] = null; served(S, d, l, p); } } else if (i < r.n && q.length && !r.shut) {
      const f = q[0]; if (!f.inR || f.pos > 0.35) continue; q.shift(); r.busy[i] = f; f.st = SERVED; f.slot = i; f.fromWait = f.wait;
      f.timer = l.k === 'gate' ? N.gateTime : l.k === 'main' ? N.security * (S.scanner ? N.scanner : 1) : l.k === 'fast' ? N.fastTime * (S.scanner ? N.scanner : 1) : COUNTERS[l.k] ? hallTime(d.help, l.k) : N[l.k].time;
      if (l.k === 'lounge') { const g = d.w.byKey['gate' + f.g], q = d.log.lounge; f.timer = Math.max(3, leaveAt(d, f) - d.t - (g ? walkTimeFrom(d, l.exit, g.rope.at(-1), f.pace) * N.lounge.slack : 0)); q.guests++; q.fees += f.fee; q.serve += N.lounge.serve; count(q, l.key, f.fee); if (f.fee) event(d, { k: 'cash', x: X(l.front) + 0.5, y: Y(l.front), n: f.fee }); } else f.timer *= muddle; if (desk) { d.log.tixWait += f.wait; d.log.tixN++; d.log.tixWorst = Math.max(d.log.tixWorst, f.wait); } if (room) { d.log.secWait += f.wait; d.log.secN++; d.log.secWorst = Math.max(d.log.secWorst, f.wait); }
    }
  }
  if (l.k === 'cafe' || l.k === 'cart' || l.k === 'shop' || l.k === 'bath' || l.k === 'lounge') for (let k = q.length - 1; k >= 0; k--) { // some give up, some run out of time
    const p = q[k], late = timeLeft(d, p) - walkTimeFrom(d, l.k === 'lounge' ? l.exit : l.rope.at(-1), d.w.byKey['gate' + p.g]?.rope.at(-1) ?? l.front, p.pace) < 3;
    if ((late && !p.stubborn) || (k >= cap && l.k !== 'bath' && p.r() < N.giveUp * DT) || r.shut) { q.splice(k, 1); p.st = WALK; p.line = null; p.goal = null; p.inR = false; p.skip[l.key] = 1; p.tx = p.x; p.ty = p.y; if (!r.shut) { say(p, late ? 'late' : 'quit'); if (!late) d.log.quit[l.key] = (d.log.quit[l.key] || 0) + 1; } }
  }
}
const count = (q, key, fee) => { (q.by ||= {})[key] = (q.by[key] || 0) + 1; (q.paid ||= {})[key] = (q.paid[key] || 0) + fee; }; // each lounge by itself, for its card (earns.js)
export function onRope(rope, pos, side) {
  const i = Math.floor(pos), f = pos - i, a = rope[Math.min(i, rope.length - 1)], b = rope[Math.min(i + 1, rope.length - 1)], ax = X(a) + 0.5, ay = Y(a) + 0.5, bx = X(b) + 0.5, by = Y(b) + 0.5;
  let dx = bx - ax, dy = by - ay; if (!dx && !dy && i) { dx = ax - X(rope[i - 1]) - 0.5; dy = ay - Y(rope[i - 1]) - 0.5; } return [ax + (bx - ax) * f - dy * side, ay + (by - ay) * f + dx * side];
}
export function serveAt(l, i, p) { // where someone stands while being served
  const c = COUNTERS[l.k]; if (c) return [c.x[i] + 0.5, c.y];
  if (l.k === 'main') return [5.3 + 1.2 * (1 - Math.max(0, p.timer) / N.security), LANES[i] + 0.5]; if (l.k === 'fast') return [5.3 + 1.2 * (1 - Math.max(0, p.timer) / N.fastTime), FASTROW + 0.5];
  if (l.k === 'cart') return [X(l.front) + 0.5 + 0.4 * l.dir, Y(l.front) + 0.5];
  if (l.k === 'gate') return [l.x + 2.5, -DEEP - 0.4]; if (l.k === 'lounge') { const [a, b] = loungeSeat(i); return [l.x + a, Y(l.front) + 1 + b]; } const y = Y(l.front) + 1.3; return [l.x + 0.9 + i * (KINDS[l.k].size - 1.6) / Math.max(1, N[l.k].at - 1), y];
}
function served(S, d, l, p) {
  d.log.served[l.key] = (d.log.served[l.key] || 0) + 1; p.line = null; p.st = WALK; p.goal = null; p.inR = false;
  if (l.k === 'gate') { const f = d.flights[p.f]; p.st = ABOARD; f.in++; d.log.flown++; d.log.fares += N.fare; tally(d, p); event(d, { k: 'board', x: l.x + 2.5, y: -DEEP - 0.5, p: p.id }); return; }
  if (COUNTERS[l.k]) { // a desk does both, a machine gives the ticket, the drop takes the bag. Bags ride the belt to the hatch
    p.tx = p.x; p.ty = p.y; if (l.k !== 'drop') p.ticket = false; if (l.k !== 'kiosk' && p.bag) { p.bag = false; p.pace *= N.tickets.light; d.log.bags++; if (d.low) dropBag(d.low, { f: p.f, look: p.look, big: p.odd, after: Math.abs(p.x - CHUTE) / N.belt + 1.5 }); d.belt.push({ x: p.x, t: d.t, look: p.look }); if (d.belt.length > 40) d.belt.shift(); say(p, 'bag'); } else say(p, 'ticket'); if (p.fromWait > 16) say(p, 'tix-slow'); if (p.fromWait > 16) p.happy -= 0.5; return;
  }
  if (l.k === 'main' || l.k === 'fast') { p.air = true; p.x = 6.6; p.y = Math.floor(p.y) + 0.5; p.tx = p.x; p.ty = p.y; const v = walkTime(d, p, d.w.byKey['gate' + p.g]?.rope.at(-1) ?? l.front); p.lWalk = v; d.log.walk += v; d.log.walkN++; say(p, p.fromWait > 14 ? 'sec-slow' : 'sec-ok'); if (p.fromWait > 14) p.happy -= 0.5; return; }
  if (l.k === 'cart') { p.tx = p.x; p.ty = p.y; } else { p.x = X(l.exit) + 0.5; p.y = Y(l.exit) + 0.9; p.tx = p.x; p.ty = Y(l.exit) + 0.5; }
  if (l.k === 'bath') { p.wc = 0; p.had.wc = 1; const r = d.rt[l.key]; r.dirt = Math.min(1.2, r.dirt + N.bathUse); p.happy += r.dirt > 0.6 ? -0.6 : 0.3; say(p, r.dirt > 0.6 ? 'wc-bad' : 'wc-ok'); if (r.dirt >= N.bathShut && !r.shut) { r.shut = true; event(d, { k: 'shut', x: l.x + 2, y: Y(l.exit) }); } return; }
  if (l.k === 'lounge') { p.lounge = 3; p.food = p.wc = p.rest = 0; p.had.food = p.had.wc = 1; p.happy += 1.5; say(p, 'lounge-out'); return; } // fed, rested, and there is a bathroom inside
  const c = N[l.k]; if (l.k === 'cafe' || l.k === 'cart') { const pays = mealPays(S, l.k); if (freeDrinks(S)) d.log.free = (d.log.free || 0) + 1; p.food = 0; p.had.food = 1; p.wc = Math.min(1, p.wc + 0.15); p.trash = N.litterFood; d.log.food += pays; say(p, 'ate'); p.happy += 0.5; if (pays) event(d, { k: 'cash', x: p.x, y: p.y, n: pays }); return; } else { p.shop = 0; p.had.shop = 1; d.log.shop += c.earns; say(p, 'bought'); }
  p.happy += 0.5; event(d, { k: 'cash', x: p.x, y: p.y, n: c.earns });
}
function tally(d, p) { // needs, counted when someone leaves the building
  for (const n of ['food', 'wc', 'shop']) { if (p.had[n]) d.log.met[n] = (d.log.met[n] || 0) + 1; else if (p[n] > (n === 'shop' ? 0.5 : 0.68)) d.log.unmet[n] = (d.log.unmet[n] || 0) + 1; }
  if (p.saw) d.log.sawN++; else if (p.nice) d.log.nice = (d.log.nice || 0) + niceOf(p);
}
export function causeOf(p) {
  if (p.lOut > 12 && p.lOut > p.lSec) return 'parking';
  if (!p.air) return p.ticket || p.bag || p.lTix > p.lSec ? 'tickets' : 'security'; const o = { security: p.lSec, jam: p.lJam * 1.3, line: p.lLine, walk: Math.max(0, p.lWalk - 6), gate: p.lBoard, tickets: p.lTix }, top = Object.keys(o).reduce((a, b) => (o[b] > o[a] ? b : a));
  return o[top] >= 3 ? top : p.line?.startsWith('gate') ? 'gate' : p.line ? 'line' : 'walk'; // no long wait anywhere: name what they were doing
}

// ---------- cleaners ----------
function runCleaner(S, d, c) {
  c.px = c.x; c.py = c.y; c.moving = false; const { w } = d;
  if (c.job && (c.job.bath ? !d.rt[c.job.bath] : false)) c.job = null;
  if (!c.job) {
    if (d.call) { c.job = { ...d.call }; d.call = null; } else {
      if ((d.tick + c.n * 3) % 5) return; let best = 0; const others = d.cleaners.filter((o) => o !== c && o.job).map((o) => o.job.bath || o.job.tile);
      for (const l of w.lines) if (l.k === 'bath' && !others.includes(l.key)) { const v = d.rt[l.key].dirt; if (v > 0.45 && v * 9 > best) { best = v * 9; c.job = { bath: l.key, tile: l.exit }; } }
      for (let y = -DEEP; y < S.w; y++) for (let x = HX; x < HX + S.L; x++) { const t = T(x, y), v = d.litter[t]; if (v < 0.3 || w.solid[t] || others.includes(t)) continue; const s = v * 6 / (1 + (Math.abs(x - c.x) + Math.abs(y - c.y)) * 0.22); if (s > best) { best = s; c.job = { tile: t }; } }
    }
    if (!c.job) return; c.timer = c.job.bath ? N.scrub : N.sweep; c.on = false;
  }
  if (c.on) { c.timer -= DT; if (c.timer <= 0) { if (c.job.bath) { const r = d.rt[c.job.bath], l = w.byKey[c.job.bath]; r.dirt = 0; r.shut = false; c.x = X(l.exit) + 0.5; c.y = Y(l.exit) + 0.5; event(d, { k: 'clean', x: c.x, y: c.y }); } else for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const x = X(c.job.tile) + a, y = Y(c.job.tile) + b; if (x >= HX && x < STRIDE && y >= -DEEP && y < 8) d.litter[T(x, y)] = a || b ? d.litter[T(x, y)] * 0.5 : 0; } c.job = null; c.on = false; } return; }
  const by = N.cleanerPace * DT, t = near(d, T(Math.floor(c.x), Math.max(-DEEP, Math.min(7, Math.floor(c.y))))), f = field(w, c.job.tile), here = f[t]; if (here < 0) { c.job = null; return; }
  if (here === 0 || (c.job.bath && here <= 10)) { if (c.job.bath) { const l = w.byKey[c.job.bath]; if (step(c, l.x + 2, Y(l.exit) + 1.4, by)) c.on = true; } else if (step(c, X(t) + 0.5, Y(t) + 0.5, by)) c.on = true; return; }
  if (c.to < 0 || f[c.to] < 0 || f[c.to] >= here || step(c, X(c.to) + 0.5, Y(c.to) + 0.5, by)) {
    let to = t, bv = here; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const x = X(t) + a, y = Y(t) + b; if (y < -DEEP || y > 7 || x < 0 || walled(w.room, X(t), Y(t), x, y)) continue; const j = T(x, y); if (f[j] >= 0 && f[j] < bv && !(a && b && (w.solid[T(X(t), y)] || w.solid[T(x, Y(t))]))) { bv = f[j]; to = j; } } c.to = to; if (c.x === X(to) + 0.5 && c.y === Y(to) + 0.5) c.to = -1;
  }
}

// ---------- planes, with a control tower ----------
// Without one, every plane leaves at `dep`. With one, `dep` is the earliest it can leave: it moves on while the plane is still in the air, and everybody goes by it. `off` is when it left.
function runSky(S, d) {
  const t = d.t, f = fly(d.flights, d.air, t); if (d.low) for (const q of d.flights) { const b = d.low.flights[q.i]; b.open = q.land === null ? Infinity : q.land + 2; if (b.dep !== q.dep) { b.dep = q.dep; for (const o of d.low.live) if (o.f === q.i) o.dep = q.dep; } }
  if (d.out) for (const p of d.out.people) p.dep = d.flights[d.out.who[p.id].f].dep - N.boardClose;
  if (f?.sky === FLOWN && f.off - f.due <= N.tower.grace) event(d, { k: 'cash', x: f.g + 2.5, y: -DEEP - 3, n: N.tower.fee, fee: true });
  d.end = Math.max(d.end, d.air.gone.length < d.flights.length ? t + 5 : d.air.gone.at(-1).off + 5);
}

// ---------- one step ----------
export function tick(S, d) {
  if (d.over) return; d.tick++; d.t = d.tick * DT; const t = d.t; if (d.air) runSky(S, d); if (d.out) stepJoined(S, d, t);
  while (d.next < d.people.length && d.people[d.next].at <= t) { const p = d.people[d.next++]; p.x = p.px = d.lo - 0.8; p.y = p.py = 4 + p.oy + (d.lo ? p.look % 2 : 0); p.tx = d.lo + 0.5; p.ty = p.y; decide(S, d, p); }
  d.crowd.fill(0); d.flow.fill(0); let inside = 0;
  for (let i = d.first || 0; i < d.next; i++) { const p = d.people[i]; if (p.st >= ABOARD) { if (i === (d.first || 0)) d.first = i + 1; continue; } inside++;
    if (p.st === WALK) { if (d.lo && p.x < d.lo) continue; d.crowd[tileOf(p)] += 1; if (p.y >= 0 && p.x >= HX) d.flow[p.x | 0]++; } else if (p.st === STAND || p.st === LOOK) d.crowd[tileOf(p)] += N.standing; else if (p.st === LINE && !p.inR && p.wait > 0.8) d.crowd[tileOf(p)] += N.crowding; }
  d.log.most = Math.max(d.log.most, inside);
  for (let x = HX, a = N.busy.across; x < HX + S.L; x++) { let n = 0, free = 0; for (let i = Math.max(HX, x - a); i <= Math.min(HX + S.L - 1, x + a); i++) { n += d.flow[i]; free += d.w.free[i]; } d.slow[x] = 1 - (1 - N.busy.slow) * clamp((n / Math.max(1, free) - N.busy.from) / (N.busy.full - N.busy.from)); }
  for (let i = d.first || 0; i < d.next; i++) {
    const p = d.people[i]; p.px = p.x; p.py = p.y; if (p.st >= ABOARD) continue; if (p.sayT > 0) p.sayT -= DT;
    p.food = Math.min(1, p.food + N.rise.food * DT); p.wc = Math.min(1, p.wc + N.rise.wc * DT);
    if (p.st === SIT) p.rest = Math.max(0, p.rest - 0.05 * DT); else p.rest = Math.min(1, p.rest + N.rise.rest * DT);
    if (p.st === WALK) { p.moving = false; walk(S, d, p); } else if (p.st === SIT || p.st === STAND || p.st === LOOK) {
      p.moving = false; if (p.st === SIT) d.log.seat += DT; else if (p.st === STAND) { d.log.stand += DT; if (p.out) d.log.full['gate' + p.g] = (d.log.full['gate' + p.g] || 0) + DT; if (p.sayT <= 0 && p.look % 2) say(p, p.out ? 'full' : 'stand'); }
      const f = d.flights[p.f]; p.timer -= DT;
      if (t >= f.dep - N.boardOpen + (p.look % 30) / 10) { leaveSeat(d, p); p.tx = p.x; p.ty = p.y; decide(S, d, p); } else if (p.timer <= 0) {
        p.timer = 4; const want = p.food > (p.had.food ? N.want : N.want - d.thirst) || p.wc > N.want * 1.05 || p.shop > N.want;
        if (p.st === LOOK || want || p.st === STAND) { const was = p.seat, sl = p.slot; leaveSeat(d, p); p.tx = p.x; p.ty = p.y; const y0 = p.y; decide(S, d, p); if (was && p.goal?.seat === was && p.slot === sl) { p.st = SIT; p.goal = null; p.y = seatAt(d.seats[was], sl)[1]; } else p.y = y0; }
      }
    }
  }
  for (const l of d.w.lines) runLine(S, d, l);
  for (const c of d.cleaners) runCleaner(S, d, c);
  let any = false;
  for (const f of d.flights) if (!f.left) { if (t < f.dep - N.boardClose) { any = true; if (d.air) continue; /* not in order then */ break; } if (!f.shut) { f.shut = true;
    for (let i = 0; i < d.next; i++) { const p = d.people[i]; if (p.f !== f.i || p.st >= ABOARD || (p.st === SERVED && p.line === 'gate' + p.g)) continue;
      const c = causeOf(p); d.log.missed++; d.log.why[c] = (d.log.why[c] || 0) + 1; (d.missedAt ||= []).push([Math.round(p.x), Math.round(p.y), c]); tally(d, p); event(d, { k: 'miss', x: p.x, y: p.y, why: c, p: p.id });
      leaveSeat(d, p); if (p.line) { const r = d.rt[p.line]; const k = r.q.indexOf(p); if (k >= 0) r.q.splice(k, 1); const b = r.busy.indexOf(p); if (b >= 0) r.busy[b] = null; } p.st = GONE; p.why = c; } }
    if (d.air ? f.off !== null : t >= f.dep) { f.left = true; event(d, { k: 'off', g: f.g, n: f.in, of: f.n, ...(d.air && f.off - f.due > N.tower.grace ? { late: Math.round(f.off - f.due) } : {}) }); } else any = true; }
  if (d.tick % 10 === 0) { let sum = 0, bad = 0; for (let y = -DEEP; y < S.w; y++) for (let x = HX; x < HX + S.L; x++) { const q = T(x, y); if (y >= 0 || !d.w.solid[q]) sum += d.litter[q]; } for (const l of d.w.lines) if (l.k === 'bath') { bad = Math.max(bad, d.rt[l.key].dirt); if (d.rt[l.key].shut) d.log.wcShut++; }
    d.dirty = clamp(sum / (S.L * S.w) * 3.4 ); d.log.dirt += clamp(d.dirty * 0.75 + (bad > 0.5 ? (bad - 0.5) * 0.5 : 0)); d.log.dirtN++; }
  if (t >= d.end) d.over = true;
}
// What is coming at security: who arrives when, against what the open lanes can handle, second by second. For the next day, or with `d` for the rest of this one.
// It knows the bookings: for the next day it counts the people who will really come. The day still differs a little, because people walk and wait in their own way.
// `wait` is the longest anyone will stand there, and `at` is when. `level`: 0 copes, 1 close to its limit, 2 cannot keep up. `room` is how many the line holds and `peak` the most in it.
// With a ticket hall, people go through that first: `hall` says the same about its lines, and security gets people when the hall lets them go.
// `pace`: how quick the staff are, against a normal day.
export function forecast(S, d = null, ahead = 1e9, pace = 1) {
  const s = S.phase === 'day' ? S : { ...S, adsToday: S.ads, ...(S.pend.tickets ? { ups: { ...S.ups, tickets: UPGRADES.tickets.start } } : {}) }, h = d ? d.lo && tix(S) : tix(s), end = 300 + (h ? N.tickets.shift : 0), come = new Float32Array(end), pass = new Float32Array(end), who = d ? d.people.slice(d.next) : makeDay({ ...s, pieces: S.pieces.filter((p) => p.k === 'gate' && !(p.from > S.day)).sort((a, b) => a.x - b.x) }, true).people;
  const from = d ? Math.floor(d.t) + 1 : 0, till = Math.min(end, from + ahead), arrive = (p, t) => { (p.badge ? pass : come)[Math.max(0, Math.min(end - 1, t | 0))]++; };
  const hall = h ? counters(s, d, h, who, arrive, till, pace) : null; if (!h) for (const p of who) arrive(p, p.at);
  const live = !!d, k = S.scanner || (!live && S.pend.scanner) ? N.scanner : 1, fast = S.fast || (!live && S.pend.fast), capM = (S.main.length + 1) * 2, capF = (S.fastRope.length + 1) * 2, rm = S.lanes / (N.security * k) * pace, rf = pace / (N.fastTime * k);
  const walkM = capM / 2 / N.linePace, walkF = capF / 2 / N.linePace; // the time it takes to walk the empty line
  let m = d ? d.rt.main.q.length : 0, f = d?.rt.fast ? d.rt.fast.q.length : 0, wait = 0, at = 0, peak = 0;
  for (let t = from; t < till; t++) {
    const toF = fast && f * N.fastTime <= m * N.security / S.lanes + 3, inM = come[t] + (toF ? 0 : pass[t]), inF = toF ? pass[t] : 0; m += inM; f += inF;
    const n = m + inM * walkM, slow = muddled(n, capM), now = Math.max(0, m - 1) / rm * slow + walkM; if (m > 0.5 && now > wait) { wait = now; at = t; } peak = Math.max(peak, n); m = Math.max(0, m - rm / slow); if (f > 0) { const slowF = muddled(f + inF * walkF, capF), nowF = Math.max(0, f - 1) / rf * slowF + walkF; if (f > 0.5 && nowF > wait) { wait = nowF; at = t; } f = Math.max(0, f - rf / slowF); }
  }
  const out = { people: who.length, wait, at, peak: Math.round(peak), room: capM, level: wait < N.secOk ? 0 : wait < N.secLimit ? 1 : 2, hall };
  if (pace === 1 && (!out.level || hall?.level === 0)) { const slow = forecast(S, d, ahead, N.slowDay); if (!out.level && slow.level > 1) Object.assign(out, slow, { wait, level: 1, hall }); if (hall?.level === 0 && slow.hall.level > 1) out.hall = { ...slow.hall, wait: hall.wait, level: 1 }; } // fine only if a slightly slower day is fine too: a short line can tip over at once
  return out;
}
// The lounges on the next day: who will really come, one by one, how long they will be at security, what they would pay, and whether there is still a place. It knows the bookings but not the crowds in the hall, so it says "about".
export function loungeAhead(S) {
  const L = N.lounge, s = { ...S, adsToday: S.ads, ...(S.pend.tickets ? { ups: { ...S.ups, tickets: UPGRADES.tickets.start } } : {}) }, { flights, people } = makeDay({ ...s, pieces: S.pieces.filter((p) => p.k === 'gate' && !(p.from > S.day)).sort((a, b) => a.x - b.x) }, true);
  const h = !!tix(s), k = S.scanner || S.pend.scanner ? N.scanner : 1, fast = S.fast || S.pend.fast, rooms = lounges(S).map((p) => { const [a, b] = ends(S, p); return { key: keyOf(p), fee: p.fee, a: X(a), b: X(b), out: [], guests: 0 }; }), sum = { guests: 0, fees: 0, serve: 0, full: 0, dear: 0, flown: people.length };
  let main = 0, quick = 0; const who = people.map((p) => { const at = p.at + 5.5 + (h ? N.tickets.walk + (p.ticket || p.bag ? N.lounge.errand : 0) : 0); return { p, at }; }).sort((a, b) => a.at - b.at || a.p.id - b.p.id);
  for (const q of who) { const f = fast && q.p.badge && quick <= Math.max(q.at, main) + 3, each = (f ? N.fastTime : N.security) * k; if (f) { quick = Math.max(q.at, quick) + each; q.at = quick; } else { main = Math.max(q.at, main) + each / S.lanes; q.at = main + each * (1 - 1 / S.lanes); } }
  who.sort((a, b) => a.at - b.at || a.p.id - b.p.id); for (const { p, at } of who) {
    const end = flights[p.f].dep - N.boardOpen + L.back; let best = null, top = -1, dear = false, full = false, till = 0;
    for (const r of rooms) { const there = at + 2 + Math.abs(r.a - 6.5) / p.pace * 1.25, stay = end - there - (Math.abs(r.b - p.g - 2) + 4) / p.pace * L.slack; if (stay < L.least) continue; const joy = wouldPay({ fast }, p, stay) - r.fee; r.out = r.out.filter((t) => t > at); if (joy < 0) dear = true; else if (r.out.filter((t) => t > there).length >= L.at) full = true; else if (joy > top) { top = joy; best = r; till = there + stay; } }
    if (best) { best.out.push(till); best.guests++; sum.guests++; sum.fees += best.fee; sum.serve += L.serve; } else if (full) sum.full++; else if (dear) sum.dear++;
  }
  return { ...sum, by: Object.fromEntries(rooms.map((r) => [r.key, r.guests])) };
}
// The bags of the next day, and when each comes down to the baggage level: the ticket hall played through as in `forecast`.
export function bagsDown(S) {
  const { flights, people } = makeDay({ ...S, adsToday: S.ads, pieces: S.pieces.filter((p) => p.k === 'gate' && !(p.from > S.day)).sort((a, b) => a.x - b.x) }, true), low = { flights, down: [] }; counters(S, null, tix(S), people, () => {}, 300 + N.tickets.shift, 1, low);
  return { flights: flights.map((f) => ({ g: f.g, w: f.w, dep: f.dep })), bags: low.down.sort((a, b) => a.at - b.at || a.f - b.f || a.look - b.look), end: Math.max(0, ...flights.map((f) => f.dep)) + 5 };
}
// The ticket hall for `forecast`: the people who will really come, one by one, making the same choices, in the same kind of lines. Everyone who is done goes on to `arrive`, at security.
function counters(S, d, h, who, arrive, till, pace, low = null) {
  const DT4 = 0.25, help = helped({ ...S, ups: { tickets: h } }), c = N.tickets, Q = {}, start = d ? d.t : 0, coming = [], tail = (k) => { const t = h.lines[k].at(-1) ?? COUNTERS[k].front; return [X(t) + 0.5, Y(t) + 0.5]; }, way = (k, p, x, y) => { const [a, b] = Q[k].tail; return Math.max(0, Math.max(Math.abs(a - x), Math.abs(b - y)) + 0.4 * Math.min(Math.abs(a - x), Math.abs(b - y)) - 1) / p.pace; };
  for (const k in COUNTERS) if (h[COUNTERS[k].n] > 0) { const cap = (h.lines[k].length + 1) * 2; Q[k] = { q: [], busy: Array(h[COUNTERS[k].n]).fill(null), cap, walk: cap / 2 / N.linePace, tail: tail(k), going: 0, wait: 0, at: 0, peak: 0 }; }
  const send = (o, t, x, y) => { // where next, for someone at this spot
    const p = o.p, time = (k) => { const q = Q[k]; if (!q) return 1e6; const n = q.q.length + q.going + 1; return way(k, p, x, y) + q.walk * 0.6 + n / q.busy.length * hallTime(help, k) * muddled(n, q.cap) + hallTime(help, k); };
    if (!o.ticket && !o.bag) return arrive(p, t + Math.max(0.5, (0.5 - x) / p.pace)); const quick = p.odd ? 1e6 : o.ticket ? time('kiosk') + (o.bag ? time('drop') : 0) : time('drop'), k = quick < time('desk') ? (o.ticket ? 'kiosk' : 'drop') : 'desk'; Q[k].going++; coming.push({ o, k, t: t + way(k, p, x, y) });
  };
  let bags = 0; const later = who.map((p) => ({ p, ticket: p.ticket, bag: p.bag })); for (const o of later) bags += o.bag;
  if (d) { for (const k in Q) { const r = d.rt[k], g = Q[k]; if (!r) continue; for (const p of r.q) g.q.push({ o: { p, ticket: p.ticket, bag: p.bag }, since: start - p.wait, ready: start + (p.inR ? p.pos : g.walk * N.linePace) / N.linePace }); r.busy.forEach((p, i) => { if (p) g.busy[i] = { o: { p, ticket: p.ticket, bag: p.bag }, left: p.timer }; }); }
    for (let i = d.first || 0; i < d.next; i++) { const p = d.people[i]; if (!p.air && p.st === WALK && p.x < 5) send({ p, ticket: p.ticket, bag: p.bag }, start, p.x, p.y); } }
  let i = 0; for (let t = start; t < till; t += DT4) {
    if (low) for (const f of low.flights) if (!f.off && t >= f.dep - N.boardClose) { f.off = true; const mine = (e) => e.o.p.f === f.i; for (const k in Q) { const g = Q[k]; g.q = g.q.filter((e) => !mine(e)); g.busy = g.busy.map((e) => (e && mine(e) ? null : e)); } for (let j = coming.length - 1; j >= 0; j--) if (mine(coming[j])) Q[coming.splice(j, 1)[0].k].going--; } // their plane has closed, so they leave the line
    for (; i < later.length && later[i].p.at <= t; i++) send(later[i], t, -TW + 0.5, DY + 0.5);
    for (let j = coming.length - 1; j >= 0; j--) if (coming[j].t <= t) { const { o, k } = coming[j]; coming.splice(j, 1); Q[k].going--; Q[k].q.push({ o, since: t, ready: t + Q[k].walk }); }
    for (const k in Q) { const g = Q[k], slow = muddled(g.q.length, g.cap); g.peak = Math.max(g.peak, g.q.length);
      for (let b = 0; b < g.busy.length; b++) { const s = g.busy[b]; if (s && (s.left -= DT4) <= 0) { g.busy[b] = null; if (k !== 'drop') s.o.ticket = false; if (k !== 'kiosk') { if (low && s.o.bag) low.down.push({ f: s.o.p.f, at: t + Math.abs(COUNTERS[k].x[b % COUNTERS[k].x.length] + 0.5 - CHUTE) / N.belt + 1.5, big: s.o.p.odd, look: s.o.p.look }); s.o.bag = false; } send(s.o, t, COUNTERS[k].x[b % COUNTERS[k].x.length] + 0.5, Y(COUNTERS[k].front) + 0.5); }
        if (!g.busy[b] && b < h[COUNTERS[k].n] && g.q.length && g.q[0].ready <= t) { const { o, since } = g.q.shift(); g.busy[b] = { o, left: hallTime(help, k) * slow / pace }; if (t - since > g.wait) { g.wait = t - since; g.at = t; } } }
      if (g.q.length && t - g.q[0].since > g.wait) { g.wait = t - g.q[0].since; g.at = t; } }
  }
  const key = Object.keys(Q).reduce((a, b) => (Q[b].wait > Q[a].wait ? b : a)), w = Q[key]; return { key, wait: w.wait, at: w.at, short: w.peak > w.cap, level: w.wait < c.ok ? 0 : w.wait < c.limit ? 1 : 2, bags, waits: Object.fromEntries(Object.keys(Q).map((k) => [k, Q[k].wait])) };
}
