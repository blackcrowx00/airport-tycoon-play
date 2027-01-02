// The whole game apart from the page: building, money, goals, evenings, and a save that replays the day. No DOM.
import { N, CHALLENGES, UPGRADES, OFFERS, SEASONS, PARK, BAGGAGE } from './numbers.js';
import { adOn, adStart, adMend, inTheWay } from './extras.js';
import { fresh, lined, onFloor, stays, stepBack, kindOf } from './world.js';
import { KINDS, check, settle, spots, canGrow, keyOf, sortPieces, drawTo, linesOf, isFloor, gatePath, refile, STRIDE, T, X, Y, HX, NO, COUNTERS, tix, lounges } from './world.js';
import { bagsOn, bagAct, runningBags, followGate, tidy, makeBags, refitBags, tickBags, endBags, fetchBags, bagReport, easeOf, outlookBags, level, refund, tile, NO as LOWNO } from './baggage.js';
import { makeDay, tick, refit, setCleaners, forecast, loungeAhead, hallOn, DT } from './sim.js';
import { beginDay, watchDay, endDay, keepStory, recall } from './today.js';
import { actOutside, refitOutside, closeOutside, runningOutside, outsideOn, outlookOutside, cleanOutside, amount, WHY as OUTWHY } from './parking.js';

import { tower, towerOn, steer, closeSky, outlookSky, mendTower, RULES } from './tower.js';
import { copyLine, LINEWHY } from './gateline.js';
import { startCount, moveCount, closeBooks, mendBooks } from './earns.js';

const copy = (o) => JSON.parse(JSON.stringify(o));
export function newGame(ch, seed) {
  const c = CHALLENGES[ch];
  const S = { v: 3, ch, seed: seed ?? c.seed, day: 1, phase: 'plan', money: c.money, appeal: c.appeal, L: c.L, w: c.w, main: [], fast: false, fastRope: [], scanner: false, lanes: N.start.lanes, cleaners: N.start.cleaners,
    ads: false, adsToday: false, flown: 0, history: [], litter: [], pend: { long: 0, wide: 0, fast: false, scanner: false }, spent: 0, firsts: {}, result: null, won: 0, ups: {}, bags: 0,
    pieces: sortPieces(c.pieces.map(([k, x, y, o]) => ({ ...fresh(k, x, y), ...copy(o || {}) }))) }; // the last part of a piece says how it differs from a new one: { keep: true } protects it
  if (c.given || c.starts) takeOver(S, c.given || c.starts); return open(S);
}
function takeOver(S, how) { // an airport somebody else left behind: `given` in numbers.js says how. Or one that is there already and in good order: `starts`
  const { main, litter = 0, lines = {}, ups, ...rest } = copy(how); Object.assign(S, rest); S.main = main.map(([x, y]) => T(x, y));
  for (const p of S.pieces) if (lines[p.k]) p.rope = lines[p.k].map(([x, y]) => T(p.x + x, y));
  if (litter) for (let x = 0; x < S.L; x++) for (let y = 0; y < S.w; y++) if ((x * 7 + y * 3) % 5 < 3) S.litter.push([T(HX + x, y), litter]);
  for (const k in ups) { const { belts, ...o } = ups[k]; S.ups[k] = { ...copy(UPGRADES[k].start), ...o }; if (!S.ups[k].shut) delete S.ups[k].shut; const m = S.money; S.money = 1e6; for (const way of belts || []) bagAct(S, { do: 'belt', path: way.flatMap(([x, y], i) => { const [a, b] = way[i - 1] || [x, y], n = Math.abs(x - a) + Math.abs(y - b); return Array.from({ length: n || 1 }, (_, j) => tile(x - Math.sign(x - a) * (n ? n - 1 - j : 0), y - Math.sign(y - b) * (n ? n - 1 - j : 0))); }) }); S.money = m; }
}
function open(S) { const G = { S, day: null, base: copy(S), acts: [], undo: [] }; return G; }

// ---------- prices ----------
export const longer = (S, p = N.price) => p.floor * N.stepLong * (S.w + S.pend.wide), wider = (S) => N.price.wide * (S.L + S.pend.long);
export function priceOf(S, k) { return k === 'long' ? longer(S) : k === 'wide' ? wider(S) : N.price[k]; }
export function running(S, lanes = S.lanes, cleaners = S.cleaners, flew = null, hall = hallOn(S) ? tix(S) : null, low = null, air = towerOn(S)) { // what one day costs, by part. `flew`: the gates that had flights, once the day is over. `hall`: the ticket hall's counters
  const p = { hall: N.hallDay * S.L * S.w, places: 0, staff: N.day.lane * lanes + N.day.cleaner * cleaners + (S.fast ? N.day.fast : 0) + (S.scanner ? N.day.scanner : 0), loan: loanOf(S) };
  for (const q of S.pieces) if (flew && q.k === 'gate' ? flew.has(q.x) : !q.shut) p.places += N.day[q.k];
  if (hall) { p.places += UPGRADES.tickets.day + N.day.kiosk * hall.machines; p.staff += N.day.desk * hall.desks + N.day.drop * hall.drops; } if (air) p.staff += UPGRADES.tower.day; const under = runningBags(S, low); p.places += under.places; p.staff += under.staff;
  p.total = p.hall + p.places + p.staff + p.loan; return p;
}
export const yearOf = (day) => Math.ceil(day / SEASONS.length); // a day is a season
export function loanOf({ ch, day }) { const c = CHALLENGES[ch]; return c.loan + (c.rent ? c.rent[Math.min(c.rent.length, yearOf(day)) - 1] : 0); } // what is owed every day, however well it goes: a loan, or rent that rises each year
export const gatesOpen = (S) => S.pieces.filter((p) => p.k === 'gate' && !p.shut && !(p.from > S.day)).length;

// ---------- upgrades: offered once the game has come far enough, bought once, open from the next morning ----------
export const needs = (S, k) => CHALLENGES[S.ch].at?.[k] || UPGRADES[k]?.at || N[k].need; // a challenge can offer one earlier
export const unlocked = (S, k) => Object.entries(needs(S, k)).every(([what, n]) => S[what] >= n) && (!UPGRADES[k]?.after || !!S.ups[UPGRADES[k].after]);
export const inSight = (S, k) => !UPGRADES[k]?.after || owned(S, UPGRADES[k].after); // one that builds on another is not talked about before that one is there
export const owned = (S, k) => (k === 'lounge' ? lounges(S).length > 0 : !!(S.ups[k] || S.pend[k]));

