// What happened today, where everybody is, the days so far as lines, and the ribbons. It only looks: nothing here changes the terminal, the day or the order of its dice. No DOM.
// game.js calls `beginDay`, `watchDay` and `endDay`. So a saved day that is played again tells the same list, and an evening keeps its list in the save (`keepStory`, `recall`).
import { N, CHALLENGES, TODAY as K } from './numbers.js';
import { HX, STRIDE, X, Y, COUNTERS, lounges, keyOf } from './world.js';
import { WALK, LINE, SERVED, SIT, STAND, LOOK, ABOARD, GONE } from './sim.js';
import { adOn } from './extras.js';
import { trouble as bagTrouble } from './baggage.js';
import { warnOutside, lotOn, busOn, CAR, WALKING, LINE as STOPLINE, BUS, TOWN } from './parking.js';

export const MORNING = -1, EVENING = 9999; // the time of a note that belongs to no minute
const num = Number.isFinite, box = (o) => !!o && typeof o === 'object' && !Array.isArray(o), r1 = (v) => Math.round(v * 10) / 10, n0 = (v) => v.toLocaleString('en-US');
const many = (n, one, more) => `${n0(n)} ${n === 1 ? one : more}`;

// ---------- the list of today ----------
// The story of a day: { day, list, had, most, at, who }. A note in `list`: { id, k, t, times, ... } with the numbers for its words, and its place: x and y, and `key` (a thing in the hall), `low` (the floor below) or `out` (a card outside).
// The same thing again is no new note: the old one counts it and moves to the end, so the list is in the order in which things last happened.
function add(st, id, o) {
  const i = st.list.findIndex((q) => q.id === id), was = i < 0 ? null : st.list.splice(i, 1)[0]; const q = { times: 0, ...was, id, ...o }; q.times = (was?.times || 0) + 1; st.list.push(q); if (st.list.length > K.most) st.list.shift(); return q;
}
const gateNos = (S) => S.pieces.filter((p) => p.k === 'gate').map((p) => p.x);
const hadNow = (S, d) => ({ L: S.L, w: S.w, fast: !!S.fast, scanner: !!S.scanner, gates: [...new Set(d.flights.map((f) => f.g))].sort((a, b) => a - b), lounge: lounges(S).length, hall: !!d.hall, low: !!d.low, lot: !!d.out && lotOn(S), bus: !!d.out && busOn(S) });
export function beginDay(S, d, was = null) { // `was`: the story of the day before, to see what is new this morning
  const st = { day: S.day, list: [], had: hadNow(S, d), most: 0, at: 0, who: [], open: {}, f: 0, rush: N.waves.map(() => ({ n: 0, missed: 0, left: 0, all: 0 })), quit: {}, guests: 0 }, old = was?.had, now = st.had;
  for (const f of d.flights) st.rush[f.w].all++; const ad = adOn(S); if (ad || S.adsToday) add(st, 'ad', { k: 'ad', what: ad ? ad.k : 'day', n: ad ? ad.until - S.day + 1 : 1, t: MORNING, ...(ad?.k === 'gate' ? { no: d.flights.some((f) => f.g === ad.g) ? gateNos(S).indexOf(ad.g) + 1 : 0 } : {}) }); // `no` 0: that gate is sold or closed
  if (!old) return st; const fresh = (what, o = {}) => add(st, `new ${what}`, { k: 'new', what, t: MORNING, ...o });
  if (now.w > old.w) fresh('wide'); if (now.L > old.L) fresh('long', { n: now.L - old.L, x: HX + S.L - 2, y: S.w / 2 }); const g = now.gates.filter((x) => !old.gates.includes(x)), more = now.gates.length - old.gates.length; if (more > 0 && g.length) fresh('gate', { n: more, x: g.at(-1) + 2.5, y: -1, key: `gate${g.at(-1)}` });
  if (now.fast && !old.fast) fresh('fast', { x: 4, y: 6, key: 'fast' }); if (now.scanner && !old.scanner) fresh('scanner', { x: 4, y: 3, key: 'main' }); if (now.lounge > old.lounge) { const p = lounges(S).at(-1); fresh('lounge', { x: p.x + 3, y: S.w, key: keyOf(p) }); }
  if (now.hall && !old.hall) fresh('tickets', { x: -5, y: 4, key: 'desk' }); if (now.low && !old.low) fresh('baggage', { x: 4, y: 3, low: true }); if (now.lot && !old.lot) fresh('parking', { x: d.lo - 1, y: 4, out: 'parking' }); if (now.bus && !old.bus) fresh('shuttle', { x: d.lo - 1, y: 4, out: 'shuttle' }); return st;
}
// Something that goes on for a while: told once it has lasted (`at once` for the worst), and again only after it was over. Returns its note while it is being told.
function during(st, t, id, on, off, make, atOnce = false) {
  const o = st.open[id]; if (o) { if (off) { delete st.open[id]; return null; } if (!o.told && on && (atOnce || t - o.t >= K.lasts)) { o.told = true; return add(st, id, { t: r1(t), ...make() }); } if (!o.told && !on) delete st.open[id]; return o.told ? st.list.find((q) => q.id === id) || null : null; }
  if (on) { st.open[id] = { t, told: atOnce }; if (atOnce) return add(st, id, { t: r1(t), ...make() }); } return null;
}
const spotOf = (l) => (l.k === 'main' || l.k === 'fast' ? [3, Y(l.front)] : COUNTERS[l.k] ? [-5, 4] : l.k === 'gate' ? [l.x + 2.5, 0] : l.k === 'cart' ? [l.x + 1, l.p.y + 0.5] : [l.x + 2, Y(l.front)]);
export function watchDay(S, d, st) { // after every step
  const t = d.t;
  const gone = d.air ? d.air.gone : d.flights; for (; gone[st.f]?.left; st.f++) { // a plane has left: who is missing, and why
    const f = gone[st.f], why = {}; let n = 0; for (const p of d.people) if (p.f === f.i && p.st === GONE) { n++; if (p.why) why[p.why] = (why[p.why] || 0) + 1; } const no = gateNos(S).indexOf(f.g) + 1;
    if (n) add(st, `off ${f.i}`, { k: 'off', t: r1(t), n, no, w: f.w + 1, why: Object.keys(why).sort((a, b) => why[b] - why[a])[0] || null, x: f.g + 2.5, y: -1, key: `gate${f.g}` });
    const r = st.rush[f.w]; r.n += f.in; r.missed += n; if (++r.left === r.all && !r.missed && r.n) add(st, `rush ${f.w}`, { k: 'rush', t: r1(t), n: r.n, no: f.w + 1 });
  }
  // Bags that missed their plane, counted like the evening report does: not those whose owner brought them too late.
  if (d.low) for (let i = d.low.events.length - 1, e; i >= 0 && (e = d.low.events[i]).t === d.low.t; i--) if (e.k === 'miss' && e.why !== 'late') { const b = d.low.bags[e.b], was = st.list.find((q) => q.id === 'bags'), no = gateNos(S).indexOf(b.g) + 1; add(st, 'bags', { k: 'bags', t: r1(t), n: (was?.n || 0) + 1, gates: [...new Set([...(was?.gates || []), no])].sort((p, q) => p - q), low: true, x: b.g + 2, y: 0 }); }
  if (d.tick % K.look) return; const outs = {}, gates = gateNos(S); for (let i = d.first || 0; i < d.next; i++) { const p = d.people[i]; if (p.st === STAND && p.out) outs[p.g] = (outs[p.g] || 0) + 1; } // no room left in their gate
  for (const l of d.w.lines) {
    const r = d.rt[l.key], over = r.q.length - l.cap, [x, y] = spotOf(l), no = l.k === 'gate' ? gates.indexOf(l.x) + 1 : 0, at = { t: r1(t), x, y, key: l.key, kind: l.k, no };
    const q = during(st, t, `full ${l.key}`, over > (l.k === 'gate' ? K.gate : K.line), over <= 0, () => ({ k: 'full', ...at, most: 0 })); if (q) q.most = Math.max(q.most, over);
    if (l.k === 'gate') { const out = outs[l.x] || 0, e = during(st, t, `room ${l.key}`, out > K.room, out < 1, () => ({ k: 'room', ...at, most: 0 })); if (e) e.most = Math.max(e.most, out); }
    if (l.k === 'bath') { if (r.shut && !st.open[`shut ${l.key}`]) { st.open[`shut ${l.key}`] = { t, told: true }; add(st, `shut ${l.key}`, { k: 'shut', ...at }); } else if (!r.shut && st.open[`shut ${l.key}`]) { delete st.open[`shut ${l.key}`]; add(st, `clean ${l.key}`, { k: 'clean', ...at }); } }
    const quit = d.log.quit[l.key] || 0; if (quit >= K.quit && quit > (st.quit[l.key] || 0)) { st.quit[l.key] = quit; const e = add(st, `quit ${l.key}`, { k: 'quit', ...at, n: quit }); e.times = 1; }
  }
  const full = d.log.lounge?.full || 0; if (full >= K.quit && full > st.guests) { st.guests = full; const p = lounges(S)[0]; const e = add(st, 'guest', { k: 'guest', t: r1(t), n: full, ...(p ? { x: p.x + 3, y: S.w, key: keyOf(p) } : {}) }); e.times = 1; }
  during(st, t, 'litter', d.dirty > K.litter[0], !(d.dirty >= K.litter[1]), () => { let b = HX; for (let i = 0; i < d.litter.length; i++) if (d.litter[i] > d.litter[b]) b = i; return { k: 'litter', x: X(b) + 0.5, y: Y(b) + 0.5 }; });
  if (d.low) watchList(st, t, 'low', bagTrouble(S, d.low).filter((q) => q.k !== 'load').map((q) => ({ ref: q.k, no: q.g ? gateNos(S).indexOf(q.g) + 1 : 0, level: q.level, x: q.x, y: q.y, low: true })));
  if (d.out) watchList(st, t, 'out', warnOutside(S, d.out).map((q) => ({ ref: q.ref, level: q.level, x: q.x + d.lo, y: q.y, out: q.ref === 'shuttle' || q.ref === 'stop' ? 'shuttle' : 'parking' })));
  if (d.tick % (K.look * 4) === 0 && d.log.most > st.most * K.grow) { const who = whereAll(S, d).filter((g) => !g.out), n = who.reduce((a, g) => a + g.n, 0); if (n > st.most) { st.most = n; st.at = r1(t); st.who = who; } }
}
function watchList(st, t, k, now) { // trouble below or outside, from the lists those floors already have
  const seen = new Set(); for (const { level, ...q } of now) { const id = `${k} ${q.ref} ${q.no || ''}`; if (seen.has(id)) continue; seen.add(id); during(st, t, id, true, false, () => ({ k, ...q }), level > 1); }
  for (const id in st.open) if (id.startsWith(`${k} `) && !seen.has(id)) delete st.open[id];
}
export function endDay(S, st, r, { can = [], airline = '' } = {}) { // the evening: what came in, and what can be bought from now on
  const t = EVENING; for (const what of can) add(st, `can ${what}`, { k: 'can', what, t }); add(st, 'money', { k: 'money', n: r.profit, t }); if (r.check) add(st, 'check', { k: 'check', ok: !!r.check.ok, n: r.check.pay, what: airline, t }); if (S.result === 'won' && S.endDay === S.day) add(st, 'won', { k: 'won', t }); st.open = {}; st.quit = {}; st.rush = []; return st;
}
// What an evening keeps in the save. A day that is going on is not kept: it is played again.
export const keepStory = ({ day, list, had, most, at, who }) => ({ day, list, had, most, at, who });
const WHERE = ['x', 'y'], sound = (q, known) => box(q) && known.includes(q.k) && ['n', 'most', 'no', 'over', 'times', 'w', ...WHERE].every((k) => q[k] === undefined || num(q[k])) && ['key', 'what', 'why', 'kind', 'ref', 'out', 'id'].every((k) => q[k] === undefined || q[k] === null || typeof q[k] === 'string') && (q.gates === undefined || (Array.isArray(q.gates) && q.gates.every(num)));
export function recall(o, S) { // from a save, and never more than can be read. Null when it is missing or belongs to another day
  if (!box(o) || !Array.isArray(o.list) || S.phase === 'day' || o.day !== (S.phase === 'report' ? S.day : S.day - 1)) return null; const h = o.had, had = box(h) && num(h.L) && num(h.w) && num(h.lounge) && Array.isArray(h.gates) && h.gates.every(num) ? h : null;
  return { day: o.day, list: o.list.filter((q) => sound(q, NOTES) && num(q.t)).slice(-K.most), had, most: num(o.most) ? o.most : 0, at: num(o.at) ? o.at : 0, who: (Array.isArray(o.who) ? o.who : []).filter((q) => sound(q, Object.keys(DOING)) && num(q.n)) };
}
// The words for a note. `tone`: good, bad or news. `cause`: how to say why people missed a plane (causeText in game.js).
const NEW = { wide: () => 'The hall is wider.', long: (q) => `The hall is ${q.n} tiles longer.`, gate: (q) => (q.n > 1 ? `${q.n} more gates are open.` : 'One more gate is open.'), fast: () => 'The Fast Lane is open.', scanner: () => 'Security has the better scanner.', lounge: () => 'A lounge is open.', tickets: () => 'The ticket hall is open.', baggage: () => 'The baggage level is open.', parking: () => 'The car park is open.', shuttle: () => 'The shuttles run.' };
const CAN = { tickets: 'a ticket hall', parking: 'a car park', baggage: 'a baggage level', lounge: 'a lounge', shuttle: 'shuttles' };
const FULL = { main: 'The security line', fast: 'The Fast Lane line', desk: 'The line at the ticket desks', kiosk: 'The line at the ticket machines', drop: 'The line at the bag drop', cafe: 'The line at a café', cart: 'The line at a coffee cart', shop: 'The line at a shop', bath: 'The line at a bathroom', lounge: 'The line at the lounge' };
const LOW = { screen: () => 'Too many bags waited for a machine.', cart: () => 'Too many bags waited for a cart.', jam: () => 'Bags got stuck on a belt.', slow: () => 'Bags got stuck on a belt.', full: (q) => `Gate ${q.no || '?'} was full of bags, and the belt stopped.`, floor: () => 'Bags lay on the floor.' };
const OUT = { kerb: 'Cars jammed at the drop-off.', gates: 'Cars backed up on the road.', parking: 'The car park was full.', shuttle: 'People waited long for a shuttle.', stop: 'The shuttle line was too short.' };
const gatesText = (l) => { const g = Array.isArray(l) ? l : []; return `${g.length > 1 ? 'gates' : 'gate'} ${g.length > 1 ? `${g.slice(0, -1).join(', ')} and ${g.at(-1)}` : g[0] || '?'}`; };
const money = (n) => `${n < 0 ? '−' : ''}$${n0(Math.abs(Math.round(n)))}`;
const AD = (what) => (Object.hasOwn(N.campaigns, what) ? N.campaigns[what].name : 'One big day');
const TELL = {
  off: (q, cause) => ['bad', `Gate ${q.no || '?'}: the plane left without ${many(q.n, 'person', 'people')}.${cause(q.why) ? ` Mostly: ${cause(q.why)}.` : ''}`],
  planes: (q, cause) => ['bad', `Rush ${q.w} of ${N.waves.length}: ${q.planes} planes left without ${many(q.n, 'person', 'people')}, at ${gatesText(q.gates)}.${cause(q.why) ? ` Mostly: ${cause(q.why)}.` : ''}`],
  rush: (q) => ['good', `Rush ${q.no} of ${N.waves.length}: all ${n0(q.n)} people got on their planes.`],
  full: (q) => ['bad', `${q.kind === 'gate' ? `The line at gate ${q.no || '?'}` : FULL[q.kind] || 'A line'} was full. Up to ${many(q.most, 'person', 'people')} stood outside it.`],
  room: (q) => ['bad', `Gate ${q.no || '?'} was full. Up to ${many(q.most, 'person', 'people')} waited in the hall.`],
  shut: () => ['bad', 'A bathroom closed. It was too dirty.'], clean: () => ['good', 'The bathroom is clean and open again.'], quit: (q) => ['bad', `${many(q.n, 'person', 'people')} gave up on the line at a ${q.kind === 'shop' ? 'shop' : q.kind === 'lounge' ? 'lounge' : q.kind === 'cart' ? 'coffee cart' : 'café'}.`], guest: (q) => ['bad', `${many(q.n, 'person', 'people')} found the lounge full.`], litter: () => ['bad', 'There was litter on the floor.'],
  low: (q) => ['bad', (LOW[q.ref] || (() => 'There was trouble with the bags.'))(q)], bags: (q) => ['bad', `${many(q.n, 'bag', 'bags')} missed the plane, at ${gatesText(q.gates)}.`], out: (q) => ['bad', OUT[q.ref] || 'There was trouble outside.'],
  ad: (q) => (q.what === 'gate' && !q.no ? ['bad', 'Your ads are for a gate that is sold or closed. They do nothing today.'] : ['news', `Your ads: ${q.what === 'gate' ? `for gate ${q.no}` : AD(q.what)}. ${q.n > 1 ? `${q.n} days to go, with today.` : 'Today is the last day.'}`]),
  new: (q) => ['good', NEW[q.what]?.(q) || 'Something new is open.'], can: (q) => ['news', `You can build ${CAN[q.what] || 'something new'} now. It is in Build.`], money: (q) => (q.n < 0 ? ['bad', `The day lost ${money(-q.n)}.`] : ['good', `The day made ${money(q.n)}.`]), check: (q) => (q.ok ? ['good', `${q.what || 'The airline'} paid ${money(q.n)}.`] : ['bad', `${q.what || 'The airline'} did not pay this time.`]), won: () => ['good', 'You reached your goal!'],
};
const NOTES = Object.keys(TELL).filter((k) => k !== 'planes'), HOW = ['', '', ' That happened twice.'];
export const clockText = (t) => (t <= MORNING ? 'Morning' : t >= EVENING ? 'Evening' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);
export function tellNote(q, cause = () => '') { const [tone, text] = TELL[q.k](q, cause); return { tone, when: clockText(q.t), place: q.low || q.k === 'bags' ? 'Below' : q.out ? 'Outside' : '', text: text + (q.times > 1 && q.k !== 'bags' ? HOW[q.times] || ` That happened ${q.times} times.` : '') }; }
// Newest first. When more than a few planes of one rush left without people, they are one line together.
export function newestFirst(st, S = null) { // `S`: gates are numbered from the left, so a new one changes the numbers. Then a line says the number its gate has now
  if (st && S) { const g = gateNos(S); st = { ...st, list: st.list.map((q) => { const n = q.no && q.key?.startsWith('gate') ? g.indexOf(+q.key.slice(4)) + 1 : 0; return n ? { ...q, no: n } : q; }) }; }
  const out = [], rush = {}; for (const q of st ? st.list.slice().reverse() : []) if (q.k === 'off' && q.w) (rush[q.w] ||= []).push(q); const seen = new Set();
  for (const q of st ? st.list.slice().reverse() : []) {
    const l = q.k === 'off' && rush[q.w]; if (!l || l.length <= K.planes) { out.push(q); continue; } if (seen.has(q.w)) continue; seen.add(q.w); const why = {}; for (const o of l) if (o.why) why[o.why] = (why[o.why] || 0) + o.n;
    const top = l.reduce((a, b) => (b.n > a.n ? b : a)); out.push({ ...top, k: 'planes', t: q.t, n: l.reduce((a, o) => a + o.n, 0), planes: l.length, gates: l.map((o) => o.no).sort((a, b) => a - b), why: Object.keys(why).sort((a, b) => why[b] - why[a])[0] || null });
  } return out;
}

