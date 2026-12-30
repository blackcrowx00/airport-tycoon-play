// The baggage level: bags come down the chute, get screened, and ride belts, or a cart, to their plane.
// Rules only: seeded by the bags it is given, in fixed steps, with no screen, storage, clock or dice. See docs/BAGGAGE-LEVEL.md.
// Its state is `S.ups.baggage` (what is built) and the day `d` from makeBags (what is moving). Nothing here changes `S` except through DO.
import { N, BAGGAGE as B } from './numbers.js';
import { HX } from './world.js';
import { bagsDown } from './sim.js';
import { adFill } from './extras.js';
import { makeRng } from './rng.js';

export const DT = N.tick;
// Where a bag is.
export const FALL = 0, PILE = 1, SCREEN = 2, BELT = 3, CORNER = 4, CART = 5, DOCK = 6, FLOOR = 7, HAND = 8, ABOARD = 9, MISSED = 10;
// A tile's number never depends on how long the hall is, so saves need no translating. Row -1 is the dock a belt ends in.
export const WIDE = 100, tile = (x, y) => (y + 1) * WIDE + x, tx = (t) => t % WIDE, ty = (t) => ((t / WIDE) | 0) - 1, ALL = WIDE * (B.rows + 1);
// A piece of belt runs from one tile to the next: tile * 4 + direction.
const STEP = [1, -1, WIDE, -WIDE], edge = (a, b) => a * 4 + STEP.indexOf(b - a), from = (e) => e >> 2, to = (e) => (e >> 2) + STEP[e & 3];
export const MOUTH = HX, YARD = { x: 3, y: -2.6 }, PILEAT = [1.6, 3], CORNERAT = [5.4, 0.2]; // where belts start, where carts wait, and the two heaps in the machine room

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const level = (S) => S.ups?.baggage || null;
export const bagsOn = (S) => !!level(S) && !level(S).shut && !S.ups.tickets?.shut; // while it is shut, an outside crew carries every bag: no money, no trouble
export const gatesOf = (S) => S.pieces.filter((p) => p.k === 'gate');
export const dockX = (g) => g + 2, dockTile = (g) => tile(g + 2, -1);
export const pillar = (x, y) => x > MOUTH && ((x % 10 === 5 && y === 1) || (x % 10 === 0 && y === 3));
export const inside = (S, x, y) => x >= MOUTH && x < HX + S.L && y >= 0 && y < B.rows;
const open = (S, t) => inside(S, tx(t), ty(t)) && !pillar(tx(t), ty(t));

// ---------- the belts as a network ----------
const cache = new WeakMap();
// What the drawn belts add up to: where each tile leads, which gates it can reach, where bags are sorted and where belts join.
// Anything that no longer makes sense (a gate moved away, a broken save) is left out, so the day always works.
export function net(S) {
  const lv = level(S), gates = gatesOf(S), sig = `${S.L}|${lv.machines}|${gates.map((p) => p.x)}`, was = cache.get(lv.edges); if (was?.sig === sig) return was;
  const outs = new Map(), ins = new Map(), docks = new Map(gates.map((p, i) => [dockTile(p.x), { g: p.x, n: i + 1 }])), mouths = B.mouths.slice(0, lv.machines).map((y) => tile(MOUTH, y));
  const ok = (e) => { const a = from(e), b = to(e); return open(S, a) && (ty(b) < 0 ? docks.has(b) : open(S, b) && Math.abs(tx(a) - tx(b)) < 2); };
  const link = (m, a, b) => { const l = m.get(a); if (l) l.push(b); else m.set(a, [b]); }; for (const e of lv.edges) if (ok(e)) { link(outs, from(e), to(e)); link(ins, to(e), from(e)); }
  // Ends first, so each step can hand bags on from the front of a belt to its back. A ring would never empty: it is left out.
  const left = new Map(), order = [], all = new Set([...mouths, ...outs.keys(), ...ins.keys()]); for (const t of all) left.set(t, outs.get(t)?.length || 0);
  const ready = [...all].filter((t) => !left.get(t)).sort((a, b) => a - b); while (ready.length) { const t = ready.shift(); order.push(t); for (const p of ins.get(t) || []) { left.set(p, left.get(p) - 1); if (!left.get(p)) ready.push(p); } }
  const good = new Set(order), dist = new Map();
  for (const [dt, { g }] of docks) { const f = new Int16Array(ALL).fill(-1); dist.set(g, f); if (!good.has(dt)) continue; f[dt] = 0; const q = [dt]; for (let i = 0; i < q.length; i++) for (const p of ins.get(q[i]) || []) if (good.has(p) && f[p] < 0) { f[p] = f[q[i]] + 1; q.push(p); } }
  const reaches = (t) => gates.some((p) => dist.get(p.x)[t] >= 0), fed = new Set(mouths), q = [...mouths]; for (let i = 0; i < q.length; i++) for (const n of outs.get(q[i]) || []) if (!fed.has(n)) { fed.add(n); q.push(n); }
  const out = { sig, outs, ins, order, docks, mouths, dist, fed, gates, tiles: order.filter((t) => ty(t) >= 0), live: new Set(order.filter((t) => fed.has(t) && reaches(t))),
    served: new Set(gates.filter((p) => mouths.some((m) => dist.get(p.x)[m] >= 0)).map((p) => p.x)), sorters: new Set([...outs].filter(([, l]) => l.length > 1).map(([t]) => t)), joins: new Set([...ins].filter(([t, l]) => l.length > 1 || (l.length && mouths.includes(t))).map(([t]) => t)) };
  out.belts = out.tiles.filter((t) => !mouths.includes(t)).length; cache.set(lv.edges, out); return out;
}
export const isBelt = (n, t) => n.outs.has(t) || n.ins.has(t) || n.mouths.includes(t);
const leads = (n, a, b) => { const seen = new Set([a]), q = [a]; for (let i = 0; i < q.length; i++) { if (q[i] === b) return true; for (const o of n.outs.get(q[i]) || []) if (!seen.has(o)) { seen.add(o); q.push(o); } } return false; };

