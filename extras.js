// Old things that stay, the coffee cart, ads and decorations: what they do. No drawing, no clock, no dice. The rules are in docs/EXTRAS.md, the numbers in `N` (campaigns, pretty, cart).
import { N } from './numbers.js';
import { KINDS, HX, X, onFloor, stays, cartEnds, keyOf } from './world.js';

// ---------- things people like to look at ----------
const LIKES = Object.keys(N.pretty.likes); // each kind has its place in `p.liked`, so it counts once for each person
export const prettyIn = (S) => S.pieces.filter((p) => N.pretty.likes[p.k]).map((p) => ({ k: p.k, bit: 1 << LIKES.indexOf(p.k), x0: p.x - N.pretty.near, x1: p.x + KINDS[p.k].size + N.pretty.near }));
export function notice(list, p, x) { // someone walks by, at column x. Returns the kind they had not seen yet, or null
  let first = null; for (const q of list) if (x >= q.x0 && x < q.x1 && !(p.liked & q.bit)) { p.liked |= q.bit; p.nice = 1 - (1 - (p.nice || 0)) * (1 - N.pretty.likes[q.k]); first = q.k; } return first;
}
export const niceOf = (p) => Math.min(N.pretty.most, p.nice || 0); // against 1 for a big window

export function inTheWay(S, d) { // in the evening: the cart or decoration with the most crowding around it, if it is a good share (`blame`) of all the crowding, else null
  let best = null, most = 0, all = 0; const by = {}; for (let t = 0; t < d.jamAt.length; t++) if (d.jamAt[t]) { by[X(t)] = (by[X(t)] || 0) + d.jamAt[t]; all += d.jamAt[t]; }
  for (const p of S.pieces) if (onFloor(p) && p.k !== 'seats' && !stays(p)) { let n = 0; for (let x = Math.max(HX, p.x - N.pretty.near); x < p.x + KINDS[p.k].size + N.pretty.near; x++) n += by[x] || 0; if (n > most) { most = n; best = p; } } return most > all * N.pretty.blame ? best : null;
}

// ---------- ads: one campaign at a time ----------
// The one-day ad is `S.ads` (bought, for the next day) and `S.adsToday`, as it always was. The others are `S.ad`: { k, from, until, g }, with days for `from` and `until`, and the gate for `g`. Without one there is no `S.ad`.
export const adOn = (S) => (S.ad && S.ad.from <= S.day && S.day <= S.ad.until ? S.ad : null); // the one that works on this day
export const adFill = (S, g) => { const a = adOn(S); return a && (a.k !== 'gate' || a.g === g) ? N.campaigns[a.k].fill || 0 : 0; }; // how much fuller the planes of gate g are
export const freeDrinks = (S) => (adOn(S)?.k === 'free' ? N.campaigns.free : null);
export const mealPays = (S, k) => Math.round(N[k].earns * (freeDrinks(S)?.pays ?? 1)); // what a café or a cart gets for one person
export const adLeft = (S) => (S.ad ? S.ad.until - Math.max(S.ad.from, S.day + (S.phase === 'report' ? 1 : 0)) + 1 : S.ads ? 1 : 0); // how many days are still to come, today counts
export function adStart(S, { k, g }, pay, live) { // null, or why not
  const c = N.campaigns[k]; if (!c || (k === 'gate' && !S.pieces.some((p) => p.k === 'gate' && p.x === g && !p.shut))) return 'gone'; if (S.ad || S.ads) return 'adrun'; if (!pay(S, c.price)) return 'money';
  const from = S.day + (live ? 1 : 0); S.ad = { k, from, until: from + c.days - 1, ...(k === 'gate' ? { g } : {}) }; return null;
}
export function adMend(S) { // from a damaged save: one that makes no sense is gone
  const a = S.ad; if (a === undefined) return; if (!a || typeof a !== 'object' || !Object.hasOwn(N.campaigns, a.k) || ![a.from, a.until].every(Number.isInteger) || a.until - a.from >= N.campaigns[a.k].days || (a.k === 'gate' && !Number.isInteger(a.g))) delete S.ad;
}

// ---------- for the drawing ----------
// Everything new that stands in the hall, in whole tiles: { k, x, y, w, h, state, key }. `state`: of a cart 'quiet', 'busy' (someone is being served) or 'full' (people stand outside its line); '' for the rest. A cart also says where its stand is (`stand`) and where people order (`front`), as [x, y].
export const extrasOf = (S, d = null) => S.pieces.filter((p) => onFloor(p) && p.k !== 'seats').map((p) => {
  const { size, deep } = KINDS[p.k], out = { k: p.k, x: p.x, y: p.y, w: size, h: deep, state: '', key: keyOf(p) }; if (p.k !== 'cart') return out;
  const r = d?.rt[out.key], [stand, front] = cartEnds(p); return { ...out, stand, front, state: !r ? 'quiet' : r.q.length > ((p.rope?.length || 0) + 1) * 2 ? 'full' : r.busy[0] ? 'busy' : 'quiet' };
});
