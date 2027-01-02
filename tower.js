// The control tower: one runway, and who uses it next. Rules only: no page, no clock, no Math.random. Where a plane is drawn: planes.js. The card with the planes on it: tower-ui.js.
// Nothing here looks at people, so the rest of a day can be worked out ahead, to the tenth of a second (`ahead`): that is what the board and the forecast say.
import { N } from './numbers.js';
import { makeRng } from './rng.js';
const R = N.tower, DT = N.tick;
// Where a plane is: on its way here, in the air and ready to land, at its gate, ready to leave, gone.
export const AWAY = 0, AIR = 1, GATE = 2, READY = 3, GONE = 4;
export const tower = (S) => S.ups?.tower || null, towerOn = (S) => !!tower(S) && !tower(S).shut;
// The rules for every plane nobody sends by hand. A smaller number goes first. `f`: the plane, `lands`: or does it leave? `since`: how long it has been ready
export const RULES = {
  come: () => 0,
  leave: (f, lands) => (lands ? 1 : 0),
  full: (f) => -f.n,
};
export const gapOf = (gates) => R.gap[Math.min(R.gap.length - 1, gates)]; // seconds the runway is taken by one plane
export const lateBy = (f) => (f.off === null ? 0 : f.off - f.due), isLate = (f) => lateBy(f) > R.grace;
export const fuller = (S) => (towerOn(S) ? R.more * tower(S).trust : 0); // how much fuller planes are, because people hear that they leave on time
// A day with a tower: when each plane comes in. Its own dice, so nothing else about the day changes.
export function openSky(S, flights) {
  const last = {}; for (const f of flights) {
    const before = last[f.g], r = makeRng(S.seed * 43 + S.day * 15731 + f.w * 2909 + f.g * 307), j = R.drift[0] + (R.drift[1] - R.drift[0]) * r(), odd = r() < R.odd ? R.oddBy : 0; // one in a few is later than the others
    Object.assign(f, { due: f.dep, before: before ? before.i : -1, come: f.dep - N.planeIn + j + odd, sky: before ? AWAY : GATE, land: before ? null : -99, off: null, since: 0 }); last[f.g] = f;
  }
  const A = { free: 0, gap: gapOf(Object.keys(last).length) + (tower(S).slow || 0), rule: tower(S).rule, first: [], gone: [], taps: 0, n: 0, seen: 0, fixed: !!tower(S).fixed }; A.plain = tally(ahead(flights, A, 0)); return A; // plain: how the day would go if nobody did anything. fixed: the rule can't be changed, and planes saved are counted. seen: counts every tap, for `plan`
}
// One step. `flights` and `A` are changed. Returns the plane that got the runway, or null.
export function fly(flights, A, t) {
  let best = null, v0 = 0, v1 = 0, v2 = 0, any = t >= A.free; for (const f of flights) {
    if (f.sky === GONE) continue; if (f.sky === AWAY && t >= f.come) { f.sky = AIR; f.since = f.come; } if (f.sky < GATE) f.dep = Math.max(f.due, t + R.turn); else if (f.sky === GATE && t >= f.dep) { f.sky = READY; f.since = f.dep; }
    if (!any || !canGo(flights, f, t)) continue; const i = A.first.indexOf(f.i), a = i < 0 ? 1e6 : i, b = RULES[A.rule](f, f.sky === AIR), c = readyAt(flights, f); // sent by hand first, then the rule, then who waits longest
    if (!best || a < v0 || (a === v0 && (b < v1 || (b === v1 && (c < v2 || (c === v2 && (f.due < best.due || (f.due === best.due && f.g < best.g)))))))) { best = f; v0 = a; v1 = b; v2 = c; }
  }
  if (!best) return null; A.free = t + A.gap; const i = A.first.indexOf(best.i); if (i >= 0) A.first.splice(i, 1);
  if (best.sky === READY) { best.sky = GONE; best.off = t; A.gone.push(best); } else { best.sky = GATE; best.land = t; best.dep = Math.max(best.due, t + R.turn); } A.n++; return best;
}
const clearAt = (flights, f) => { const b = flights[f.before]; return !b ? 0 : b.off === null ? Infinity : b.off + R.clear; }, readyAt = (flights, f) => (f.sky === AIR ? Math.max(f.since, clearAt(flights, f)) : f.since); // a gate is free a moment after the plane before has left it
export const canGo = (flights, f, t) => f.sky === READY || (f.sky === AIR && t >= clearAt(flights, f));
// The rest of the day, if nobody does anything more (or with this `rule`, or this list of planes sent `first`). Works on copies, and skips the moments when nothing can happen.
export function ahead(flights, A, t, { rule = A.rule, first = A.first } = {}) {
  const list = flights.map((f) => ({ i: f.i, g: f.g, w: f.w, n: f.n, due: f.due, dep: f.dep, before: f.before, come: f.come, sky: f.sky, land: f.land, off: f.off, since: f.since })), B = { free: A.free, gap: A.gap, rule, first: first.slice(), gone: [], n: 0 };
  let left = 0; for (const f of list) left += f.sky !== GONE; for (let k = Math.round(t / DT) + 1; left && k * DT < t + 900;) {
    if (fly(list, B, k * DT)?.sky === GONE) left--; let next = Infinity; for (const f of list) if (f.sky !== GONE) next = Math.min(next, f.sky === AWAY ? f.come : f.sky === AIR ? clearAt(list, f) : f.sky === GATE ? f.dep : 0); next = Math.max(next, B.free); k = Math.max(k + 1, next < 1e5 ? Math.floor(next / DT) : 0);
  } return list;
}
// The same, remembered: the rest of a day only changes when somebody taps a plane or picks another rule.
const plans = new WeakMap(); export function plan(flights, A, t) { const p = plans.get(A); if (p && p.taps === A.seen && p.rule === A.rule) return p.list; const list = ahead(flights, A, t); plans.set(A, { taps: A.seen, rule: A.rule, list }); return list; }
export const tally = (list) => { const o = { planes: list.length, late: 0, people: 0, held: 0, worst: 0 }; for (const f of list) if (isLate(f)) { o.late++; o.people += f.n; o.held += f.n * Math.min(R.most, lateBy(f)); o.worst = Math.max(o.worst, lateBy(f)); } return o; }; // `held`: the seconds all people on late planes waited
// A tap on a plane on the board: it goes first, or after those already sent first. A second tap takes that back. Why not, or null.
export function steer(flights, A, i) { const f = flights[i]; if (!f || f.sky === GONE) return 'gone'; const k = A.first.indexOf(i); if (k >= 0 || A.first.length < R.board) A.seen++; if (k >= 0) { A.first.splice(k, 1); A.taps--; } else if (A.first.length >= R.board) return 'limit'; else { A.first.push(i); A.taps++; } return null; }
// The next planes, for the board: { f, lands, now: can it go at once, blocked: the gate is taken, place: in the order, late: seconds, sent: by hand }, soonest first.
export function board(flights, A, t) {
  const then = plan(flights, A, t), out = []; for (const f of flights) { if (f.sky === GONE) continue; const q = then[f.i], lands = f.sky < GATE, at = lands ? f.come : f.dep; if (at > t + R.look && !A.first.includes(f.i)) continue; out.push({ f, lands, now: canGo(flights, f, t), blocked: f.sky === AIR && t < clearAt(flights, f), at: (lands ? q.land : q.off) ?? 999, late: isLate(q) ? Math.round(lateBy(q)) : 0, sent: A.first.includes(f.i) }); }
  out.sort((a, b) => a.at - b.at || a.f.i - b.f.i); out.forEach((q, i) => { q.place = i + 1; }); return out;
}
// The rest of the day after one more tap, on this plane. Null when it can't be tapped or is sent already.
const tapped = (flights, A, t, i) => { const B = { ...A, first: A.first.slice() }; return B.first.includes(i) || steer(flights, B, i) ? null : ahead(flights, B, t); }, lates = (list) => list.reduce((n, f) => n + isLate(f), 0);
// The red mark. This plane (a line of the board) will be late: does a tap on it, and on no other, put it on time, with fewer late planes in all?
export function saves(flights, A, t, q) { if (!q.late || q.sent) return false; const then = tapped(flights, A, t, q.f.i); return !!then && !isLate(then[q.f.i]) && lates(then) < lates(plan(flights, A, t)); }
// The mark on a plane that is on time itself and stands in the way: does a tap on it put the next plane at its gate on time, with fewer late planes in all?
export function helps(flights, A, t, q) {
  if (q.lands || q.late || q.sent) return false; const next = flights.find((f) => f.before === q.f.i), now = plan(flights, A, t); if (!next || !isLate(now[next.i])) return false; const then = tapped(flights, A, t, q.f.i); return !!then && !isLate(then[next.i]) && !isLate(then[q.f.i]) && lates(then) < lates(now);
}
// Is there a better order? One tap that makes the rest of the day better: whose, and by how much. The places button says so when there is, and the bot who steers by hand does no more than this.
const pain = (list) => list.reduce((n, f) => n + (isLate(f) ? f.n * (1 + lateBy(f) / 20) : 0), 0);
export function better(flights, A, t) {
  const now = board(flights, A, t).slice(0, R.board), then = plan(flights, A, t), was = pain(then); if (!now.some((q) => q.late)) return null; /* nothing red or sand to see yet */ let best = null, gain = 1;
  for (const q of now) { const list = q.sent ? null : tapped(flights, A, t, q.f.i), v = list ? was - pain(list) : 0; if (v > gain) { gain = v; best = q.f.i; } } return best === null ? null : { i: best, gain };
}
// Planes saved today: how many fewer are late than if nobody had tapped. Only where the level picks the rule (`fixed`, Beacon Bluff). With a rule to pick, a bad one would make saving easy, or a good one would make it hard, so there it isn't counted.
export const saved = (flights, A, t) => (A.fixed ? Math.max(0, A.plain.late - lates(plan(flights, A, t))) : 0);
// A day under each rule, before the doors open: `flights` of that day, as `makeDay` books them. For the next day ask `skyAhead` in game.js, which knows what changes in the morning.
export function outlookSky(S, flights) { const A = openSky(S, flights); return Object.fromEntries(Object.keys(RULES).map((rule) => [rule, tally(ahead(flights, A, 0, { rule }))])); }
// The evening: money, what it does to Ease, and how many hear about it.
export function closeSky(S, d) {
  const q = tally(d.flights), all = Math.max(1, d.flights.reduce((n, f) => n + f.n, 0)), fees = (q.planes - q.late) * R.fee, [lo, hi] = R.trust, share = (q.planes - q.late) / Math.max(1, q.planes);
  return { planes: q.planes, late: q.late, people: q.people, worst: Math.round(q.worst), fees, taps: d.air.taps, plain: d.air.plain.late, saved: d.air.fixed ? Math.max(0, d.air.plain.late - q.late) : 0, ease: Math.max(-R.ease.worst, R.ease.best - R.ease.slope * q.held / all), trust: Math.max(0, Math.min(1, (share - lo) / (hi - lo))) };
}
export const mendTower = (h) => ({ days: Number.isInteger(h.days) && h.days > 0 ? Math.min(1e6, h.days) : 0, trust: Number.isFinite(h.trust) ? Math.max(0, Math.min(1, h.trust)) : R.start, rule: Object.hasOwn(RULES, h.rule) ? h.rule : 'come', ...(h.fixed === true ? { fixed: true } : {}), ...(Number.isFinite(h.slow) && h.slow > 0 && h.slow <= 2 ? { slow: h.slow } : {}), ...(h.shut ? { shut: true } : {}) }); // in the order the game itself writes them, `shut` last