// ---------- where everybody is ----------
// People counted by what they are doing: [{ k, n, no, key, x, y, over, out }]. Everyone in the building is in exactly one of them. `over`: how many don't fit in the line. `out`: not in the building yet.
const DOING = {
  main: () => 'In line at security', fast: () => 'In line at the Fast Lane', desk: () => 'In line at the ticket desks', kiosk: () => 'In line at the ticket machines', drop: () => 'In line at the bag drop', cafe: () => 'In line at a café', cart: () => 'In line at a coffee cart', shop: () => 'In line at a shop', bath: () => 'In line at a bathroom', lounge: () => 'In line at the lounge', board: (q) => `Boarding at gate ${q.no || '?'}`,
  wait: (q) => `Waiting at gate ${q.no || '?'}`, hall: () => 'Waiting in the hall', checked: () => 'Being checked at security', helped: () => 'At a ticket counter', buy: () => 'Eating or shopping', wc: () => 'In a bathroom', guest: () => 'Resting in the lounge', view: () => 'Looking at the planes', walk: () => 'Walking',
  car: () => 'In a car', foot: () => 'Walking to the door', stop: () => 'In line for a shuttle', bus: () => 'On a shuttle', town: () => 'Parked in town, walking back',
};
const INLINE = ['main', 'fast', 'desk', 'kiosk', 'drop', 'cafe', 'cart', 'shop', 'bath', 'lounge', 'board', 'stop'], ATGATE = ['wait', 'hall'], GROUPS = { line: 'In line', gate: 'Waiting', rest: 'Everyone else', out: 'Outside' };
export const partOf = (q) => (q.out ? 'out' : INLINE.includes(q.k) ? 'line' : ATGATE.includes(q.k) ? 'gate' : 'rest'), partName = (k) => GROUPS[k], doingText = (q) => DOING[q.k](q);
export function whereAll(S, d) {
  const all = {}, gates = gateNos(S), put = (id, k, o) => { const g = all[id] ||= { k, n: 0, ...o }; g.n++; return g; }, spot = {}, where = (id, p) => { const m = spot[id] ||= {}, c = Math.floor(p.x / 6); (m[c] ||= [0, 0, 0]); m[c][0]++; m[c][1] += p.x; m[c][2] += p.y; };
  for (let i = d.first || 0; i < d.next; i++) {
    const p = d.people[i]; if (p.st >= ABOARD) continue; const g = gates.indexOf(p.g) + 1, l = p.st === LINE || p.st === SERVED ? d.w.byKey[p.line] : null;
    if (l?.k === 'gate') { put(`board ${p.g}`, 'board', { no: gates.indexOf(l.x) + 1, key: l.key, x: l.x + 2.5, y: -1 }); continue; }
    if (l && p.st === LINE) { put(l.k, l.k, {}); continue; } // its place: below, where its longest line is
    if (p.st === SERVED) { const k = !l || l.k === 'main' || l.k === 'fast' ? 'checked' : COUNTERS[l.k] ? 'helped' : l.k === 'bath' ? 'wc' : l.k === 'lounge' ? 'guest' : 'buy'; put(k, k, { ...(l ? { key: l.key } : {}) }); where(k, p); continue; }
    if ((p.st === SIT && p.seat?.startsWith('gate')) || (p.st === STAND && !p.out)) { put(`wait ${p.g}`, 'wait', { no: g, key: `gate${p.g}`, x: p.g + 2.5, y: -1 }); continue; }
    const k = p.st === SIT || p.st === STAND ? 'hall' : p.st === LOOK ? 'view' : 'walk'; put(k, k, {}); where(k, p);
  }
  for (const l of d.w.lines) { const g = all[l.k], n = d.rt[l.key].q.length; if (!g || l.k === 'gate' || !n) continue; const over = Math.max(0, n - l.cap); g.over = (g.over || 0) + over; if (n > (g.longest || 0)) { const [x, y] = spotOf(l); Object.assign(g, { longest: n, key: l.key, x, y }); } }
  for (const id in spot) { const [n, x, y] = Object.values(spot[id]).sort((a, b) => b[0] - a[0])[0]; Object.assign(all[id], { x: r1(x / n), y: r1(y / n) }); } // for those who are here and there: where most of them are
  if (d.out) for (const p of d.out.people) { const k = { [CAR]: 'car', [WALKING]: 'foot', [STOPLINE]: 'stop', [BUS]: 'bus', [TOWN]: 'town' }[p.st]; if (k) put(k, k, { out: k === 'stop' || k === 'bus' ? 'shuttle' : 'parking', x: d.lo - 1, y: 4 }); }
  const rank = Object.keys(GROUPS); return Object.values(all).map(({ longest, ...g }) => g).sort((a, b) => rank.indexOf(partOf(a)) - rank.indexOf(partOf(b)) || b.n - a.n || (a.no || 0) - (b.no || 0));
}
export const countAll = (S, d) => { const out = d.out ? d.out.people.filter((p) => [CAR, WALKING, STOPLINE, BUS, TOWN].includes(p.st)).length : 0; let inside = 0; for (let i = d.first || 0; i < d.next; i++) if (d.people[i].st < ABOARD) inside++; return { inside, flown: d.log.flown, missed: d.log.missed, out, coming: d.people.length - d.next - out }; };