const priced = (old) => (old ? { ...N.price, ...N.priceBefore } : N.price); // `old`: bought before the prices changed, in a day that is being played again from a save
// ---------- actions: everything the player can do goes through here ----------
const DO = {
  build(S, { k, x, y, old }, G) {
    if (!KINDS[k] || !N.price[k]) return 'gone'; const p = { ...fresh(k, x, y), ...(k === 'lounge' ? { fee: N.lounge.fee[0] } : {}) }; if (k === 'lounge' && !unlocked(S, k)) return 'locked'; if (!pay(S, priced(old)[k])) return 'money';
    if (k === 'gate' && G.day) p.from = S.day + 1; S.pieces.push(p); startCount(G, p); return check(S);
  },
  move(S, { key, x, y }, G) {
    const p = find(S, key); if (!p) return 'gone'; if (stays(p)) return 'stays'; if (p.k === 'gate' && G.day && !(p.from > S.day)) return 'evening'; const by = x - p.x, down = onFloor(p) ? y - p.y : 0; moveCount(G, p, () => { p.x = x; if (onFloor(p)) p.y = y; }); if (p.rope) p.rope = p.rope.map((t) => t + by + down * STRIDE);
    if (check(S) && p.rope) p.rope = []; const no = check(S); if (!no && p.k === 'gate') { followGate(S, x - by, x); if (S.ad?.k === 'gate' && S.ad.g === x - by) S.ad.g = x; } return no;
  },
  remove(S, { key, old }, G) { const p = find(S, key); if (!p) return 'gone'; if (stays(p)) return 'stays'; if (p.k === 'gate' && G.day && !(p.from > S.day)) return 'evening'; if (p.k === 'gate' && S.pieces.filter((q) => q.k === 'gate').length < 2) return 'one'; S.money += Math.round(priced(old)[p.k] * N.back); S.pieces = S.pieces.filter((q) => q !== p); return check(S); },
  flip(S, { key }) { const p = find(S, key); if (!p || !p.rope) return 'gone'; p.flip = !p.flip; p.rope = []; return check(S); },
  rope(S, { key, tiles }) { if (key === 'main') S.main = tiles.slice(); else if (key === 'fast') { if (!S.fast) return 'gone'; S.fastRope = tiles.slice(); } else if (key in COUNTERS) { if (!tix(S)?.[COUNTERS[key].n]) return 'gone'; tix(S).lines[key] = tiles.slice(); } else { const p = find(S, key); if (!p || !p.rope || p.k === 'window' || p.k === 'bath') return 'gone'; p.rope = tiles.slice(); } return check(S); },
  copyline: copyLine, // this gate's line for every other gate
  shut(S, { key }) { const p = find(S, key); if (p?.k !== 'gate') return 'gone'; if (!p.shut && gatesOpen(S) + S.pieces.filter((q) => q.from > S.day && !q.shut).length < 2) return 'one'; p.shut = !p.shut; if (!p.shut) delete p.shut; return null; },
  fee(S, { key, n }) { const p = find(S, key); if (p?.k !== 'lounge') return 'gone'; if (!Number.isInteger(n) || n < 0 || n > N.lounge.fee[1]) return 'limit'; p.fee = n; return null; }, // what a lounge asks at the door. Whoever is on the way already pays what they saw
  lanes(S, { n }) { if (!(n >= 1 && n <= N.maxLanes)) return 'limit'; S.lanes = n; return null; },
  cleaners(S, { n }) { if (!(n >= 0 && n <= N.maxCleaners)) return 'limit'; S.cleaners = n; return null; },
  upgrade(S, { k }) { if (!Object.hasOwn(UPGRADES, k)) return 'gone'; if (owned(S, k)) return 'have'; if (!unlocked(S, k)) return 'locked'; if (!pay(S, UPGRADES[k].price)) return 'money'; S.pend[k] = true; return null; },
  counter(S, { k, n }) { // open or close desks and bag drops, buy or sell machines
    const h = tix(S), c = COUNTERS[k]; if (!h || !c) return 'gone'; if (!Number.isInteger(n) || n < (k === 'desk' ? 1 : 0) || n > N[k].most) return 'limit'; const more = n - h[c.n], cost = N.price[k] || 0;
    if (more > 0 && !pay(S, cost * more)) return 'money'; if (more < 0) S.money += Math.round(cost * N.back) * -more; h[c.n] = n; if (check(S)) h.lines[k] = []; return check(S); // its old line may be in the way by now
  },
  bag(S, a) { return bagAct(S, a); }, // the baggage level has its own list: `do` in baggage.js
  towershut(S) { const h = tower(S); if (!h) return 'gone'; h.shut = !h.shut; if (!h.shut) delete h.shut; return null; }, // from tomorrow on, like the ticket hall
  hallshut(S) { const h = tix(S); if (!h) return 'gone'; h.shut = !h.shut; if (!h.shut) delete h.shut; return null; },
  up(S, { k }) { if (S[k] || S.pend[k]) return 'have'; if (!pay(S, N.price[k])) return 'money'; S.pend[k] = true; return null; },
  long(S, { old }) { if (S.L + S.pend.long + N.stepLong > N.maxLong) return 'limit'; if (!pay(S, longer(S, priced(old)))) return 'money'; S.pend.long += N.stepLong; return null; },
  wide(S) { if (S.w + S.pend.wide + 1 > N.maxWide) return 'limit'; if (!pay(S, wider(S))) return 'money'; S.pend.wide++; return null; },
  park(S, a, G) { return actOutside(S, a, (n) => (n < 0 ? ((S.money -= n), true) : pay(S, n)), G.day ? G.day.out || true : false); }, // money back comes even to someone in debt,
  ads(S, { ad, g }, G) { if (ad) return adStart(S, { k: ad, g }, pay, !!G.day); if (S.ads) return 'have'; if (S.ad) return 'adrun'; if (!pay(S, N.price.ads)) return 'money'; S.ads = true; return null; }, // `ad`: one of N.campaigns, and `g` its gate. Without it: the one-day ad
};
export const WHY = { ...LINEWHY, ...LOWNO, ...OUTWHY, ...NO, money: 'Not enough money', gone: 'That is not there any more', evening: 'Gates can only move in the evening', one: 'Keep at least one gate', limit: 'That is the limit', locked: 'That comes later', have: 'You already have that', adrun: 'One campaign at a time' };
const find = (S, key) => S.pieces.find((p) => keyOf(p) === key);
function pay(S, n) { if (n > 0 && S.money < n) return false; S.money -= n; return true; }

export function act(G, a) { // returns null, or why not
  if (a.a === 'undo') { const u = G.undo.pop(); if (!u) return 'gone'; const { money } = G.S, rule = tower(G.S)?.rule; Object.assign(G.S, copy(u.S)); if (rule && tower(G.S)) tower(G.S).rule = rule; if (!G.S.ad) delete G.S.ad; G.S.money = money + u.cost; G.acts.push({ ...a, t: G.day?.tick || 0 }); after(G); return null; }
  if (a.a === 'open') { if (G.day || G.S.phase === 'report') return 'gone'; G.acts.push({ ...a, t: 0 }); startDay(G); return null; }
  if (a.a === 'fetch') { const why = G.day?.low ? fetchBags(G.S, G.day.low, a.at) : 'gone'; if (!why) G.acts.push({ ...a, t: G.day.tick }); return why; }
  if (a.a === 'call') { if (!G.day) return 'gone'; G.day.call = { tile: a.tile, ...(a.bath ? { bath: a.bath } : {}) }; G.day.cleaners.forEach((c) => { if (!c.on) c.job = null; }); G.acts.push({ ...a, t: G.day.tick }); return null; }
  if (a.a === 'steer') { const why = G.day?.air && Number.isInteger(a.f) ? steer(G.day.flights, G.day.air, a.f) : 'gone'; if (!why) G.acts.push({ ...a, t: G.day.tick }); return why; } // a plane goes first. Not for Undo, like the rule below: a second tap takes it back
  if (a.a === 'rule') { const h = tower(G.S); if (!h || h.fixed || !Object.hasOwn(RULES, a.rule) || G.S.phase === 'report') return 'gone'; h.rule = a.rule; if (G.day?.air) G.day.air.rule = a.rule; G.acts.push({ ...a, t: G.day?.tick || 0 }); return null; } // who goes first when nobody says so
  if (!DO[a.a] || G.S.phase === 'report') return 'gone';
  const before = copy(design(G.S)), m = G.S.money, why = DO[a.a]({ ...G.S, ...copy(before) }, a, G); if (why) return why; // tried on a copy first: the day going on must not notice what was refused
  DO[a.a](G.S, a, G);
  sortPieces(G.S.pieces); if (!G.day) instant(G.S);
  G.undo.push({ S: before, cost: m - G.S.money, at: G.day?.tick || 0, below: a.a === 'bag', out: a.a === 'park' }); // which place it was done in: Undo never changes something you can't see
  if (G.undo.length > 60) G.undo.shift();
  G.S.spent += Math.max(0, m - G.S.money); G.acts.push({ ...copy(a), t: G.day?.tick || 0 }); after(G); return null;
}
const design = (S) => ({ pieces: S.pieces, main: S.main, fast: S.fast, fastRope: S.fastRope, scanner: S.scanner, lanes: S.lanes, cleaners: S.cleaners, L: S.L, w: S.w, pend: S.pend, ads: S.ads, ad: S.ad || null, ups: S.ups });
function instant(S) { // hall work and security upgrades happen while the doors are closed
  const { pend } = S; S.L += pend.long; for (let i = 0; i < pend.wide; i++) { // the café side moves out, lines and all
    const half = S.w >> 1; S.w++; for (const p of S.pieces) if (KINDS[p.k].side === 'wall') p.rope = (p.rope || []).map((t) => T(X(t), Y(t) + 1)); stepBack(S, half); }
  if (pend.fast) S.fast = true; if (pend.scanner) S.scanner = true; for (const k in UPGRADES) if (pend[k]) S.ups[k] = copy(UPGRADES[k].start); S.pend = { long: 0, wide: 0, fast: false, scanner: false }; if (check(S)) settle(S);
}
function after(G) { if (G.day) { refit(G.S, G.day); if (G.day.low) refitBags(G.S, G.day.low); if (G.day.out) refitOutside(G.S, G.day.out); setCleaners(G.S, G.day); } }
function startDay(G) {
  const { S } = G; S.adsToday = S.ads; S.ads = false; S.phase = 'day'; G.undo = [];
  for (const p of S.pieces) if (p.from <= S.day) delete p.from; G.day = makeDay(S); G.day.stood = places(S); if (bagsOn(S)) G.day.low = makeBags(S, G.day.flights);
  G.eve = G.story && { ...keepStory(G.story), list: [], who: [] }; G.story = beginDay(S, G.day, G.story); // the list of today: today.js. It only looks. `eve`: what a saved day needs of the day before, to tell the same
}
// Move the day on by one step. Returns true when evening has come.
export function step(G) {
  if (!G.day || G.day.over) return false; tick(G.S, G.day); if (G.day.low) tickBags(G.S, G.day.low);
  watchDay(G.S, G.day, G.story);
  while (G.undo.length && G.day.tick - G.undo[0].at > 250) G.undo.shift(); // an undo during the day lasts 25 seconds
  if (G.day.over) { evening(G); return true; } return false;
}