// ---------- drawing ----------
export const NO = { start: 'Start at a machine or on a belt', short: 'Drag along the floor to draw a belt', gap: 'Belts go straight, tile by tile', wall: 'That is not free floor', pillar: 'A pillar is in the way', circle: 'Belts can\'t run in a circle', full: 'No way through. Move a belt first', have: 'You already have that', limit: 'That is the limit', money: 'Not enough money', gone: 'That is not there any more', belt: 'There is a belt here already', evening: 'You can do that in the evening' };
// What a drawn path would become: { edges, tiles, sorter, cost, ends }, or { why }. It ends by itself where it meets another belt (a join) or a gate.
export function plan(S, path) {
  if (!Array.isArray(path)) return { why: 'gone' };
  const n = net(S), p = path.filter((t, i) => t !== path[i - 1]); while (p.length > 1 && n.outs.get(p[0])?.includes(p[1])) p.shift(); // going along a belt that is there already
  if (!p.length || !isBelt(n, p[0]) || ty(p[0]) < 0) return { why: 'start' }; if (p.length < 2) return { why: 'short' }; const edges = [], seen = new Set([p[0]]); let tiles = 0, ends = 'open';
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i]; if (!STEP.includes(b - a) || seen.has(b)) return { why: 'gap' }; seen.add(b);
    if (ty(b) < 0) { if (!n.docks.has(b) || b !== a - WIDE) return { why: 'wall' }; if (n.ins.has(b)) return { why: 'belt' }; edges.push(edge(a, b)); ends = 'gate'; break; }
    if (!inside(S, tx(b), ty(b))) return { why: 'wall' }; if (pillar(tx(b), ty(b))) return { why: 'pillar' };
    if (isBelt(n, b)) { if (n.mouths.includes(b)) return { why: 'belt' }; if (leads(n, b, p[0])) return { why: 'circle' }; edges.push(edge(a, b)); ends = 'join'; break; }
    edges.push(edge(a, b)); tiles++;
  }
  const sorter = n.outs.has(p[0]) ? 1 : 0; return { edges, tiles, sorter, ends, cost: tiles * B.price.tile + sorter * B.price.sorter };
}
// The shortest belt that would connect a gate: from the nearest belt or machine that has bags. Null when there is no way through.
export function shortest(S, g, starts = null) {
  const n = net(S), dock = dockTile(g), first = dock + WIDE; if (!n.docks.has(dock) || n.ins.has(dock) || !open(S, first)) return null; const source = (t) => (starts ? starts.includes(t) : n.fed.has(t));
  if (source(first)) return [first, dock]; if (isBelt(n, first)) return null; const back = new Map([[first, dock]]), q = [first];
  for (let i = 0; i < q.length; i++) for (const s of [-1, WIDE, 1, -WIDE]) { const t = q[i] + s; if (back.has(t) || ty(t) < 0 || !open(S, t)) continue; if (source(t)) { const path = [t]; for (let u = q[i]; u !== undefined; u = back.get(u)) path.push(u); return path; } if (isBelt(n, t)) continue; back.set(t, q[i]); q.push(t); }
  return null;
}
// The stretch of belt a tap means: from the last sorter or join before it to the next one after it.
export function stretchAt(S, t) {
  const n = net(S), one = (m, u) => (m.get(u)?.length === 1 ? m.get(u)[0] : -1), cut = new Set(), stop = (u) => n.sorters.has(u) || n.joins.has(u) || n.mouths.includes(u); if (!isBelt(n, t)) return [];
  if (n.sorters.has(t) && !n.ins.has(t)) return n.outs.get(t).map((o) => edge(t, o)); // a machine that feeds two belts
  let a = t; while (n.ins.get(a)?.length === 1 && (a === t || !stop(a))) { const b = one(n.ins, a), e = edge(b, a); if (cut.has(e)) break; cut.add(e); a = b; }
  a = t; if (!(n.sorters.has(t) && cut.size)) while (n.outs.get(a)?.length === 1 && (a === t || !stop(a))) { const b = one(n.outs, a), e = edge(a, b); if (cut.has(e)) break; cut.add(e); a = b; }
  if (!cut.size) for (const b of n.ins.get(t) || []) cut.add(edge(b, t)); return [...cut];
}
const worth = (S) => { const n = net(S); return n.belts * B.price.tile + n.sorters.size * B.price.sorter; };
export function refund(S, edges) { const lv = level(S), gone = new Set(edges), after = { ...S, ups: { ...S.ups, baggage: { ...lv, edges: lv.edges.filter((e) => !gone.has(e)) } } }; return Math.round((worth(S) - worth(after)) * B.back); }
const put = (S, edges) => { const lv = level(S); lv.edges = [...new Set([...lv.edges, ...edges])].sort((a, b) => a - b); };
const pay = (S, n) => { if (n > 0 && S.money < n) return false; S.money -= n; return true; };

