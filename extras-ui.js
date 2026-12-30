// Buttons and cards for the things in docs/EXTRAS.md: the second page of the Build tray ("On the floor") and the list of ads. main.js lends its helpers in `u`: el, btn, row, card, ld, money, thumb, S(), live(), act(a) (true when it worked), buy(k), show(sel), again(), gates() ([x, number] of every open gate) and copes(S) (0 to 2: how security does the next day).
import { N } from './numbers.js';
import { KINDS } from './world.js';
import { adLeft, adOn } from './extras.js';

export const FLOOR = ['seats', 'cart', 'plant', 'flowers', 'statue']; // the second page of the tray
const days = (n) => (n === 1 ? '1 day' : `${n} days`), DAY = 'One big day';
const nameOf = (S) => (S.ads ? DAY : S.ad ? N.campaigns[S.ad.k].name : '');
export function adsNow(S, gateNo) { // what is running and how long it still has, or ''
  if (!S.ad && !S.ads) return ''; const g = S.ad?.k === 'gate' ? ` (gate ${gateNo(S.ad.g) || 'gone'})` : '', n = adLeft(S), next = S.ads || !adOn(S) || S.phase === 'report'; return `${nameOf(S)}${g}: ${next && S.phase !== 'plan' ? `the next ${days(n)}` : `${days(n)} to go`}.`;
}
export const onFloorButton = (u) => { // on the first page of the tray, or in the title row above it
  const b = u.btn('', 'floorpage', () => u.show('tray', { floor: true })), c = u.el('canvas'); b.dataset.k = 'floor'; b.setAttribute('aria-label', 'More, on the floor'); u.thumb(c, 'cart'); b.append(c, u.el('span', '', 'Floor'), u.el('span', 'more', 'More')); return b;
};
export function floorCard(u) {
  const S = u.S(), t = u.el('div', 'onfloor'); t.id = 'tray'; for (const k of FLOOR) {
    const p = N.price[k], b = u.btn('', '', () => u.buy(k)), c = u.el('canvas'); b.dataset.k = k; u.thumb(c, k); b.append(c, u.el('span', '', { cart: 'Cart', flowers: 'Flowers' }[k] || KINDS[k].name), u.el('span', '', `${u.money(p)}${S.money < p ? ' ✕' : ''}`)); if (S.money < p) b.classList.add('dear'); t.append(b);
  }
  const back = u.btn('Back', '', () => u.show('tray'), 'floorback'); t.append(back); return u.card(`On the floor. ${u.money(S.money)}`, t, u.el('small', '', 'These stand where people walk. A wide hall has room for them.'));
}
export const adsRow = (u) => u.ld('More ads', adsNow(u.S(), u.gateNo) || 'Posters, one gate, free drinks', u.btn(u.S().ad ? 'See' : 'Choose', '', () => u.show('manage', { ads: true }), 'adlist'));
let picked = 0; // which gate the ads for one gate are for
export function adsCard(u) {
  const S = u.S(), on = adsNow(S, u.gateNo), gates = u.gates(), C = N.campaigns, i = Math.max(0, Math.min(gates.length - 1, picked)), from = S.day + (S.phase === 'plan' ? 0 : 1), when = u.live() ? 'it starts tomorrow' : 'it starts today';
  const start = (k, a, price, tip) => { const b = u.btn(u.money(price), '', () => { if (u.act({ a: 'ads', ...a })) { u.said(`${k === 'day' ? DAY : C[k].name}, ${k === 'day' ? 'for one day' : when}`); u.again(); } }, `ad-${k}`); b.disabled = !!on || S.money < price; b.setAttribute('aria-label', `${k === 'day' ? DAY : C[k].name}, ${u.money(price)}`); return b; };
  const copes = (more) => (on ? '' : ['', ' Security gets close to its limit.', ' Security can\'t keep up.'][u.copes({ ...S, ...more })]), run = (k, g) => ({ ad: { k, from, until: from + C[k].days - 1, ...(g ? { g } : {}) } });
  const pick = (n, id, label) => { const b = u.btn(n < 0 ? '−' : '+', '', () => { picked = i + n; u.again(); }, id); b.disabled = !gates[i + n]; b.setAttribute('aria-label', label); return b; }, gate = gates[i];
  const c = u.card(`Ads. You have ${u.money(S.money)}`, u.el('p', 'load', on ? `${on} It can't be stopped.` : 'One at a time. You pay when it starts.'),
    u.ld(DAY, `Much fuller planes for one day.${copes({ ads: true })}`, start('day', {}, N.price.ads)),
    u.ld(C.posters.name, `A bit fuller for ${days(C.posters.days)}.${copes(run('posters'))}`, start('posters', { ad: 'posters' }, C.posters.price)),
    gate && u.ld(`Ads for gate ${gate[1]}`, `Its planes almost full for ${days(C.gate.days)}.${copes(run('gate', gate[0]))}`, start('gate', { ad: 'gate', g: gate[0] }, C.gate.price)), gate && gates.length > 1 && u.ld('Which gate?', '', pick(-1, 'adgateLess', 'The gate before'), u.el('b', '', gate[1]), pick(1, 'adgateMore', 'The next gate')),
    u.ld(C.free.name, `${days(C.free.days)[0].toUpperCase()}${days(C.free.days).slice(1)}. Nobody extra, but happier people. Cafés earn less.`, start('free', { ad: 'free' }, C.free.price)), u.row(u.btn('Back', '', () => u.show('manage'), 'adback')));
  c.classList.add('scroll'); return c;
}
export function adsReport(u, r) { // one line in the evening, or null
  const S = u.S(); if (!r.ad && !S.ad) return null; const left = S.ad ? adLeft(S) : 0; return u.el('p', 'load', `${N.campaigns[r.ad || S.ad.k].name}: ${left ? `${days(left)} to go` : 'that was the last day'}.${r.ad === 'free' ? ' No plane was fuller for it.' : ''}`);
}