// ---------- the evening ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function bars(S, d) {
  const l = d.log, all = Math.max(1, l.flown + l.missed), unm = Object.values(l.unmet).reduce((a, b) => a + b, 0), met = Object.values(l.met).reduce((a, b) => a + b, 0), wait = l.secWait / Math.max(1, l.secN);
  const miss = l.missed / all, ease = 10 - clamp(miss * 26, 0, 6.5) - clamp((wait - 5) * 0.2, 0, 3) - clamp(l.jam / all * 1.3, 0, 2.6) - clamp(Object.values(l.spill).reduce((a, b) => a + b, 0) / all * 0.16, 0, 2.2) - clamp((l.walk / Math.max(1, l.walkN) - 5) * N.farCost, 0, N.farMost) - (l.tixN ? clamp((l.tixWait / l.tixN - 6) * N.tickets.slowCost, 0, 2) : 0) + (d.low ? easeOf(d.low.log) : 0);
  const needs = met / Math.max(1, met + unm), seat = l.seat / Math.max(1, l.seat + l.stand * 2), clean = 1 - clamp(l.dirt / Math.max(1, l.dirtN) * 1.5, 0, 1), view = clamp((l.sawN + (l.nice || 0)) / all * 1.15, 0, 1), treat = l.free ? N.campaigns.free.lift * clamp(l.free / all / N.campaigns.free.liftAt, 0, 1) : 0;
  const c = N.comfort, comfort = 10 * (c.needs * needs + c.seat * seat + c.clean * clean + c.view * view) + (l.lounge ? N.lounge.lift * clamp(l.lounge.guests / all / N.lounge.liftAt, 0, 1) - clamp(l.lounge.full / all * 10 * N.lounge.away, 0, N.lounge.awayMost) : 0) + treat;
  return { ease: clamp(ease, 0, 10), comfort: clamp(comfort, 0, 10), needs, seat, clean, view, wait, miss };
}
export const scoreOf = (e, c, p) => Math.round(1000 * (0.55 * (e + c + p) / 30 + 0.45 * Math.min(e, c, p) / 10));
// Only a gate that had flights today counts as working. Otherwise you could close gates for a quiet day, open them again just before the evening and win. The six levels in LATE also count a gate that was opened again during the day: they have done so from the start, and stay as they were. A new level needs nothing for the strict rule.
const LATE = ['pebble', 'lobster', 'ferry', 'last', 'creek', 'marble'];
// What was sold during the day still costs its day. Otherwise selling every café after the last plane made a day with a loss into one with a profit. Not in the eight oldest levels, which stay as they were.
const places = (S) => S.pieces.reduce((n, p) => { if (p.k !== 'gate') n[p.k] = (n[p.k] || 0) + 1; return n; }, {}), soldToday = (S, was) => { if (LATE.includes(S.ch) || S.ch === 'wings' || S.ch === 'muddle') return 0; const now = places(S); return Object.entries(was).reduce((a, [k, n]) => a + Math.max(0, n - (now[k] || 0)) * (N.day[k] || 0), 0); };
function evening(G) {
  const { S, day: d } = G; if (d.low) endBags(S, d.low); const low = d.low && bagReport(S, d.low), l = d.log, out = d.out ? closeOutside(S, d.out) : null, b = bars(S, d), cost = running(S, l.lanes, l.cleaners, new Set(d.flights.map((f) => f.g)), d.hall ? l.tix : null, d.low ? d.low.log : null, !!d.air), sold = soldToday(S, d.stood), fees = l.bags * N.tickets.fee, lounge = l.lounge ? l.lounge.fees - l.lounge.serve : 0, sky = d.air ? closeSky(S, d) : null, income = l.fares + l.food + l.shop + fees + lounge + (sky ? sky.fees : 0) + (low ? low.money - low.lost : 0), profit = Math.round(income - cost.total - sold) + (out ? out.profit : 0); if (out) b.ease = clamp(b.ease - out.off, 0, 10); if (sky) b.ease = clamp(b.ease + sky.ease, 0, 10);
  const worth = clamp((profit + (cost.loan || 0)) / N.profitTen * 10, 0, 10), deserved = 100 * clamp(0.5 * b.ease / 10 + 0.5 * b.comfort / 10, 0, 1), was = S.appeal;
  S.appeal = clamp(S.appeal + (deserved - S.appeal) * N.drift, 0, 100); S.money += profit; S.flown += l.flown; S.bags += l.bags;
  const r = { day: S.day, flown: l.flown, missed: l.missed, why: l.why, cause: Object.keys(l.why).sort((x, y) => l.why[y] - l.why[x])[0] || null, ease: b.ease, comfort: b.comfort, profitBar: worth, score: scoreOf(b.ease, b.comfort, worth),
    money: { fares: l.fares, food: l.food, shop: l.shop, hall: -Math.round(cost.hall), places: -cost.places - sold, staff: -cost.staff, loan: -cost.loan }, profit, was: was / 20, stars: S.appeal / 20, wait: b.wait, worst: +l.secWorst.toFixed(1), needs: b.needs, seat: b.seat, clean: b.clean, view: b.view, gates: LATE.includes(S.ch) ? gatesOpen(S) : S.pieces.filter((p) => p.k === 'gate' && !p.shut && d.flights.some((f) => f.g === p.x)).length, L: S.L, w: S.w, most: l.most, jam: l.jam, ads: S.adsToday, ...reasons(S, d, b, out) }; if (out) { const { notes, ...rest } = out; r.out = rest; r.money.parking = out.income; r.money.outside = -(out.places + out.staff + out.fuel); }
  if (d.hall) { tix(S).days++; r.money.bags = fees; r.hall = { bags: l.bags, served: l.tixN, wait: l.tixWait / Math.max(1, l.tixN), worst: +l.tixWorst.toFixed(1) }; }
  if (low) { S.ups.baggage.days++; r.money.ontime = low.money; r.money.lostbags = -low.lost; r.low = { bags: low.bags, loaded: low.loaded, missed: low.missed, late: low.late }; }
  if (l.lounge) { const { guests, full, dear } = l.lounge; r.money.lounge = lounge; r.lounge = { guests, full, dear }; }
  if (sky) { const h = tower(S); h.days++; h.trust = sky.trust; const { trust, ease, ...rest } = sky; r.tower = rest; r.money.tower = sky.fees; }
  S.history.push(r); S.phase = 'report'; delete S.oldHall; const look = checkOn(S, S.day); if (look) { const ok = parts(S, look).every((x) => x.ok); r.check = { ok, pay: ok ? look.pay : 0 }; S.money += r.check.pay; }
  S.adsToday = false; if (adOn(S)) r.ad = S.ad.k; if (S.ad && S.ad.until <= S.day) delete S.ad;
  S.litter = []; d.litter.forEach((v, t) => { if (v > 0.05) S.litter.push([t, +(v * N.night).toFixed(3)]); });
  for (const p of S.pieces) if (p.k === 'bath') { const q = d.rt[keyOf(p)]; p.dirt = +Math.min(0.6, q?.dirt || 0).toFixed(3); }
  closeBooks(S, d);
  const g = goals(S); if (!S.result) { if (g.every((x) => x.ok)) S.result = 'won'; else if (S.day >= CHALLENGES[S.ch].days) S.result = 'missed'; if (S.result) { S.endDay = S.day; if (tower(S)) delete tower(S).fixed; } } // the level is over: who plays on picks the tower's rule
  G.story = endDay(S, G.story, r, { can: OFFERS.filter((k) => !owned(S, k) && unlocked(S, k) && Object.entries(needs(S, k)).some(([what, n]) => S[what] - (what === 'flown' ? l.flown : l.bags) < n)), airline: CHALLENGES[S.ch].airline });
  G.undo = []; G.base = copy(S); G.acts = []; G.last = d; G.day = null;
}
// How many planes will be late on the next day under each rule, if nobody taps: asked in the morning before the doors open, or in the evening for tomorrow. It does to a copy what the morning does (gates that open, work that gets done, the ad), so it says what will happen.
export function skyAhead(S) {
  const s = copy({ ...S, history: S.history.slice(-3) }); if (s.phase === 'report') { s.day++; for (const p of s.pieces) if (p.from <= s.day) delete p.from; instant(s); } s.phase = 'day'; s.adsToday = s.ads; return outlookSky(s, makeDay(s, true).flights);
}
export function nextMorning(G) { const { S } = G; if (S.phase !== 'report') return; S.day++; S.phase = 'plan'; for (const p of S.pieces) if (p.from <= S.day) delete p.from; instant(S); G.base = copy(S); G.acts = []; G.last = null; }