// ---------- everything the player can do. Each returns null, or why not (a key of NO) ----------
export const DO = {
  belt(S, { path }) { const p = plan(S, path); if (p.why) return p.why; if (!pay(S, p.cost)) return 'money'; put(S, p.edges); return null; },
  auto(S, { g }) { const path = shortest(S, g); return path ? DO.belt(S, { path }) : 'full'; }, // the shortest belt to a gate, for whoever does not want to draw it
  takeup(S, { at }) { const cut = stretchAt(S, at); /* not called t: game.js keeps the time there */ if (!cut.length) return 'gone'; S.money += refund(S, cut); const gone = new Set(cut), lv = level(S); lv.edges = lv.edges.filter((e) => !gone.has(e)); return null; },
  clear(S) { const lv = level(S); if (!lv.edges.length) return 'gone'; S.money += refund(S, lv.edges); lv.edges = []; return null; },
  shelf(S, { g }) { const lv = level(S); if (!gatesOf(S).some((p) => p.x === g)) return 'gone'; if (lv.racks.includes(g)) return 'have'; if (!pay(S, B.price.shelf)) return 'money'; lv.racks = [...lv.racks, g].sort((a, b) => a - b); return null; },
  machines(S, { n }) { const lv = level(S); if (!(Number.isInteger(n) && n >= 1 && n <= B.machine.most)) return 'limit'; const more = n - lv.machines; if (more > 0 && !pay(S, more * B.price.machine)) return 'money'; if (more < 0) S.money += Math.round(-more * B.price.machine * B.back); lv.machines = n; return null; },
  handlers(S, { n }) { if (!(Number.isInteger(n) && n >= 1 && n <= B.handler.most)) return 'limit'; level(S).handlers = n; return null; },
  carts(S, { n }) { if (!(Number.isInteger(n) && n >= 1 && n <= B.cart.most)) return 'limit'; level(S).carts = n; return null; },
  open(S, { on }) { const lv = level(S); if (S.phase === 'day') return 'evening'; if (on === !lv.shut) return 'have'; if (on) delete lv.shut; else lv.shut = true; return null; },
  fast(S) { const lv = level(S); if (lv.fast) return 'have'; if (!pay(S, B.price.fast)) return 'money'; lv.fast = true; return null; },
};
export function bagAct(S, a) { if (!level(S) || !Object.hasOwn(DO, a.do)) return 'gone'; return DO[a.do](S, a); }
// A gate moved: its shelf goes along, and its belt is led to the new spot if there is a way. If not, the belt stays as it is and the gate counts as having none.
export function followGate(S, old, now) {
  const lv = level(S); if (!lv || old === now) return true; if (lv.racks.includes(old)) lv.racks = [...new Set(lv.racks.map((g) => (g === old ? now : g)))].sort((a, b) => a - b);
  const e = edge(dockTile(old) + WIDE, dockTile(old)); if (!lv.edges.includes(e)) return true; lv.edges = lv.edges.filter((q) => q !== e);
  const path = shortest(S, now, [dockTile(old) + WIDE]) || shortest(S, now), p = path && plan(S, path); if (!p || p.why) return false; put(S, p.edges); return true;
}
// A level from a save, made safe. Nothing in here can throw or stop a day.
export function tidy(o) {
  if (!o || typeof o !== 'object') return null; const whole = (v, a, b, or) => (Number.isInteger(v) ? clamp(v, a, b) : or), st = B.upgrade.start;
  return { days: whole(o.days, 0, 1e6, 0), machines: whole(o.machines, 1, B.machine.most, st.machines), handlers: whole(o.handlers, 1, B.handler.most, st.handlers), carts: whole(o.carts, 1, B.cart.most, st.carts), fast: o.fast === true, edges: [...new Set((Array.isArray(o.edges) ? o.edges : []).filter((e) => Number.isInteger(e) && e >= 0 && e < ALL * 4))].sort((a, b) => a - b), racks: [...new Set((Array.isArray(o.racks) ? o.racks : []).filter(Number.isInteger))].sort((a, b) => a - b), ...(o.shut ? { shut: true } : {}) };
}
export function runningBags(S, most = null) { // what a day costs, by part. `most`: the log of a finished day, where the most staff at once are paid
  const lv = level(S); if (!most && !bagsOn(S)) return { staff: 0, places: 0, total: 0 }; const n = net(S), staff = B.day.handler * (most?.handlers ?? lv.handlers) + B.day.cart * (most?.carts ?? lv.carts), places = B.upgrade.day + B.day.machine * (most?.machines ?? lv.machines) + Math.round(B.day.tile * n.belts) + (lv.fast ? B.day.fast : 0); return { staff, places, total: staff + places };
}