// ---------- the days so far, as lines ----------
export function daysOf(S) { // three graphs: { id, title, values, goal, zero, last }. The words are for the last day
  const h = S.history, c = CHALLENGES[S.ch].goal, day = h.length ? h.at(-1).day : 0; if (!h.length) return []; const star = (v) => (Math.floor(v * 10 + 1e-6) / 10).toFixed(1); let sum = S.flown; const flown = h.map(() => 0); for (let i = h.length - 1; i >= 0; i--) { flown[i] = sum; sum = Math.max(0, sum - h[i].flown); }
  const r = h.at(-1), top = h.reduce((a, b) => (b.stars > a.stars ? b : a)), rich = h.reduce((a, b) => (b.profit > a.profit ? b : a));
  return [
    { id: 'stars', title: 'Stars', values: h.map((q) => q.stars), goal: c.stars ?? null, zero: false, span: 0.6, last: `${star(r.stars)} stars`, more: h.length > 1 ? `Best: ${star(top.stars)} on day ${top.day}.` : '', aim: c.stars ? `${c.stars} stars` : '' },
    { id: 'flown', title: 'People flown', values: flown, goal: c.flown ?? null, zero: false, from: 0, span: 100, last: `${n0(S.flown)} in all`, more: `${n0(r.flown)} of them on day ${day}.`, aim: c.flown ? `${n0(c.flown)} people` : '' },
    { id: 'profit', title: 'Profit', values: h.map((q) => q.profit), goal: c.earn ?? null, zero: true, span: 200, last: `${r.profit < 0 ? 'A loss of ' : ''}${money(Math.abs(r.profit))} on day ${day}`, more: h.length > 1 && rich.profit > 0 ? `Best: ${money(rich.profit)} on day ${rich.day}.` : '', aim: c.earn ? `${money(c.earn)} in a day` : '' },
  ];
}
// Where the points lie in a box of w by h, with `pad` free on every side: { points: [[x, y]], goal: y or null, zero: y or null }. One day is a dot in the middle.
export function lineOf({ values, goal, zero, from, span }, w, h, pad = 8) {
  const all = [...values, ...(goal === null ? [] : [goal]), ...(zero ? [0] : []), ...(from === undefined ? [] : [from])]; let lo = Math.min(...all), hi = Math.max(...all); if (hi - lo < span) { const m = (span - hi + lo) / 2, down = from === undefined ? m : 0; lo -= down; hi += span - (hi - lo); }
  const n = values.length, x = (i) => r1(n < 2 ? w / 2 : pad + (w - 2 * pad) * i / (n - 1)), y = (v) => r1(h - pad - (h - 2 * pad) * (v - lo) / (hi - lo)); return { points: values.map((v, i) => [x(i), y(v)]), goal: goal === null ? null : y(goal), zero: zero ? y(0) : null };
}

