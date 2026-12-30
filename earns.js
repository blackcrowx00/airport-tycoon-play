// What each place earns: one gate, café, shop, bathroom or lounge, and anything new that has `at` and `earns` in numbers.js. Today so far, or the day that was. No DOM.
// It only reads the day, so nothing about a day depends on it. The day's log counts by key, and a key says where a place stands. So a place built or moved during the day
// keeps `plus`: what to add to the count under its key, because that spot may have been somebody else's before. In the evening `did` is written on the place itself, and moves with it.
import { N } from './numbers.js';
import { keyOf } from './world.js';

const serves = (p) => p.k === 'gate' || !!N[p.k]?.at;
const raw = (log, p) => { const k = keyOf(p); return [log.served[k] || 0, log.quit[k] || 0, log.lounge?.by?.[k] || 0, log.lounge?.paid?.[k] || 0]; }; // people served, who gave up on the line, and for a lounge: guests let in, and what they paid
const total = (log, p) => raw(log, p).map((n, i) => n + (p.plus?.[i] || 0));
const since = (log, p, had) => { if (!serves(p)) return; const plus = raw(log, p).map((n, i) => had[i] - n); if (plus.some(Boolean)) p.plus = plus; else delete p.plus; };
export const startCount = (G, p) => { if (G.day) since(G.day.log, p, [0, 0, 0, 0]); }; // built during the day
export const moveCount = (G, p, put) => { const had = G.day && total(G.day.log, p); put(); if (had) since(G.day.log, p, had); }; // moved during the day

// People, money taken in, what it costs, and who was lost: gave up on the line, or at a gate, missed their plane. Null for what has nothing to count today.
export function today(d, p) {
  if (!serves(p)) return null; const cost = N.day[p.k] || 0; if (p.k === 'gate') { if (!d.flights.some((f) => f.g === p.x)) return null; let off = 0; for (const q of d.people) if (q.g === p.x && q.why) off++; const n = d.log.served[keyOf(p)] || 0; return { n, money: n * N.fare, cost, off }; }
  const [n, off, guests, paid] = total(d.log, p); return p.k === 'lounge' ? { n: guests, money: paid, cost: cost + guests * N.lounge.serve, off } : { n, money: n * (d.meal?.[p.k] ?? N[p.k].earns ?? 0), cost, off };
}
export function closeBooks(S, d) { for (const p of S.pieces) { const q = today(d, p); if (q) p.did = q; else delete p.did; delete p.plus; } } // in the evening
export function mendBooks(p) { delete p.plus; const q = p.did; if (q !== undefined && !(serves(p) && q && ['n', 'money', 'cost', 'off'].every((k) => Number.isInteger(q[k]) && q[k] >= 0))) delete p.did; } // a damaged save, or a day without this. Then the card says less

// In words, short enough for a phone held sideways. `live`: the day is still going, so a place that has not earned its cost yet is no loss yet.
const cash = (n) => `$${Math.abs(n).toLocaleString('en-US')}`, WHO = { gate: ['flew', 'flew'], bath: ['visit', 'visits'], lounge: ['guest', 'guests'] };
export function earnSays(p, q, live) { // { head: people, cells: [[name, amount, bad]], note: who was lost, lost }. A bathroom takes no money, so it has no cells
  const left = q.money - q.cost, [one, many] = WHO[p.k] || ['served', 'served'], head = `${live ? 'Today' : 'Yesterday'}: ${q.n.toLocaleString('en-US')} ${q.n === 1 ? one : many}`; if (p.k !== 'gate' && p.k !== 'lounge' && !N[p.k].earns) return { head, cells: [], note: '', lost: '' };
  return { head, cells: [[p.k === 'gate' ? 'Fares' : 'Earned', cash(q.money)], ['Its cost', cash(q.cost)], left < 0 ? [live ? 'To earn' : 'Lost', cash(left), !live] : ['Left', cash(left)]],
    note: p.k === 'gate' ? (q.off ? `${q.off} missed their plane` : 'Nobody missed a plane') : q.off ? `${q.off} gave up: long line` : 'Nobody gave up in line', lost: left < 0 && !live ? 'It lost money yesterday.' : '' };
}
// On the card of a place. `el`: the page's own maker of elements. `d`: the day that is going on, or null: then yesterday.
export const earnOf = (p, d) => { const q = d ? today(d, p) : p.did; return q ? earnSays(p, q, !!d) : null; };
export function earnHead(el, card, f) { if (!f) return card; const top = card.querySelector('.top'), box = el('div'); box.append(top.firstChild, el('small', '', f.head)); top.prepend(box); return card; } // the people, in the free space under the title
export function earnBox(el, f) { // the money
  if (!f?.cells.length) return null; const box = el('div', 'earn'); for (const [name, amount, bad] of f.cells) { const c = el('div'); c.append(el('small', '', name), el('p', bad ? 'lost' : '', amount)); box.append(c); }
  if (f.lost) box.append(el('p', 'all lost', f.lost)); box.append(el('p', 'all', f.note)); return box;
}