// ---------- the day ----------
// `flights`: [{ g, dep }], in the order the bags will name them. Bags arrive through `dropBag`.
export function makeBags(S, flights) {
  const first = new Map(); flights.forEach((f) => first.set(f.g, Math.min(first.get(f.g) ?? 1e9, f.dep)));
  const d = { t: 0, tick: 0, flights: flights.map((f) => ({ g: f.g, dep: f.dep, open: f.dep === first.get(f.g) ? 0 : f.dep - B.planeIn, gone: false, n: 0, in: 0 })), bags: [], live: [], pile: [], corner: [], occ: new Map(), last: new Map(), stuckAt: new Map(), docks: new Map(), machines: [], handlers: [], carts: [], calls: [], events: [], n: null,
    log: { bags: 0, loaded: 0, missed: 0, late: 0, why: {}, where: {}, stuck: 0, pileMost: 0, dockMost: {}, machines: 0, handlers: 0, carts: 0, byHand: 0, byCart: 0, gates: {} } };
  refitBags(S, d); return d;
}
// Something was built, moved or hired in the middle of the day: every bag finds its place again.
export function refitBags(S, d) {
  const lv = level(S), n = d.n = net(S), room = (g) => B.dock.holds + (lv.racks.includes(g) ? B.dock.shelf : 0); d.pace = lv.fast ? B.belt.fast : B.belt.pace;
  for (const f of d.flights) if (!d.docks.has(f.g)) d.docks.set(f.g, { g: f.g, room: 0, bags: [] }); for (const p of n.gates) if (!d.docks.has(p.x)) d.docks.set(p.x, { g: p.x, room: 0, bags: [] }); for (const k of d.docks.values()) k.room = room(k.g);
  while (d.machines.length > lv.machines) { const b = d.machines.pop().bag; if (b) { b.st = PILE; d.pile.unshift(b); } } while (d.machines.length < lv.machines) d.machines.push({ bag: null, timer: 0, held: 0 });
  for (const [t, b] of [...d.occ]) if (!n.fed.has(t) || !isBelt(n, t) || !(n.dist.get(b.g)?.[t] >= 0)) { d.occ.delete(t); lay(b, tx(t) + 0.5, ty(t) + 0.5); } // its belt is gone: it lies on the floor until a handler comes by
  while (d.handlers.length > lv.handlers) { const h = d.handlers.pop(); for (const b of h.carry) lay(b, h.x, h.y); if (h.job?.called) d.calls.unshift(h.job); if (h.job?.bag) h.job.bag.claim = false; }
  while (d.handlers.length < lv.handlers) { const i = d.handlers.length, x = HX + 1 + i * 1.2; d.handlers.push({ i, x, y: -1.7, px: x, py: -1.7, job: null, timer: 0, carry: [], moving: false, hx: 1 }); }
  while (d.carts.filter((c) => !c.leaving).length < lv.carts) { const back = d.carts.find((c) => c.leaving); if (back) { back.leaving = false; continue; } const i = d.carts.length; d.carts.push({ i, x: YARD.x, y: YARD.y, px: YARD.x, py: YARD.y, load: [], timer: 0, wait: 0, out: false, moving: false, hx: 1 }); }
  let extra = d.carts.filter((c) => !c.leaving).length - lv.carts; for (let i = d.carts.length - 1; i >= 0 && extra > 0; i--) if (!d.carts[i].leaving) { d.carts[i].leaving = true; extra--; } // a cart on the road finishes its round first
  const l = d.log; l.machines = Math.max(l.machines, lv.machines); l.handlers = Math.max(l.handlers, lv.handlers); l.carts = Math.max(l.carts, lv.carts);
}
function lay(b, x, y) { b.st = FLOOR; b.x = x; b.y = y; b.claim = false; b.still = 0; }
const event = (d, o) => { o.t = d.t; d.events.push(o); if (d.events.length > 60) d.events.shift(); };
// One bag for flight number `f`. `big`: too odd for a belt, so a cart takes it. `after`: seconds until it lands in the pile.
export function dropBag(d, { f, look = 0, big = false, after = 0 }) {
  const w = d.flights[f]; if (!w) return null; const b = { id: d.bags.length, f, g: w.g, dep: w.dep, look, big, st: FALL, at: d.t + after, x: PILEAT[0], y: PILEAT[1], p: 0, dwell: 1, came: 0, still: 0, claim: false, hopeless: w.dep - B.close - d.t - after < B.tooLate + (w.g + 2 - YARD.x) / B.cart.pace };
  d.bags.push(b); d.log.bags++; (d.log.gates[w.g] ||= { n: 0, missed: 0 }).n++; w.n++; if (w.gone) { b.st = MISSED; b.hopeless = true; d.log.late++; } else d.live.push(b); return b;
}
// The player taps a pile-up: a handler comes, takes the bags there off the belt and carries them.
export function fetchBags(S, d, t) { if (d.calls.length >= 4 || !Number.isInteger(t) || !near(d, t).length) return 'gone'; if (d.calls.some((c) => c.t === t) || d.handlers.some((h) => h.job?.t === t)) return 'have'; d.calls.push({ k: 'fetch', t, x: tx(t) + 0.5, y: ty(t) + 0.5, called: true }); return null; }
const near = (d, t) => d.live.filter((b) => (b.st === BELT || (b.st === FLOOR && !b.claim)) && Math.abs(b.x - tx(t) - 0.5) + Math.abs(b.y - ty(t) - 0.5) < 2.2);

