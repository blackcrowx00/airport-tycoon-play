// The card of the control tower: the next planes, to tap into order, the rule for all the others, and what the evening says. The rules of the sky are in tower.js.
// main.js lends its helpers in `u`: el, btn, row, card, money, play, S(), d(), act(a) (true when it worked), no(why), gateNo(x), now(), clock() (Pause and the speed), again(), explain().
import { N, UPGRADES, CHALLENGES } from './numbers.js';
import { tower, board, better, saves, helps, ahead, tally, lateBy, RULES, AWAY, AIR, GATE, READY } from './tower.js';
import { skyAhead } from './game.js';
const R = N.tower, NAME = { come: 'As they come', leave: 'Leaving first', full: 'Fullest first' }, SAYS = {
  come: 'Whoever waits longest goes. Everyone waits a little.', leave: 'Leaving goes before landing. Fewer are late, but those are very late.', full: 'Full planes go first. Small planes can wait long.',
};
const LATE = (n) => `${n} s late`, PLANE = 'M2 13l3 1 4-1 5 6h2l-3-7 6-2q2-1 2-2-1-1-3-1l-6 1-7-4H3l4 5-4 1-1-1H0z', PERSON = 'M5 0a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 5 0zM2 6h6q2 0 2 2v5H8.4v6H1.6v-6H0V8q0-2 2-2z';
export function mountTower(u) {
  const { el, btn } = u; let slots = [], day = null, chips = [], buttons = [], at = -9, rulesAt = -9, asked = '', seen = null;
  const draw = (d, box, cls) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', box); s.setAttribute('class', cls); p.setAttribute('d', d); s.append(p); return s; };
  // Each plane has one place on the card until it has landed or left, and for a moment after that. So nothing moves away under a finger.
  function seat(d) {
    if (day !== d) { day = d; slots = Array(R.board).fill(null); } const list = board(d.flights, d.air, d.t), now = u.now();
    slots = slots.map((s) => { if (!s) return null; const q = list.find((o) => o.f.i === s.i && o.lands === s.lands); if (q) return { ...s, q, done: null, ...mark(d, q) }; if (s.done) return now < s.until ? s : null; const f = d.flights[s.i]; if (d.t - (s.lands ? f.land : f.off) > 6) return null; const n = Math.round(lateBy(f)); return { ...s, done: s.lands ? 'Landed' : n > R.grace ? `Left ${LATE(n)}` : 'Left on time', end: s.lands ? '' : n > R.grace ? LATE(n) : 'On time', bad: !s.lands && n > R.grace, until: now + 1.3 }; });
    for (const q of list) { if (slots.some((s) => s && s.i === q.f.i && s.lands === q.lands)) continue; let i = slots.indexOf(null); if (i < 0) { const old = slots.filter((s) => s.done && s.until - now < 0.8).sort((a, b) => a.until - b.until)[0]; if (!old) break; i = slots.indexOf(old); } slots[i] = { i: q.f.i, lands: q.lands, q, ...mark(d, q) }; }
  }
  const mark = (d, q) => ({ help: saves(d.flights, d.air, d.t, q), next: helps(d.flights, d.air, d.t, q) }); // help: a tap puts this plane on time. next: a tap on this one puts the next plane at its gate on time
  const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  function paint() {
    slots.forEach((s, i) => {
      const c = chips[i]; if (!c) return; const [no, place, what, people, when] = c.parts, q = s?.q, cls = !s ? 'chip none' : s.done ? `chip done${s.bad ? ' late' : ''}` : `chip ${s.help || s.next ? 'late' : q.late ? 'sorry' : 'ok'}${q.sent ? ' sent' : ''} ${s.lands ? 'down' : 'up'}`; if (c.className !== cls) c.className = cls; c.disabled = !s || !!s.done;
      put(no, s ? `Gate ${u.gateNo(q.f.g)}` : ''); put(place, s && !s.done ? (s.help || s.next ? '!' : String(q.place)) : ''); put(what, !s ? '' : s.done ? (s.lands ? 'Landed' : 'Left') : s.lands ? 'Lands' : 'Leaves'); put(people, s ? String(q.f.n) : ''); put(when, !s ? '' : s.done ? s.end : q.late ? LATE(q.late) : s.next ? 'Next is late' : 'On time');
      const say = !s ? 'No plane' : s.done ? `Gate ${u.gateNo(q.f.g)}: ${s.done}` : `Gate ${u.gateNo(q.f.g)}, ${s.lands ? 'wants to land' : 'wants to leave'}, ${q.f.n} people, ${q.late ? `it will leave ${LATE(q.late)}${s.help ? '. Tap it and it is on time' : ''}` : s.next ? 'on time, but the next plane at this gate is late. Tap this one and both are on time' : 'on time'}, number ${q.place}${q.sent ? ', sent by you' : ''}`; if (c.getAttribute('aria-label') !== say) c.setAttribute('aria-label', say); if (c.getAttribute('aria-pressed') !== String(!!q?.sent)) c.setAttribute('aria-pressed', !!q?.sent);
    });
  }
  function counts(d) { // how many are late today under each rule, if nobody does anything more
    const S = u.S(), all = d ? Object.fromEntries(Object.keys(RULES).map((rule) => [rule, tally(ahead(d.flights, d.air, d.t, { rule }))])) : skyAhead(S); for (const b of buttons) { b.setAttribute('aria-pressed', tower(S).rule === b.rule); put(b.lastChild, `${all[b.rule].late} late`); } return all;
  }
  const rules = () => { const r = el('div', 'rules'); buttons = Object.keys(NAME).map((rule) => { const b = btn('', '', () => { if (!u.act({ a: 'rule', rule })) return; u.play.good(); if (u.d()?.air) { update(true); } else u.again(); }, `rule-${rule}`); b.rule = rule; b.append(el('span', '', NAME[rule]), el('small', '', '')); r.append(b); return b; }); return r; };
  function card() {
    const S = u.S(), h = tower(S), d = u.d(), more = [btn(h.shut ? 'Open again' : 'Close tower', '', () => { if (u.act({ a: 'towershut' })) { u.play.good(); u.again(); } }, 'towershut'), btn('What is it?', '', () => u.explain(), 'towerhelp')]; chips = []; buttons = [];
    if (d?.air) {
      const c = u.card('Tower'), b = el('div'); b.id = 'board'; c.querySelector('#close').before(...u.clock()); c.classList.add('sky');
      for (let i = 0; i < R.board; i++) { const k = btn('', 'chip none', () => tap(i), `chip${i}`), parts = [el('span', 'no'), el('b'), el('small'), el('small', 'people'), el('span', 'when')]; k.append(draw(PLANE, '0 2 24 18', 'way'), ...parts.slice(0, 3), draw(PERSON, '0 0 10 19', 'one'), ...parts.slice(3)); k.parts = parts; chips.push(k); b.append(k); }
      c.append(b, tower(S).fixed ? el('p', 'load', `Planes you don't send follow “${NAME[tower(S).rule]}”.`) : rules()); update(true); return c;
    }
    if (d) return u.card('Control tower', el('p', 'load', h.shut ? 'Closed today. It stays closed until you open it again.' : 'It opens in the morning.'), u.row(...more));
    if (h.shut) return u.card('Control tower', el('p', 'load mid', `Closed. Planes are sent from far away: never late, but no fees either. It costs nothing.${h.fixed ? ' While it is closed you can\'t save any planes for your goal.' : ''}`), u.row(...more));
    const c = u.card('Control tower'), r = h.fixed ? null : rules(), q = counts(null)[h.rule]; c.append(el('p', `load${q.late > q.planes / 3 ? ' mid' : ''}`, `Next day: ${q.late} of ${q.planes} planes late if you send none yourself.${h.fixed ? ' Each one fewer counts as saved.' : ''}`), ...(r ? [r] : []), el('small', '', h.fixed ? `All the others follow “${NAME[h.rule]}”. ${SAYS[h.rule]} When this level is over and you play on, you pick the rule.` : SAYS[h.rule]), el('small', '', `${u.money(R.fee)} for each plane on time. The tower costs ${u.money(UPGRADES.tower.day)} a day.${q.planes * R.fee < UPGRADES.tower.day ? ` With ${q.planes} planes it can't earn that back. More gates can.` : ''}`), u.row(...more)); return c;
  }
  function tap(i) { const s = slots[i]; if (!s || s.done || !u.d()?.air) return; const was = s.q.sent; if (!u.act({ a: 'steer', f: s.i })) return; if (was) u.play.rub(); else u.play.tile(3 + i); u.tapped(); update(true); }
  function update(now = false) { // called with every picture while the card is open. True when it did something
    const d = u.d(); if (!d?.air || !chips.length) return false; if (!now && u.now() - at < 0.1) return false; at = u.now(); seat(d); paint(); if (now || at - rulesAt > 1) { rulesAt = at; counts(d); } return true;
  }
  // Would another order help right now? Looked at twice a second, whatever is on the screen. Yellow, or red when it is about a whole plane full of people.
  function trouble() {
    const d = u.d(); if (!d?.air) return null; const key = `${d.tick} ${d.air.first} ${d.air.rule}`; if (key === asked) return seen; asked = key; const q = better(d.flights, d.air, d.t); if (!q) return (seen = null); const late = board(d.flights, d.air, d.t).slice(0, R.board).filter((o) => o.late).sort((a, b) => b.late * b.f.n - a.late * a.f.n)[0];
    return (seen = { level: q.gain > R.red ? 2 : 1, g: late.f.g, text: `Gate ${u.gateNo(late.f.g)}: plane will be ${LATE(late.late)}` });
  }
  function evening(r, over) {
    const S = u.S(), h = tower(S); if (S.pend.tower) return el('p', 'load', 'Your control tower opens in the morning.'); if (!h) return null; const q = r.tower, did = !q ? 'The control tower was closed.' : `Control tower: ${q.planes - q.late} of ${q.planes} planes left on time.${q.late ? ` ${q.people} people were on the late ${q.late === 1 ? 'one' : 'ones'}.` : ''}${q.taps ? ` You sent ${q.taps} ${q.taps === 1 ? 'plane' : 'planes'} yourself. Left alone, ${q.plain < q.late ? 'only ' : ''}${q.plain} would have been late.` : ''}${CHALLENGES[S.ch].goal.saved && !(S.endDay < r.day) ? ` Saved for your goal: ${q.saved}.` : ''}`;
    if (over || h.shut) return el('p', 'load', did); const f = skyAhead(S)[h.rule]; return el('p', `load${f.late > f.planes / 3 ? ' mid' : ''}`, `${did} Tomorrow with “${NAME[h.rule]}”: ${f.late} late.`);
  }
  return { card, update, trouble, evening };
}
// What a gate's card says about its plane, on a day with a tower.
export function skyText(f, t) {
  const late = Math.round(f.dep - f.due) > R.grace ? ` It will be at least ${LATE(Math.round(f.dep - f.due))}.` : ''; if (f.sky === AWAY) return 'The next plane is on its way.'; if (f.sky === AIR) return `Its plane is in the air and waits to land.${late}`; if (f.sky === GATE) return `Plane is ready to leave in ${Math.max(0, Math.round(f.dep - t))} s.${late}`; return f.sky === READY ? 'Plane waits for the runway.' : '';
}
