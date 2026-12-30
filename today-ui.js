// The card behind the top strip, with its row of words (Goal, Today, People, Days), the ribbons in the evening, and the slim strip that keeps following a passenger.
// What it shows is worked out in today.js. The page (main.js) lends the few things it needs as `host`.
import { clockText, tellNote, newestFirst, whereAll, countAll, partOf, partName, doingText, daysOf, lineOf, ribbonsOf, ribbonShelf } from './today.js';
import { ABOARD, GONE, timeLeft } from './sim.js';

const PAGES = [['goal', 'Goal'], ['today', 'Today'], ['people', 'People'], ['days', 'Days']], SIGN = { good: ['+', 'Good'], bad: ['!', 'Trouble'], news: ['i', 'News'] };
const RETURN = 45, SAID = { ok: 5, missed: 8 }, ROOM = 60, SVG = 'http://www.w3.org/2000/svg'; // seconds in which the strip leads back to the page you came from; seconds the last words of someone you follow stay; the least of the map that stays free above the strip
export function mountToday(host) {
  const $ = (id) => document.getElementById(id), { el, btn } = host, n0 = (v) => v.toLocaleString('en-US'), people = (n) => `${n0(n)} ${n === 1 ? 'person' : 'people'}`, secs = () => performance.now() / 1000;
  const tabs = el('nav'); tabs.id = 'tabs'; tabs.hidden = true; tabs.setAttribute('aria-label', 'Pages of this card'); $('panel').insertBefore(tabs, $('body')); tabs.append(...PAGES.map(([k, name]) => btn(name, '', () => show(k), `tab-${k}`)));
  let goal = [], page = 'goal', back = null; // `back`: the page someone left by tapping a line on it
  function open(want) { // the goal is on the card already. During the guide it stays the only page
    goal = [...$('body').children]; tabs.hidden = host.guiding(); if (tabs.hidden) return; const G = host.G(), b = !want && back?.G === G && back.day === G.S.day && secs() - back.at < RETURN ? back : null; back = null; show(want || b?.page || 'goal'); if (b) $('body').scrollTop = b.top;
  }
  function show(k) {
    page = k; for (const [id] of PAGES) { const b = $(`tab-${id}`); b.className = id === k ? 'here' : ''; if (id === k) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    $('body').replaceChildren(...{ goal: () => goal, today, people: crowd, days }[k]().filter(Boolean)); $('body').scrollTop = 0;
  }
  const leave = (q) => { const G = host.G(); back = { G, day: G.S.day, page, top: $('body').scrollTop, at: secs() }; host.go(q); };

  // ---------- Today ----------
  function today() {
    const { S, day: d, story: st } = host.G(), r = S.history.at(-1), live = !!d, out = [el('h2', '', live ? 'Today so far' : r ? `Day ${r.day}` : 'Today')];
    out.push(el('p', '', live ? `${clockText(d.t)} since the doors opened. ${n0(d.log.flown)} flew, ${n0(d.log.missed)} missed their plane.` : r ? `This day is over. ${n0(r.flown)} flew, ${n0(r.missed)} missed their plane.` : 'The list starts when the doors open.')); if (!live && !r) return out;
    if (!st || (!live && st.day !== r.day)) return [...out, el('p', 'load', 'There is no list for this day. The next day will have one.')]; const list = newestFirst(st, S); if (!list.length) return [...out, el('p', 'load', 'Nothing special so far.')];
    out.push(el('small', '', 'The newest is on top. Tap a line with an arrow to go there.')); for (const q of list) out.push(noteRow(q)); return out;
  }
  function noteRow(q) {
    const { tone, when, place, text } = tellNote(q, host.cause), [sign, word] = SIGN[tone], can = q.x !== undefined, b = can ? btn('', `why note ${tone}`, () => leave({ ...q, text: text.replace(/\.$/, '') })) : el('div', `why note ${tone}`), a = el('span'); a.append(el('small', '', [when, word, place].filter(Boolean).join(', ')), el('span', '', text)); b.append(el('b', '', sign), a, el('i', '', can ? '›' : '')); return b;
  }

  // ---------- People ----------
  function rows(who) { // under a few headings, the longest first
    const out = [], most = Math.max(...who.map((q) => q.n)); let part = ''; for (const q of who) {
      if (partOf(q) !== part) { part = partOf(q); out.push(el('h3', '', partName(part))); } const text = doingText(q), b = btn('', 'who', () => leave({ ...q, text })), a = el('span', '', text), bar = el('i'); bar.style.setProperty('--v', `${q.n / most * 100}%`);
      if (q.over) a.append(el('small', '', `${n0(q.over)} of them ${q.over === 1 ? 'does' : 'do'} not fit in the line`)); b.append(a, el('b', '', n0(q.n)), bar); out.push(b);
    } return out;
  }
  function crowd() {
    const { S, day: d, story: st } = host.G(), r = S.history.at(-1), out = [el('h2', '', 'Where is everybody?')];
    if (d) { const c = countAll(S, d), who = whereAll(S, d); return [...out, el('p', '', `${people(c.inside)} inside now. ${n0(c.flown)} flew, ${n0(c.missed)} missed their plane, ${n0(c.coming + c.out)} still to come.`), ...(who.length ? [el('small', '', 'Tap a line to go there.'), ...rows(who)] : [el('p', 'load', 'Nobody is here yet.')])]; }
    out.push(el('p', '', 'The doors are closed, so nobody is here.')); if (!r) return out; if (st?.day !== r.day || !st.who.length) return [...out, r.most ? el('p', 'load', `At the fullest moment of day ${r.day}, ${people(r.most)} were inside.`) : null];
    return [...out, el('p', 'load', `The fullest moment of day ${r.day} was at ${clockText(st.at)}, with ${people(st.most)} inside. This is where they were.`), ...rows(st.who)];
  }

  // ---------- Days ----------
  function graph(g, h) {
    const W = 300, H = 78, l = lineOf(g, W, H), box = el('div', 'graph'), top = el('div', 'gtop'), s = document.createElementNS(SVG, 'svg'), put = (cls, d) => { const p = document.createElementNS(SVG, 'path'); p.setAttribute('class', cls); p.setAttribute('d', d); p.setAttribute('vector-effect', 'non-scaling-stroke'); s.append(p); };
    s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${g.title}: ${g.last}`); top.append(el('h3', '', g.title), el('span', '', g.last));
    if (l.zero !== null) put('zero', `M0 ${l.zero}H${W}`); if (l.goal !== null) put('goal', `M0 ${l.goal}H${W}`); if (l.points.length > 1) put('days', `M${l.points.map((p) => p.join(' ')).join('L')}`); if (l.points.length < 17) put('dots', l.points.map(([x, y]) => `M${x} ${y}h.01`).join('')); const [x, y] = l.points.at(-1); put('last', `M${x} ${y}h.01`);
    const foot = el('div', 'gfoot'); foot.append(...(h.length > 1 ? [el('small', '', `Day ${h[0].day}`), el('small', '', `Day ${h.at(-1).day}`)] : [el('small', 'mid', `Day ${h[0].day}`)])); const words = [g.aim && `Dashed line: your goal, ${g.aim}.`, g.zero && 'Thin line: no profit and no loss.', g.more].filter(Boolean).join(' '); box.append(top, s, foot, ...(words ? [el('small', '', words)] : [])); return box;
  }
  const rosette = (got) => { const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 24 30'); s.setAttribute('class', got ? 'rosette' : 'rosette none'); s.setAttribute('aria-hidden', 'true'); for (const d of ['M7 16 4 28l8-4 8 4-3-12z', 'M12 2a9 9 0 1 0 .01 0z', 'M12 7.2a3.8 3.8 0 1 0 .01 0z']) { const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); s.append(p); } return s; };
  const ribbon = (got, name, text, count = '') => { const b = el('div', 'ribbon'), a = el('span'); a.append(el('span', '', name), el('small', '', text)); b.append(rosette(got), a, el('b', '', count)); return b; };
  function days() {
    const { S } = host.G(), h = S.history, out = [el('h2', '', h.length > 1 ? `Your ${h.length} days so far` : 'Your days so far')]; if (!h.length) out.push(el('p', '', 'Your first evening draws the first dot.')); else out.push(...daysOf(S).map((g) => graph(g, h)));
    const shelf = ribbonShelf(h), n = shelf.reduce((a, b) => a + b.n, 0); out.push(el('h3', '', 'Ribbons'), el('p', '', n ? `You have ${n0(n)}. They are for days done well, and change nothing else.` : 'None yet. They are for days done well: money made, few people late, and Comfort of 5 or more.'));
    for (const b of shelf.sort((p, q) => (q.n > 0) - (p.n > 0))) out.push(ribbon(b.n > 0, b.name, b.for, b.n > 1 ? `${b.n} times` : b.n ? 'Once' : 'Not yet')); return out;
  }

  // ---------- in the evening report ----------
  const button = () => { const { S, story: st } = host.G(); return !host.guiding() && st?.day === S.day ? btn('All that happened today', 'soft', () => host.open('today'), 'alltoday') : null; };
  const earned = () => (host.guiding() ? [] : ribbonsOf(host.G().S.history).at(-1) || []).map((g) => ribbon(true, `Ribbon: ${g.name}`, g.text));

  // ---------- following someone ----------
  const bar = el('div'), to = btn('', '', () => host.toPerson(who), 'followgo'), top = el('span'), name = el('span'), time = el('span'), does = el('small'), end = btn('Close', '', stop, 'followend'); bar.id = 'follow'; bar.hidden = true; top.append(name, time); to.append(top, does); end.setAttribute('aria-label', 'Stop following'); bar.append(to, end); let who = null, G0 = null, d0 = null, till = 0, timer = 0;
  const follows = (p) => !!p && who === p, words = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  function start(p) { who = p; G0 = host.G(); d0 = G0.day; till = 0; clearInterval(timer); timer = setInterval(follow, 400); host.idle(); }
  function stop() { who = null; clearInterval(timer); follow(); }
  // The button on a passenger's card.
  const keep = (p) => (host.guiding() || !host.G().day || p.st >= ABOARD ? null : host.row(follows(p) ? btn('Stop following', '', () => { stop(); host.refresh(); }, 'keepfollow') : btn('Keep following', 'go', () => start(p), 'keepfollow')));
  function follow() { // what the strip says, and whether there is room for it. Called with every refresh, and a few times a second while someone is followed
    if (who && (host.G() !== G0 || G0.day !== d0)) { who = null; clearInterval(timer); } const p = who; if (p && p.st >= ABOARD) { const t = secs(); till ||= t + (p.st === GONE ? SAID.missed : SAID.ok); if (t > till) return stop(); }
    const on = !!p && host.shows(p); if (on) {
      const low = host.lowShown(), at = $(low ? 'lowui' : 'ui'); if (bar.parentNode !== at) at.insertBefore(bar, $(low ? 'lowstrip' : 'strip')); const left = Math.max(0, Math.round(timeLeft(d0, p)));
      words(time, `. ${left} s left`); words(name, p.st === ABOARD ? `${host.nameOf(p)} is on the plane!` : p.st === GONE ? `${host.nameOf(p)} missed the plane` : `${host.nameOf(p)}, to gate ${host.gateNo(p.g)}`); words(does, p.st === ABOARD ? 'Have a good flight' : p.st === GONE ? host.doing(p).replace(/^Missed the plane\. /, '') : `${left} s left. ${host.doing(p)}`); bar.className = p.st === GONE ? 'bad' : p.st === ABOARD ? 'good' : 'on';
    }
    const was = bar.hidden, make = (yes) => { bar.hidden = !yes; document.body.classList.toggle('following', yes); }; make(on); if (on && !fits()) { bar.classList.add('slim'); if (!fits()) make(false); } if (was !== bar.hidden) host.moved(); // `slim`: the name and the time on one line
  }
  function fits() { // it gives way to a message, the guide or a card when the map would get too small
    const box = bar.parentNode, up = innerHeight > innerWidth, safe = host.safe(), head = $('strip'), low = host.lowShown(), top = Math.min(...[...box.children].filter((e) => e.offsetHeight && getComputedStyle(e).position !== 'fixed').map((e) => e.getBoundingClientRect().top)), from = up ? safe.t + 60 : !low && head.offsetHeight ? head.getBoundingClientRect().bottom : safe.t; return top - from >= (host.busy() ? 4 : ROOM);
  }
  return { open, close: () => { tabs.hidden = true; }, button, earned, keep, follow, stop, get who() { return who; }, get page() { return page; } };
}