// Where a bag on tile t goes next. The shorter way, unless a bag is standing in it and there is another.
function want(d, t, g) { const l = d.n.outs.get(t), f = d.n.dist.get(g); if (!l || !f) return -1; let to = -1, best = 1e9; for (const o of l) if (f[o] >= 0) { const v = f[o] + (d.occ.has(o) ? 4 : 0); if (v < best) { best = v; to = o; } } return to; }
function ride(d, b, t, was) { // onto a belt tile
  const { n } = d, c = B.belt; b.st = BELT; b.tile = t; b.x = tx(t) + 0.5; b.y = ty(t) + 0.5; b.came = was < 0 ? 1 : t - was; b.over = Math.max(0, b.p - b.dwell); d.occ.set(t, b); const next = want(d, t, b.g); b.go = next < 0 ? b.came : next - t;
  b.dwell = 1 / d.pace * (b.go === b.came ? 1 : c.turn) + (n.sorters.has(t) ? c.sort : 0) + (n.joins.has(t) ? c.join : 0); b.p = Math.min(DT, b.over); b.still = 0; b.next = next;
}
function arrive(d, b) { b.st = DOCK; const k = d.docks.get(b.g); k.bags.push(b); b.still = 0; d.log.dockMost[b.g] = Math.max(d.log.dockMost[b.g] || 0, k.bags.length); }
function runBelts(d) {
  const { n } = d;
  for (const t of n.order) {
    const l = n.ins.get(t); if (ty(t) < 0) { const k = d.docks.get(n.docks.get(t).g), a = l?.[0], b = d.occ.get(a); if (b && b.g === k.g && b.p >= b.dwell && k.bags.length < k.room) { d.occ.delete(a); arrive(d, b); } continue; }
    if (d.occ.has(t)) continue; let best = null, at = -1;
    if (l) for (const a of l) { const b = d.occ.get(a); if (!b || b.p < b.dwell) continue; const w = want(d, a, b.g); if (w !== t) continue; if (!best || d.last.get(t) === at) { best = b; at = a; } } // belts that join take turns
    const m = n.mouths.indexOf(t), M = m >= 0 ? d.machines[m] : null; if (M?.ready && (!best || d.last.get(t) === at)) { const b = M.bag; M.bag = null; M.ready = false; M.held = 0; b.p = b.dwell = 0; d.last.set(t, -2); ride(d, b, t, -1); continue; }
    if (best) { d.occ.delete(at); d.last.set(t, at); ride(d, best, t, at); }
  }
  for (const [t, b] of d.occ) { b.p += DT; if (b.p > b.dwell + DT * 1.5) { b.still += DT; d.log.stuck += DT; d.stuckAt.set(t, (d.stuckAt.get(t) || 0) + DT); } }
}
const belts = (d, b) => !b.big && d.n.served.has(b.g);
function runMachines(d) {
  d.machines.forEach((m, i) => {
    const mouth = d.n.mouths[i], fits = (b) => !belts(d, b) || d.n.dist.get(b.g)[mouth] >= 0;
    if (!m.bag) { const k = d.pile.findIndex(fits); if (k < 0) return; const [b] = d.pile.splice(k, 1); m.bag = b; b.queued = d.t - b.at; b.st = SCREEN; b.x = 5.6; b.y = B.mouths[i] + 0.5; m.time = m.timer = B.machine.time * (b.look % B.machine.look ? 1 : B.machine.long); m.ready = false; m.held = 0; return; }
    if (m.timer > 0) { m.timer -= DT; if (m.timer > 0) return; } const b = m.bag;
    if (!belts(d, b)) { toCorner(d, b); m.bag = null; m.ready = false; return; } if (!fits(b)) { b.st = PILE; m.bag = null; m.ready = false; d.pile.unshift(b); return; } // the belts changed meanwhile
    m.ready = true; m.held += DT; b.still = m.held; if (m.held > 3 && !d.corner.length && d.carts.some((c) => !c.out && !c.leaving && !c.load.length)) { toCorner(d, b); m.bag = null; m.ready = false; } // a cart with nothing to do helps out
  });
}
function toCorner(d, b) { b.st = CORNER; b.x = CORNERAT[0]; b.y = CORNERAT[1]; d.corner.push(b); }
function walk(o, x, y, by) { const dx = x - o.x, dy = y - o.y, n = Math.sqrt(dx * dx + dy * dy); if (Math.abs(dx) > 0.02) o.hx = dx; if (n <= by) { o.x = x; o.y = y; return true; } o.x += dx / n * by; o.y += dy / n * by; o.moving = true; return false; }
function runCart(d, c) {
  c.px = c.x; c.py = c.y; c.moving = false; const by = B.cart.pace * DT; // the road lies between the docks and the planes, so nothing is ever in the way
  if (!c.out) { // in the yard, filling up
    if (c.leaving && !c.load.length) { c.done = true; return; } if (c.timer > 0) { c.timer -= DT; return; }
    if (d.corner.length && c.load.length < B.cart.holds && !(c.leaving && c.load.length)) { let k = 0; for (let i = 1; i < d.corner.length; i++) if (d.corner[i].dep < d.corner[k].dep) k = i; const [b] = d.corner.splice(k, 1); b.st = CART; c.load.push(b); c.timer = B.cart.lift; c.wait = 0; return; }
    if (!c.load.length) return; c.wait += DT; const soon = Math.min(...c.load.map((b) => b.dep - B.close - d.t - (b.g - YARD.x) / B.cart.pace)); if (c.load.length >= B.cart.holds || c.wait > B.cart.patience || soon < 14) { c.out = true; c.wait = 0; } return;
  }
  if (c.timer > 0) { c.timer -= DT; return; } if (!c.load.length) { if (walk(c, YARD.x, YARD.y, by)) c.out = false; return; }
  let k = 0; const far = (b) => Math.abs(b.g + 2 - c.x) + (b.dep - d.t < 14 ? -40 : 0); for (let i = 1; i < c.load.length; i++) if (far(c.load[i]) < far(c.load[k])) k = i; const b = c.load[k]; // the nearest first, unless a plane is about to leave
  if (walk(c, b.g + 2.5, YARD.y, by)) { c.load.splice(k, 1); b.x = b.g + 2.5; b.y = -1.5; arrive(d, b); d.log.byCart++; c.timer = B.cart.lift; }
}
const loadable = (d, k) => k.bags.reduce((n, b) => n + (d.t >= d.flights[b.f].open ? 1 : 0), 0);
function choose(d, h) {
  if (d.calls.length) return d.calls.shift(); let best = null, bs = 1e9;
  for (const k of d.docks.values()) { const n = loadable(d, k); /* soonest away first, close by, and one trip for several bags */ if (!n) continue; const with_ = d.handlers.reduce((m, o) => m + (o !== h && o.job?.k === 'load' && o.job.g === k.g ? 1 : 0), 0); if (with_ * 4 >= n) continue; let dep = 1e9; for (const b of k.bags) if (b.dep < dep) dep = b.dep; const v = dep + Math.abs(k.g + 1 - h.x) / B.handler.pace * B.handler.near + with_ * 8 + (n < 3 && dep - d.t > 14 ? 12 : 0); if (v < bs) { bs = v; best = { k: 'load', g: k.g }; } }
  if (best) return best; let who = null, bd = 1e9; for (const b of d.live) if (b.st === FLOOR && !b.claim) { const v = Math.abs(b.x - h.x) + Math.abs(b.y - h.y); if (v < bd) { bd = v; who = b; } }
  if (who) { who.claim = true; return { k: 'fetch', x: who.x, y: who.y, t: -1, bag: who }; } return null;
}
function runHandler(d, h) {
  h.px = h.x; h.py = h.y; h.moving = false; const by = B.handler.pace * DT; if (h.carry.length && h.job?.k !== 'fetch') { // walking bags to their planes
    if (h.timer > 0) { h.timer -= DT; return; } let k = 0; for (let i = 1; i < h.carry.length; i++) if (h.carry[i].dep < h.carry[k].dep) k = i; const b = h.carry[k]; if (walk(h, b.g + 1.4, -1.3, by)) { h.carry.splice(k, 1); arrive(d, b); d.log.byHand++; h.timer = B.handler.grab; } return;
  }
  if (!h.job) { if ((d.tick + h.i) % 3) return; h.job = choose(d, h); h.timer = 0; if (!h.job) return; }
  const j = h.job;
  if (j.k === 'load') {
    const k = d.docks.get(j.g), n = loadable(d, k); if (!n || (d.calls.length && h.timer <= 0)) { h.job = null; h.timer = 0; return; } if (!walk(h, j.g + 1.4 + h.i % 8 * 0.45, -1.9, by)) return;
    if (h.timer <= 0) h.timer = B.handler.load; h.timer -= DT; if (h.timer > 0) return; let q = -1; k.bags.forEach((b, i) => { if (d.t >= d.flights[b.f].open && (q < 0 || b.dep < k.bags[q].dep)) q = i; }); const [b] = k.bags.splice(q, 1); b.st = ABOARD; d.flights[b.f].in++; d.log.loaded++; event(d, { k: 'load', x: j.g + 2.5, y: -3, b: b.id }); return;
  }
  if (h.timer > 0) { h.timer -= DT; return; } if (h.carry.length < B.handler.holds) {
    let b = null, bd = 1e9; const list = j.called ? near(d, j.t) : d.live.filter((q) => q.st === FLOOR && (!q.claim || q === j.bag) && Math.abs(q.x - j.x) + Math.abs(q.y - j.y) < 2.5); for (const q of list) { const v = Math.abs(q.x - h.x) + Math.abs(q.y - h.y) - (q.dep - d.t < 30 ? 3 : 0); if (v < bd) { bd = v; b = q; } }
    if (b) { if (walk(h, b.x, b.y, by * (h.carry.length ? 1 : 1.3))) { if (b.st === BELT) d.occ.delete(b.tile); b.st = HAND; b.claim = false; b.still = 0; h.carry.push(b); h.timer = B.handler.grab; } return; }
  }
  if (j.bag) j.bag.claim = false; h.job = null;
}
// Follow a bag that can't move to whatever holds it up: [what, x, y, gate].
function holdUp(d, t) {
  for (let i = 0; i < ALL; i++) { const b = d.occ.get(t); if (!b) break; const o = want(d, t, b.g); if (o < 0) break; if (ty(o) < 0) return d.docks.get(b.g).bags.length >= d.docks.get(b.g).room ? ['full', tx(t), -1, b.g] : ['jam', tx(t), ty(t), b.g]; if (!d.occ.has(o)) return ['jam', tx(o), ty(o), b.g]; if (d.occ.get(o).still <= 0 && d.occ.get(o).p < d.occ.get(o).dwell) return ['jam', tx(o), ty(o), b.g]; t = o; }
  return ['jam', tx(t), ty(t), 0];
}
function because(d, b) { // why a bag missed its plane, and where
  if (b.st === PILE || b.st === FALL || b.st === SCREEN) { const m = d.machines.findIndex((q, i) => q.held > B.jam && (!belts(d, b) || d.n.dist.get(b.g)?.[d.n.mouths[i]] >= 0)); return m >= 0 ? holdUp(d, d.n.mouths[m]) : ['screen', PILEAT[0], PILEAT[1], b.g]; }
  if (b.st === CORNER || b.st === CART) return ['cart', b.big ? CORNERAT[0] : b.g + 2, b.big ? CORNERAT[1] : -1, b.g]; if (b.st === BELT) return b.still > B.jam / 2 ? holdUp(d, b.tile) : b.queued > 12 ? ['screen', PILEAT[0], PILEAT[1], b.g] : ['slow', b.x | 0, b.y | 0, b.g]; if (b.st === DOCK) return ['load', b.g + 2, -1, b.g]; return ['floor', b.x | 0, b.y | 0, b.g];
}
function shut(d, f, i) { // the hold closes. Whatever is not aboard stays behind, wherever it is
  f.gone = true; const mine = d.live.filter((b) => b.f === i); d.live = d.live.filter((b) => b.f !== i); const left = mine.filter((b) => b.st !== ABOARD); if (!left.length) return; const why = left.map((b) => because(d, b)), out = (l) => l.filter((b) => b.f !== i);
  left.forEach((b, n) => {
    if (b.st === BELT) d.occ.delete(b.tile); if (b.st === CART) { const c = d.carts.find((q) => q.load.includes(b)); b.x = c.x; b.y = c.y; } if (b.st === HAND) { const h = d.handlers.find((q) => q.carry.includes(b)); b.x = h.x; b.y = h.y; } if (b.st === DOCK) { b.x = b.g + 2.5; b.y = -1; } b.st = MISSED; const [k, x, y, g] = why[n]; event(d, { k: 'miss', x: b.x, y: b.y, b: b.id, why: b.hopeless ? 'late' : k });
    if (b.hopeless) { d.log.late++; return; } d.log.missed++; d.log.why[k] = (d.log.why[k] || 0) + 1; d.log.gates[b.g].missed++; const w = d.log.where[k] ||= {}, key = `${x},${y},${g}`; w[key] = (w[key] || 0) + 1;
  });
  d.pile = out(d.pile); d.corner = out(d.corner); for (const c of d.carts) c.load = out(c.load); for (const h of d.handlers) { h.carry = out(h.carry); if (h.job?.bag?.f === i) h.job = null; } for (const k of d.docks.values()) k.bags = out(k.bags); for (const m of d.machines) if (m.bag?.f === i) { m.bag = null; m.ready = false; m.held = 0; }
}
export function tickBags(S, d) { // one step. The day above uses the same step, so call it once for each
  d.tick++; d.t = d.tick * DT; for (const b of d.live) if (b.st === FALL && b.at <= d.t) { b.st = PILE; d.pile.push(b); }
  runMachines(d); runBelts(d); for (const c of d.carts) runCart(d, c); if (d.carts.some((c) => c.done)) d.carts = d.carts.filter((c) => !c.done); for (const h of d.handlers) runHandler(d, h);
  d.flights.forEach((f, i) => { if (!f.gone && d.t >= f.dep - B.close) shut(d, f, i); }); d.log.pileMost = Math.max(d.log.pileMost, d.pile.length);
}
export function endBags(S, d) { d.flights.forEach((f, i) => { if (!f.gone) shut(d, f, i); }); d.over = true; } // the evening: nothing is left lying about