// The parts of the goal, each with how far along it is.
export const goals = (S) => parts(S, CHALLENGES[S.ch].goal);
// The yearly check, in challenges that have one: the one on this day, and the next one still to come.
const checkOn = (S, day) => CHALLENGES[S.ch].checks?.find((q) => q.day === day);
export const nextCheck = (S) => CHALLENGES[S.ch].checks?.find((q) => q.day > S.day || (q.day === S.day && S.phase !== 'report')) || null;
// Is the goal out of reach? Asked in the evening. Says why, or null. Only when it is certain, by plain arithmetic that is always kind to the player: every gate counts, also one that opens tomorrow or is closed; all that can be sold is sold; everyone flies, on full planes, and spends all a person can; each evening deserves 5 stars; nothing costs anything but the gates. So it may stay silent about a lost game, but it is never wrong about one that can be won.
const soldFor = (S) => { // the money back for everything but the gates
  let sum = Math.round((N.price.kiosk || 0) * N.back) * (tix(S)?.machines || 0); for (const p of S.pieces) if (p.k !== 'gate' && !stays(p)) sum += Math.round(N.price[p.k] * N.back); for (const k in PARK.buy) sum += Math.round(PARK.buy[k] * PARK.back) * (amount(S, k) || 0);
  const lv = level(S); return sum + (lv ? refund(S, lv.edges) + Math.round(lv.machines * BAGGAGE.price.machine * BAGGAGE.back) : 0);
};
export function stuck(S) {
  const c = CHALLENGES[S.ch], left = c.days - S.day; if (S.phase !== 'report' || S.result || left < 1) return null; const { gates = 0, stars = 0, flown = 0 } = c.goal, day = goals(S).find((x) => x.past && !x.ok); if (day) return { k: 'profit', what: day.name };
  if (100 - (100 - S.appeal) * (1 - N.drift) ** left < stars * 20 - 0.001) return { k: 'stars' };
  const have = S.pieces.filter((p) => p.k === 'gate').length, seats = N.waves.length * N.seats, each = N.fare + N.cafe.earns + N.shop.earns + N.tickets.fee + BAGGAGE.earn + PARK.most.price + PARK.quickMore, at = needs(S, 'lounge').flown; let n = have, cash = S.money + soldFor(S), fly = 0;
  for (let d = S.day + 1; d <= c.days; d++) { while (n < Math.floor(N.maxLong / 5) && cash >= N.price.gate) { n++; cash -= N.price.gate; } fly += n * seats; cash += n * seats * (each + (S.flown + fly >= at ? N.lounge.fee[1] : 0)) + (checkOn(S, d)?.pay || 0); }
  if (n < gates) return { k: 'gates', more: gates - have, cost: (gates - have) * N.price.gate }; return S.flown + fly < flown ? { k: 'flown', more: flown - S.flown } : null;
}
// Deep in debt and still losing money. That can still turn around, so it claims nothing.
export const deep = (S) => { const h = S.history; return S.phase === 'report' && !S.result && h.length > 1 && S.money < -N.deep && h.at(-1).profit < 0 && h.at(-2).profit < 0 && !stuck(S); };
// The main trouble of the day, for the advice: what most people missed their planes for, when many did, or else what hurt most, when it hurt a lot. In the words of the evening's list, or null.
const NOTE = { security: (h) => h.ref === 'main', tickets: (h) => h.ref in COUNTERS, gate: (h) => /^gate/.test(h.ref), jam: (h) => /in a crowd here/.test(h.text), line: (h) => /^Slow lines|gave up on this line/.test(h.text), walk: (h) => /^The far gate/.test(h.text), parking: (h) => !!h.out };
function mainOf(S, l, bad) {
  const T = N.trouble, all = Math.max(1, l.flown + l.missed), w = l.why, cause = Object.keys(w).sort((x, y) => w[y] - w[x])[0], many = l.missed > all * T.missed || ((w.security || 0) + (w.tickets || 0) + (w.gate || 0)) > all * T.lines, h = many ? bad.find(NOTE[cause]) : bad[0]?.v > all * T.big ? bad[0] : null; if (!many && !h) return null;
  const { text = '', fix = '', x = 0, y = 0, ref = null, below = false, out = null } = h || {}; return { cause: many ? cause : null, text, fix: fix || (cause === 'security' ? secFix(S, true) : cause === 'tickets' ? hallFix(S, 'desk', true) : ''), x, y, ref, below, out };
}
// Of what an advice offers ("this, or that"), only what there is money for now. When people miss planes and nothing else can be paid, closing a gate is free.
const COST = [[/[Aa] coffee cart/, 'cart'], [/a plant/, 'plant'], [/Fast Lane/, 'fast'], [/better scanner/, 'scanner'], [/add (a machine|machines)$/, 'kiosk'], [/another café|places to eat/, 'cafe'], [/another shop/, 'shop'], [/(second|another) lounge/, 'lounge'], [/build another one/, 'cafe'], [/another bathroom|build a bathroom/, 'bath'], [/build a café/, 'cafe'], [/build a shop/, 'shop'], [/big window on/, 'window'], [/add seats/, 'seats']], LOWCOST = [[/screening machine|machine with/, 'machine'], [/fast motors/, 'fast'], [/shelf/, 'shelf']], OUTCOST = [[/add a row/, 'rows'], [/pay gate/, 'gates'], [/drop-off place/, 'kerb'], [/buy a bus/, 'buses']];
export function costOf(S, text, below = false) {
  const t = text[0].toLowerCase() + text.slice(1), of = (list) => list.find(([w]) => w.test(t))?.[1], k = of(below ? LOWCOST : COST), o = of(OUTCOST); if (o) return PARK.buy[o]; if (/get shuttles/.test(t)) return unlocked(S, 'shuttle') ? UPGRADES.shuttle.price : 1e9;
  return (/hall longer/.test(t) ? longer(S) : 0) + (/^(go wider|a wider)/.test(t) ? wider(S) : 0) + (k ? (below ? BAGGAGE.price[k] : N.price[k]) : 0);
}
const mayShut = (S) => gatesOpen(S) > (CHALLENGES[S.ch].say?.least || 1); // with too few gates an airport can't pay for itself, so a small one is not told to close more
function payable(S, q) { const can = q.fix.split(', or ').filter((t) => t && costOf(S, t, q.below) <= Math.max(0, S.money)); return cap(can.join(', or ') || (q.cause ? (mayShut(S) ? 'close a gate, so fewer people come at once' : 'wait for a calmer day') : q.fix ? `save up for this: ${q.fix[0].toLowerCase()}${q.fix.slice(1)}` : 'wait for a calmer day')); }
const countOf = (S, k) => S.pieces.reduce((n, p) => n + (p.k === k ? 1 : k === 'cafe' && p.k === 'cart' ? 0.5 : 0), 0); // a cart is half a café
function trouble(S) { // the main trouble as it stands now. In the morning the forecasts say if it is mended already
  const m = S.history.at(-1).main; if (!m) return null; if (S.phase === 'report') return { ...m, fix: payable(S, m) };
  const f = m.cause === 'security' ? outlook(S) : m.cause === 'tickets' ? (hallOn(S) ? outlook(S).hall : null) : m.cause === 'parking' || m.out ? outlookOut(S) : m.below ? (bagsOn(S) ? outlookBags(S) : null) : { level: 1, fix: '' }; return f?.level ? { ...m, fix: f.fix ? payable(S, { ...m, fix: f.fix }) : '' } : null;
}
// What comes first tomorrow, for someone who reads it in the evening. The main trouble, if there is any: then no new gates. Else the next gate if you are behind (`path`). Then what the gates you have still lack (`fit`: how many gates share one). Only in a challenge that has a `path`.
export function coach(S) { // the first three, each { k, n: how many, room: does it fit without a longer hall, sell: what makes way for it }, or { k: 'mend', cause, text, fix }
  const c = CHALLENGES[S.ch], day = S.phase === 'plan' ? S.day : S.day + 1; if (!c.path || !S.history.length || S.result || day > c.days) return []; const i = c.path.findIndex(([d]) => d >= day), b = c.path.at(i), a = c.path[i - 1] || b, due = Math.floor(i < 1 ? b[1] : a[1] + (b[1] - a[1]) * (day - a[0]) / (b[0] - a[0]) + 1e-6);
  const r = S.history.at(-1), now = gatesOpen(S), out = [], grows = S.L + S.pend.long + N.stepLong <= N.maxLong, add = (k, n) => { const room = !KINDS[k] || spots(S, k).length > 0; if (n > 0 && (room || grows)) out.push({ k, n, room }); }, low = S.appeal / 20 < c.goal.stars + 0.05, crowd = r.jam / Math.max(1, r.flown), lack = Object.keys(c.fit).map((k) => { const have = countOf(S, k); return { k, n: Math.floor(now / c.fit[k] + 0.4) - have, by: have * c.fit[k] }; }).filter((q) => q.n > 0).sort((p, q) => p.by - q.by);
  const sell = c.say?.sell && countOf(S, c.say.sell) > 1 && !spots(S, 'gate').length ? c.say.sell : null; // a full wall, and something on it that can make way for a gate. The last one stays
  const bad = trouble(S), shut = S.pieces.filter((p) => p.k === 'gate' && p.shut).length, rich = S.money > N.price.gate + (spots(S, 'gate').length || sell ? 0 : longer(S)) + 600, want = Math.max(due - now, rich && now < c.goal.gates ? 1 : 0);
  if (bad) out.push({ k: 'mend', n: 1, room: true, ...bad }); else if (!low || now < due - 1) { add('open', Math.min(want, shut)); if (sell && want > shut) out.push({ k: 'gate', n: 1, room: true, sell }); else add('gate', want - shut); }
  const named = c.say && bad && Object.entries({ bath: /^(Build a|Another) bathroom/, cafe: /^(Build a|Another) café/, shop: /^(Build a|Another) shop/ }).find(([, w]) => w.test(bad.fix))?.[0]; // what has just been asked for is not asked for twice
  add('clean', Math.min(N.maxCleaners, Math.ceil(now / 2.5)) - S.cleaners); for (const q of lack) add(q.k, q.n - (q.k === named)); if (crowd > 1.5 && S.w + S.pend.wide < N.maxWide && !/wider/i.test(bad?.fix || '')) add('wide', 1);
  if (!bad && now >= N.lounge.gates && unlocked(S, 'lounge') && !owned(S, 'lounge') && S.money > N.price.lounge + 600) add('lounge', 1);
  return out.slice(0, 3);
}
// An airport you take over has a list of what has to be in order: { k, name, ok }. It names the thing, never the cure. `out`: tomorrow outside, for who has it already, because it takes a while to work out.
export function inspect(S, out = outlookOut(S)) {
  const c = CHALLENGES[S.ch]; if (!c.given) return []; const f = outlook(S), r = S.history.at(-1), open = gatesOpen(S), few = (k) => countOf(S, k) < Math.floor(open / c.fit[k] + 0.4);
  return [['sec', 'Security', !f.level], ['hall', 'Ticket hall', !hallOn(S) || !f.hall?.level], ['low', 'Baggage level', !bagsOn(S) || !outlookBags(S).level], ['out', 'Car parks and buses', !out?.level], ['gates', `All ${c.goal.gates} gates open`, open >= c.goal.gates],
    ['clean', 'Clean floors', !!r && r.clean >= 0.7], ['bath', 'Enough bathrooms', !few('bath')], ['food', 'Enough cafés and shops', !few('cafe') && !few('shop')], ['view', 'Something to look at', !few('window')]].map(([k, name, ok]) => ({ k, name, ok }));
}
export function parts(S, g) {
  const out = [], last = S.history.at(-1), stars = S.appeal / 20;
  if (g.gates) { const n = last && S.phase === 'report' ? last.gates : gatesOpen(S); out.push({ k: 'gates', name: `${g.gates} working gates`, short: `Gates ${n}/${g.gates}`, now: n, need: g.gates, ok: n >= g.gates }); }
  if (g.stars) { const v = Math.floor(stars * 10 + 1e-6) / 10; out.push({ k: 'stars', name: `${g.stars} stars`, short: `Stars ${v.toFixed(1)}/${g.stars}`, now: v, need: g.stars, ok: stars >= g.stars }); }
  if (g.flown) out.push({ k: 'flown', name: `${g.flown.toLocaleString('en-US')} people flown`, short: `Flown ${S.flown}/${g.flown}`, now: S.flown, need: g.flown, ok: S.flown >= g.flown });
  if (g.saved) { const n = S.history.reduce((a, r) => a + (r.tower?.saved || 0), 0); out.push({ k: 'saved', name: `${g.saved} planes saved by you`, short: `Saved ${n}/${g.saved}`, now: n, need: g.saved, ok: n >= g.saved }); }
  if (g.earn) { const n = last && S.phase === 'report' ? last.profit : last?.profit || 0; out.push({ k: 'earn', name: `$${g.earn.toLocaleString('en-US')} profit in a day`, short: n < 0 ? `Lost $${-n}` : `Made $${n}/${g.earn}`, now: n, need: g.earn, ok: n >= g.earn }); }
  if (g.profitDays) for (const n of g.profitDays) { const h = S.history[n - 1]; out.push({ k: 'profit' + n, name: `A profit on day ${n}`, short: `${n === g.profitDays[0] ? 'Profit day' : 'day'} ${n}`, now: h ? h.profit : 0, need: 1, ok: !!h && h.profit > 0, past: !!h }); }
  return out;
}
// One thing that helped, one that hurt, each with a place on the map and what to do about it.
const CAUSE = { parking: 'trouble outside, with parking', security: 'the security line', jam: 'jams in the hall', line: 'a slow café or shop line', walk: 'a long walk to a far gate', gate: 'the line at the gate', tickets: 'lines in the ticket hall' };
export const causeText = (c) => CAUSE[c] || '';
export const lineRoom = (S) => S.main.length < 12 || canGrow(S, 'main'); // can the security line still be longer? A short one always can: drawn again, if it ran into a corner
function secFix(S, spilled) { // only what can still be done
  const can = [spilled && S.main.length < 6 && 'draw a longer line there', S.lanes < N.maxLanes && 'open a lane', !S.fast && !S.pend.fast && 'get the Fast Lane', !S.scanner && !S.pend.scanner && 'get the better scanner', spilled && S.main.length >= 6 && lineRoom(S) && 'draw a longer line there', mayShut(S) && 'close a gate, so fewer people come at once'].filter(Boolean);
  return cap((can.length > 2 ? can.slice(0, 2) : can.slice(0, 1)).join(', or ') || 'wait for a calmer day');
}
const COUNTER = { desk: 'the desks', kiosk: 'the machines', drop: 'the bag drop' };
export const counterText = (k) => COUNTER[k];
const addCounter = (S, k) => DO.counter(S, { k, n: tix(S)[COUNTERS[k].n] + 1 }); // would one more be refused?
export function hallFix(S, key, short) { // the same for the ticket hall
  const h = tix(S) || UPGRADES.tickets.start, n = h.lines[key]?.length || 0, fits = (k) => !tix(S) || !addCounter(copy({ ...S, history: [], money: 1e9 }), k), line = `draw a longer line for ${COUNTER[key]}`, grow = short && tix(S) && (n < 4 || canGrow(S, key)), more = { desk: h.desks < N.desk.most && fits('desk') && 'open a desk', kiosk: h.machines < N.kiosk.most && fits('kiosk') && 'add a machine', drop: h.drops < N.drop.most && fits('drop') && 'open a bag drop' };
  const can = [grow && n < 3 && line, key === 'desk' && !h.drops && more.drop, key === 'desk' && h.drops && !h.machines && more.kiosk && 'add machines', more[key], key === 'desk' && !(h.drops && !h.machines) && more.kiosk, key !== 'desk' && more.desk, grow && line].filter(Boolean);
  return cap([...new Set(can)].slice(0, 2).join(', or ') || (mayShut(S) ? 'close a gate, so fewer people come at once' : 'wait for a calmer day'));
}
const cap = (t) => t[0].toUpperCase() + t.slice(1);
// The next day at security, as it looks now: how long people will wait, and what to do about it. Gates and upgrades that open in the morning count.
export function outlook(S) { const s = S.phase === 'plan' ? S : { ...S, day: S.day + 1, phase: 'plan', oldHall: S.phase === 'report' && S.oldHall }, f = forecast(s), line = f.peak > f.room && lineRoom(S) && (S.main.length < 6 || S.lanes >= N.maxLanes); if (f.hall) f.hall.fix = f.hall.level ? hallFix(s, f.hall.key, f.hall.short) : ''; return { ...f, line, fix: f.level ? secFix(s, f.peak > f.room) : '' }; }
// How the lounges do, from the day that was or the one to come (`q`): too full, losing money, or fine. One thing to change, and it can be done.
const nextPlan = (S) => (S.phase === 'plan' ? S : { ...S, day: S.day + 1, phase: 'plan' });
function loungeSays(S, q) {
  const L = N.lounge, all = lounges(S), money = q.fees - q.serve - all.length * N.day.lounge, more = Math.min(...all.map((p) => p.fee)) < L.fee[1] ? 'Ask more' : '', room = money >= 0 && spots(S, 'lounge').length ? (all.length > 1 ? 'build another lounge' : 'build a second lounge') : '';
  if (q.full > 5 && q.full > q.guests * L.busy) return { level: 1, money, v: q.full / q.flown * 45, text: `${q.full} people found the lounge full`, fix: more && room ? `${more}, or ${room}` : more || cap(room || 'move something to fit another one') };
  if (money < 0) return { level: 1, money, v: Math.min(9, -money / 15), text: q.guests >= all.length * L.at * L.poor * N.waves.length ? `The ${all.length > 1 ? 'lounges' : 'lounge'} lost $${-money}` : q.guests ? `Only ${q.guests} ${q.guests > 1 ? 'people' : 'person'} used the lounge` : 'Nobody used the lounge', fix: loungeFix(S) };
  return { level: 0, money, v: 0, text: '', fix: '' };
}
function loungeFix(S) { // for a lounge that loses money: each thing that could be done is tried in the forecast, and the one that helps most is said. If nothing does, that is said
  const s = nextPlan(S), L = N.lounge, all = lounges(s), worth = (t) => { const q = loungeAhead(t); return q.fees - q.serve - lounges(t).length * N.day.lounge - (t.fast && !s.fast ? N.day.fast : 0); }, ask = (n) => worth({ ...s, pieces: s.pieces.map((p) => (p.k === 'lounge' ? { ...p, fee: Math.max(0, Math.min(L.fee[1], p.fee + n)) } : p)) }), without = (p) => s.pieces.filter((q) => q !== p);
  const list = [['Ask less', Math.max(ask(-1), ask(-2))], ['Ask more', Math.max(ask(1), ask(2))]], last = all.at(-1), near = last && spots({ ...s, pieces: without(last) }, 'lounge').find((q) => q.x < last.x);
  if (near) list.push(['Move it nearer to security, so people have time for it', worth({ ...s, pieces: [...without(last), { ...last, x: near.x, rope: [] }].sort((a, b) => a.x - b.x) })]);
  if (all.length > 1) list.push(['Sell one', Math.max(...all.map((p) => worth({ ...s, pieces: without(p) })))]);
  if (!s.fast && !s.pend.fast) list.push(['Get the Fast Lane, its people pay the most', worth({ ...s, fast: true })]);
  const now = worth(s), [fix, best] = list.sort((a, b) => b[1] - a[1])[0]; return best > now + 5 ? fix : gatesOpen(S) < L.gates ? 'It needs more gates. Sell it, or grow' : 'Sell it, or keep it for the stars';
}
export function outlookLounge(S, quick = false) { // tomorrow in the lounges, or null without one. `quick`: only the numbers, no advice
  if (!owned(S, 'lounge')) return null; const s = nextPlan(S), q = loungeAhead(s); return quick ? { ...q, money: q.fees - q.serve - lounges(s).length * N.day.lounge } : { ...q, ...loungeSays(s, q) };
}
function reasons(S, d, b, out = null) {
  const l = d.log, bad = [], good = [], all = Math.max(1, l.flown + l.missed), at = (key) => { const q = d.w.byKey[key]; return q ? [q.x + (q.p ? KINDS[q.k].size / 2 : 0), Y(q.front)] : [4, 3]; };
  const add = (list, v, text, fix, [x, y], ref) => list.push({ v, text, fix, x, y, ref }), top = (o, pick) => Object.keys(o).filter(pick).sort((p, q) => o[q] - o[p] || (p < q ? -1 : 1))[0], w = l.why;
  if (d.low) { const q = bagReport(S, d.low); bad.push(...q.bad); good.push(...q.good); }
  for (const q of out?.notes || []) (q.good ? good : bad).push({ v: q.v, text: q.text, fix: q.fix, x: q.x + (d.lo || 0), y: q.y, ref: null, out: q.ref });
  let jt = 0; for (let t = 0; t < d.jamAt.length; t++) if (d.jamAt[t] > d.jamAt[jt]) jt = t;
  const sec = (w.security || 0) * 3 + Math.max(0, b.wait - 8) * 2.4; if (sec > 6) add(bad, sec, `Security took ${Math.round(b.wait)} seconds on average`, secFix(S, l.spill.main > 60), [4, 3], 'main');
  if (d.hall) { // the slowest line in the ticket hall is the one that spilled most, or served most
    const hk = top(Object.fromEntries(Object.keys(COUNTERS).map((k) => [k, (l.spill[k] || 0) * 10 + (l.served[k] || 0)])), (k) => d.w.byKey[k]) || 'desk', wait2 = l.tixWait / Math.max(1, l.tixN), v = (w.tickets || 0) * 3 + Math.max(0, wait2 - 8) * 2;
    if (v > 6) add(bad, v, w.tickets > 3 ? `${w.tickets} people missed planes because of the ticket hall` : `Lines in the ticket hall took ${Math.round(wait2)} seconds on average`, hallFix(S, hk, l.spill[hk] > 40), at(hk), hk); else if (l.tixN && wait2 < 7) add(good, Math.min(13, l.bags / 8), `The ticket hall took ${l.bags} bags without long waits`, '', at(hk), hk);
  }
  // Advice never names a thing that is already at its limit: `can` asks for room first, and `or` picks the first piece of advice that still works.
  const can = (k) => (k === 'wide' ? S.w + S.pend.wide < N.maxWide : k === 'long' ? S.L + S.pend.long < N.maxLong : (room[k] ??= spots(S, k).length > 0)), room = {}, or = (...list) => list.find(([ok]) => ok)[1], build = (k, text, what, other) => or([can(k), text], [can('long'), `Make the hall longer, to fit ${what}`], [true, other]);
  const thing = X(jt) < 0 ? null : inTheWay(S, d), shift = thing ? `ove the ${KINDS[thing.k].name.toLowerCase()} out of the way` : 'ove a line or seats out of the way';
  const jam = (w.jam || 0) * 3 + l.jam / all * 7.5; if (jam > 8) add(bad, jam, 'People got stuck in a crowd here', or([X(jt) < 0, 'Shorten or move a line in the ticket hall, so people can get past'], [can('wide') && S.L > 30, `Go wider, or m${shift}`], [can('wide'), `M${shift}, or go wider`], [true, `M${shift}`]), thing ? [thing.x + KINDS[thing.k].size / 2, thing.y + 0.5] : [X(jt), Y(jt)], null);
  const gates = S.pieces.filter((p) => p.k === 'gate'), no = (key) => gates.findIndex((p) => keyOf(p) === key) + 1, drawn = (key) => gates.find((p) => keyOf(p) === key)?.rope.length || 0, inside = (key) => { const [x, y] = at(key); return [x, y + 1.5]; };
  const gk = top(l.spill, (k) => k.startsWith('gate')); if (no(gk) && l.spill[gk] / all > 0.35) add(bad, (w.gate || 0) * 3 + l.spill[gk] / all * 6, `People crowded around the door at gate ${no(gk)}`, or([!drawn(gk), 'Draw a line in this gate'], [canGrow(S, gk), 'Draw a longer line in this gate'], [true, 'Draw this line in another shape, so more people fit']), inside(gk), gk);
  const fk = top(l.full, () => true); if (no(fk) && l.full[fk] / all > 0.35) add(bad, l.full[fk] / all * 14, `Gate ${no(fk)} was full, so people waited in the hall`, or([can('seats') && drawn(fk) > 3, 'Add seats in the hall nearby, or shorten the gate\'s line'], [can('seats'), 'Add seats in the hall nearby'], [drawn(fk) > 0, 'Shorten the gate\'s line'], [can('wide'), 'A wider hall has room for seats'], [true, 'Move something in the hall to fit seats nearby']), inside(fk), fk);
  const qk = top(l.quit, () => true); if (qk && l.quit[qk] > 2) add(bad, l.quit[qk] * 1.3, `${l.quit[qk]} people gave up on this line`, or([!S.pieces.find((p) => keyOf(p) === qk)?.rope?.length && canGrow(S, qk), 'Draw it a line'], [can(kindOf(qk)), 'Build another one'], [canGrow(S, qk), 'Draw it a longer line'], [can('long'), 'Make the hall longer, to fit another one'], [true, 'Move something, so this line can be longer']), at(qk), qk);
  const wk = (CHALLENGES[S.ch].given || CHALLENGES[S.ch].say?.bath) && top(l.spill, (k) => /^(cafe|shop|bath)/.test(k)); // with only one bathroom, that is where people are held up. Only an airport you take over, and a challenge with `say.bath`, says so
  if (w.line && wk?.startsWith('bath')) add(bad, w.line * 3, 'The line at a bathroom made people miss planes', build('bath', 'Another bathroom', 'another bathroom', 'Remove something to fit another bathroom'), at(wk), null);
  else if (w.line) add(bad, w.line * 3, 'Slow lines made people miss planes', build('shop', 'More places to eat and shop share the load', 'more places', 'Longer lines at the cafés and shops help a little'), at(top(l.served, (k) => /cafe|cart|shop|bath|lounge/.test(k)) || 'main'), null);
  if (w.walk) add(bad, w.walk * 3, 'The far gate was too far for some', or([b.wait > 7 && (S.lanes < N.maxLanes || !S.scanner || !S.fast), 'Get people through security sooner'], [can('wide'), 'A wider hall keeps people moving'], [gatesOpen(S) > 1, 'Close the farthest gate, or live with a few late ones'], [true, 'Keep the way there clear']), [HX + S.L - 3, 1], null);
  const mid = [HX + S.L / 2, S.w - 1], n = l.unmet, has = (k) => S.pieces.some((p) => p.k === k), food = has('cafe') || has('cart'), stand = !can('cafe') && S.w > 4 && can('cart'); // the wall is full, and the floor has room
  if (n.food > 4) add(bad, n.food / all * 40, food ? `${n.food} people left hungry` : 'There is nowhere to eat', stand ? 'The wall is full. A coffee cart stands on the floor' : food ? build('cafe', 'Another café, or a quicker security line', 'another café', 'Keep the hall clear, so they have time to eat') : build('cafe', 'Build a café', 'a café', 'Remove something to fit a café'), mid, null);
  if (n.wc > 4) add(bad, n.wc / all * 48, `${n.wc} people never got to a bathroom`, has('bath') ? build('bath', 'Another bathroom, or keep this one clean', 'another bathroom', 'Keep the bathrooms clean') : build('bath', 'Build a bathroom', 'a bathroom', 'Remove something to fit a bathroom'), at(top(d.rt, (k) => k.startsWith('bath')) || 'main'), null);
  if (n.shop > 6) add(bad, n.shop / all * 22, has('shop') ? `${n.shop} shoppers had no time to shop` : `${n.shop} people wanted a shop`, has('shop') ? build('shop', 'Give them more time or another shop', 'another shop', 'Give them more time: keep the hall clear') : build('shop', 'Build a shop', 'a shop', 'Remove something to fit a shop'), mid, null);
  if (b.clean < 0.7) { let dt = 0; for (let t = 0; t < d.litter.length; t++) if (d.litter[t] > d.litter[dt]) dt = t; add(bad, (1 - b.clean) * 26, 'The floor was dirty', or([!S.cleaners, 'Hire a cleaner'], [S.cleaners < N.maxCleaners, 'Hire one more cleaner'], [true, 'Tap litter during the day to send a cleaner']), [X(dt), Y(dt)], null); }
  if (l.wcShut > 5) add(bad, 12 + l.wcShut / 6, 'A bathroom closed because it was filthy', S.cleaners ? build('bath', 'Another bathroom shares the load', 'another bathroom', 'Tap it during the day to send a cleaner') : 'A cleaner keeps it open', at(top(d.rt, (k) => k.startsWith('bath'))), null);
  if (b.seat < 0.75) add(bad, (1 - b.seat) * 22, 'Many people had to stand', or([can('seats'), 'Add seats near the busy gates'], [can('wide'), 'A wider hall has room for seats'], [true, 'Shorter lines in the gates leave more seats']), mid, null);
  if (b.view < 0.3) add(bad, (0.3 - b.view) * 22, 'There is little to look at', build('window', 'A big window on the runway wall', 'a big window', S.w > 4 ? 'Put a plant, some flowers and a statue where people walk' : 'Swap a gate for a big window'), [HX + S.L / 2, 0], null);
  if (S.appeal > 0 && !bad.length) add(bad, 1, 'Nothing much. The planes could be fuller', 'More stars or ads fill more seats', [HX + 2, 0], null);
  if (b.wait < 7) add(good, 14 - b.wait, `Security took only ${Math.max(1, Math.round(b.wait))} seconds`, '', [4, 3], 'main');
  const ck = top(l.served, (k) => k.startsWith('cafe')); if (ck) add(good, l.served[ck] / all * 30, `This café fed ${l.served[ck]} people`, '', at(ck), ck);
  const cs = top(l.served, (k) => k.startsWith('cart')); if (cs) add(good, l.served[cs] / all * 30, `This coffee cart served ${l.served[cs]} people`, '', at(cs), cs);
  const sk = top(l.served, (k) => k.startsWith('shop')); if (sk) add(good, l.served[sk] / all * 34, `This shop earned $${l.served[sk] * N.shop.earns}`, '', at(sk), sk);
  const win = S.pieces.find((p) => p.k === 'window'); if (win && b.view > 0.4) add(good, b.view * 11, `${l.sawN} people enjoyed the view`, '', [win.x + 2.5, 0], null);
  const old = S.pieces.find((p) => KINDS[p.k].old); if (l.nice && l.nice > all * 0.15) add(good, l.nice / all * 11, old ? `People like the old ${old.k}` : 'People like the plants and art', '', old ? [old.x, old.y] : mid, null);
  if (l.free) add(good, l.free / all * 25, `${l.free} people had a free drink`, '', mid, null);
  if (l.lounge) { const q = l.lounge, [one] = lounges(S), says = one && loungeSays(S, { ...q, flown: all }), spot = one ? at(keyOf(one)) : mid; if (says?.level) add(bad, says.v, says.text, says.fix, spot, one && keyOf(one)); if (q.guests > all * 0.05) add(good, q.guests / all * 50, `${q.guests} people rested in the lounge`, '', spot, one ? keyOf(one) : null); }
  if (b.clean > 0.85 && S.cleaners) add(good, 8, 'Spotless floors', '', mid, null);
  if (l.missed === 0) add(good, 10, 'Nobody missed a plane', '', [HX + 2, 0], null); if (!good.length) add(good, 1, `${l.flown} people got away`, '', [HX + 2, 0], null);
  bad.sort((p, q) => q.v - p.v); good.sort((p, q) => q.v - p.v); return { hurt: bad[0], helped: good[0], also: bad.slice(1, 3), ...(CHALLENGES[S.ch].path ? { main: mainOf(S, l, bad) } : {}) };
}