// ---------- ribbons: for things done well, worked out from the evenings alone ----------
// Each looks at one evening `r`, at the ones before it, and says what it was for, or nothing. The rarest come first.
const best = (list, f) => list.reduce((m, r) => Math.max(m, f(r)), 0), R = K.ribbon;
export const RIBBONS = [
  { id: 'back', name: 'Bounce Back', for: 'A day that made money again, after a loss', earned: (r, past) => past.length > 0 && past.at(-1).profit < 0 && `The day made ${money(r.profit)}, right after a loss.` },
  { id: 'aboard', name: 'Nobody Left Behind', for: `Nobody missed a plane, with ${R.aboard} or more people`, earned: (r) => r.missed === 0 && r.flown >= R.aboard && `All ${n0(r.flown)} people got on their planes.` },
  { id: 'bags', name: 'Every Last Suitcase', for: `All bags on their planes, ${R.bags} or more`, earned: (r) => !!r.low && !r.low.missed && !r.low.late && r.low.loaded >= R.bags && `All ${n0(r.low.loaded)} bags got on their planes.` },
  { id: 'climb', name: 'Rising Star', for: `Stars up ${R.climb} evenings in a row`, earned: (r, past) => { const l = [...past, r].slice(-R.climb); return l.length === R.climb && l.every((q) => q.stars > q.was) && r.stars - l[0].was >= R.climbBy && `Your stars went up ${R.climb} evenings in a row.`; } },
  { id: 'quick', name: 'Shoes Back On', for: 'The shortest wait at security so far', earned: (r, past) => { const l = past.filter((q) => q.worst > 0).map((q) => q.worst); return r.day >= R.from && r.worst > 0 && r.worst <= R.quickMost && l.length > 0 && r.worst <= Math.min(...l) - R.quick && `Nobody waited longer than ${Math.ceil(r.worst)} seconds at security. That is your best so far.`; } },
  { id: 'even', name: 'Good at Everything', for: `Ease, Comfort and Profit all ${R.even} or more`, earned: (r) => Math.min(r.ease, r.comfort, r.profitBar) >= R.even && `Ease, Comfort and Profit were all ${R.even} or more.` },
  { id: 'crowd', name: 'Biggest Day Yet', for: 'More people flown than on any day before', earned: (r, past) => r.day >= R.from && past.length > 0 && r.flown >= best(past, (q) => q.flown) * R.crowd && `${n0(r.flown)} people flew. That is more than ever.` },
  { id: 'floors', name: 'Shiny Floors', for: `Spotless floors, with ${R.floorsFlown} or more people`, earned: (r) => r.clean >= R.floors && r.flown >= R.floorsFlown && `${n0(r.flown)} people walked here, and the floors stayed spotless.` },
];
export function ribbonsOf(history) { // for each evening, at most two: [{ id, name, text }]. The ones you have least of go first
  const count = {}, last = {}; return history.map((r, i) => {
    if (!(r.profit > 0) || !(r.flown > 0) || !(r.comfort >= R.comfort) || r.missed > (r.flown + r.missed) * R.missed) return []; const past = history.slice(0, i), got = [];
    for (const b of RIBBONS) { if (last[b.id] !== undefined && i - last[b.id] < R.rest) continue; const text = b.earned(r, past); if (text) got.push({ id: b.id, name: b.name, text }); }
    const out = got.map((g, k) => [g, k]).sort(([a, j], [b, k]) => (count[a.id] || 0) - (count[b.id] || 0) || j - k).slice(0, R.evening).map(([g]) => g); for (const g of out) { count[g.id] = (count[g.id] || 0) + 1; last[g.id] = i; } return out;
  });
}
export function ribbonShelf(history) { const n = {}; for (const l of ribbonsOf(history)) for (const g of l) n[g.id] = (n[g.id] || 0) + 1; return RIBBONS.map((b) => ({ id: b.id, name: b.name, for: b.for, n: n[b.id] || 0 })); } // all of them, with how often