// ---------- telling the player ----------
const cap = (s) => s[0].toUpperCase() + s.slice(1), nOf = (S, g) => gatesOf(S).findIndex((p) => p.x === g) + 1, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const quiet = (S) => { const n = net(S); return n.mouths.findIndex((m) => !n.live.has(m)); }; // a machine with no belt that goes anywhere
// What to do about one kind of trouble. Only things that can still be done.
export function fixFor(S, k, g, now = false) { // `now`: in the middle of the day, when closing a gate only helps tomorrow
  const lv = level(S), n = net(S), idle = quiet(S), no = nOf(S, g), served = n.served.has(g), or = (...l) => cap(l.filter(Boolean).slice(0, 2).join(', or ') || (now ? 'for tomorrow: close a gate' : 'close a gate, so fewer bags come at once'));
  if (k === 'screen') return idle >= 0 && n.live.size ? `Draw a belt from machine ${idle + 1}, so it can share the work` : or(lv.machines < B.machine.most && 'get another screening machine', served && idle < 0 && lv.machines > 1 && 'let more machines reach the busy gates');
  if (k === 'cart') return or(no && !served && `draw a belt to gate ${no}`, lv.carts < B.cart.most && 'hire a cart'); if (k === 'load') return or(lv.handlers < B.handler.most && 'hire a handler');
  if (k === 'full') return or(lv.handlers < B.handler.most && 'hire a handler', no && !lv.racks.includes(g) && `put a shelf at gate ${no}`, 'use a longer side belt there, so bags wait off the main belt'); if (k === 'floor') return or(lv.handlers < B.handler.most && 'hire a handler', 'change belts in the evening');
  if (k === 'slow') return or(!lv.fast && 'get fast motors', 'draw a shorter way'); return or(idle < 0 && lv.machines < B.machine.most && 'add a machine with its own belt', idle >= 0 && `give machine ${idle + 1} its own belt to the far gates`, !lv.fast && 'get fast motors', 'split the gates over more belts');
}
const SAID = { screen: (n) => `${many(n, 'bag')} missed the plane waiting to be screened`, cart: (n) => `${many(n, 'bag')} waited too long for a cart`, load: (n, no) => `${many(n, 'bag')} stood beside the plane${no ? ` at gate ${no}` : ''} and nobody loaded them`, full: (n, no) => `Gate ${no || '?'} was full of bags, and the belt backed up`, jam: (n) => `Bags got stuck here, and ${n} missed the plane`, slow: (n) => `The belt was too slow for ${many(n, 'bag')}`, floor: (n) => `${many(n, 'bag')} lay on the floor too long` };
export const share = (l) => (l.loaded + l.missed ? l.missed / (l.loaded + l.missed) : 0);
export const easeOf = (l) => (l.loaded + l.missed ? clamp(B.ease.best - share(l) * B.ease.slope, B.ease.worst, B.ease.best) : 0); // points of Ease, out of 10
export function bagReport(S, d) { // the evening, in the shape game.js uses: money, a change to Ease, and lists of what hurt and what helped
  const l = d.log, bad = [], good = []; for (const k in l.why) { const w = l.where[k], top = Object.keys(w).sort((a, b) => w[b] - w[a] || (a < b ? -1 : 1))[0].split(',').map(Number), one = Object.keys(w).length === 1; bad.push({ v: l.why[k] * 2.5, text: SAID[k](l.why[k], k === 'load' && !one ? 0 : nOf(S, top[2])), fix: fixFor(S, k, top[2]), x: top[0], y: top[1], ref: 'baggage', below: true }); }
  if (l.loaded && !l.missed) good.push({ v: Math.min(16, 5 + l.loaded / 10), text: `All ${l.loaded} bags got on their planes`, fix: '', x: 4, y: 2, ref: 'baggage', below: true }); bad.sort((a, b) => b.v - a.v);
  return { bags: l.loaded + l.missed + l.late, loaded: l.loaded, missed: l.missed, late: l.late, money: l.loaded * B.earn, lost: Math.min(B.lostMost, l.missed * B.lost), cost: runningBags(S, l), ease: easeOf(l), bad, good };
}
// What is going wrong right now, worst first. `level` 1 is a warning, 2 is bags about to be left behind.
export function trouble(S, d) {
  const out = [], add = (k, level, text, x, y, g = 0, t = null) => out.push({ k, level, text, fix: fixFor(S, k, g, true), x, y, g, t }), risk = (l, s) => l.filter((b) => b.dep - d.t < s).length;
  if (d.pile.length > B.waits) add('screen', d.pile.length > B.waits * 2 || risk(d.pile, 30) ? 2 : 1, `${d.pile.length} bags wait for screening`, ...PILEAT); if (d.corner.length > B.cart.holds) add('cart', risk(d.corner, 26) ? 2 : 1, `${d.corner.length} bags wait for a cart`, ...CORNERAT, 0);
  const seen = new Set(); for (const [t, b] of d.occ) if (b.still > B.jam) { const [k, x, y, g] = holdUp(d, t), key = k + (k === 'full' ? g : `${x},${y}`); if (seen.has(key)) continue; seen.add(key); add(k, b.still > B.jam * 2 ? 2 : 1, k === 'full' ? `Gate ${nOf(S, g)} is full, so the belt stopped` : 'Bags are stuck here', x + 0.5, y + 0.5, g, tile(x, Math.max(0, y))); }
  for (const k of d.docks.values()) { const n = k.bags.filter((b) => b.dep - d.t < 9).length; if (n > 2) add('load', 2, `Gate ${nOf(S, k.g)}: load ${n} bags fast`, k.g + 2.5, -1, k.g); } const lost = d.live.filter((b) => b.st === FLOOR); if (lost.length > 2) add('floor', 1, `${lost.length} bags on the floor`, lost[0].x, lost[0].y); return out.sort((a, b) => b.level - a.level).slice(0, 4);
}
// One thing to do next, for someone who is new here. Empty when nothing needs saying.
export function hint(S) {
  const n = net(S), lv = level(S); if (!lv.edges.length) return 'Tap Draw belts. Drag from the yellow ring to a gate'; const none = n.gates.filter((p) => !n.served.has(p.x) && !p.shut), idle = quiet(S); if (idle > 0) return `Machine ${idle + 1} has no belt yet. Draw one from its ring`;
  if (none.length) return `No belt to gate${none.length > 1 ? 's' : ''} ${none.slice(0, 3).map((p) => nOf(S, p.x)).join(', ')}${none.length > 3 ? ' and more' : ''}. Carts take those bags`; return '';
}