// ---------- saving: the last morning or evening, plus what was done since. Loading replays it. ----------
export const pack = (G) => ({ base: G.base, acts: G.acts, tick: G.day?.tick || 0, stride: STRIDE, hall: 2, ...(G.day ? G.eve && { story: G.eve } : G.story && { story: keepStory(G.story) }) }); // `hall`: made when the ticket hall had its new speed
// Saves say which version of the game made them. Each step brings one a version further, and never touches the original.
// 1 to 2: gate lines out in the hall became lines of the same length inside their gate. 2 to 3: longer halls, so tiles are numbered differently, and lower prices.
const GATELINE = /^gate\d+$/;
export function modern(o) { // returns [the save as this version wants it, the version it was, how many gate lines moved]
  const was = o?.base?.v, from = o?.stride || (was < 3 ? 48 : STRIDE); if (!(was >= 1 && was <= 3) || !Array.isArray(o.base.pieces) || !Array.isArray(o.acts)) return [o, was, 0]; let n = 0;
  const list = (r) => (Array.isArray(r) ? r.map((t) => refile(t, from)) : []), fold = (gx, r) => (Array.isArray(r) && r.length ? (n++, gatePath(gx, r.length)) : []), rope = (gate, gx, r) => (was === 1 && gate ? fold(gx, r) : list(r));
  if (was < 3 || from !== STRIDE) {
    const b = o.base, base = { ...b, v: 3, main: list(b.main), fastRope: list(b.fastRope), ...(b.ups?.tickets ? { ups: { ...b.ups, tickets: { ...b.ups.tickets, lines: Object.fromEntries(Object.entries(b.ups.tickets.lines || {}).map(([k, r]) => [k, list(r)])) } } } : {}), litter: (Array.isArray(b.litter) ? b.litter : []).map(([t, v]) => [refile(t, from), v]), pieces: b.pieces.map((p) => (p?.rope ? { ...p, rope: rope(p.k === 'gate', p.x, p.rope) } : p)) };
    const acts = o.acts.map((a) => ({ ...a, ...(a.tiles ? { tiles: rope(GATELINE.test(a.key), +String(a.key).slice(4), a.tiles) } : {}), ...(a.tile !== undefined ? { tile: refile(a.tile, from) } : {}), ...(was < 3 ? { old: 1 } : {}) }));
    return [{ ...o, base, acts, stride: STRIDE }, was, n];
  }
  return [o, was, n];
}
const whole = (v, lo, hi, or = lo) => (Number.isInteger(v) ? Math.max(lo, Math.min(hi, v)) : or);
const num = Number.isFinite, box = (o) => !!o && typeof o === 'object' && !Array.isArray(o), note = (h) => box(h) && typeof h.text === 'string' && typeof h.fix === 'string' && num(h.x) && num(h.y);
const EVENING = ['flown', 'missed', 'ease', 'comfort', 'profitBar', 'score', 'profit', 'was', 'stars', 'wait', 'needs', 'seat', 'clean', 'view', 'gates', 'most', 'jam'], CASH = ['fares', 'food', 'shop', 'hall', 'places', 'staff', 'loan'], EXTRA = { lounge: ['guests', 'full'], hall: ['bags', 'worst'], low: ['loaded', 'missed'], out: ['near', 'rode', 'missed'], tower: ['planes', 'late', 'people', 'fees', 'taps', 'plain', 'saved'] }; // what the evening shows of these
function mendDay(h, i) { // one evening of the past in a damaged save: what can't be read becomes nothing. A good one stays as it is
  const r = box(h) ? h : {}; if (!Number.isInteger(r.day)) r.day = i + 1; if ('ad' in r && !Object.hasOwn(N.campaigns, r.ad)) delete r.ad; for (const k of EVENING) if (!num(r[k])) r[k] = 0; for (const k of ['worst', 'L', 'w']) if (k in r && !num(r[k])) delete r[k];
  if (!box(r.why) || !Object.values(r.why).every(num)) r.why = {}; if (typeof r.cause !== 'string') r.cause = null; if (!box(r.money)) r.money = {}; for (const k in r.money) if (!num(r.money[k])) delete r.money[k]; for (const k of CASH) r.money[k] ??= 0;
  for (const k of ['helped', 'hurt']) if (!note(r[k])) r[k] = { v: 0, text: 'No notes from that day', fix: '', x: 0, y: 0, ref: null }; r.also = Array.isArray(r.also) ? r.also.filter(note) : [];
  if (r.main && !note(r.main)) delete r.main; if (r.check && !(box(r.check) && num(r.check.pay))) delete r.check; for (const k in EXTRA) if (k in r && !(box(r[k]) && EXTRA[k].every((q) => num(r[k][q])))) delete r[k]; if (r.lounge) r.money.lounge ??= 0; else delete r.money.lounge; if (r.tower) r.money.tower ??= 0; else delete r.money.tower; return r;
}
function mend(S) { // a damaged save: staff that can't be, and lines that are missing
  S.L = whole(S.L, 5, N.maxLong); S.w = whole(S.w, 4, N.maxWide); S.lanes = whole(S.lanes, 1, N.maxLanes, N.start.lanes); S.cleaners = whole(S.cleaners, 0, N.maxCleaners, 0); S.bags = whole(S.bags, 0, 1e9); S.ups = upsOf(S.ups); if (!S.pend || typeof S.pend !== 'object') S.pend = { long: 0, wide: 0, fast: false, scanner: false }; S.pend.long = whole(S.pend.long, 0, N.maxLong - S.L); S.pend.wide = whole(S.pend.wide, 0, N.maxWide - S.w);
  for (const k of ['main', 'fastRope', 'litter']) if (!Array.isArray(S[k])) S[k] = []; S.pieces = S.pieces.filter((p) => KINDS[p?.k]); for (const p of S.pieces) { if (lined(p.k) && !Array.isArray(p.rope)) p.rope = []; if (p.k === 'lounge') p.fee = whole(p.fee, 0, N.lounge.fee[1], N.lounge.fee[0]); mendBooks(p); }
  adMend(S); S.history = (Array.isArray(S.history) ? S.history : []).map(mendDay); if (S.phase === 'report' && !S.history.length) S.history.push(mendDay(null, S.day - 1)); return S;
}
// Upgrades as a save has them. None in saves from before there were any; and a damaged one must not take the rest of the game with it.
// Every upgrade in `UPGRADES` has its own check here: it gets what was saved, and gives back something that works. A new upgrade adds a line. One without a check, or that this version does not know, is left out.
const MEND = {
  tickets: (h) => ({ days: whole(h.days, 0, 1e6), desks: whole(h.desks, 1, N.desk.most), machines: whole(h.machines, 0, N.kiosk.most), drops: whole(h.drops, 0, N.drop.most), lines: Object.fromEntries(Object.keys(COUNTERS).map((k) => [k, Array.isArray(h.lines?.[k]) ? h.lines[k] : []])), ...(h.shut ? { shut: true } : {}) }),
  baggage: (h) => tidy(h),
  tower: mendTower,
  parking: (h) => cleanOutside({ parking: h }).parking, shuttle: (h) => cleanOutside({ shuttle: h }).shuttle,
};
export const mended = Object.keys(MEND);
const upsOf = (ups) => Object.fromEntries(Object.keys(ups || {}).filter((k) => mended.includes(k) && ups[k] && typeof ups[k] === 'object').map((k) => [k, MEND[k](ups[k])]));
export function unpack(save) {
  const o = { ...modern(save)[0] }; if (!o.base || o.base.v !== 3 || !CHALLENGES[o.base.ch] || !Number.isInteger(o.base.L) || !Number.isInteger(o.base.w) || !Array.isArray(o.base.pieces) || !Array.isArray(o.acts)) return null; o.base = mend(copy(o.base)); if (check(o.base) && !settle(o.base)) return null;
  if (o.hall !== 2 && (o.base.ups.tickets || o.base.pend.tickets || o.acts.some((a) => a.a === 'upgrade' && a.k === 'tickets'))) o.base.oldHall = true; // from before the ticket hall got quicker: this one day keeps the old speed, so it goes on as it was
  const run = (acts, end) => { const G = open(copy(o.base)); G.story = recall(o.story, G.S); for (const a of acts) { while (G.day && G.day.tick < a.t) step(G); act(G, a); } while (G.day && G.day.tick < end) step(G); return G; };
  try { return run(o.acts, Math.min(o.tick, 4000)); } catch { try { return run([], 0); } catch { return null; } }
}
export function outlookOut(S) { // tomorrow out front. About as much work as a day: call it once an evening and after a change, and keep the answer
  if (!outsideOn(S)) return { level: 0, text: '', fix: '' }; const s = copy({ ...S, history: S.history.slice(-3) }); if (S.phase !== 'plan') { s.day++; instant(s); } s.phase = 'day'; s.adsToday = S.ads; const d = makeDay(s); return outlookOutside(s, d.out.who.map((p, i) => ({ at: p.at, dep: d.out.people[i].dep }))); // the times in the game's own list: people for the shuttle have moved theirs already
}
export { drawTo, linesOf, isFloor, DT };