// ---------- a day's bags, made up: for the bots, the test page and the forecast ----------
export function pretend(S, day = S.day) {
  const c = B.pretend, gates = gatesOf(S).filter((p) => !p.shut && !(p.from > day)).map((p) => p.x), flights = [], bags = [], fill = N.fillLow + (N.fillHigh - N.fillLow) * S.appeal / 100, t = S.ups.tickets, word = t ? Math.min(1, N.tickets.word[0] + N.tickets.word[1] * t.days) : 1; // a new ticket hall is not known to everyone yet
  N.waves.forEach((w, i) => gates.forEach((g, j) => flights.push({ g, w: i, dep: w.at + c.shift + j * w.gap * Math.min(1, N.spread / Math.max(1, gates.length - 1)) }))); flights.sort((a, b) => a.dep - b.dep || a.g - b.g);
  // The same dice as makeDay and errand in sim.js, so these are the bags of the very people who are booked. A test compares the two.
  flights.forEach((f, i) => {
    const people = clamp(Math.round(N.seats * clamp(fill * N.waves[f.w].fill + (S.ads || S.adsToday ? N.adsFill : 0) + adFill(S, f.g) + c.fill * word, 0, 1) + (makeRng(S.seed + day * 977 + f.w * 71 + f.g * 13)() - 0.5) * 2), 0, N.seats);
    for (let n = 0; n < people; n++) {
      const r = makeRng(S.seed * 17 + day * 7919 + f.w * 3571 + f.g * 911 + n * 101), v = (a, b) => a + (b - a) * r(); if (r() >= c.bags * word) continue; r(); const big = r() < c.big, lead = v(...c.lead), q = makeRng(S.seed * 31 + day * 100003 + f.w * 9176 + f.g * 523 + n * 6151), at = f.dep - (N.early[0] + (N.early[1] - N.early[0]) * q()) - Math.max(0, f.g + 2 - HX - N.farFrom) / N.farPace - lead + v(...c.counter);
      bags.push({ f: i, at: Math.max(1, at), big, look: Math.floor(q() * 1e6) });
    }
  });
  bags.sort((a, b) => a.at - b.at || a.f - b.f || a.look - b.look); return { flights, bags, end: Math.max(0, ...flights.map((f) => f.dep)) + 5 };
}
export function playPretend(S, day = S.day, each = null, p = pretend(S, day)) { // a whole day at once
  const d = makeBags(S, p.flights); let k = 0; while (d.t < p.end) { while (k < p.bags.length && p.bags[k].at <= d.t + DT) { const b = p.bags[k++]; dropBag(d, { f: b.f, look: b.look, big: b.big, after: b.at - d.t }); } tickBags(S, d); each?.(d); } endBags(S, d); return d;
}
// Tomorrow, played through once with today's belts and staff. `level`: 0 fine, 1 a few bags in danger, 2 many.
let asked = '', told = null; // the same question is asked many times a second
export function outlookBags(S) {
  const key = JSON.stringify([S.seed, S.day, S.phase, S.L, S.appeal, S.ads, S.adsToday, S.ad, S.ups.tickets, level(S), gatesOf(S).map((p) => [p.x, p.shut, p.from])]); if (key !== asked) { asked = key; told = nextBags(S); } return told;
}
function nextBags(S) { const s = S.phase === 'report' ? { ...S, day: S.day + 1 } : S, d = playPretend(s, s.day, null, s.ups.tickets?.lines ? bagsDown(s) : undefined), r = bagReport(s, d), top = r.bad[0], sh = share(d.log); return { bags: r.bags, missed: r.missed, late: r.late, level: sh > 0.08 ? 2 : sh > 0.015 ? 1 : 0, text: top?.text || '', fix: top?.fix || '', x: top?.x, y: top?.y }; }
