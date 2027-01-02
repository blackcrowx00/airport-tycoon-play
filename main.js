// The page: touch, buttons, panels and the clock. All rules live in game.js and sim.js.
import { N, CHALLENGES, SEASONS, DAY_TAKES, UPGRADES, OFFERS } from './numbers.js';
import { HX, DEEP, STRIDE, CHUTE, DY, KINDS, T, X, Y, layout, nooks, linesOf, keyOf, check, spots, drawTo, ropeOf, tix, COUNTERS, TW, LANES, lounges } from './world.js';
import { forecast, hallOn, helped, wordOf, timeLeft, waitingOut, DT, WALK, SIT, LINE, SERVED, ABOARD, GONE } from './sim.js';
import { newGame, act, step, nextMorning, goals, priceOf, running, gatesOpen, yearOf, loanOf, parts, nextCheck, coach, stuck, deep, inspect, outlook, outlookLounge, outlookOut, lineRoom, unlocked, needs, owned, inSight, WHY, causeText, counterText, hallFix } from './game.js';
import { openStore, ready, COUNTS } from './saves.js';
import { regions, wonIn, nextLevel, rentSays } from './regions.js';
import { P, toWorld, toScreen, zoomAt, fit, setUpright, axes, onTurn, down, tile, WORK, hull, ends, shown, closeUp, follow, centred } from './view.js';
import { draw, thumb, loading, unsettled, settle, renew, remake } from './render.js';
import { Pace, Lens, LEVELS } from './pace.js';
import { thought, doing, nameOf, bagOf, announcement, PIECE_TIP, CARDS, HANDOVER } from './words.js';
import { play, wake } from './sound.js';
import { startSettings, showSettings } from './settings.js';
import * as intro from './intro.js';
import { mountBaggage } from './baggage-ui.js';
import { level, bagsOn, trouble as bagTrouble, outlookBags } from './baggage.js';
import { lot, bus, outsideOn, runningOutside, warnOutside, cardOutside, drawLine, lineHolds, STOP, NEAR } from './parking.js';
import { AREAS } from './parking-view.js';
import { floorCard, onFloorButton, adsRow, adsCard, adsReport } from './extras-ui.js';
import { stays } from './world.js';
import { offlineLines } from './offline.js';
import { signUnder, floorThing } from './signs.js';
import { earnOf, earnHead, earnBox } from './earns.js';
import { canCopy, sameLine, copySays } from './gateline.js';
import { mountToday } from './today-ui.js';
import { tower, saved } from './tower.js';
import { mountTower, skyText } from './tower-ui.js';

const $ = (id) => document.getElementById(id), cv = $('c'), ctx = cv.getContext('2d', { alpha: false }), calm = matchMedia('(prefers-reduced-motion: reduce)');
const store = openStore(), data = store.load(true); startSettings(data.sound);
let G = null, slot = null, screen = 'start', mode = 'idle', sel = null, paused = false, speed = 1, acc = 0, now = 0, W = 0, H = 0, dpr = 1;
const pace = new Pace(), lens = new Lens(cv, pace); if (globalThis.GAME_LEVEL !== undefined) { pace.level = globalThis.GAME_LEVEL; pace.saw = () => false; } // GAME_LEVEL: for the checks, one level however slow the computer is
let view = { zoom: 1, camX: 0, camY: 0 }, glide = null, moved = false, floats = [], confetti = [], alerts = [], trouble = [], alertAt = 0, seenEvent = null, line = null, tool = null, ghost = null, moving = null, spotList = null, marks = [], showBox = null, warnOn = false, warnAgain = 0, saveSoon = 0, nextCall = 14, callN = 0, peek = null;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
if (store.came.length) { const names = store.came.map((ch) => CHALLENGES[ch].name), end = names.pop(); offlineLines.unshift(el('p', 'load', `${names.length ? `${names.join(', ')} and ` : ''}${end} came over from the Seaside copy, just as you left ${names.length ? 'them' : 'it'}.`)); } // a line on the start screen, until the game is opened the next time
const btn = (text, cls, fn, id) => { const b = el('button', cls, text); if (id) b.id = id; b.onclick = () => { wake(); fn(b); }; return b; };
const money = (n) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const count = (k, n = 1) => { if (slot !== 'practice') data.counts[k] += n; };
const dayN = () => G.S.day, C = () => CHALLENGES[G.S.ch], live = () => !!G?.day;
function save() { saveSoon = 0; if (store.save(data)) { save.told = save.twice = warnOn = false; warnAgain = 0; } else if (!save.told) save.told = warnOn = true; showWarn(); }
// Saving fails: said until it is tapped away, and once more a few minutes later. It goes where it can be seen: on the baggage level, in the report, or above the buttons.
function showWarn() { const w = $('warn'), on = warnOn && screen === 'game', at = below.shown ? $('lowui') : $('panel').hidden ? $('ui') : $('panel'); if (on && w.parentNode !== at) { if (at === $('ui')) $('say').after(w); else at.prepend(w); } if (w.hidden === on) { w.hidden = !on; if (G && on && !moved && !below.shown) home(); } }
$('warnok').onclick = () => { warnOn = false; if (!save.twice) { save.twice = true; warnAgain = now + 240; } showWarn(); refresh(); if (G && !moved && !below.shown) home(); };
const today = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };

// ---------- short messages: one at a time ----------
let toast = null; const told = data.tips;
function tell(text, secs = 2.6, cls = '') { toast = { text, until: now + secs, cls }; showSay(); }
const has = (k) => G.S.pieces.some((p) => p.k === k), plan = () => G.S.phase === 'plan';
// Tips for someone playing without the guide: only where the guide has nothing to say. Each goes away for good once done.
const TIPS = [
  { id: 'line', when: () => mode === 'line' && line.key === 'main', done: () => G.S.main.length >= 6, text: () => (line.S.main.length < 3 ? 'Drag from the ring to draw where people wait' : 'Good. Snake it back and forth so more people fit') },
  { id: 'lineok', when: () => mode === 'line' && line.key === 'main', done: () => told.line && mode !== 'line', text: () => 'Drag back to rub out. Tap Done when you like it' },
  { id: 'shut', when: () => plan() && mode === 'idle' && G.S.ch === 'last' && dayN() === 1 && gatesOpen(G.S) > 4 && outlook(G.S).level > 1, done: () => G.S.ch === 'last' && dayN() > 1, text: () => `${gatesOpen(G.S)} gates, ${G.S.lanes} security lanes: too many people. Tap a far gate and close it` },
  { id: 'check', when: () => plan() && mode === 'idle' && dayN() === 1 && !!C().checks, done: () => screen === 'game' && !!C().checks && (dayN() > 1 || live() || mode === 'goal'), text: () => `First, ${wish(C().checks[0])} by day ${C().checks[0].day}: ${C().airline} pays ${money(C().checks[0].pay)}. Tap the goal to see more` },
  { id: 'places', when: () => mode === 'idle' && placesOn(), done: () => told.places, text: () => `Tap ${placeList().map((p) => p[1]).join(', ').replace(/, (\w+)$/, ' or $1')} to go there. A yellow or red one needs you` },
  { id: 'steer', when: () => mode === 'card' && !!sel?.sky && !!G.day?.air, done: () => false, text: () => 'Tap a plane to send it first. Every word changes at once' },
  { id: 'bar', when: () => mode === 'idle' && long() && !$('map').hidden, done: () => told.bar, text: () => 'The bar shows the whole hall. Slide along it to look around' },
  { id: 'hall', when: () => mode === 'idle' && !outside() && hallOn(G.S) && !Object.values(tix(G.S).lines).some((r) => r.length), done: () => !!G && !!tix(G.S) && Object.values(tix(G.S).lines).some((r) => r.length), text: () => 'Tap the ticket hall to draw its lines and open more desks' },
];
// After an update moved someone's gate lines: owed to them until it has been on screen for 6 seconds, or they tapped it away.
const NEWS = { 1: 'New: lines are inside the gates now. Yours were moved in. Halls can get much longer and wider, too', 2: 'New: halls can get much longer and wider, for less money. Everything you built is still here' }; let movedFor = 0; const news1 = () => NEWS[data.moved[slot]] || NEWS[2], isNews = (t) => Object.values(NEWS).includes(t);
const owed = () => screen === 'game' && mode === 'idle' && !!data.moved[slot], paid = () => { delete data.moved[slot]; movedFor = 0; saveSoon = saveSoon || 0.1; showSay(); };
function countMoved(dt) { if (!owed() || !$('ask').hidden) return; const on = (box, words) => !$(box).hidden && isNews($(words).textContent); if ((on('say', 'say') || on('guide', 'gtext')) && (movedFor += dt) >= 6) paid(); }
function showSay() {
  if (screen !== 'game') { $('say').hidden = $('guide').hidden = true; return; } if (toast && now >= toast.until) toast = null; let text = '', cls = '';
  for (const h of TIPS) if (!told[h.id] && h.done()) { told[h.id] = 1; }
  if (guiding() && showGuide()) { $('say').hidden = true; return; } tip = null; if (offer() && !toast) return showOffer(); $('guide').hidden = true; // one voice at a time
  if (toast) { text = toast.text; cls = toast.cls; } else if (owed()) { text = news1(); cls = 'call'; } else if (outside() && mode === 'idle') { const h = TIPS.find((q) => q.id === 'places' && !told.places && q.when()), w = outNews(); if (h) text = h.text(); else if (w) [text, cls] = w; } else if (mode === 'stop') text = stop.rope.length < 3 ? 'Drag from the ring to draw where people wait for the bus' : 'Drag back to rub out. Tap Done when you like it'; else if (['idle', 'line', 'tray', 'place'].includes(mode) || (sel?.sky && live())) { const h = TIPS.find((q) => !told[q.id] && q.when()), f = plan() && mode === 'idle' ? outlook(G.S) : { level: 0 }; if (h && !(f.level > 1 && dayN() > 1)) text = h.text(); else if (f.level) { text = `Security ${f.level > 1 ? 'cannot keep up' : 'is close to its limit'}. ${f.line ? 'Draw a longer line there' : 'Tap Manage'}`; cls = f.level > 1 ? 'no' : 'mid'; } else if (!h && f.hall?.level && hallOn(G.S)) { text = `The ticket hall ${f.hall.level > 1 ? 'cannot keep up' : 'is close to its limit'}. Tap it. ${f.hall.fix}`; cls = f.hall.level > 1 ? 'no' : 'mid'; } else if (!h && mode === 'idle' && (outNews() || lowNews())) { [text, cls] = outNews() || lowNews(); } }
  if (mode === 'report' || mode === 'goal') text = ''; if ($('say').textContent !== text) $('say').textContent = text; $('say').className = cls; $('say').hidden = !text;
}

// ---------- upgrades: a note in the morning when one can be bought, once in each game, and a card or two that explain it ----------
// One at a time, in the order of OFFERS: after one was offered or bought, the next one waits for a whole day. Saves from before that rule say 1 where the day should be.
const lately = () => Object.values(data.offered[slot] || {}).some((day) => day > 1 && G.S.day - day < 2);
const offer = () => (screen === 'game' && plan() && mode === 'idle' && slot !== 'practice' && !guiding() && !owed() && $('ask').hidden && !lately() ? OFFERS.find((k) => unlocked(G.S, k) && !owned(G.S, k) && !data.offered[slot]?.[k]) : null), offered = (k) => { (data.offered[slot] ||= {})[k] = G.S.day; save(); };
const coming = () => { const all = OFFERS.filter((k) => (!owned(G.S, k) || k === 'lounge') && inSight(G.S, k)), next = all.find((k) => !unlocked(G.S, k)); return all.filter((k) => unlocked(G.S, k) || k === next); }; // what can be bought now, and the one after that. A second lounge is always possible
const titleOf = (k) => (UPGRADES[k] || KINDS[k]).name, costs = (k) => UPGRADES[k]?.price ?? N.price[k];
function pickLounge() { if (G.S.money < N.price.lounge) { tell(`A lounge costs ${money(N.price.lounge)}. You have ${money(G.S.money)}`, 3, 'no'); play.bad(); } else startPlace('lounge'); }
function showOffer() {
  const g = $('guide'), put = (id, s) => { if ($(id).textContent !== s) $(id).textContent = s; }; if (g.parentNode !== $('ui')) $('ui').insertBefore(g, $('strip')); $('say').hidden = true; g.className = ''; g.hidden = false; $('gnext').hidden = $('gskip').hidden = false;
  put('gstep', 'New'); put('gtext', CARDS[offer()].news); put('gnext', 'Show me'); put('gskip', 'Later'); $('gskip').setAttribute('aria-label', 'Later'); if (tipSize !== 'offer') { tipSize = 'offer'; if (!moved) home(); }
}
const closeCard = () => { $('ask').hidden = true; refresh(); if (!moved) home(); };
function cardOf(q, lead) { // a title, a few lines with a picture each, and a last word
  const c = el('div', 'card'), list = el('div', 'icons'); c.id = 'explain'; for (const [icon, words] of q.rows) { const i = el('canvas'); thumb(i, icon); list.append(i, el('span', '', words)); } c.append(el('h2', '', q.title), el('p', '', lead || q.lead), list); if (q.last) c.append(el('p', '', q.last)); return c;
}
function handOver() { const c = cardOf(HANDOVER); c.append(row(btn('Look around', 'go', closeCard, 'cardnext'))); $('ask').replaceChildren(c); $('ask').hidden = false; }
const here = (k, flag, n) => { if (told[flag]) return; told[flag] = 1; saveSoon = saveSoon || 0.1; explain(k, C().given ? 0 : n, true, !!C().given); }; // the first visit to a place
function explain(k, n = 0, again = false, one = false) { // the cards. Time stands still behind them. `one`: only this card, for a place that was there from the start
  if (k === 'baggage' && n) told.low = 1; if (k === 'parking' && n) told.out = 1; if (k === 'shuttle' && n) told.bus = 1; if (k === 'tower' && n) told.sky = 1; const pages = CARDS[k].pages, q = pages[n], c = cardOf(q, one && q.there), close = closeCard;
  c.append(row(n < pages.length - 1 && !one ? btn('Next', 'go', () => explain(k, n + 1, again), 'cardnext') : again ? btn('Got it', 'go', close, 'cardnext') : btn('See the price', 'go', () => { close(); if (k === 'lounge') pickLounge(); else setMode('grow', { k }); }, 'cardnext'), !again && btn('Later', '', close, 'cardlater'))); $('ask').replaceChildren(c); $('ask').hidden = false;
}
const far = (k) => { const [[what, n]] = Object.entries(needs(G.S, k)); return { now: Math.min(n, G.S[what]), n }; }; // how close it is

// ---------- the guided first day: intro.js decides the words, this shows them ----------
let tip = null, tipSize = '', who = null, seenEl = null;
const guiding = () => data.intro.on && data.intro.slot === slot && screen === 'game';
const onMap = (p) => { const [x, y] = toScreen(view, p.x, p.y, 10), g = $('guide').hidden ? H : $('guide').getBoundingClientRect().top; return x > 24 && x < W - 24 && y > safe.t + 30 && y < (H > W ? g : H) - 20; };
function someone() { // a passenger to point at: the same one for as long as that works
  const d = G.day; if (!d) return who = null; const ok = (p) => p.st < ABOARD && !(p.st === SERVED && p.line?.startsWith('bath')) && p.x > 0.4 && onMap(p); if (who && d.people[who.id] === who && ok(who)) return who;
  who = null; for (let i = d.next - 1; i >= (d.first || 0) && !who; i--) if (ok(d.people[i])) who = d.people[i]; return who;
}
const facts = () => ({ S: G.S, mode, live: live(), paused, speed, line: line?.key, rope: line ? ropeOf(line.S, line.key) : [], drawing: !!line?.stroke, tool: moving ? null : tool, card: sel?.p ? 'who' : sel?.sec ? 'sec' : sel?.key || '', badSpot: peek && peek === G.S.history.at(-1)?.hurt, people: !!someone(), acted: G.acts.length > 0, practice: slot === 'practice' });
function showGuide() { // returns false when the guide has just ended
  const I = data.intro, f = facts(); if (intro.follow(I, f)) { saveSoon = saveSoon || 1; if (!I.on) { endGuide(); return false; } if (mode === 'idle' && moved) { home(); dock(); } }
  tip = intro.show(I, f); const g = $('guide'), panel = mode === 'report' || mode === 'goal', home0 = panel ? $('panel') : $('ui'), t = !panel && (toast || (owed() && { text: news1(), ok: true })); if (g.parentNode !== home0) home0.insertBefore(g, panel ? $('body') : $('strip'));
  const put = (id, s) => { if ($(id).textContent !== s) $(id).textContent = s; }; put('gstep', `Step ${I.step + 1} of ${intro.STEPS.length}`); put('gtext', t ? t.text : tip.text); put('gskip', 'Skip'); $('gskip').setAttribute('aria-label', 'Skip the guide'); const next = t?.ok ? 'Got it' : tip.next; put('gnext', next || ''); $('gnext').hidden = !next; $('gskip').hidden = I.step === intro.STEPS.length - 1; if (mode === 'manage' && H > W && $('dock').firstChild) $('dock').firstChild.style.maxHeight = `${H - safe.t - safe.b - 136 - g.offsetHeight}px`; g.className = t && t.cls === 'no' ? 'no' : ''; g.hidden = false;
  const dashes = mode === 'line' && tip.trace, size = `${panel}${g.offsetHeight}${dashes || ''}`; if (size !== tipSize && !fingers.size) { tipSize = size; if ((!moved || dashes) && mode !== 'card') home(); } return true;
}
function endGuide() { const was = data.intro.slot; data.intro.on = false; tip = null; if (was === 'practice') { delete data.games.practice; save(); startScreen(); return; } save(); refresh(); tell('To see the guide again, tap Show me how on the start screen', 5); }
$('gskip').onclick = () => { wake(); const k = offer(); if (k) { offered(k); refresh(); if (!moved) home(); return tell('You can find it in Build', 3); } endGuide(); if (mode === 'report' || mode === 'goal') home(); };
$('gnext').onclick = () => { wake(); const k = offer(); if (k) { offered(k); return explain(k); } if (isNews($('gtext').textContent)) return paid(); intro.next(data.intro); if (data.intro.on) refresh(); else endGuide(); };
function startGuide() { // a first day at Pebble Cove. A game already going there is left alone, and the guide uses a practice copy
  if (data.intro.on && data.games[data.intro.slot]) return enter(data.intro.slot); if (!data.games.pebble) { data.intro = intro.start('pebble'); return begin('pebble'); }
  data.intro = intro.start('practice'); data.games.practice = newGame('pebble'); delete data.moved.practice; save(); enter('practice');
}
function pointer() { // the ring, the arrow and the dashes, over the page and never in the way of a finger
  const h = $('hand'), at = guiding() && !$('guide').hidden && !isNews($('gtext').textContent) && tip?.at, trace = guiding() && mode === 'line' && tip?.trace; h.hidden = !at && !trace; if (h.hidden) { seenEl = null; return; }
  $('trace').style.display = trace ? '' : 'none'; if (trace) {
    const l = linesOf(G.S).find((q) => q.key === trace), way = l ? intro.suggest(G.S, trace) : [], r = ropeOf(line.S, trace), on = l && r.length < way.length && r.every((t, i) => t === way[i]), pts = on ? [r.length ? r.at(-1) : l.front, ...way.slice(r.length)].map((t) => toScreen(view, X(t) + 0.5, Y(t) + 0.5)) : [], [a, b, c] = $('trace').children;
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.map((v) => v.toFixed(1)).join(' ')}`).join(''); a.setAttribute('d', d); b.setAttribute('d', d); let tipPath = '';
    if (on) { const [x, y] = pts.at(-1), [x0, y0] = pts.at(-2), n = Math.hypot(x - x0, y - y0) || 1, u = (x - x0) / n, v = (y - y0) / n; tipPath = `M${x + u * 15} ${y + v * 15}L${x - v * 11} ${y + u * 11}L${x + v * 11} ${y - u * 11}Z`; } c.setAttribute('d', tipPath);
  }
  let box = null, el = null; const ring = $('ring'), arrow = $('arrow'), gone = () => { ring.style.display = arrow.style.display = 'none'; }; if (!at) return gone();
  if (at === 'who') { const p = someone(); /* whoever had the ring may just have stepped back out of the door: then the next one, at once */ if (p) { const [x, y] = toScreen(view, p.x, p.y, 10), r = Math.max(17, 17 * view.zoom); box = [x - r, y - r, x + r, y + r]; } }
  else if (at.box) { const [x0, y0, x1, y1] = at.box, q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => toScreen(view, ...p)), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; if (box[2] < 30 || box[0] > W - 30 || box[3] < 60 || box[1] > (H > W ? $('guide').getBoundingClientRect().top : H) - 30) { box = null; el = $('fit'); } } // looked away: the way back
  else el = document.querySelector(at);
  if (el?.offsetHeight) { if (el !== seenEl) { seenEl = el; if (el.closest('.card, #body')) el.scrollIntoView({ block: 'nearest' }); } const r = el.getBoundingClientRect(), s = el.closest('.card, #body')?.getBoundingClientRect(); if (!s || (r.bottom < s.bottom + 4 && r.top > s.top - 4)) box = [r.left, r.top, r.right, r.bottom]; }
  if (!box) return gone(); const g = 4; box = [Math.max(1, box[0] - g), Math.max(1, box[1] - g), Math.min(W - 1, box[2] + g), Math.min(H - 1, box[3] + g)]; Object.assign(ring.style, { display: '', left: `${box[0]}px`, top: `${box[1]}px`, width: `${box[2] - box[0]}px`, height: `${box[3] - box[1]}px` });
  // The arrow goes beside the ring where nothing else is. No room: the ring does it alone.
  const full = [...document.querySelectorAll('#guide, #strip, #dock > *, #panel, #say, #warn')].filter((e) => e.offsetHeight && e !== el).map((e) => e.getBoundingClientRect()), mx = (box[0] + box[2]) / 2 - 15, my = (box[1] + box[3]) / 2 - 15, bob = calm.matches ? 0 : 3 + Math.sin(anim * 5) * 3;
  const spot = [[mx, box[1] - 38 - bob, 0], [box[2] + 8 + bob, my, 90], [box[0] - 38 - bob, my, -90], [mx, box[3] + 8 + bob, 180]].find(([x, y]) => x > 2 && x < W - 32 && y > (H > W ? safe.t + 4 : 4) && y < H - 34 && full.every((r) => x + 32 < r.left || x - 2 > r.right || y + 32 < r.top || y - 2 > r.bottom));
  if (spot) Object.assign(arrow.style, { display: '', left: `${spot[0]}px`, top: `${spot[1]}px`, transform: `rotate(${spot[2]}deg)` }); else arrow.style.display = 'none';
}

// ---------- layout and camera ----------
let safe = { l: 10, r: 10, t: 8, b: 10 };
function resize() {
  W = cv.clientWidth; H = cv.clientHeight; setUpright(H > W);
  const s = getComputedStyle($('edges')); safe = { l: parseFloat(s.paddingLeft), r: parseFloat(s.paddingRight), t: parseFloat(s.paddingTop), b: parseFloat(s.paddingBottom) }; stir(); home(true); renew(); lens.size(W, H, view.zoom); dpr = lens.ratio; // a new size wipes the picture
}
function frameBox() { // the part of the screen the terminal may fill
  const up = H > W, open = !$('panel').hidden, top = up ? safe.t + 34 : open ? 30 : $('strip').hidden ? safe.t + 14 : safe.t + 78;
  if (up) { const end = open ? $('panel').offsetTop : Math.min(...['warn', 'guide', 'follow', 'strip', 'dock'].map((id) => $(id)).filter((e) => e?.offsetHeight).map((e) => e.getBoundingClientRect().top), H - 100), said = !open && $('say').offsetHeight, flat = barOn() && !down() && end - top > 150, foot = end - (flat ? 44 : 0); return { x: 14, y: top, w: W - 28 - (barOn() && down() ? 34 : 0), h: Math.max(90, foot - top - 10 - (said ? said + 6 : 0)), flat, foot, quiet: foot - top - 10 }; } // foot: where the bar under the map begins, or the bar beside it ends. A message stands above or beside the bar, and never moves it
  const draws = document.body.classList.contains('drawing') && !open, side = (document.body.classList.contains('side') || draws) && !open, w = open ? W - $('panel').offsetWidth : side ? W - (draws ? 158 : 308) : W, tall = !open && $('guide').offsetHeight, over = Math.min(H, ...(open ? [] : ['warn', 'follow']).map((id) => $(id)).filter((e) => e?.offsetHeight).map((e) => e.getBoundingClientRect().top)), end = Math.min(over, open ? H - 14 : tall ? $('guide').getBoundingClientRect().top : side ? H - safe.b - 34 : Math.min(H - 60, $('dock').getBoundingClientRect().top)), flat = barOn() && end - top > 134; return { x: safe.l, y: top, w: w - safe.l - (open ? 8 : safe.r), h: Math.max(80, end - top - 6 - (flat ? 44 : 0)), flat };
}
const barOn = () => long() && !seeAll && $('panel').hidden && ['idle', 'place', 'card'].includes(mode); // the bar takes room beside the map, or under it
// A long hall does not fit on the screen at a size you can use. So you see a part of it, and the bar beside the map shows the whole: where you are, every gate, and where the trouble is.
const front = () => (G && (tix(G.S) || G.S.pend.tickets) ? -TW : 0), near = () => WORK / tile(), FAR = 0.3, clear = () => (H > W ? { x: 14, y: safe.t + 4, w: W - 28, h: H - safe.t - safe.b - 172 } : { x: safe.l, y: safe.t + 60, w: W - safe.l - safe.r, h: H - safe.t - safe.b - 114 }), all = () => { const a = front() - 0.1, b = HX + G.S.L + 0.1, w = G.S.w + 2.1; return { hull: [[a, -0.1], [a, 8.1], [HX, 8.1], [b, w], [b, -DEEP - 0.1], [HX, -DEEP - 0.1]] }; }, long = () => !!G && !outside() && (G.S.L - front() > 35 || fit(all(), clear(), 1, 0.01).zoom < (H > W && !down() ? near() : FAR)), middle = () => { const b = frameBox(); return toWorld(view, b.x + b.w / 2, b.y + b.h / 2)[0]; }; let cx = HX, seeAll = false;
function stretch(x) { // the view of a long hall around tile x: as close as its width allows, and never past its ends
  const b = frameBox(), a = whole(), v = fit({ ...a, x0: x - 7, x1: x + 7 }, b, 0.62, near()), [lo, hi] = ends(a.x0, a.x1, (a.y0 + a.y1) / 2, b, v.zoom); cx = Math.max(lo, Math.min(hi, x)); const at = fit({ ...a, x0: cx - 3, x1: cx + 3 }, b, v.zoom, v.zoom); return down() ? centred(at, b, hull(a.x0, a.x1, HX, DEEP + 0.1, 8.2)) : at;
}
const shift = (a) => ({ ...a, x0: a.x0 + offX(), x1: a.x1 + offX() }), offX = () => (tix(G.S) ? -TW : 0); // everything outside starts where the door is
const OUT = 0.34, wideOut = () => outside() && fit(shift({ ...AREAS.all(G.S), x1: 2.2 }), frameBox(), 1.1, 0.01).zoom < OUT; // too much out there to show it all at a size you can use? Then you see the part by the door, and All shows the rest
const whole = () => (outside() ? shift(sel?.out ? AREAS[sel.out](G.S) : { ...AREAS.all(G.S), x1: 2.2 }) : { x0: front() - 0.8, x1: HX + G.S.L + 0.6, y0: H > W ? -8 : -DEEP - 1.4, y1: 8 });
function goTo(area, max, min, fast) { show(fit(area, frameBox(), max, min), fast); }
function show(v, fast) { if (fast || calm.matches) { view = v; glide = null; } else glide = v; }
function home(fast) { if (!G) return; if (moved && long()) cx = middle(); moved = false; if (mode === 'line' || mode === 'place') return look(fast); if (mode === 'stop') return goTo(shift(AREAS.stop()), 2.2, 0.5, fast); if (mode === 'peek') { spotOn(peek.x + 0.5, peek.y + 0.5, 0.9); if (fast) { view = glide || view; glide = null; } return; } if (outside()) { const b = frameBox(), v = fit(whole(), b, 1.1, 0.01); return show(v.zoom >= OUT || (seeAll && !sel?.out) ? v : fit(sel?.out ? whole() : shift(AREAS[lot(G.S) && (!bus(G.S) || part !== 'shuttle') ? 'parking' : 'shuttle'](G.S)), b, 1.1, OUT), fast); } if (long() && !seeAll) show(stretch(cx), fast); else { const b = frameBox(); if (long()) return show(fit(hull(front() - 0.6, HX + G.S.L + 0.5, HX), { ...b, x: b.x - 9, w: b.w + 18 }, 1.3, 0.1), fast); const v = fit(whole(), b, 1.3, 0.01); show(v.zoom >= FAR ? v : fit(all(), clear(), 1.3, FAR), fast); } } // a hall that only just fits may have a message over it for a moment
const lineArea = () => { const l = linesOf(G.S).find((q) => q.key === line.key), way = guiding() && tip?.trace === line.key ? [l.front, ...intro.suggest(G.S, line.key)] : []; if (way.length > 1) { const x = way.map(X), y = way.map(Y); return { x0: Math.min(...x) - 0.3, x1: Math.max(...x) + 1.3, y0: Math.min(...y) - 0.3, y1: Math.max(...y) + 1.3, min: 28 }; } return l.k === 'gate' ? { x0: l.x - 0.6, x1: l.x + 5.6, y0: -DEEP - 0.5, y1: 1 } : line.key === 'main' || line.key === 'fast' ? { x0: -0.6, x1: 7.4, y0: 0, y1: 8 } : l.k in COUNTERS ? (l.k === 'drop' ? { x0: -7.2, x1: 0.3, y0: 0.5, y1: 7.3 } : { x0: -TW - 0.3, x1: -2.8, y0: 0.5, y1: 7.3 }) : { x0: Math.max(HX - 1, X(l.front) - 5.5), x1: X(l.front) + 6.5, y0: -1.6, y1: G.S.w + 1.8 }; }, lineEnd = () => linesOf(line.S || G.S).find((q) => q.key === line.key).rope.at(-1);
function look(fast) { // close enough to draw or place with a finger
  if (mode === 'line') { const t = lineEnd(); show(closeUp(lineArea(), frameBox(), X(t) + 0.5, Y(t) + 0.5), fast); } else if (long()) show(stretch(ghost ? ghost.x + KINDS[tool].size / 2 : cx), fast); else goTo(whole(), 1.3, H > W ? 0.3 : 0.4, fast);
}
let hallCam = false; // the view went to the ticket hall by itself, so it comes back by itself
function toHall() { const mine = !moved; sel = null; setMode('card', { tix: true }); if (mine || hallCam) { hallCam = true; cx = -TW / 2; } moved = true; goTo({ x0: -TW - 0.8, x1: 0.8, y0: -0.6, y1: 8.4 }, 1.3, 0.3); refresh(); if (C().given) here('tickets', 'tix', 0); } // the ticket hall and its card, side by side or one above the other
function spotOn(x, y, zoom = 1) { const b = frameBox(), [a, c] = P(x, y), z = Math.max(view.zoom, zoom); const v = { zoom: z, camX: a - (b.x + b.w / 2) / z, camY: c - (b.y + b.h / 2) / z }; if (calm.matches) view = v; else glide = v; moved = true; }

// ---------- doing things ----------
function doIt(a, quiet) {
  const why = act(G, a); if (why) { if (!quiet) { tell(WHY[why] || 'That does not work here', 2.6, 'no'); play.bad(); } return false; }
  marks = marks.filter((m) => m.good); saveSoon = 1.5; showBox = null; return true;
}
const evenings = () => G.S.phase === 'report'; // a report is waiting: every way out leads back to it
function setMode(m, s = null) {
  if (m === 'idle' && evenings()) { line = tool = ghost = moving = spotList = sel = showBox = null; showReport(); return; }
  if (hallCam && !s?.tix && !s?.sky) { hallCam = false; moved = false; } const back = ['line', 'place', 'stop'].includes(mode); mode = m; if (m !== 'stop') stop = null; sel = s; showBox = null; if (toast && toast.cls === 'no') toast = null; if (m !== 'line') line = null; if (m !== 'place') { tool = ghost = moving = spotList = null; } if (m !== 'report' && m !== 'goal') $('panel').hidden = true; refresh(); if (m === 'line' || m === 'place') look(); else if (back || !moved) { refresh(); home(); }
}
function startPlace(k, from = null) {
  const S = from ? { ...G.S, pieces: G.S.pieces.filter((p) => p !== from) } : G.S; spotList = spots(S, k); if (from?.flip && k === 'cart') spotList = spots(S, k, { flip: true }); if (from) spotList = spotList.filter((p) => p.x !== from.x || p.y !== from.y);
  if (!spotList.length) { const full = spotList.length === 0; spotList = null; tell(full ? (k === 'lounge' ? `A lounge needs ${KINDS.lounge.size} free tiles side by side. ${G.S.L + G.S.pend.long < N.maxLong ? 'Make the hall longer, or move' : 'Move or remove'} something first` : KINDS[k].side === 'run' ? G.S.pend.long ? 'The runway wall is full until the longer hall opens in the morning' : G.S.L < N.maxLong ? 'The runway wall is full. Make the hall longer' : 'The runway wall is full, and the hall is as long as it gets. Remove something first' : 'No room left for that') : '', 3, 'no'); play.bad(); return; }
  tool = k; moving = from; mode = 'place'; const b = frameBox(), c = toWorld(view, b.x + b.w / 2, b.y + b.h / 2); snap(...(from ? [from.x, from.y || 0] : c)); mode = 'idle'; const keep = [tool, ghost, moving, spotList]; setMode('place'); [tool, ghost, moving, spotList] = keep; refresh(); look();
}
function snap(x, y) { const size = KINDS[tool].size / 2; let best = null, bd = 1e9; for (const p of spotList) { const q = Math.abs(p.x + size - x) + (p.y !== undefined ? Math.abs(p.y + 0.5 - y) * 1.5 : 0); if (q < bd) { bd = q; best = p; } } if (best && (!ghost || best.x !== ghost.x || best.y !== ghost.y)) { ghost = best; play.tile(best.x); return true; } return false; }
function startLine(key) { line = { key, S: null, stroke: false, back: mode, drew: 0 }; copyLine(); const l = line; setMode('idle'); line = l; mode = 'line'; refresh(); look(); }
function copyLine() { line.S = { ...G.S, main: G.S.main.slice(), fastRope: G.S.fastRope.slice(), ups: JSON.parse(JSON.stringify(G.S.ups)), pieces: G.S.pieces.map((p) => ({ ...p, rope: p.rope?.slice() })) }; }
function endStroke() { if (!line?.stroke) return; line.stroke = false; document.body.classList.remove('busy'); const r = ropeOf(line.S, line.key).slice(), was = ropeOf(G.S, line.key); if (r.join() !== was.join()) { count(was.length ? 'redraws' : 'lines'); doIt({ a: 'rope', key: line.key, tiles: r }); } copyLine(); refresh(); bring(); }
function bring() { if (mode !== 'line' || glide) return; const b = frameBox(), t = lineEnd(), [x, y] = toScreen(view, X(t) + 0.5, Y(t) + 0.5); if (x < b.x + b.w * 0.25 || x > b.x + b.w * 0.75 || y < b.y + b.h * 0.2 || y > b.y + b.h * 0.8) look(); } // the end of the line near an edge: bring it in, ready for the next stroke

// ---------- the status strip and the dock ----------
let stripKey = '', dockKey = ''; const savedNow = () => (G.day?.air ? saved(G.day.flights, G.day.air, G.day.t) : 0);
function strip() {
  const S = G.S, c = C(), all = goals(S), due = all.find((q) => q.k.startsWith('profit') && !(q.past && q.ok)) || all.at(-1), g = all.length > 3 ? all.filter((q) => !q.k.startsWith('profit') || q === due).map((q) => (q === due ? { ...q, short: q.short.replace(/^day/, 'Profit day') } : q)) : all, /* four parts don't fit side by side: of the days that need a profit, only the next one */ n = Math.min(c.days, S.day), late = slot === 'practice' ? 'practice' : S.result ? 'after' : `${SEASONS[(S.day - 1) % 4]}, day ${S.day} of ${c.days}`;
  const key = [late, Math.round(S.money), S.appeal.toFixed(1), g.map((q) => q.short + q.ok).join(), live() ? `${G.day.log.flown} ${savedNow()}` : 0, S.phase].join('|'); if (key !== stripKey) {
    stripKey = key; const a = el('span', 'a'), b = el('span', g.some((q) => q.k === 'earn') ? 'b tight' : 'b'); a.append(el('span', '', slot === 'practice' ? `Practice, day ${S.day}` : S.result ? `Day ${S.day}, just for fun` : late), el('span', '', money(S.money))); if (S.money < 0) a.lastChild.style.color = 'var(--bad)';
    for (const q of g) { const s = el('span', q.ok ? 'g ok' : 'g'), i = el('i', '', q.ok ? '✓' : q.past ? '×' : ' '); let t = q.short; if (q.k === 'flown' && live()) t = `Flown ${S.flown + G.day.log.flown}/${q.need}`; if (q.k === 'saved' && live()) t = `Saved ${q.now + savedNow()}/${q.need}`; if (q.ok) t = t.split('/')[0]; if (q.ok || q.past) s.append(i); s.append(t); b.append(s); }
    const old = $('strip').querySelector('#clock'), k = old || el('span'); k.id = 'clock'; $('strip').replaceChildren(a, b, k); clock(true);
  } clock();
}
function clock(all) { const k = $('clock'); if (!k) return; if (all || k.dataset.day !== `${live()}${G.S.day}`) { k.dataset.day = `${live()}${G.S.day}`; k.replaceChildren(el('b')); if (live()) for (const f of G.day.flights) { const s = el('s'); s.style.left = `${(f.due ?? f.dep) / G.day.end * 100}%`; k.append(s); } } k.firstChild.style.width = live() ? `${Math.min(100, G.day.t / G.day.end * 100)}%` : '0'; }
$('strip').onclick = () => { wake(); if (mode === 'report') return; showGoal(); };
const card = (title, ...kids) => { const c = el('div', 'card'), t = el('div', 'top'); t.append(el('h2', '', title), mode === 'place' ? '' : btn('Close', 'x', () => setMode('idle'), 'close')); c.append(t, ...kids.filter(Boolean)); return c; };
const row = (...b) => { const r = el('div', 'row'); r.append(...b.filter(Boolean)); return r; };
const LEVEL = [['', 'copes well'], [' mid', 'gets close to its limit'], [' bad', 'cannot keep up']], secs = (n) => (n > 60 ? 'over a minute' : `up to ${Math.round(n)} s`);
const loadBox = () => { // security: the rest of today, or the next day
  const S = G.S, now = live() ? forecast(S, G.day) : null, f = now || outlook(S), k = LEVEL[f.level], q = now && live() ? G.day.rt.main.q.length + f.people : 0;
  return el('p', 'load' + k[0], `${now ? `Rest of today: about ${q} more people` : `Next day: about ${f.people} people`}. Security ${k[1]}: ${secs(f.wait)} in line.${!now && f.level ? ` ${f.fix}.` : ''}`);
};
function refresh() { stir(); if (screen !== 'game') return; if (place === 'out' && !outThere()) place = 'in'; places(); $('strip').hidden = mode === 'line' || mode === 'stop' || (H > W && (!!sel?.tix || !!sel?.out)) || ((H > W || guiding()) && mode === 'place'); document.body.classList.toggle('drawing', mode === 'line' || mode === 'stop'); document.body.classList.toggle('long', long()); document.body.classList.toggle('outside', mode === 'idle' && outside()); if (!barOn()) document.body.classList.remove('bar-under', 'bar-beside'); /* its room goes with it at once: whatever is measured here must not count it */ document.body.classList.toggle('wide-panel', mode === 'report' || mode === 'goal'); document.body.classList.toggle('side', ['tray', 'grow', 'place', 'manage', 'card'].includes(mode)); strip(); dock(); showSay(); showWarn(); life.follow(); }
const clockButtons = () => [btn(paused ? 'Play' : 'Pause', paused ? 'go' : '', () => { paused = !paused; toast = null; refresh(); }, 'pause'), btn(`${speed}x`, '', () => { cycle(); refresh(); }, 'speed')], openButton = () => { const b = btn(G.S.day === 1 ? 'Open the doors' : `Open day ${G.S.day}`, 'main', openDoors, 'open'); if (H > W && H > 640) b.style.flexBasis = '100%'; return b; };
function dock() {
  const d = $('dock'), S = G.S, out = [];
  if (mode === 'idle' && outside()) {
    if (live()) out.push(...clockButtons()); if (lot(S)) out.push(btn('Car park', '', () => openOut('parking'), 'parking')); if (bus(S)) out.push(btn('Shuttles', '', () => openOut('shuttle'), 'shuttle')); else if (unlocked(S, 'shuttle') && !owned(S, 'shuttle')) out.push(btn('Get shuttles', '', () => setMode('grow', { k: 'shuttle' }), 'shuttle'));
    if (canUndo('out')) out.push(btn('Undo', '', undo, 'undo')); const far = wideOut(); if (moved || far) out.push(btn(!far ? 'Fit' : seeAll && !moved ? 'Near' : 'All', '', () => { seeAll = far && (moved || !seeAll); moved = false; home(); refresh(); }, 'fit')); if (plan()) out.push(openButton());
  } else if (mode === 'stop') {
    out.push(btn(`Shuttle line: room for ${(stop.rope.length + 1) * 2}`, 'info', () => {}, 'room'), btn('Undo', '', undo, 'undo'), btn('Clear', '', () => { if (bus(S).line.length && doIt({ a: 'park', k: 'line', tiles: [] })) { stop.rope = []; play.rub(); refresh(); } }, 'clear'), btn('Done', 'go', () => openOut('shuttle'), 'done')); out[0].disabled = true; out[0].style.flexBasis = H > W ? '100%' : ''; out[1].disabled = !canUndo('out'); out[2].disabled = !stop.rope.length;
  } else if (mode === 'idle') {
    if (live()) out.push(...clockButtons());
    out.push(btn('Build', '', () => setMode('tray'), 'build'), btn('Manage', '', () => setMode('manage'), 'manage')); if (canUndo('in')) out.push(btn('Undo', '', undo, 'undo')); if (moved || (long() && !seeAll)) out.push(btn(long() ? 'All' : 'Fit', '', () => { seeAll = long(); moved = false; home(); refresh(); }, 'fit'));
    if (plan()) out.push(openButton());
  } else if (mode === 'tray') {
    if (sel?.floor) return void d.replaceChildren(floorCard(extras)); const t = el('div'); t.id = 'tray'; for (const k of ['gate', 'cafe', 'shop', 'bath', 'window', 'seats', 'long', 'wide']) {
      const b = btn('', '', () => { if (k === 'long' || k === 'wide') setMode('grow', { k }); else if (S.money < N.price[k]) { tell(`${k === 'seats' ? 'A row of seats' : `A ${KINDS[k].name.toLowerCase()}`} costs ${money(N.price[k])}`, 2.5, 'no'); play.bad(); } else startPlace(k); }); b.dataset.k = k; const c = el('canvas'); thumb(c, k); b.append(c, el('span', '', k === 'long' ? 'Longer' : k === 'wide' ? 'Wider' : k === 'window' ? 'Window' : KINDS[k].name), el('span', '', money(priceOf(S, k)))); if (S.money < priceOf(S, k)) { b.className = 'dear'; b.lastChild.textContent = `${money(priceOf(S, k))} ✕`; } t.append(b); }
    for (const k of coming()) if ((unlocked(S, k) || S.day > 1) && slot !== 'practice') { // from day 2 on you can see it coming
      const ok = unlocked(S, k), f = far(k), b = btn('', 'wide', () => { if (ok && k === 'lounge') pickLounge(); else if (ok) setMode('grow', { k }); else { tell(`${CARDS[k].first(f.n)} first. So far: ${f.now}`, 3, 'no'); play.bad(); } }), c = el('canvas'); b.dataset.k = k; thumb(c, k); b.append(c, el('span', '', titleOf(k)), el('span', '', ok ? money(costs(k)) : `${CARDS[k].unit} ${f.now}/${f.n}`)); if (!ok || S.money < costs(k)) b.className = 'wide dear'; t.append(b); }
    const c = card(`Build. You have ${money(S.money)}`, t); out.push(c); if (!guiding()) { const b = onFloorButton(extras); if (H > W) c.querySelector('#close').before(b); else t.insertBefore(b, t.children[8] || null); } // upright beside Close, so that the card is no taller; sideways it fills the third row, before the upgrades
  } else if (mode === 'grow' && UPGRADES[sel.k]) {
    const k = sel.k, u = UPGRADES[k], up = dayCost({ ...S, ups: { ...S.ups, [k]: { ...u.start, shut: false } } }) - dayCost(S);
    out.push(card(u.name, el('p', '', PIECE_TIP[k]), el('p', '', `${CARDS[k].start} costs ${money(up)} a day. ${live() ? 'It is ready in the morning.' : 'It is ready at once.'}`), S.money < u.price ? el('p', 'load mid', `It costs ${money(u.price)}. You have ${money(S.money)}.`) : null, row(btn(`Build ${money(u.price)}`, 'go', () => { if (!doIt({ a: 'upgrade', k })) return; count(TALLY[k]); offered(k); play.build(); moved = false; if (k === 'baggage' && level(S)) return goDown(); if ((k === 'parking' || k === 'shuttle') && S.ups[k]) return goOut(k); cx = front() / 2; if (k === 'tower' && tower(S)) return goSky(); if (k === 'tickets' && tix(S)) toHall(); else { setMode('idle'); home(); tell('It is ready in the morning', 3); } }, 'ok'), btn('What is it?', '', () => explain(k), 'what'), btn('Back', '', () => setMode(outside() ? 'idle' : 'tray'), 'back')))); out[0].querySelector('#ok').disabled = S.money < u.price;
  } else if (mode === 'grow') {
    const k = sel.k, p = priceOf(S, k), max = k === 'long' ? S.L + S.pend.long + N.stepLong > N.maxLong : S.w + S.pend.wide + 1 > N.maxWide, up = k === 'long' ? N.stepLong * S.w * N.hallDay : S.L * N.hallDay;
    out.push(card(k === 'long' ? 'Make the hall 5 tiles longer' : 'Make the hall 1 tile wider', el('p', '', `${PIECE_TIP[k]} Costs ${money(up)} more a day.${live() ? ' It opens in the morning.' : ''}`), row(btn(max ? 'As big as it gets' : `Build ${money(p)}`, 'go', () => { if (doIt({ a: k })) { count('builds'); play.build(); setMode('idle'); home(); } }, 'ok'), btn('Back', '', () => setMode('tray'), 'back')))); if (max || S.money < p) out[0].querySelector('#ok').disabled = true;
  } else if (mode === 'place') {
    const k = tool, name = KINDS[k].name; let tip = PIECE_TIP[k]; const c = card(moving ? `Move the ${name.toLowerCase()}` : `${name}`, el('p', '', moving ? 'Drag it to a yellow spot. Moving is free.' : tip + (N.day[k] ? ` ${money(N.day[k])} a day.` : '')));
    if (k === 'gate' && !moving) { const f = outlook({ ...S, pieces: [...S.pieces, { ...ghost }] }); c.append(el('p', `load${LEVEL[f.level][0]}`, ['Security can cope with one more gate.', 'Security will get close to its limit.', 'Security cannot keep up with one more gate.'][f.level])); if (f.hall?.level) c.append(el('p', `load${LEVEL[f.hall.level][0]}`, f.hall.level > 1 ? 'The ticket hall cannot keep up with one more gate.' : 'The ticket hall will get close to its limit.')); }
    if (k === 'lounge' && !moving) { const q = outlookLounge({ ...S, pieces: [...S.pieces, { ...ghost, rope: [], fee: N.lounge.fee[0] }] }, true); c.append(el('p', `load${LEVEL[q.money < 0 ? 1 : 0][0]}`, `Asking ${money(N.lounge.fee[0])}, ${lounges(S).length ? 'your lounges' : 'it'} would get about ${q.guests} guests: ${gain(q.money)} a day after costs.`)); }
    c.append(row(btn(moving ? 'Put it here' : `Build ${money(N.price[k])}`, 'go', placeIt, 'ok'), btn('Cancel', '', () => setMode(moving ? 'idle' : 'tray'), 'cancel'))); out.push(c);
  } else if (mode === 'line') {
    const n = (ropeOf(line.S, line.key).length + 1) * 2, r = ropeOf(G.S, line.key), name = lineName(line.key); out.push(btn(line.key.startsWith('gate') ? `Line ${n}, seats ${seatsLeft(line.S, line.key)}, standing ${nooks(layout(line.S), +line.key.slice(4)).length}` : `${name}: room for ${n}`, 'info', () => {}, 'room'), btn('Undo', '', undo, 'undo'), btn('Clear', '', () => { if (r.length) { doIt({ a: 'rope', key: line.key, tiles: [] }); copyLine(); play.rub(); refresh(); bring(); } }, 'clear'), btn('Done', 'go', () => setMode('idle'), 'done')); out[0].disabled = true; out[0].style.flexBasis = H > W ? '100%' : ''; out[1].disabled = !canUndo('in'); out[2].disabled = !r.length;
  } else if (mode === 'manage') out.push(manageCard()); else if (mode === 'card') out.push(cardFor()); else if (mode === 'peek') { out.push(btn(`${peek.text}${peek.fix ? `. ${peek.fix}` : ''}`, 'info', () => {}), btn('Back to the report', 'main', showReport, 'backreport')); out[0].style.flexBasis = '100%'; }
  if (mode === 'peek' && peek.list) out.push(btn(peek.list === 'people' ? 'Back to the people' : 'Back to the list', '', () => showGoal(peek.list), 'backlist'));
  const was = d.firstChild, at = was?.scrollTop, same = was?.className === out[0]?.className && was?.querySelector('h2')?.textContent.slice(0, 5) === out[0]?.querySelector?.('h2')?.textContent.slice(0, 5); d.replaceChildren(...out); if (same && at) out[0].scrollTop = at; // a tap on + does not send the card back to its top
}
const gateNo = (x) => G.S.pieces.filter((p) => p.k === 'gate').findIndex((p) => p.x === x) + 1;
const seatsLeft = (S, key) => layout(S).seats[key].filter((t) => t >= 0).length * 2;
const lineName = (key) => (key === 'main' ? 'Security line' : key === 'fast' ? 'Fast Lane' : key in COUNTERS ? { desk: 'Desk line', kiosk: 'Machine line', drop: 'Bag drop line' }[key] : key.startsWith('gate') ? `Gate ${gateNo(+key.slice(4))}` : key.startsWith('cafe') ? 'Café line' : key.startsWith('cart') ? 'Coffee cart line' : key.startsWith('lounge') ? 'Lounge line' : 'Shop line');
function undo() { if (act(G, { a: 'undo' })) return; saveSoon = 1.5; play.rub(); if (stop) stop.rope = (bus(G.S)?.line || []).slice(); if (line) { if (line.key !== 'main' && !linesOf(G.S).some((l) => l.key === line.key)) return setMode('idle'); copyLine(); } refresh(); bring(); }
function placeIt() {
  const g = ghost; if (!g) return; const a = moving ? { a: 'move', key: keyOf(moving), x: g.x, y: g.y } : { a: 'build', k: tool, x: g.x, y: g.y }, k = tool, key = keyOf({ k, x: g.x, y: g.y }), was = moving;
  if (!doIt(a)) return; count(was ? 'moves' : 'builds'); play.build(); if (k === 'lounge' && !was) offered(k); if (!was && (k === 'cafe' || k === 'cart' || k === 'shop' || k === 'lounge')) setMode('card', { key }); else setMode('idle');
  if (k === 'gate' && live()) tell('It opens in the morning', 2.5);
}
const ld = (label, small, ...n) => { const l = el('div', 'line'), a = el('div'); a.append(el('div', '', label), el('small', '', small)); const b = el('div', 'n'); b.append(...n); l.append(a, b); return l; }; // a name, a few words, and its buttons
const hallNow = (f) => { const fix = hallFix(G.S, f.key, f.short); return /^(Close|Wait)/.test(fix) ? `Everything is open. For tomorrow: ${fix[0].toLowerCase()}${fix.slice(1)}` : fix; }; // what still helps today
const hallSays = (fix) => (/^Draw/.test(fix) ? 'Draw its lines' : /^Open a bag/.test(fix) ? 'Needs a bag drop' : /^Open/.test(fix) ? 'Too few desks' : /^Add/.test(fix) ? 'Needs machines' : 'Ticket hall is full'); // the sign says what the advice says
const hallBox = () => { // how the ticket hall copes: the next minute, or the next day
  const S = G.S; if (!hallOn(S)) return el('p', 'load mid', 'Closed. Nobody with a bag comes, and it costs nothing.'); if (live() && !G.day.hall) return el('p', 'load', 'It opens in the morning.'); const f = live() ? soon().hall : outlook(S).hall, k = LEVEL[f.level];
  return el('p', 'load' + k[0], live() ? (f.level ? `The next minute: ${secs(f.wait)} in line at ${counterText(f.key)}. ${hallNow(f)}.` : 'No long line coming in the next minute.') : `Next day: about ${f.bags} bags. It ${k[1]}${f.level ? `: ${secs(f.wait)} at ${counterText(f.key)}. ${f.fix}.` : '.'}`);
};
function hallCard() {
  const S = G.S, h = tix(S), d = G.day, up = H > W, can = Object.keys(COUNTERS).filter((k) => h[COUNTERS[k].n]), all = () => h.desks + h.machines + h.drops;
  const pm = (k, name, tip) => { const v = h[COUNTERS[k].n], set = (n) => { const was = helped(S); if (doIt({ a: 'counter', k, n })) { if (helped(S) && !was && !h.shut) tell('A helper is here: every counter is quicker', 3); if (n > v) play.good(); else play.rub(); if (n > v && k === 'kiosk') count('builds'); refresh(); } }, m = btn('−', '', () => set(v - 1), k + 'Less'), p = btn('+', '', () => set(v + 1), k + 'More'); m.disabled = v <= (k === 'desk' ? 1 : 0); if (k === 'kiosk') p.append(el('small', '', money(N.price.kiosk))); p.disabled = v >= N[k].most || (!!N.price[k] && S.money < N.price[k]); m.setAttribute('aria-label', `One ${name} less`); p.setAttribute('aria-label', `One ${name} more`); return ld(name, tip, m, el('b', '', v), p); };
  const c = card(`Ticket hall. ${money(S.money)}`, hallBox(), !h.shut && all() >= N.helper.from - 3 && el('p', 'load', helped(S) ? `A helper gets people ready, because ${N.helper.from} or more counters are open. Every counter is quicker.` : `${all()} counters are open. With ${N.helper.from}, a helper comes and makes them all quicker.`), pm('desk', 'Desks', `Do all. ${money(N.day.desk)} a day`), pm('kiosk', 'Machines', `Tickets. ${money(N.day.kiosk)} a day`), pm('drop', 'Bag drops', `Bags. ${money(N.day.drop)} a day`),
    row(...can.map((k) => btn(lineName(k), 'go', () => startLine(k), 'draw' + k))), row(btn(h.shut ? 'Open again' : 'Close the hall', '', () => { if (doIt({ a: 'hallshut' })) { play.good(); if (d) tell('From tomorrow on', 2.2); refresh(); } }, 'hallshut')), el('small', '', wordOf(S) < 1 && !h.shut ? 'Word gets around: more people with bags come each day.' : `Bags checked so far: ${(S.bags + (d ? d.log.bags : 0)).toLocaleString('en-US')}.`));
  showBox = [-TW, 0, 0, 8]; if (up) { c.style.maxHeight = `${Math.round(H * 0.56)}px`; c.style.overflowY = 'auto'; c.style.touchAction = 'pan-y'; } return c;
}
const people = (n) => `${n} ${n === 1 ? 'guest' : 'guests'}`, gain = (n) => `${n < 0 ? 'a loss of ' : ''}${money(Math.abs(n))}`;
function loungeBox() { // the lounges in a line or two: today so far, or the next day
  const S = G.S, q = G.day?.log.lounge, n = lounges(S).length, two = n > 2 ? `All ${n} lounges` : n > 1 ? 'Both lounges' : 'The lounge'; if (live()) return el('p', 'load', q ? `${two} today: ${people(q.guests)}.${q.full ? ` ${q.full} more found it full.` : ''}${q.dear ? ` ${q.dear} found it too dear.` : ''}` : 'No guests yet.');
  const f = outlookLounge(S); return el('p', `load guest${LEVEL[f.level || (f.money < 0 ? 1 : 0)][0]}`, `Next day${n > 2 ? `, all ${n}` : n > 1 ? ', both' : ''}: about ${people(f.guests)}, ${gain(f.money)} after costs.${f.full ? ` ${f.full} more will find it full.` : ''}${f.fix ? ` ${f.fix}.` : ''}`);
}
function feeRow(p) {
  const S = G.S, set = (n) => () => { if (doIt({ a: 'fee', key: keyOf(p), n })) { if (n > p.fee) play.good(); else play.rub(); refresh(); } }, m = btn('−', '', set(p.fee - 1), 'feeLess'), b = btn('+', '', set(p.fee + 1), 'feeMore'); m.disabled = p.fee <= 0; b.disabled = p.fee >= N.lounge.fee[1]; m.setAttribute('aria-label', 'Lower entry price'); b.setAttribute('aria-label', 'Higher entry price');
  return ld('Entry price', `Food for a guest: ${money(N.lounge.serve)}`, m, el('b', '', money(p.fee)), b);
}
function loungeLine(r, over) { // and in the evening
  const S = G.S, q = r.lounge; if (!q?.guests && !lounges(S).length) return null; const did = q ? `Lounge: ${people(q.guests)}, ${gain(r.money.lounge - lounges(S).length * N.day.lounge)} after costs.${q.full ? ` ${q.full} more found it full.` : ''}` : 'The lounge was not open today.', f = over ? null : outlookLounge(S);
  return el('p', `load${LEVEL[f?.level || 0][0]}`, `${did}${f?.level && f.fix !== r.hurt?.fix ? ` Tomorrow: ${f.text.replace(/ (found|used|lost) /, (t) => ({ ' found ': ' will find ', ' used ': ' will use ', ' lost ': ' will lose ' })[t])}. ${f.fix}.` : ''}`);
}
const extras = { // what extras-ui.js needs from here
  el, btn, row, card, ld, money, thumb: (c, k) => thumb(c, k), S: () => G.S, live, gateNo: (x) => gateNo(x), act: (a) => { if (!doIt(a)) return false; play.build(); count('builds'); return true; }, said: (t) => tell(t, 3), again: () => refresh(), show: (m, s) => setMode(m, s),
  buy: (k) => { if (G.S.money < N.price[k]) { tell(`${{ seats: 'A row of seats' }[k] || `A ${KINDS[k].name.toLowerCase()}`} costs ${money(N.price[k])}`, 2.5, 'no'); play.bad(); } else startPlace(k); },
  gates: () => G.S.pieces.filter((p) => p.k === 'gate').map((p, i) => [p.x, i + 1, p.shut]).filter((q) => !q[2]), copes: (S) => outlook(S).level,
};
function manageCard() {
  if (sel?.ads) return adsCard(extras); const S = G.S;
  const pm = (a, v, lo, hi, id) => { const m = btn('−', '', () => { doIt({ a, n: v - 1 }); play.rub(); refresh(); }, id + 'Less'), p = btn('+', '', () => { doIt({ a, n: v + 1 }); play.good(); refresh(); }, id + 'More'); m.disabled = v <= lo; p.disabled = v >= hi; m.setAttribute('aria-label', 'One less'); p.setAttribute('aria-label', 'One more'); return [m, el('b', '', v), p]; };
  const buy = (k, name, tip, on, a) => { const b = btn(on ? 'Done' : money(N.price[k]), '', () => { if (doIt(a)) { play.build(); count('builds'); tell(k === 'ads' ? 'Fuller planes on the next day' : live() ? 'Ready in the morning' : k === 'fast' ? 'Open. It can have its own line' : 'Every lane is quicker now', 3); refresh(); } }, k); b.disabled = on || S.money < N.price[k]; return ld(name, tip, b); };
  const c = card(`Manage. You have ${money(S.money)}`, loadBox(), tix(S) && btn('Ticket hall', 'soft', toHall, 'tohall'), level(S) && lowBox(), level(S) && btn('Baggage level', 'soft', () => goDown(), 'tolow'), tower(S) && btn('Control tower', 'soft', () => goSky(), 'tosky'), outThere() && outBox(), outThere() && btn(bus(S) ? 'Car park and shuttles' : 'Car park', 'soft', () => goOut(), 'toout'), ld('Security lanes', `${money(N.day.lane)} a day each`, ...pm('lanes', S.lanes, 1, N.maxLanes, 'lanes')), ld('Cleaners', `${money(N.day.cleaner)} a day each`, ...pm('cleaners', S.cleaners, 0, N.maxCleaners, 'clean')),
    buy('scanner', 'Better scanner', `Lanes ${Math.round((1 - N.scanner) * 100)}% quicker, ${money(N.day.scanner)} a day`, S.scanner || S.pend.scanner, { a: 'up', k: 'scanner' }), buy('fast', 'Fast Lane', `For 4 in 10 people, ${money(N.day.fast)} a day`, S.fast || S.pend.fast, { a: 'up', k: 'fast' }), buy('ads', 'Ads', 'Fuller planes for one day', S.ads, { a: 'ads' }), adsRow(extras), el('small', '', `Running all this costs ${money(dayCost(S))} a day.`), btn('Settings', 'soft', () => showSettings($('ask')), 'settings1')); c.classList.add('scroll'); return c;
}
function cardFor() {
  const S = G.S, d = G.day; if (sel.p) { const p = sel.p, left = Math.max(0, Math.round(timeLeft(d || G.last, p))); const c = card(`${nameOf(p)}, to gate ${gateNo(p.g)}`, el('p', '', doing(p)), el('small', '', `${p.st >= ABOARD ? '' : `Boarding closes in ${left} s. `}Carrying ${bagOf(p)}.`)); c.id = 'person'; const k = life.keep(p); if (k) c.append(k); return c; }
  if (sel.out) { const c = outCard(sel.out); if (c) return c; mode = 'idle'; sel = null; setTimeout(refresh); return el('span'); }
  if (sel.sky) { if (tower(S)) return sky.card(); mode = 'idle'; sel = null; setTimeout(refresh); return el('span'); }
  if (sel.tix) { if (tix(S)) return hallCard(); mode = 'idle'; sel = null; setTimeout(refresh); return el('span'); }
  if (sel.sec) return card(`Security: ${S.lanes} of ${N.maxLanes} lanes open`, d ? el('p', '', `${d.rt.main.q.length + (d.rt.fast?.q.length || 0)} people in line right now. The line fits ${(S.main.length + 1) * 2}.`) : null, d ? soonBox() : loadBox(), row(btn(S.main.length ? 'Redraw line' : 'Draw line', 'go', () => startLine('main'), 'drawline'), S.fast && btn('Fast Lane line', '', () => startLine('fast'), 'drawfast'), btn('Lanes', '', () => setMode('manage'), 'lanesbtn')));
  const p = S.pieces.find((q) => keyOf(q) === sel.key); if (!p) { mode = 'idle'; sel = null; setTimeout(refresh); return el('span'); } const r = d?.rt[sel.key], earn = earnOf(p, d), name = p.k === 'gate' ? `Gate ${gateNo(p.x)}` : KINDS[p.k].name; showBox = boxOf(p);
  const f = d?.flights.find((q) => q.g === p.x && !q.left), info = p.k === 'gate' ? (p.shut ? (d && earn ? `Closed from tomorrow on.${f ? ' Today\'s planes still leave.' : ''}` : 'Closed. No flights and no cost.') : p.from > S.day || (d && !earn) /* closed this morning, open again since */ ? 'Opens in the morning.' : f ? `${f.sky === undefined ? `Plane leaves in ${Math.max(0, Math.round(f.dep - d.t))} s.` : skyText(f, d.t)} ${f.in} of ${f.n} on board. Line fits ${((p.rope?.length || 0) + 1) * 2}.` : earn ? `Line fits ${((p.rope?.length || 0) + 1) * 2}, and ${seatsLeft(S, sel.key)} can sit.` : `4 flights a day, ${money(N.day.gate)} a day.`) + (p.shut || f || (earn && !(p.from > S.day)) ? '' : ` The line fits ${((p.rope?.length || 0) + 1) * 2}, and ${seatsLeft(S, sel.key)} can sit.`) : p.k === 'cafe' || p.k === 'cart' || p.k === 'shop' ? `${d ? `${r?.q.length || 0} in line, room for` : `${earn ? '' : `Earns ${money(N[p.k].earns)} a person, costs ${money(N.day[p.k])} a day. `}The line fits`} ${((p.rope?.length || 0) + 1) * 2}.` : p.k === 'bath' ? (r?.shut ? 'Closed: too dirty to use.' : (r ? r.dirt : p.dirt || 0) > 0.5 ? 'Getting dirty. A cleaner can fix that.' : 'Clean.') + ` It costs ${money(N.day.bath)} a day.` : p.k === 'lounge' && d ? `${r?.busy.filter(Boolean).length || 0} of ${N.lounge.at} places taken, ${(r?.q.length || 0) + d.people.filter((q, i) => i < d.next && q.st === WALK && q.goal?.line === sel.key).length} people on the way. The line fits ${((p.rope?.length || 0) + 1) * 2}.` : PIECE_TIP[p.k] + (KINDS[p.k].side === 'floor' && N.day[p.k] ? ` It costs ${money(N.day[p.k])} a day.` : '');
  const fixed = stays(p), canLine = p.k === 'gate' || p.k === 'cafe' || p.k === 'cart' || p.k === 'shop' || p.k === 'lounge', lock = p.k === 'gate' && d && !(p.from > S.day);
  const c = card(p.k === 'lounge' ? `Lounge. ${money(S.money)}` : name, p.k === 'lounge' ? loungeBox() : null, p.k === 'lounge' ? feeRow(p) : null, p.k === 'lounge' ? earnBox(el, earn) : null, p.k === 'lounge' && !d ? null : el('p', '', info), p.k === 'lounge' ? null : earnBox(el, earn), row(canLine && !p.shut && btn(p.rope?.length ? 'Redraw line' : 'Draw line', 'go', () => startLine(sel.key), 'drawline'), p.k === 'bath' && d && btn('Clean it now', 'go', () => callCleaner({ bath: sel.key, tile: T(p.x, S.w - 1) }), 'cleannow'),
    p.k === 'gate' && canCopy(S, sel.key) && copyButton(),
    p.k === 'gate' && btn(p.shut ? 'Open again' : 'Close gate', '', () => { if (doIt({ a: 'shut', key: sel.key })) { play.good(); if (d) tell('From tomorrow on', 2.2); refresh(); } }, 'shut'), (canLine && p.k !== 'gate') && btn(p.k === 'cart' ? 'Turn it around' : 'Swap in and out', '', () => { if (doIt({ a: 'flip', key: sel.key })) { play.good(); refresh(); } }, 'flip'), fixed && el('small', '', `${WHY.stays}.`), !fixed && !lock && btn('Move', '', () => startPlace(p.k, p), 'move'), !fixed && !lock && btn(`Remove, get ${money(N.price[p.k] * N.back)}`, '', () => { if (doIt({ a: 'remove', key: sel.key })) { play.rub(); setMode('idle'); } }, 'remove'), lock && el('small', '', 'Gates move in the evening.'), p.k === 'lounge' && btn('What is it?', '', () => explain('lounge', 0, true), 'what'))); earnHead(el, c, earn); if (p.k === 'lounge') c.style.gridAutoRows = 'max-content'; if (p.k === 'lounge' && H > W) { c.style.maxHeight = `${Math.round(H * 0.56)}px`; c.style.overflowY = 'auto'; c.style.touchAction = 'pan-y'; } return c;
}
const copyButton = () => { const b = btn('Copy to all', '', copyLines, 'copyline'); b.setAttribute('aria-label', 'Copy this line to all other gates'); return b; };
function copyLines() { const q = sameLine(G.S, sel.key); if (!doIt({ a: 'copyline', key: sel.key })) return; play.build(); setMode('idle'); tell(copySays(G.S, q), 7); } // back to the map: there you see the lines, and Undo
const boxOf = (p) => { const { side, size } = KINDS[p.k]; return side === 'run' ? [p.x, p.k === 'gate' ? -DEEP : -0.4, p.x + size, 0] : side === 'wall' ? [p.x, G.S.w, p.x + size, G.S.w + 2] : [p.x, p.y, p.x + size, p.y + KINDS[p.k].deep]; };
function callCleaner(o) { if (!G.S.cleaners) { tell('No cleaner yet. Hire one in Manage', 3, 'no'); return; } act(G, { a: 'call', ...o }); tell('A cleaner is on the way', 2.2); play.good(); saveSoon = 1.5; }
function openDoors() {
  if (slot === 'practice' && G.S.day > 1) return endGuide(); // practice is one day long
  if (doIt({ a: 'open' })) { marks = []; setMode('idle'); paused = false; acc = 0; seenEvent = outSeen = null; outFloats = []; count('days'); const d = today(); if (slot !== 'practice' && !data.dates.includes(d)) data.dates.push(d); play.joined(); nextCall = 20; home(); save(); }
}

// ---------- the evening ----------
const bar = (name, v, max = 10, text = v.toFixed(1)) => { const b = el('div', 'bar'); b.style.setProperty('--v', Math.max(0, Math.min(100, v / max * 100))); b.append(el('span', '', name), el('span', '', text), el('i')); return b; };
function openPanel(body, ...foot) { life.close(); $('body').replaceChildren(...body.filter(Boolean)); $('foot').replaceChildren(...foot.filter(Boolean)); $('panel').hidden = false; $('body').scrollTop = 0; home(); }
const goalBars = () => { const b = el('div'); b.style.display = 'grid'; b.style.gap = '5px'; for (const q of goals(G.S)) { const pr = q.k.startsWith('profit'), x = bar(`${q.ok ? '✓ ' : ''}${q.name}`, pr ? (q.ok ? 1 : 0) : q.now, q.need, pr ? (q.past ? money(q.now) : 'not yet') : q.k === 'stars' ? `${q.now.toFixed(1)} now` : q.k === 'earn' ? `${money(q.now)} last` : `${q.now.toLocaleString('en-US')} now`); if (!q.ok) x.style.setProperty('--c', '#d99a1c'); b.append(x); } return b; };
function evening() {
  below.close();   const r = G.S.history.at(-1), S = G.S; marks = [r.helped, r.hurt].map((h, i) => ({ x: h.x, y: h.y, good: !i, below: h.below })).filter((h) => !h.below); alerts = []; paused = false; count('bags', r.hall?.bags || 0); count('loaded', r.low?.loaded || 0); count('leftBehind', r.low?.missed || 0); count('parked', (r.out?.near || 0) + (r.out?.far || 0)); count('rides', r.out?.rode || 0); outWarn = []; outFloats = []; const b = data.best[S.ch], won = S.result === 'won' && S.endDay === S.day, over = S.result && S.endDay === S.day;
  if (over) { count(won ? 'won' : 'missed'); if (!b || (won && !b.won) || (won === b.won && r.score > b.score)) data.best[S.ch] = { score: r.score, won, day: S.day }; }
  setMode('idle'); save(); if (won) { play.best(); burst(90); } else if (over) play.bad(); else play.joined();
}
// What still helps today. When nothing does: what to do for tomorrow.
const nowFix = (f) => { const S = G.S, grow = lineRoom(S), next = outlook(S).fix; return f.peak > f.room && S.main.length < 6 ? 'Draw a longer line now' : S.lanes < N.maxLanes ? 'Open a lane now' : grow ? 'A longer line helps a little' : `Every lane is open and the line has no more room${next ? `. For tomorrow: ${next[0].toLowerCase()}${next.slice(1)}` : ''}`; };
const secSign = (fix) => (/^Draw/.test(fix) ? 'Line too short' : /^Open/.test(fix) ? 'Too few lanes' : /^Close/.test(fix) ? 'Too many gates' : 'Security too slow'); // the sign says what the advice says
const soonBox = () => { const f = soon(), k = LEVEL[f.level]; return el('p', 'load' + k[0], f.level ? `The next minute: ${secs(f.wait)} in line. ${nowFix(f)}.` : 'No long line coming in the next minute.'); };
const ahead = (r) => { const f = outlook(G.S); return el('p', 'load' + LEVEL[f.level][0], `Security${r.worst === undefined ? '' : `: the longest wait was ${r.worst > 60 ? 'over a minute' : `${Math.round(r.worst)} s`}`}. Tomorrow it ${LEVEL[f.level][1]}: ${secs(f.wait)}.${f.level && f.fix !== r.hurt.fix ? ` ${f.fix}.` : ''}`); }; // the evening before: time to do something about it
function nextLine() { // the next upgrade: how far off it is
  const S = G.S, all = coming().filter((q) => !owned(S, q)), k = all.find((q) => unlocked(S, q) && !data.offered[slot]?.[q]) || all.find((q) => !unlocked(S, q)) || all[0]; if (!k || S.day < 2 || slot === 'practice') return null; const o = far(k);
  return el('p', 'load', unlocked(S, k) ? `${CARDS[k].news.replace(/^New: /, '')} It is in Build.` : `${titleOf(k)}: ${o.now} of ${o.n} ${CARDS[k].so}. Then you can build one.`);
}
function lowLine(r, over) { // the baggage level in the evening
  const S = G.S; if (S.pend.baggage) return el('p', 'load', 'Your baggage level is ready in the morning.'); if (!level(S)) return null; const q = r.low, did = q ? `Baggage level: ${q.loaded} bags on their planes, ${q.missed} left behind${q.late ? `, ${q.late} came down too late` : ''}.` : 'The baggage level was closed.';
  if (over || !bagsOn(S)) return el('p', 'load', did); const f = outlookBags(S); return el('p', 'load' + LEVEL[f.level][0], `${did} ${lowAhead(f)}`);
}
function hallLine(r, over) { // the ticket hall in the evening: how it went and what comes
  const S = G.S, f = tix(S) || S.pend.tickets ? outlook(S).hall : null; if (slot === 'practice' || !f) return null;
  if (S.pend.tickets) return el('p', 'load', 'Your ticket hall opens in the morning.'); const did = r.hall ? `Ticket hall: ${r.hall.bags} bags, the longest wait was ${r.hall.worst > 60 ? 'over a minute' : `${Math.round(r.hall.worst)} s`}.` : 'The ticket hall was closed.'; if (over || tix(S).shut) return el('p', 'load', did);
  return el('p', 'load' + LEVEL[f.level][0], `${did} Tomorrow it ${LEVEL[f.level][1]}: ${secs(f.wait)}.${f.level && f.fix !== r.hurt.fix ? ` ${f.fix}.` : ''}`);
}
const star = (v) => (Math.floor(v * 10 + 1e-6) / 10).toFixed(1); // rounded down, like the goal
function showReport() {
  mode = 'report'; peek = null; toast = null; floats = []; refresh(); const S = G.S, over = !!S.result && S.endDay === S.day, r = S.history.at(-1), prev = S.history.at(-2), c = C(), won = S.result === 'won', left = c.days - S.day;
  const why = (h, bad) => { const b = btn('', bad ? 'why bad' : 'why', () => { if (h.below && level(S)) return goDown(h.x); $('panel').hidden = true; mode = 'peek'; peek = h; refresh(); home(); }); b.append(el('b', '', bad ? '!' : '+'), el('span', '', (h.below ? 'Baggage level: ' : h.out ? 'Outside: ' : '') + h.text + (h.fix ? `. ${h.fix}.` : '.'))); return b; };
  const m = r.money, cash = el('div', 'money'), add = (a, v, t) => cash.append(el('span', t ? 't' : '', a), el('span', t ? 't' : '', `${v > 0 ? '+' : ''}${money(v)}`)); add('Fares', m.fares); if (m.bags !== undefined) add('Bag fees', m.bags); if (m.ontime !== undefined) add('Bags on time', m.ontime); if (m.lostbags) add('Bags left behind', m.lostbags); if (m.parking !== undefined) { add('Parking', m.parking); add(bus(S) ? 'Car parks and buses' : 'Car park costs', m.outside); } add('Food and shops', m.food + m.shop); if (m.lounge !== undefined) add('Lounge guests', m.lounge); if (m.tower !== undefined) add('Planes on time', m.tower); add('Building and places', m.hall + m.places); add('Staff', m.staff); if (m.loan) add(c.rent ? 'Rent' : 'Loan', m.loan); add(r.profit >= 0 ? 'Profit' : 'Loss', r.profit, true);
  const three = el('div', 'three'); three.append(bar('Ease', r.ease), bar('Comfort', r.comfort), bar('Profit', r.profitBar)); const best = Math.max(0, ...S.history.slice(0, -1).map((h) => h.score)), up = r.stars - r.was;
  const missedLine = `${r.flown} flew, ${r.missed} missed their plane${r.missed ? `. Mostly: ${causeText(r.cause)}` : ''}.`;
  if (r.check?.pay) add(`From ${c.airline}`, r.check.pay);
  const h = el('h2', '', over ? (won ? 'You did it!' : 'Time is up') : `Evening of day ${S.day}`); h.style.fontSize = over ? '24px' : '18px';
  const short = goals(S).filter((q) => !q.ok).map((q) => (q.k === 'earn' ? `${money(q.now)} of ${money(q.need)} in a day` : q.k === 'stars' ? `${q.now.toFixed(1)} of ${q.need} stars` : q.k.startsWith('profit') ? `no ${q.name.slice(2)}` : `${q.now.toLocaleString('en-US')} of ${q.need.toLocaleString('en-US')} ${{ flown: 'people flown', saved: 'planes saved' }[q.k] || 'gates'}`));
  const lead = over ? (won ? `${c.name} works${left > 0 ? `, with ${left} day${left > 1 ? 's' : ''} to spare` : ''}. Final score ${r.score}.` : `You got to ${short.join(', and ')}. Final score ${r.score}.`) : left > 0 && !S.result ? `${left} day${left > 1 ? 's' : ''} left` : '';
  const still = nextLevel(data.best, S.ch), other = still || nextLevel({}, S.ch); // one that is still to be won, or else simply the one after this
  openPanel([h, lead && el('p', '', lead), goalBars(), over ? null : stuckLine(), checkLine(r, over), coachLine(), el('p', '', `${missedLine} ${star(r.was) === star(r.stars) ? `Stars held at ${star(r.stars)}` : `Stars went ${up > 0 ? 'up' : 'down'}: ${star(r.was)} to ${star(r.stars)}`}.`), why(r.helped), why(r.hurt, true), life.button(), over ? null : orderList(), over ? null : ahead(r), adsReport(extras, r), loungeLine(r, over), hallLine(r, over), lowLine(r, over), outLine(r, over), sky.evening(r, over), nextLine(), ...life.earned(), el('p', '', `Score ${r.score}${prev ? (r.score > best ? '. Your best day yet' : `. Best day ${best}`) : ' of 1,000'}`), three, el('p', '', `The weakest bar pulls the score down most. Tonight that was ${[['Ease', r.ease], ['Comfort', r.comfort], ['Profit', r.profitBar]].sort((a, b) => a[1] - b[1])[0][0]}.`), cash],
    ...(over ? [btn('Try again', won ? '' : 'main', () => restart(S.ch), 'again'), btn('Play on', '', () => { count('playOns'); morning(); }, 'playon'), btn(`${still ? 'Next: ' : ''}${CHALLENGES[other].name}`, won ? 'main' : '', () => { save(); startScreen(other); }, 'other')] : [stuck(S) && btn('Start over', '', () => confirm2(`Start ${c.name} again from day 1?`, 'Start over', () => restart(S.ch)), 'anew'), btn(stuck(S) ? 'Play on' : `Get ready for day ${S.day + 1}`, 'main', morning, 'next')]));
}
// Challenges with yearly checks or with rent: what the airline looks for, how that went, and the rent that goes up with the year.
const wish = (q) => parts(G.S, q).map((x) => x.name).join(' and ');
function checkLine(r, over) {
  const S = G.S, c = C(), next = nextCheck(S), up = c.rent && S.day % SEASONS.length === 0 && loanOf({ ch: S.ch, day: S.day + 1 }) - loanOf(S), out = []; if (!c.checks && !c.rent) return null;
  if (r.check) out.push(r.check.ok ? `${c.airline} likes what it sees and pays ${money(r.check.pay)}.` : `${c.airline} wanted ${wish(c.checks.find((q) => q.day === r.day))}. No money this time.`);
  if (over) return r.check ? el('p', r.check.ok ? 'load' : 'load mid', out[0]) : null; if (next) out.push(`Next check, day ${next.day}: ${wish(next)}. It pays ${money(next.pay)}.`); const then = r.profit - up; if (up) out.push(`From tomorrow the rent is ${money(loanOf({ ch: S.ch, day: S.day + 1 }) - c.loan)} a day.${c.checks ? '' : ` Today you ${r.profit < 0 ? 'lost' : 'made'} ${money(Math.abs(r.profit))}. A day like this would then ${then < 0 ? 'lose' : 'make'} ${money(Math.abs(then))}.`}`);
  return out.length ? el('p', (r.check && !r.check.ok) || (up && !c.checks && then <= 0) ? 'load mid' : 'load', out.join(' ')) : null;
}
// When the goal is out of reach for certain: explained once, kindly, with a way to start over. After that, only a short line. Deep in debt is not the end: that only says it will be hard.
let hopeless = null; // the game and the evening it was explained
function stuckLine() {
  const S = G.S, q = stuck(S), c = C(); if (slot === 'practice') return null; if (!q) return deep(S) ? el('p', 'load mid', 'The debt is deep now. This will be hard to turn around.') : null; if (hopeless?.game === `${S.ch} ${S.seed}` && S.day > hopeless.day) return el('p', 'load', 'You are playing on for fun. You can start over any time.'); hopeless = { game: `${S.ch} ${S.seed}`, day: S.day }; const said = { gates: q.k === 'gates' && `${q.more} more gate${q.more > 1 ? 's' : ''} would cost ${money(q.cost)} or more. That is out of reach in the days that are left.`, stars: `${c.goal.stars} stars are out of reach in the days that are left.`, flown: q.k === 'flown' && `${q.more.toLocaleString('en-US')} more people can't fly in the days that are left.`, profit: q.k === 'profit' && `${q.what} did not work out, and the goal needs it.` };
  return el('p', 'load mid', `${said[q.k]} It happens to every builder. Start over with what you know now, or play on just for fun.`);
}
const PLURAL = { window: ['a big window', 'big windows'], bath: ['a bathroom', 'bathrooms'], cafe: ['a café', 'cafés'], shop: ['a shop', 'shops'], seats: ['seats', 'rows of seats'], gate: ['a gate', 'gates'], lounge: ['a lounge', 'lounges'], open: ['a closed gate to open again', 'closed gates to open again'], clean: ['a cleaner', 'cleaners'] };
function coachLine() { // what to do first, in challenges where someone gives advice
  const S = G.S, list = slot === 'practice' || stuck(S) ? [] : coach(S); if (!list.length) return null; let long = false; const name = (q) => { if (q.sell) return `sell ${PLURAL[q.sell][0]} and put ${PLURAL[q.k][0]} there`; const t = q.k === 'wide' ? 'a wider hall' : q.n > 1 ? `${q.n} ${PLURAL[q.k][1]}` : PLURAL[q.k][0]; if (q.room || long) return t; long = true; return `a longer hall with ${t}`; }, [a] = list, and = list.slice(1), own = C().airline, says = own ? `${own} says: first` : 'What comes first:';
  if (a.k !== 'mend') { const first = name(a), more = and.map(name); return el('p', 'load', `${says} ${first}${more.length ? `, then ${more.join(' and ')}` : ''}.${a.k === 'gate' && S.money < N.price.gate + (a.room ? 0 : priceOf(S, 'long')) ? ' Save up for it.' : ''}`); }
  const what = a.cause ? causeText(a.cause) : `${own ? 'this. ' : ''}${a.below ? 'Baggage level: ' : a.out ? 'Outside: ' : ''}${a.text}`; return el('p', 'load mid', `${says} ${what}.${a.fix ? ` ${a.fix}.` : ''}${and.length ? ` Then ${and.map(name).join(' and ')}.` : ''} New gates can wait.`);
}
function checkList() { // on the goal card
  const S = G.S, c = C(), l = el('div', 'checks'), row = (a, b) => l.append(el('span', '', a), el('span', '', b)), year = yearOf(S.day) - 1; if (!c.checks && !c.rent) return null;
  if (c.checks) { row(`${c.airline} checks once a year`, 'Pays'); for (const q of c.checks) { const h = S.history.find((r) => r.day === q.day)?.check; row(`${h ? (h.ok ? '✓' : '×') : '○'} Day ${q.day}: ${wish(q)}`, h && !h.ok ? 'missed' : money(q.pay)); } }
  c.rent?.forEach((n, i) => { if (!c.checks || i === year || i === year + 1) row(c.checks ? `Rent in year ${i + 1}` : `Rent ${i < c.rent.length - 1 ? `days ${i * SEASONS.length + 1} to ${(i + 1) * SEASONS.length}` : `from day ${i * SEASONS.length + 1}`}${i === Math.min(year, c.rent.length - 1) ? ', now' : ''}`, n ? `${money(n)} a day` : 'none'); }); return l; // without checks the rent is the whole story, so every year is there
}
function orderList() { // in an airport you took over: what is in order by now, and what isn't
  const list = inspect(G.S, live() ? outlookOut(G.S) : outNext(true)); if (!list.length) return null; const l = el('div', 'order'), n = list.filter((q) => q.ok).length; l.append(el('b', '', `In order: ${n} of ${list.length}`));
  for (const q of list) l.append(el('span', q.ok ? 'ok' : '', `${q.ok ? '✓' : '○'} ${q.name}`)); return l;
}
function morning() { nextMorning(G); $('panel').hidden = true; setMode('idle'); home(); save(); }
function showGoal(page) { // tap the strip. `page`: which of its pages, see today-ui.js
  const c = C(), S = G.S; setMode('idle'); mode = 'goal'; const h = S.history.slice(-8), t = el('p', '', h.length ? `Scores so far: ${h.map((r) => r.score).join(', ')}` : 'Your score shows up each evening.');
  const story = el('p', '', `${c.story} You have until the end of day ${c.days}. One day is a season.`); openPanel([el('h2', '', `${c.name}`), ...(guiding() ? [goalBars(), story] : [story, goalBars()]), coachLine(), checkList(), orderList(), loadBox(), lounges(S).length ? loungeBox() : null, tix(S) ? hallBox() : null, level(S) ? lowBox() : null, outThere() ? outBox() : null, t, guiding() ? null : btn('Show me how', 'soft', () => { save(); startGuide(); }, 'showhow'), el('p', '', 'Stars rise with Ease (short waits, no jams, nobody late) and Comfort (needs met, seats, clean floors, a view). More stars, fuller planes.')], btn('Start screen', '', () => { save(); startScreen(); }, 'tostart'), btn('Back', 'main', () => { setMode('idle'); home(); }, 'back')); refresh(); $('panel').hidden = false;
  life.open(page);
}
function burst(n) { if (calm.matches) return; for (let i = 0; i < n; i++) confetti.push({ x: W / 2, y: H * 0.35, vx: (Math.random() - 0.5) * 520, vy: -120 - Math.random() * 330, r: Math.random() * 6, c: ['#ffd23f', '#e4572e', '#2e86ab', '#5fc7b4', '#fff'][i % 5], t: 2.4 }); }

// ---------- start screen ----------
let opening = null; // a day that is being played again, from the morning to where it was saved
function enter(ch) {
  const g = data.games[ch]; if (!g.later) return go(ch); if (opening) return; opening = ch; const c = el('div', 'card'); c.append(el('p', '', 'Getting your day back')); c.id = 'opening'; $('ask').replaceChildren(c); $('ask').hidden = false;
  const then = () => { opening = null; $('ask').hidden = true; if (data.games[ch] !== g) return; data.games[ch] = ready(g); go(ch); }; requestAnimationFrame(() => setTimeout(then)); // the words first
}
function go(ch) { letGo(); below.close(); lowBad = outBad = outSeen = outAhead = null; outKey = ''; outWarn = []; outFloats = []; place = 'in'; stop = null; cx = down() ? HX : HX - 1.75; seeAll = false; slot = ch; G = data.games[ch]; screen = 'game'; who = toast = null; movedFor = 0; tipSize = ''; if (ch !== 'practice') data.last = ch; $('start').hidden = true; marks = []; floats = []; confetti = []; speed = 1; stripKey = ''; seenEvent = null; sel = null; mode = 'idle'; $('panel').hidden = true; if (G.S.phase === 'report') { showReport(); home(true); return; } paused = live(); refresh(); home(true); refresh(); home(true); if (live() && !guiding() && !owed()) tell('Welcome back. Tap Play to go on', 5); }
function begin(ch) { slot = ch; delete data.moved[ch]; delete data.offered[ch]; count('starts'); data.games[ch] = newGame(ch, CHALLENGES[ch].seed + (data.counts.starts > 1 ? data.counts.starts * 7 : 0)); if (ch === 'pebble' && (!data.intro.seen || (data.intro.on && data.intro.slot === ch))) data.intro = intro.start(ch); save(); enter(ch); if (C().given) handOver(); else if (!told.line && !guiding()) startLine('main'); }
function restart(ch) { count('restarts'); begin(ch); }
function confirm2(text, yes, fn) { const c = el('div', 'card'); c.append(el('p', '', text), row(btn(yes, 'main', () => { $('ask').hidden = true; fn(); }, 'yes'), btn('Keep it', '', () => { $('ask').hidden = true; }, 'keep'))); $('ask').replaceChildren(c); $('ask').hidden = false; }
// A region and a card open and close with a tap. What was tapped stays under the finger (only a list that is at its very top can't follow), and for a moment nothing else takes a tap: the second of two quick ones must not land on Start, or on whatever came to lie there.
let calmFor = 0; function onlyThis(b) { const s = $('start'); for (const o of s.querySelectorAll('.tapped')) o.classList.remove('tapped'); b?.classList.add('tapped'); s.classList.add('wait'); clearTimeout(calmFor); calmFor = setTimeout(() => s.classList.remove('wait'), 350); }
const roomFor = (at) => { const s = $('start'), end = s.lastChild; return Math.max(0, at + s.clientHeight - end.offsetTop - end.offsetHeight - parseFloat(getComputedStyle(s).paddingBottom)); }; // what has to be below the last buttons so that the list can slide as far as `at`
function underFinger(b, change) { const s = $('start'), was = b.getBoundingClientRect().top; change(); const at = s.scrollTop + b.getBoundingClientRect().top - was, room = roomFor(at); s.lastChild.style.marginBottom = room ? `${Math.ceil(room) + 1}px` : ''; s.scrollTop = at; onlyThis(b); } // a list that got shorter would slide down. The empty room holds it, and goes again as you slide back up
$('start').onscroll = () => { const s = $('start'), { style } = s.lastChild || {}, have = parseFloat(style?.marginBottom) || 0; if (have) { const room = roomFor(s.scrollTop); if (room < have) style.marginBottom = room ? `${room}px` : ''; } };
function openRegion(key, is) { const list = $(`levels-${key}`); if (is && !list.firstChild) list.append(...regions().find((r) => r.key === key).levels.map(levelCard)); list.hidden = !is; $(`region-${key}`).setAttribute('aria-expanded', is); } // its cards are made when it opens for the first time: a hundred at once would be slow
function openCard(ch) { for (const k of $('cards').querySelectorAll('.card')) { const is = k.dataset.ch === ch; k.classList.toggle('open', is); k.lastChild.hidden = !is; k.querySelector('.head').setAttribute('aria-expanded', is); } } // one at a time. Null: none
function showCard(ch) { openRegion(CHALLENGES[ch].region, true); openCard(ch); const h = $(`open-${ch}`); h.closest('.card').scrollIntoView({ block: 'nearest' }); return h; }
function levelCard(ch) { // the one place where a level is offered. Nothing is locked. A closed card says what it is, how hard and how long, or how it was won
  const c = CHALLENGES[ch], g = data.games[ch], b = data.best[ch], k = el('div', b?.won ? 'card won' : 'card'), more = el('div', 'more'), h = el('h3'); k.dataset.ch = ch; more.hidden = true;
  const head = btn('', 'head', () => { underFinger(head, () => openCard(more.hidden ? ch : null)); if (!more.hidden) k.scrollIntoView({ block: 'nearest' }); }, `open-${ch}`); head.setAttribute('aria-expanded', false); // unless the card would end below the screen
  head.append(el('span', '', c.name), el('span', b?.won ? 'tag won' : 'tag', b?.won ? '✓ Won' : g && !g.S.result ? `Day ${g.S.day}` : c.kind), el('small', 'how', `${c.level}, ${c.days} days, about ${c.days * DAY_TAKES} min`)); if (b?.won) head.append(el('small', 'did', `Won on day ${b.day}, score ${b.score}`)); h.append(head);
  const ul = el('ul'); for (const x of [c.goal.gates && `${c.goal.gates} working gates`, c.goal.stars && `${c.goal.stars} stars`, c.goal.flown && `${c.goal.flown.toLocaleString('en-US')} people flown`, c.goal.saved && `${c.goal.saved} planes saved by you`, c.goal.earn && `${money(c.goal.earn)} profit in a day`, c.goal.profitDays && `A profit on days ${c.goal.profitDays.join(' and ')}`].filter(Boolean)) ul.append(el('li', '', x));
  more.append(el('p', '', c.story), el('p', '', c.days % SEASONS.length ? `By the end of day ${c.days}:` : `By the end of year ${yearOf(c.days)} (${c.days} days):`), ul); const rent = rentSays(c); if (rent) more.append(el('p', '', rent)); if (ch === 'pebble' && !data.intro.seen) more.append(el('p', 'load', 'New here? This one shows you how to play, step by step.')); if (c.after && !g && !b && !data.best[c.after]?.won) more.append(el('p', 'load', `${c.given ? 'This one has everything at once.' : 'This one is long and hard.'} ${CHALLENGES[c.after].name} is good practice for it.`)); if (b) more.append(el('p', '', `${b.won ? `✓ Won on day ${b.day}` : 'Not won yet'}. Final score ${b.score}.`));
  more.append(g ? row(btn(`Continue, day ${g.S.day}`, 'main', () => enter(ch), `go-${ch}`), btn('Start over', '', () => confirm2(`Start ${c.name} again from day 1?`, 'Start over', () => restart(ch)), `re-${ch}`)) : row(btn('Start', 'main', () => begin(ch), `go-${ch}`))); k.append(h, more); return k;
}
function regionBox(r) { // its name, a line about it and how many are won. A tap opens it, with all its cards closed, and the others stay as they are
  const box = el('section', 'region'), list = el('div', 'levels'), h = el('h2'), n = wonIn(r, data.best), all = r.levels.length; list.id = `levels-${r.key}`; list.hidden = true;
  const bar = btn('', 'place', () => { underFinger(bar, () => { if (list.querySelector('.open')) openCard(null); openRegion(r.key, list.hidden); }); if (!list.hidden) (list.children[1] || list.firstChild).scrollIntoView({ block: 'nearest' }); }, `region-${r.key}`); bar.setAttribute('aria-controls', list.id);
  bar.append(el('span', '', r.name), el('small', '', r.line), el('b', '', n === all ? `✓\u00A0${all > 1 ? 'All ' : ''}${n}\u00A0won` : `${n}\u00A0of\u00A0${all} won`)); h.append(bar); box.append(h, list); return box;
}
function startScreen(pick = null) { // `pick`: a challenge to open the card of
  letGo();
  screen = 'start'; $('panel').hidden = $('say').hidden = $('guide').hidden = $('hand').hidden = true; const s = $('start'); s.hidden = false; const cards = el('div'); cards.id = 'cards';
  const list = regions(), all = list.flatMap((r) => r.levels), { last, best } = data, g = last && data.games[last], on = g ? last : null;
  // `over`: the game played last has been won or lost. One that waits for its day to be played again can't say so, but the best result can. `next`: the level to win next, and it may be the one under way.
  const over = !!on && !!(g.S.result || (g.later && best[on]?.won && best[on].day === g.S.day)), next = last && !best[last]?.won ? last : nextLevel(best, last, list);
  // Open at the start: one region, and a card only if no button at the top leads to it. The very first card needs none, because it is right there.
  const top = on === all[0] && !over, card = pick || (top ? on : on ? null : next), won = all.filter((ch) => best[ch]?.won).length;
  const many = el('small', '', won ? `${won === all.length ? `All ${won}` : `${won} of ${all.length}`} won. ` : `${all.length} challenges. `); many.append(el('span', '', 'Tap one to open it')); many.id = 'many'; many.hidden = !data.intro.seen; // someone new has one thing to read: the open card
  const goon = on && card !== on && btn(`Go on with ${CHALLENGES[on].name}, day ${g.S.day}`, over && next && next !== on ? '' : 'main', () => enter(on), 'goon'), then = next && next !== on && next !== card && btn(`Next: ${CHALLENGES[next].name}`, over ? 'main' : '', () => { showCard(next).focus({ preventScroll: true }); onlyThis(); }, 'nextup');
  cards.append(...list.map(regionBox)); const ways = goon || then ? row(...[goon, then].filter(Boolean)) : ''; if (ways) ways.id = 'ways';
  const foot = row(btn(data.intro.on ? 'Go on with the guide' : 'Show me how', '', startGuide, 'guidego'), btn('Test notes', '', showNotes, 'notes'), btn('Settings', '', () => showSettings($('ask')), 'settings0'));
  s.replaceChildren(el('h1', '', 'Grow a terminal'), many, ways, ...offlineLines, store.works ? '' : el('p', 'load mid', 'This browser won\'t save. Your terminal lasts until you leave.'), cards, foot); s.scrollTop = 0; onlyThis();
  for (const r of list) openRegion(r.key, r.levels.includes(pick || (on && !over ? on : next || on || all[0]))); openCard(card); if (card && (pick || card !== all[0])) showCard(card); // the first one is at the top already
}
function showNotes() { const c = el('div', 'card'), l = el('div', 'count'); for (const k in COUNTS) l.append(el('span', '', COUNTS[k]), el('span', '', data.counts[k])); l.append(el('span', '', 'Different dates'), el('span', '', data.dates.length)); c.append(el('h2', '', 'Test notes'), el('p', '', 'Kept only on this device.'), l, el('small', '', data.dates.length ? `Played on ${data.dates.slice(-6).map((d) => d.slice(5).replace('-', '/')).join(', ')}` : 'No days played yet'), row(btn('Close', 'main', () => { $('ask').hidden = true; }, 'closenotes'))); $('ask').replaceChildren(c); $('ask').hidden = false; }

// ---------- fingers ----------
const fingers = new Map(); let drag = null; const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function letGo() { below.letGo(); fingers.clear(); drag = null; endStroke(); endStop(); document.body.classList.remove('busy'); } // a finger we were never told about must not count as the next one's partner
const leave = () => { letGo(); if (live() && screen === 'game') { paused = true; refresh(); } save(); };
addEventListener('pagehide', leave); document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else { letGo(); inFront(); } }); addEventListener('pageshow', () => { letGo(); inFront(); }); for (const n of ['blur', 'orientationchange']) addEventListener(n, () => letGo());
const tileAt = (p) => { const [x, y] = toWorld(view, ...p); return x < (G && tix(G.S) ? -TW : 0) || y < -DEEP || y >= 8 || x >= STRIDE ? -1 : T(Math.floor(x), Math.floor(y)); };
function nearTail(p) { // is this finger on the end of the line being drawn?
  const r = ropeOf(line.S, line.key), l = linesOf(line.S).find((q) => q.key === line.key), e = l.rope.at(-1), [a, b] = toScreen(view, X(e) + 0.5, Y(e) + 0.5), t = tileAt(p); return Math.hypot(a - p[0], b - p[1]) < 42 ? 'tail' : l.rope.includes(t) ? 'mid' : r.length < 0 ? null : null;
}
function strokeTo(p) {
  let t = tileAt(p); if (t < 0 || t === line.at) return; const l = linesOf(line.S).find((q) => q.key === line.key), r = ropeOf(line.S, line.key).slice(), n = r.length; line.at = t;
  const why = drawTo(line.S, line.key, r, l.front, t), m = ropeOf(line.S, line.key).length; if (m > n) play.tile(m); else if (m < n) play.rub(); if (why && now > (line.toldAt || 0)) { line.toldAt = now + 2; tell(why === 'cut' ? 'Leave a way past for everyone else' : WHY[why], 1.8, 'no'); } if (m !== n) dock();
}
addEventListener('pointerdown', (e) => { if (e.isPrimary && fingers.size + below.fingers) letGo(); }, { capture: true }); // the first finger of a new touch, also one on a button or a box: any other is long gone
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault(); wake(); try { cv.setPointerCapture(e.pointerId); } catch { /* already gone */ } const p = pos(e); fingers.set(e.pointerId, p); if (screen !== 'game') return;
  if (fingers.size === 2) { if (line?.stroke) endStroke(); endStop(); drag = { kind: 'zoom' }; return; } if (fingers.size > 2) return; drag = { kind: 'pan', from: p, far: 0 }; glide = ['line', 'place', 'stop'].includes(mode) ? glide : null;
  if (mode === 'stop') { const [x, y] = toWorld(view, ...p), u = x - offX(); if (u > STOP.x - 1 && u < STOP.x + STOP.w + 1 && y > STOP.y - 1 && y < STOP.y + STOP.h + 1) { stop.on = true; drag = { kind: 'stop' }; glide = null; document.body.classList.add('busy'); } return; }
  if (mode === 'line') { const n = nearTail(p); if (n) { line.stroke = true; line.at = tileAt(p); if (n === 'mid' && line.at >= 0) line.start = line.at; drag = { kind: 'draw', from: p, p }; document.body.classList.add('busy'); glide = null; } } else if (mode === 'place') { drag = { kind: 'ghost' }; const [x, y] = toWorld(view, ...p); if (snap(x, y)) dockTouch(); document.body.classList.add('busy'); }
});
const dockTouch = () => { if (tool === 'gate' || tool === 'lounge') dock(); };
cv.addEventListener('pointermove', (e) => {
  const q = fingers.get(e.pointerId); if (!q || screen !== 'game') return; e.preventDefault(); const p = pos(e), dx = p[0] - q[0], dy = p[1] - q[1]; fingers.set(e.pointerId, p);
  if (fingers.size >= 2) { const o = [...fingers].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(q[0] - o[0], q[1] - o[1]), b = Math.hypot(p[0] - o[0], p[1] - o[1]); view.camX -= dx / 2 / view.zoom; view.camY -= dy / 2 / view.zoom; zoomAt(view, (p[0] + o[0]) / 2, (p[1] + o[1]) / 2, view.zoom * b / Math.max(20, a)); wandered(); return; }
  if (!drag) return; if (drag.kind === 'draw' && line?.stroke) { drag.p = p; for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) strokeTo(pos(c)); } else if (drag.kind === 'stop') stopTo(p); else if (drag.kind === 'ghost') { const [x, y] = toWorld(view, ...p); snap(x, y); drag.p = p; } else if (drag.kind === 'pan') { drag.far += Math.abs(dx) + Math.abs(dy); if (drag.far > 9) { view.camX -= dx / view.zoom; view.camY -= dy / view.zoom; clampView(); wandered(); if (sel?.p) { sel.p = null; setMode('idle'); } } }
});
function edge(dt) { // a piece or the end of a line held near the edge of the view: the hall slides along under it, for as long as the finger stays there
  if (drag?.kind === 'draw' && line?.stroke) { if (follow(view, lineArea(), frameBox(), drag, dt)) { moved = true; strokeTo(drag.p); } return; }
  const p = drag?.kind === 'ghost' && drag.p; if (!p) return; const b = frameBox(), [v, a, n, o, c, k] = down() ? [p[1], b.y, b.h, p[0], b.x, b.w] : [p[0], b.x, b.w, p[1], b.y, b.h], m = Math.min(56, n * 0.2), way = v < a + m || o < c ? -1 : v > a + n - m || o > c + k ? 1 : 0; if (!way) return;
  const by = way * 9 * dt; view.camX += by * axes.x[0]; view.camY += by * axes.x[1]; clampView(); if (snap(...toWorld(view, ...p))) dockTouch();
}
function clampView() { const [x, y] = toWorld(view, W / 2, H / 2), far = Math.min(W, H) / view.zoom / 72, w = outside() ? whole() : null, q = w ? [Math.max(w.x0, Math.min(w.x1 + 4, x)), Math.max(w.y0, Math.min(w.y1, y))] : [Math.max(front() - 2, Math.min(HX + G.S.L + 2, x)), Math.max(Math.min(-3, far - 8 - DEEP), Math.min(Math.max(4, 10 - far), y))], a = P(x, y), b = P(...q); view.camX += b[0] - a[0]; view.camY += b[1] - a[1]; }
function wandered() { glide = null; if (!moved) { moved = true; if (mode === 'idle') refresh(); } }
function lift(e) {
  if (!fingers.delete(e.pointerId)) return; document.body.classList.remove('busy'); const k = drag; drag = fingers.size ? { kind: 'none' } : null;
  if (k?.kind === 'draw') endStroke(); else if (k?.kind === 'stop') endStop(); else if (k?.kind === 'ghost') refresh(); else if (k?.kind === 'pan' && k.far <= 9 && e.type === 'pointerup') tap(k.from);
}
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, lift);
cv.addEventListener('wheel', (e) => { e.preventDefault(); if (screen !== 'game') return; zoomAt(view, ...pos(e), view.zoom * Math.exp(-e.deltaY * 0.0015)); wandered(); }, { passive: false });
for (const n of ['touchstart', 'touchmove']) cv.addEventListener(n, (e) => e.preventDefault(), { passive: false }); for (const n of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart']) document.addEventListener(n, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('#body, #start, .card')) e.preventDefault(); }, { passive: false });
addEventListener('keydown', (e) => { if (screen !== 'game' || e.repeat || (below.shown && e.key !== ' ')) return; if (e.key === ' ' && live() && mode === 'idle' && e.target === document.body) { e.preventDefault(); paused = !paused; toast = null; refresh(); } if (e.key === 'Escape' && !['report', 'peek', 'idle'].includes(mode)) setMode('idle'); });
// A tap on a gate's number, or on the round sign of a room, opens that, whoever stands behind it. While the guide asks for a passenger, passengers go first.
function gateAt(p) {
  if (outside() || (guiding() && tip?.at === 'who')) return false; const q = signUnder(view, G.S, p, alerts); if (!q) return false;
  if (q.k === 'cart' && !G.day) { const o = floorThing(G.S, ...toWorld(view, ...p)); if (o && o !== q) return false; } // with the doors closed nobody stands in front of a cart, so what is right under the finger goes before its umbrella
  play.tile(2);
  if (seeAll && long() && view.zoom < 0.3) { cx = q.x + KINDS[q.k].size / 2; seeAll = moved = false; home(); refresh(); } else setMode('card', { key: keyOf(q) }); return true; // too small to tap things: go closer first
}
function tap(p) {
  if (['line', 'stop', 'report', 'peek'].includes(mode)) return; if (mode === 'goal') { setMode('idle'); return; }
  if (gateAt(p)) return;
  for (const a of alerts) if (a.w && Math.abs(p[0] - a.sx) < a.w / 2 + 5 && Math.abs(p[1] - a.sy) < 24) return a.go();
  if (outside()) return tapOut(p); if (outThere() && toWorld(view, ...p)[0] < front() - 1.2) return goOut();
  if (seeAll && long() && view.zoom < near()) { cx = toWorld(view, ...p)[0]; seeAll = moved = false; home(); refresh(); return; } // too small to tap things: go closer first
  if (G.day) { let best = null, bd = 24; for (let i = G.day.first || 0; i < G.day.next; i++) { const q = G.day.people[i]; if (q.st >= ABOARD || (q.st === SERVED && q.line?.startsWith('bath'))) continue; const [a, b] = toScreen(view, q.x, q.y, 13), n = Math.hypot(a - p[0], b - p[1]); if (n < bd) { bd = n; best = q; } } if (best) { count('follows'); setMode('card', { p: best }); play.tile(3); if (view.zoom < 0.8) spotOn(best.x, best.y, 1); return; } }
  const S = G.S, [x, y] = toWorld(view, ...p), hit = S.pieces.find((q) => { const { side, size } = KINDS[q.k]; if (side === 'floor') return x >= q.x && x < q.x + size && y >= q.y - 0.3 && y < q.y + KINDS[q.k].deep; if (x < q.x || x >= q.x + size) return false; return side === 'run' ? y < 0.15 && y > (q.k === 'gate' ? -DEEP - 3 : -5) : y >= S.w - 0.1 && y < S.w + 2.4; }) || S.pieces.find((q) => q.rope?.includes(tileAt(p)));
  if (hit) { play.tile(2); return setMode('card', { key: keyOf(hit) }); } if (tix(S) && x < 0 && x > -TW - 1 && y > -0.9 && y < 8.6) { play.tile(2); return toHall(); } if (x > -1 && x < HX && y > -0.5 && y < 8.3) { play.tile(2); setMode('card', { sec: true }); showBox = [0, 0, HX, 8]; return; }
  const t = tileAt(p); if (G.day && t >= 0 && [t, t - 1, t + 1, t - STRIDE, t + STRIDE].some((q) => G.day.litter[q] > 0.25)) return callCleaner({ tile: [t, t - 1, t + 1, t - STRIDE, t + STRIDE].find((q) => G.day.litter[q] > 0.25) }); if (mode !== 'idle') setMode('idle');
}

// ---------- the bar beside a long hall ----------
let barKey = '';
const barSide = () => { for (const [c, on] of [['bar-under', !down()], ['bar-beside', down()]]) document.body.classList.toggle(c, on && !$('map').hidden); };
function mapBar() { // drawn again only when something on it changed
  const low = below.shown ? below.bar() : null, m = $('map'), b = low?.b || frameBox(), up = down(); if (b.quiet) b.h = Math.max(90, b.quiet); const n = Math.round(up ? b.foot - b.y - 36 : b.w); m.hidden = (below.shown ? !low : outside() || !barOn()) || n < 120 || (b.flat === false && !up) || (!low && !up && H < 420 && $('guide').offsetHeight > 0); m.style.zIndex = low ? 4 : ''; // the same bar serves both floors. On a low screen it makes way for a box that waits for an answer
  if (m.hidden) { barKey = ''; return; }
  const S = G.S, lo = low ? 0 : front(), to = HX + S.L - lo, mid = low ? low.mid : toWorld(view, b.x + b.w / 2, b.y + b.h / 2)[0], half = shown(b, low ? low.zoom : view.zoom) / 2, at = (x) => Math.max(0, Math.min(n, (x - lo) / to * n)), from = at(mid - half), end = at(mid + half), x0 = up ? W - safe.r - 44 : safe.l, y0 = up ? b.y + 26 : (b.foot ? b.foot - 10 : b.y + b.h) + 1;
  const gates = S.pieces.filter((p) => p.k === 'gate'), bad = (low ? low.bad : trouble).map((a) => { const g = gates.findIndex((p) => a.x >= p.x && a.x < p.x + 5 && /^Gate/.test(a.text)); return { g, x: a.x < 0 ? lo / 2 : a.x < HX ? HX / 2 : a.x, mild: a.mild }; });
  const key = [n, lo, up, !!low, x0, y0, from | 0, end | 0, S.L, gates.map((p) => p.x + (p.shut ? 's' : '')).join(), bad.map((q) => `${q.g} ${q.x | 0} ${q.mild}`).join()].join('|'); if (key === barKey) return; barKey = key;
  const w = up ? 44 : n, h = up ? n : 44, c = m.firstChild, g = c.getContext('2d'); Object.assign(m.style, { left: `${x0}px`, top: `${y0}px`, width: `${w}px`, height: `${h}px` }); const own = Math.min(3, Math.ceil(devicePixelRatio || 1)); if (c.width !== w * own || c.height !== h * own) { c.width = w * own; c.height = h * own; }
  g.setTransform(own, 0, 0, own, 0, 0); g.clearRect(0, 0, w, h); const box = (a, e, i, fill, line) => { g.beginPath(); if (up) g.roundRect(i, a, 44 - 2 * i, e - a, 7); else g.roundRect(a, i, e - a, 44 - 2 * i, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = 3; g.stroke(); } };
  box(0, n, 6.5, 'rgba(16,28,38,.4)'); box(0, n, 8, '#1c5a6e'); box(2, n - 2, 10, '#fff3d2'); if (lo) box(2, at(0), 10, '#bcdcae'); box(lo ? at(0) : 2, at(HX), 10, '#b4d6dc'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '14px OpenDyslexic, sans-serif';
  const mark = (x, text, fill, ink) => { const p = Math.max(11, Math.min(n - 11, at(x))), [a, e] = up ? [22, p] : [p, 22]; if (fill) { g.fillStyle = fill; g.beginPath(); g.arc(a, e, 11, 0, 7); g.fill(); } g.fillStyle = ink; g.fillText(text, a, e + 1); };
  box(Math.max(2, from), Math.min(n - 2, end), 5, 'rgba(255,200,40,.42)', '#4a3318');
  let last = -99; gates.forEach((p, i) => { const q = bad.find((o) => o.g === i), at1 = at(p.x + 2.5); if (!q && at1 - last < (up ? 15 : 20)) return; last = at1; mark(p.x + 2.5, String(i + 1), q ? (q.mild ? '#ffd23f' : '#b93a0a') : null, q && !q.mild ? '#fff' : p.shut ? '#8a93a5' : '#22304a'); }); for (const q of bad) if (q.g < 0) mark(q.x, '!', q.mild ? '#ffd23f' : '#b93a0a', q.mild ? '#22304a' : '#fff');
  m.setAttribute('aria-valuemax', gates.length); m.setAttribute('aria-valuenow', Math.max(0, gates.findIndex((p) => p.x + 5 > mid)) + 1);
}
{ const m = $('map'); let on = false; const go = (e) => { const r = m.getBoundingClientRect(), k = down() ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width; told.bar = 1; if (below.shown) return below.look(k * (HX + G.S.L)); seeAll = moved = false; if (sel?.p) setMode('idle'); view = stretch(front() + k * (HX + G.S.L - front())); glide = null; if (mode === 'place') { const b = frameBox(); if (snap(...toWorld(view, b.x + b.w / 2, b.y + b.h / 2))) dockTouch(); } };
  m.onpointerdown = (e) => { e.preventDefault(); wake(); on = true; try { m.setPointerCapture(e.pointerId); } catch { /* already gone */ } go(e); }; m.onpointermove = (e) => { if (on) go(e); }; m.onpointerup = m.onpointercancel = m.onlostpointercapture = () => { if (on) { on = false; refresh(); } };
  m.onkeydown = (e) => { const by = { ArrowLeft: -5, ArrowUp: -5, ArrowRight: 5, ArrowDown: 5 }[e.key]; if (by && G) { e.preventDefault(); if (below.shown) return below.look(below.bar().mid + by); view = stretch(middle() + by); glide = null; } }; }

// ---------- Goal, Today, People and Days behind the strip, and the strip that follows a passenger: today-ui.js ----------
const life = mountToday({
  el, btn, row, guiding, refresh, nameOf, doing, gateNo, toPerson, G: () => G, cause: causeText, open: (page) => showGoal(page), go: toPlace, idle: () => setMode('idle'), safe: () => safe, lowShown: () => below.shown, busy: () => mode !== 'idle' && !below.shown,
  shows: (p) => screen === 'game' && $('panel').hidden && !['line', 'stop', 'place', 'goal', 'report', 'peek'].includes(mode) && sel?.p !== p, // not while you draw or place something: the clock stands still then, and the map needs the room
  moved: () => { if (!moved && !below.shown && !fingers.size && mode === 'idle') home(); },
});
function toPerson(p) { const go = () => { setMode('card', { p }); if (view.zoom < 0.8) spotOn(p.x, p.y, 1); }; if (below.shown || outside()) goIn(go); else go(); }
function toPlace(q) { // from a line on Today or People to its place: the floor below, outside, a card, or a spot in the hall
  const S = G.S; if (q.low && level(S)) return goDown(q.x); if (evenings()) { $('panel').hidden = true; mode = 'peek'; peek = { x: q.x - 0.5, y: q.y - 0.5, text: q.text, fix: '', list: life.page }; life.close(); refresh(); home(); return; }
  if (q.out && outThere()) return goOut(q.out); const go = () => {
    const l = q.key && linesOf(S).find((o) => o.key === q.key); if (l && l.k in COUNTERS) return toHall(); setMode(l ? 'card' : 'idle', !l ? null : l.k === 'main' || l.k === 'fast' ? { sec: true } : { key: q.key }); if (sel?.sec) showBox = [0, 0, HX, 8]; spotOn(q.x, q.y, 0.9); refresh(); };
  if (outside()) goIn(go); else go();
}

// ---------- the baggage level: its own screen on top of this one. One clock for both floors ----------
let lowBad = null; // the worst thing going on down there
const canUndo = (where) => { const u = G.undo.at(-1); return !!u && (u.below ? 'low' : u.out ? 'out' : 'in') === where; }, TALLY = { tickets: 'halls', baggage: 'lows', parking: 'parks', shuttle: 'shuttles', tower: 'towers' }; // Undo never changes something you can't see
const cycle = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; };
const below = mountBaggage(document.body, { pace,
  S: () => G.S, d: () => G.day?.low || null, alpha: () => (paused || below.drawing ? 1 : Math.min(1, acc / DT)), leave: (go) => goUp(go), help: () => explain('baggage', 0, true), canUndo: () => canUndo('low'), places: true, t: () => anim,
  act: (a) => { const why = act(G, a); if (why) { play.bad(); return why; } saveSoon = 1.5; if (a.do === 'belt') count('lines'); if (a.do === 'takeup' || a.a === 'undo') play.rub(); else if (['belt', 'auto', 'shelf', 'fast', 'machines'].includes(a.do)) play.build(); else play.good(); return null; },
  buttons: () => (live() ? [{ id: 'lowpause', text: paused ? 'Play' : 'Pause', cls: paused ? 'go' : '', do: () => { wake(); paused = !paused; } }, { id: 'lowspeed', text: `${speed}x`, do: () => { wake(); cycle(); } }] : []),
  around: () => ({ life, dusk: dusk(), up: G.day }), safe: () => safe, signs: () => trouble.filter((a) => !a.below).map((a) => ({ ...a, mild: a.mild || a.v < 5, from: a.out ? '' : 'Inside: ' })), // what goes on elsewhere meanwhile. Litter and hungry people can wait
});
function goDown(x) { letGo(); if (evenings()) $('panel').hidden = true; else setMode('idle'); toast = null; if (x === undefined && lowBad) x = lowBad.x; below.open(x); here('baggage', 'low', 0); }
document.body.append($('places')); // above the baggage level, too
function goUp(go) { if (!below.shown) return; letGo(); below.close(); barKey = ''; place = 'in'; resize(); if (evenings()) return showReport(); refresh(); home(true); go?.(); }
const lowAhead = (f) => `Next day: about ${f.bags} bags, ${f.missed ? `and ${f.missed} will miss their plane. ${f.fix}` : f.late ? '' : 'and all will make it'}${f.late ? `${f.missed ? '. ' : ''}${f.late} will come down too late, because the ticket hall is slow` : ''}.`;
const lowNews = () => { if (!level(G.S)) return null; if (live()) return lowBad?.level > 1 ? [`Baggage level: ${lowBad.text}`, 'no'] : null; if (!plan() || !bagsOn(G.S)) return null; const f = outlookBags(G.S); return f.level ? [`Baggage level: about ${f.missed} of ${f.bags} bags will miss their plane`, f.level > 1 ? 'no' : 'mid'] : null; };
function lowBox() { // the baggage level in a line or two
  const S = G.S, q = G.day?.low; if (q) return el('p', `load${LEVEL[lowBad?.level || 0][0]}`, `Baggage level: ${q.log.loaded} bags on their planes, ${q.log.missed} left behind.${lowBad ? ` ${lowBad.text}.` : ''}`);
  if (!bagsOn(S) || live()) return el('p', 'load', live() ? 'The baggage level is closed today.' : 'The baggage level is closed. An outside crew carries the bags.'); const f = outlookBags(S); return el('p', 'load' + LEVEL[f.level][0], `Baggage level. ${lowAhead(f)}`);
}

// ---------- outside: the car park and the shuttles, on the same map as the terminal, west of its door ----------
let place = 'in', part = 'parking', stop = null, outBad = null, inBad = null, outWarn = [], outFloats = [], outSeen = null, outAhead = null, outKey = '', outAt = 0, placeKey = ''; // `stop`: the shuttle line being drawn. `outAhead`: tomorrow, as worked out for `outKey`
const outThere = () => !!G && !!(lot(G.S) || bus(G.S)), outside = () => place === 'out' && outThere(), dayCost = (S) => running(S).total + runningOutside(S).total, AT = { parking: 'parking', kerb: 'parking', gates: 'parking', shuttle: 'shuttle', stop: 'shuttle' }; // which card has the buttons for it
const placeList = () => [outThere() && ['out', 'Outside', () => goOut(), outBad], ['in', 'Inside', () => goIn(), inBad], level(G.S) && ['low', 'Below', () => goDown(), lowBad], tower(G.S) && ['sky', 'Tower', () => goSky(), skyBad]].filter(Boolean), placesOn = () => placeList().length > 1;
function places() { // the switch. Only there when nothing else is open
  const on = screen === 'game' && mode === 'idle' && !evenings() && !guiding() && placesOn(), here = below.shown ? 'low' : outside() ? 'out' : 'in', list = on ? placeList() : [], key = list.map(([k, , , bad]) => `${k}${k === here ? '' : bad?.level || 0}`).join() + here; document.body.classList.toggle('places', on); if (!on || key === placeKey) return; placeKey = key;
  const box = $('places'), same = box.children.length === list.length; if (!same) box.replaceChildren(...list.map(([k, , go]) => btn('', '', () => { told.places = 1; if (!$(`go-${k}`).classList.contains('here')) go(); }, `go-${k}`)));
  for (const [k, name, , bad] of list) { const b = $(`go-${k}`), lv = k === here ? 0 : bad?.level || 0, text = lv ? `! ${name}` : name; if (b.textContent !== text) b.textContent = text; b.className = k === here ? 'here' : lv > 1 ? 'main' : lv ? 'warn' : ''; if (k === here) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); b.setAttribute('aria-label', lv ? `${name}: it needs you` : name); }
}
function goOut(k) { // `k`: with this card open
  if (evenings()) return; letGo(); if (below.shown) { below.close(); barKey = ''; resize(); } place = 'out'; part = 'parking'; toast = null; hallCam = false; seeAll = false; moved = false; if (k) openOut(k); else setMode('idle'); here('parking', 'out', 1);
}
function goIn(go) { if (below.shown) return goUp(go); letGo(); place = 'in'; toast = null; moved = false; setMode('idle'); go?.(); }
function openOut(k) { if (!(k === 'shuttle' ? bus(G.S) : lot(G.S))) return setMode('idle'); part = k; moved = false; setMode('card', { out: k }); home(); if (k === 'shuttle') here('shuttle', 'bus', 1); }
function outNext(at_once) { // tomorrow outside takes a moment to work out, so it is done once, soon after the last change
  const S = G.S; if (!outsideOn(S) || live()) { outAhead = null; outKey = ''; return null; } const key = JSON.stringify([slot, S.seed, S.day, S.phase, S.L, S.w, S.appeal, S.ads, S.ad, S.pend, S.ups.parking, S.ups.shuttle, S.ups.tickets?.shut, S.pieces.map((p) => p.k === 'gate' && [p.x, p.shut, p.from])]);
  if (key !== outKey) { outKey = key; outAhead = null; outAt = now + 0.3; } if (outAt && (at_once || now >= outAt)) { outAt = 0; outAhead = outlookOut(S); } return outAhead;
}
const outNews = () => { if (!outThere()) return null; if (live()) return !outside() && outBad?.level > 1 ? [`Outside: ${outBad.text}`, 'no'] : null; return plan() && outAhead?.level && outAhead.text ? [`${outside() ? 'Tomorrow' : 'Outside'}: ${outAhead.text}. ${outAhead.fix}`, outAhead.level > 1 ? 'no' : 'mid'] : null; };
const outSays = (f, short) => (f?.level && f.text ? `${f.text}. ${short ? f.fix.split(', or ')[0] : f.fix}.` : f ? 'It copes well.' : ''), did = (r) => [lot(G.S) && `${r.near} cars parked by the door`, bus(G.S) && `${r.rode} people came by shuttle`, r.missed && `${r.missed} never made it to the door`].filter(Boolean).join(', ');
function outBox() { // outside in a line or two
  const S = G.S, o = G.day?.out; if (live()) return el('p', `load${LEVEL[outBad?.level || 0][0]}`, o ? `Outside: ${o.log.fees + o.log.ffees ? `${money(o.log.fees + o.log.ffees)} from parking so far` : 'quiet so far'}.${outBad ? ` ${outBad.text}.` : ''}` : 'Outside: closed today.');
  if (!outsideOn(S)) return el('p', 'load', 'Outside: closed. People get to the door by themselves.'); const f = outNext(); return el('p', `load keep${LEVEL[f?.level || 0][0]}`, `Outside, next day: ${f ? outSays(f, true) : 'working it out.'}`);
}
function outLine(r, over) { // and in the evening
  const S = G.S, soon1 = ['parking', 'shuttle'].filter((k) => S.pend[k]).map((k) => (k === 'parking' ? 'Your car park opens in the morning.' : 'Your shuttles start in the morning.')).join(' '); if (!outThere()) return soon1 ? el('p', 'load', soon1) : null; const f = over || !outsideOn(S) ? null : outNext(true);
  return el('p', `load${LEVEL[f?.level || 0][0]}`, `Outside: ${r.out ? did(r.out) : 'closed today'}.${f ? ` Tomorrow: ${outSays(f)}` : ''}${soon1 ? ` ${soon1}` : ''}`);
}
function outCard(k) {
  const S = G.S, f = cardOutside(S, k, G.day?.out || null); if (!f) return null; const c = card(`${f.title}. ${money(S.money)}`), shut = (k === 'shuttle' ? bus(S) : lot(S)).shut, go = (a, more) => () => { if (doIt(a)) { if (more === 1) play.good(); else play.rub(); refresh(); } };
  c.classList.add('outcard'); const today = live() && !G.day.out, n = live() || shut ? null : outNext(); c.append(el('p', `load keep${LEVEL[n?.level || (live() && f.load.k >= 0.99 ? 1 : 0)][0]}`, today ? 'It opens in the morning.' : shut === 'soon' ? 'It closes tonight. Today everyone still gets in.' : shut ? `Closed. It costs nothing${live() ? ' from tomorrow on' : ''}.` : live() ? `${f.load.text}.` : `Next day: ${n ? outSays(n, true) : 'working it out.'}`));
  f.rows.forEach((r, i) => { const m = btn('−', '', go(r.less, 0), `${r.id}Less`), p = btn('+', '', go(r.more, 1), `${r.id}More`), l = ld(r.label, r.small, m, el('b', '', r.value), p); m.disabled = !r.less; p.disabled = !r.more || (r.cost > 0 && r.cost > S.money); m.setAttribute('aria-label', `Less: ${r.label}`); p.setAttribute('aria-label', `More: ${r.label}`); if (i < 2) l.classList.add('first'); c.append(l); });
  if (f.line) c.append(row(btn(`${bus(S).line.length ? 'Redraw' : 'Draw'} the line. ${f.line}`, 'go', () => { stop = { rope: bus(G.S).line.slice(), on: false }; setMode('stop'); home(); }, 'drawstop')));
  c.append(row(...f.toggles.map((t) => btn(t.text, t.on ? 'warn' : '', () => { if (doIt(t.act)) { play.good(); if (live() && /shut/.test(t.id)) { const now = (t.id === 'fshut' ? bus(G.S) : lot(G.S)).shut; tell(now === 'soon' ? 'It closes tonight' : now || !G.day.out ? 'From tomorrow on' : 'It is open', 2.2); } refresh(); } }, t.id)), btn('How it works', '', () => explain(k, 0, true), 'outhelp'))); if (H > W) { c.style.maxHeight = `${Math.round(H * 0.56)}px`; c.style.overflowY = 'auto'; c.style.touchAction = 'pan-y'; } return c;
}
function stopTo(p) { if (!stop) return; const [x, y] = toWorld(view, ...p), n = stop.rope.length, why = drawLine(stop.rope, x - offX(), y), m = stop.rope.length; if (m > n) play.tile(m); else if (m < n) play.rub(); if (why && now > (stop.toldAt || 0)) { stop.toldAt = now + 2; tell(WHY[why], 1.8, 'no'); } if (m !== n) dock(); }
function endStop() { if (!stop?.on) return; stop.on = false; document.body.classList.remove('busy'); const was = bus(G.S)?.line || []; if (stop.rope.join() !== was.join()) { count(was.length ? 'redraws' : 'lines'); doIt({ a: 'park', k: 'line', tiles: stop.rope.slice() }); } stop.rope = (bus(G.S)?.line || []).slice(); refresh(); }
function tapOut(p) {
  for (const w of outWarn) if (w.at && Math.abs(p[0] - w.at[0]) < w.at[2] / 2 + 5 && Math.abs(p[1] - w.at[1]) < 24) return openOut(AT[w.ref]); const S = G.S, [a, y] = toWorld(view, ...p), x = a - offX(), there = y > -12 && y < 16; play.tile(2);
  if (x > -0.4 && y > -8 && y < 10) return goIn(); if (there && lot(S) && x <= 0 && x > NEAR.x(lot(S).rows - 1) - 3.4) return openOut('parking'); if (there && bus(S) && x < -31) return openOut('shuttle'); if (mode !== 'idle') setMode('idle');
}
function outNewsSigns() { const e = G.day?.out?.events; if (!e) return; const from = outSeen ? e.indexOf(outSeen) + 1 : G.day.t > 1 ? e.length : 0; if (outside()) for (const v of e.slice(from)) { const o = v.k === 'cash' && outFloats.find((f) => f.k === 'cash' && f.age < 0.9 && Math.abs(f.x - v.x) < 5 && Math.abs(f.y - v.y) < 6); if (o) o.n += v.n; else outFloats.push({ ...v, age: 0 }); } outSeen = e.at(-1) || outSeen; if (outFloats.length > 24) outFloats.splice(0, outFloats.length - 24); }

// ---------- the control tower: a card beside the map, from wherever you are. tower-ui.js ----------
let skyBad = null; // would another order of planes help right now?
const sky = mountTower({ el, btn, row, card, money, play, S: () => G.S, d: () => G.day, act: (a) => doIt(a), gateNo, now: () => now, clock: () => clockButtons(), again: () => refresh(), explain: () => explain('tower', 0, true), tapped: () => { told.steer = 1; count('sent'); strip(); } });
function goSky() { if (evenings()) return; if (!tower(G.S)) return setMode('idle'); if (below.shown || outside()) goIn(); const mine = !moved || hallCam; sel = null; setMode('card', { sky: true }); if (mine) hallCam = true; moved = true; skyView(); refresh(); here('tower', 'sky', C().starts ? 1 : 0); }
function skyView() { const a = HX + 7, b = HX + G.S.L - 5, x = a < b ? Math.max(a, Math.min(b, middle())) : (HX + HX + G.S.L) / 2; cx = x; goTo({ x0: x - 8, x1: x + 8, y0: -26, y1: -3 }, 1, 0.2); } // the gates, and the planes that wait behind them
// ---------- signs of trouble: each one can be tapped ----------
const soon = () => forecast(G.S, G.day, N.soon); // the next minute or so at security
const hallSign = () => (down() ? [-TW - 0.7, 4] : [-TW / 2, -1.2]); // above the ticket hall, so nothing in it is hidden
function findAlerts() { // everywhere at once: what is in another place is said on the buttons that go there, and by a sign at the door or the stairs
  const out = findInside(), S = G.S, worst = out.find((a) => !a.below); inBad = worst ? { level: worst.mild || worst.v < 5 ? 1 : 2, a: worst } : null; const hadOut = outWarn; outWarn = G.day?.out ? warnOutside(S, G.day.out) : []; for (const q of outWarn) q.at = hadOut.find((o) => o.text === q.text && o.x === q.x)?.at; const w = outWarn[0]; outBad = !outThere() ? null : w || (plan() && outAhead?.level ? { level: 1, text: '', ref: outAhead.ref } : null);
  if (w) out.push({ v: 3 + w.level * 4, x: offX() - 0.9, y: down() ? 6 : 2.5, text: `Outside: ${w.text}`, go: () => goOut(AT[w.ref]), out: true, mild: w.level < 2 });
  return out.sort((a, b) => b.v - a.v || a.x - b.x);
}
function farSigns() { // while you are outside: the worst thing inside and below, on the terminal
  const a = inBad?.a, b = trouble.find((q) => q.below); return [a && { ...a, x: offX() + 1.5, y: 2, text: `Inside: ${a.text}`, mild: inBad.level < 2, go: () => goIn(a.go) }, b && { ...b, x: offX() + 1.5, y: 6.5 }].filter(Boolean);
}
function findInside() {
  lowBad = null; skyBad = sky.trouble(); const S = G.S, d = G.day, out = [], add = (v, x, y, text, go) => out.push({ v, x, y, text, go }), open = (key) => () => { const l = d?.w.byKey[key]; if (key in COUNTERS) return toHall(); setMode('card', key === 'main' || key === 'fast' ? { sec: true } : { key }); if (l) spotOn(X(l.front), Y(l.front), 0.9); };
  if (!d) { const f = plan() && dayN() > 1 ? outlook(S) : { level: 0 }; if (f.level > 1) add(5, 3, 1.2, secSign(f.fix), f.line ? open('main') : () => setMode('manage')); if (f.hall?.level > 1 && hallOn(S)) add(4, ...hallSign(), hallSays(f.hall.fix), open('desk')); if (plan() && bagsOn(S)) { const q = outlookBags(S); if (q.level) lowBad = { level: 1, text: '', x: q.x }; } return out.sort((a, b) => b.v - a.v); }
  if (d.low) { const a = lowBad = bagTrouble(S, d.low)[0] || null; if (a) { add(3 + a.level * 4, CHUTE, DY, `Below: ${a.text}`, () => goDown(a.x)); Object.assign(out[0], { below: true, mild: a.level < 2 }); } } else lowBad = null;
  if (skyBad) { add(3 + skyBad.level, skyBad.g + 2.5, -DEEP - 3.5, skyBad.text, () => goSky()); Object.assign(out.at(-1), { mild: true, sky: true }); }
  const q = d.rt.main.q.length, cap = d.w.byKey.main.cap, f = soon(); if (q - cap <= 3 && (f.level > 1 || (f.level && q > cap * 0.5))) { add(5 + f.level, 2.4, 1.2, f.level > 1 ? 'Too long a line soon' : 'Line is filling up', open('main')); out.at(-1).mild = true; } // before it goes wrong
  for (const l of d.w.lines) { const r = d.rt[l.key], over = r.q.length - l.cap; if (l.k === 'main' && over > 3) add(6 + over, 2.4, 1.2, l.cap < 14 ? 'Line too short' : 'Line is full', open('main')); else if (l.k in COUNTERS && over > 3) add(5 + over, ...hallSign(), `${lineName(l.k)} is full`, open(l.key)); else if (l.k === 'gate' && waitingOut(d, l.x) > 3) add(4 + waitingOut(d, l.x), l.x + 2.5, down() ? 7 : 2, `Gate ${gateNo(l.x)} is full`, open(l.key)); else if (l.k === 'gate' && over > 5) add(3 + over, l.x + 2.5, down() ? 7 : 2, `Gate ${gateNo(l.x)}: crowd at door`, open(l.key)); else if ((l.k === 'cafe' || l.k === 'shop' || l.k === 'lounge') && over > 3) add(2 + over, l.x + 2, S.w - 0.5, 'Line spills', open(l.key)); else if (l.k === 'cart' && over > 3) add(2 + over, X(l.front) + 0.5, Y(l.front) + 0.5, 'Line spills', open(l.key)); else if (l.k === 'bath' && r.shut) add(14, l.x + 2, S.w, 'Closed: dirty', open(l.key)); else if (l.k === 'bath' && r.dirt > 0.72) add(5, l.x + 2, S.w, 'Dirty', open(l.key)); else if (l.k === 'bath' && over > 5) add(2 + over, l.x + 2, S.w - 0.5, 'Bathroom is full', open(l.key)); }
  if (d.log.lounge && d.t - (d.loungeFull ?? -99) < 8 && lounges(S).length) { const p = lounges(S)[0]; add(2, p.x + 3, S.w - 0.5, 'Lounge is full', open(keyOf(p))); out.at(-1).mild = true; }
  if (d.hall && f.hall?.level > 1 && !out.some((a) => a.x < 0)) { add(5, ...hallSign(), 'Long ticket lines soon', open('desk')); out.at(-1).mild = true; }
  if (d.dirty > 0.4 && !S.cleaners) { let b = HX; for (let t = 0; t < d.litter.length; t++) if (d.litter[t] > d.litter[b]) b = t; add(4, X(b), Y(b), 'Litter', () => setMode('manage')); } if (!has('cafe') && !has('cart') && d.t > 60) add(3, HX + S.L / 2, S.w - 1, 'Nowhere to eat', () => setMode('tray'));
  return out.sort((a, b) => b.v - a.v || a.x - b.x);
}
function news() { // what just happened, as little signs on the map
  const e = G.day.events; let i = seenEvent ? e.indexOf(seenEvent) + 1 : 0; if (seenEvent === null && G.day.t > 1) i = e.length; for (; i < e.length; i++) { const v = e[i]; if (v.k === 'cash') { floats.push({ x: v.x, y: v.y, text: `+$${v.n}`, kind: 'cash', age: 0, life: 1.5 }); } else if (v.k === 'miss') { const o = floats.find((f) => f.miss && Math.hypot(f.x - v.x, f.y - v.y) < 5); if (o) { o.miss++; o.text = `${o.miss} missed it!`; o.age = Math.min(o.age, 0.6); } else floats.push({ x: v.x, y: v.y, text: 'Missed it!', miss: 1, bad: true, age: 0, life: 3 }); if (now > (news.at || 0)) { news.at = now + 1; play.bad(); } } else if (v.k === 'off') { floats.push({ x: v.g + 2.5, y: -3, text: (v.n === v.of ? `All ${v.n} aboard` : `${v.n} of ${v.of} aboard`) + (v.late ? `, ${v.late} s late` : ''), bad: v.n < v.of * 0.8 || !!v.late, age: 0, life: 2.6 }); if (v.n === v.of) play.good(); } else if (v.k === 'shut') { tell('A bathroom closed. It is too dirty', 3.5, 'no'); play.bad(); } else if (v.k === 'clean') floats.push({ x: v.x, y: v.y, text: 'Clean', age: 0, life: 1.6 }); }
  seenEvent = e.at(-1) || seenEvent; if (floats.length > 14) floats.splice(0, floats.length - 14);
}

// ---------- every frame ----------
// To spare the battery, the picture is drawn only while something moves or has just changed, and for REST seconds after that. Otherwise the page looks about ten times a second
// whether anything is different (`due`), and draws once every BEAT seconds to be safe. Small movements (`anim`: trees, steam, a ring that beats) stand still meanwhile.
// Art that moves by itself (cars, tugs): take the time only from the `t` that `draw` is given (`anim`), never from a clock or loop of its own. It then rests with the picture and goes on without a jump.
// A movement with an end that must be seen: make the first argument of `due` true until it is over, like `floats`. Never for one without an end. Anything new that changes the picture: put it in the `key`.
const cost = [], REST = 0.6, BEAT = 2, RING = 4; const dusk = () => { const d = G.day, at = d ? d.t / d.end : evenings() ? 1 : 0; return at > 0.6 ? (at - 0.6) * 0.5 : at < 0.25 && d ? -(0.25 - at) * 0.3 : 0; }; // the light of the hour: warm in the morning, blue in the evening
let loop = 0, nap = 0, rested = false, awake = 0, touched = 0, beat = 0, anim = 0, looks = '', again = false, draws = 0, roads = 0, drawnAt = 0, more = [0, 0]; // roads: the clock of the cars outside, which rests with `anim`. more: what both go on by with the next picture, so a moment that is not drawn never shows later
function next(soon) { if (soon) { clearTimeout(nap); nap = 0; loop ||= requestAnimationFrame(frame); } else if (!loop && !nap) nap = setTimeout(() => { nap = 0; loop ||= requestAnimationFrame(frame); }, 90); }
function stir(anew) { // something was touched, or may have changed. `anew`: the page was away, so whatever was planned may be lost
  const t = performance.now() / 1000; touched = t; awake = Math.max(awake, t + REST); if (rested) { rested = false; now = Math.max(now, t - 0.017); } if (anew === true) { cancelAnimationFrame(loop); loop = 0; } next(true);
}
for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'click', 'keydown', 'wheel', 'scroll', 'input', 'focus', 'resize', 'orientationchange']) addEventListener(n, () => stir(), { capture: true, passive: true });
// In front again, or the browser lost its drawings: an iPad may have thrown pictures away, now or in the next moments. Looked at a few times, and only then, because it takes a few ms.
let peeks = []; function inFront() { for (const t of peeks) clearTimeout(t); const see = () => { if (!document.hidden && remake()) { barKey = ''; again = true; stir(true); if (screen === 'game') refresh(); } }; see(); stir(true); peeks = [500, 3000].map((ms) => setTimeout(see, ms)); }
for (const c of document.querySelectorAll('canvas')) c.addEventListener('contextrestored', inFront);
function due(moving, key) { if (key !== looks) { looks = key; awake = now + REST; } if (moving) awake = Math.max(awake, now + REST); if (now >= awake && now < beat && !again) return false; if (now - drawnAt < LEVELS[pace.level].gap) return false; beat = beat === Infinity ? beat : now + BEAT; again = false; draws++; drawnAt = now; anim += more[0]; roads += more[1]; more = [0, 0]; return true; }
function frame(ms) { loop = 0; try { tick(ms); } finally { rested = now >= awake; next(!rested); } }
function tick(ms) {
  if (drawnAt === now && now) pace.saw(ms / 1000 - now, loading() || !$('ask').hidden); else pace.start(pace.wait); // two pictures in a row: how long did the first one take?
  const dt = Math.max(0, Math.min(0.1, ms / 1000 - now || 0)), t0 = performance.now(); now = ms / 1000; if (now < awake) more[0] += dt; else more = [0, 0]; if (screen !== 'game' || !G) return;
  countMoved(dt); if (warnAgain && now >= warnAgain) { warnAgain = 0; warnOn = !store.works; showWarn(); } if (saveSoon > 0) { saveSoon -= dt; if (saveSoon <= 0) save(); }
  const hold = paused || below.drawing || ['line', 'place', 'stop', 'goal', 'grow'].includes(mode) || !$('ask').hidden;
  if (live() && !hold) { acc += dt * speed; let done = false; while (acc >= DT && !done) { acc -= DT; done = step(G); } if (done) { acc = 0; evening(); } else { news(); outNewsSigns(); nextCall -= dt; if (nextCall <= 0) { nextCall = 26 + callN % 4 * 4; if (mode === 'idle' && !below.shown && $('say').hidden && !owed() && (!guiding() || intro.STEPS[data.intro.step].id === 'watch')) tell(`“${announcement(G.S.day * 5 + callN++ * 3)}”`, 6, 'call'); } save.play = (save.play || 0) + dt; if (save.play > 15) { save.play = 0; save(); } } }
  alertAt -= dt; if (alertAt <= 0) { alertAt = 0.5; const had = alerts; trouble = ['idle', 'card', 'place'].includes(mode) ? findAlerts() : []; if (outThere() && ['idle', 'card', 'manage'].includes(mode)) outNext(); alerts = mode === 'place' || (outside() && mode !== 'idle') ? [] : outside() ? farSigns() : trouble.filter((a) => (a.x >= 0 || !sel?.tix) && !(a.sky && sel?.sky)).slice(0, W > H ? 3 : 2); for (const a of alerts) { const o = had.find((q) => q.text === a.text && q.x === a.x); if (o) { a.w = o.w; a.sx = o.sx; a.sy = o.sy; } } showSay(); strip(); places(); showWarn(); if (mode === 'card' && !sel?.sky && (live() || sel?.p || sel?.out)) softCard(); }
  if (mode === 'card' && sel?.sky) sky.update();
  const run = live() && !hold, p = sel?.p; if (p && mode === 'card') { const b = frameBox(), [a, c] = P(p.x, p.y), z = view.zoom, k = 1 - Math.exp(-dt * 5); if (!glide && p.st < ABOARD) { const u = a - (b.x + b.w / 2) / z - view.camX, v = c - (b.y + b.h * 0.55) / z - view.camY; if (run || Math.abs(u) + Math.abs(v) > 0.3) { view.camX += u * k; view.camY += v * k; } moved = true; } }
  if (glide) { const k = 1 - Math.exp(-dt * 8); for (const n of ['zoom', 'camX', 'camY']) view[n] += (glide[n] - view[n]) * k; if (Math.abs(glide.zoom - view.zoom) < 0.002 && Math.abs(glide.camX - view.camX) + Math.abs(glide.camY - view.camY) < 0.6) { view = { ...glide }; glide = null; } }
  if (below.shown) { if (lens.ratio) lens.drop(); } else { if (!lens.ratio) { renew(); lens.size(W, H, view.zoom); } lens.look(dt, !!glide || fingers.size > 1, view.zoom, (r) => settle(view, W, H, r)); } dpr = lens.ratio; // only the canvas on the screen takes up memory
  if (now < awake) more[1] += dt * (live() ? (hold ? 0 : speed) : 1);
  if (below.shown) { const n = draws, ring = below.drawing && now - touched < RING; below.frame(dt, (m, key) => due(run || m || ring || unsettled(), run ? '' : `low ${G.acts.length} ${key}`)); mapBar(); barSide(); $('hand').hidden = true; if (n === draws) return; cost.push(performance.now() - t0); if (cost.length > 240) cost.shift(); return; }
  edge(dt); if (long()) mapBar(); else $('map').hidden = true; barSide(); const side = down() && !$('map').hidden ? 48 : 0;
  for (const f of floats) f.age += dt; floats = floats.filter((f) => f.age < f.life); if (outFloats.length) { for (const f of outFloats) f.age += dt; outFloats = outFloats.filter((f) => f.age < 1.6); } for (const c of confetti) { c.t -= dt; c.vy += 620 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.r += dt * 6; } confetti = confetti.filter((c) => c.t > 0);
  const S = line ? line.S : stop ? { ...G.S, ups: { ...G.S.ups, shuttle: { ...bus(G.S), line: stop.rope } } } : G.S, d = G.day, L = d ? d.litter : null, litter = []; if (L) { for (let t = 0; t < L.length; t++) if (L[t] > 0.05) litter.push([t, L[t]]); } else litter.push(...G.S.litter);
  const bubble = p ? thought(p, G.S, d) : '', knobs = line ? 'one' : plan() && mode === 'idle' && !outside() ? 'all' : null, notes = mode === 'report' || mode === 'peek' || (plan() && mode === 'idle') ? marks : [];
  const key = run ? '' : JSON.stringify([slot, place, mode, view, W, H, dpr, calm.matches, { ...S, history: 0 }, G.acts.length, d?.tick, hold, ghost, moving && keyOf(moving), line?.key, knobs, notes, alerts.map((a) => [a.text, a.x, a.y, a.mild]), outWarn.map((a) => [a.text, a.x, a.y, a.level]), showBox, spotList?.length, p?.id, bubble, safe, side]);
  if (!due(run || !!glide || lens.busy || unsettled() || fingers.size > 0 || floats.length + outFloats.length + confetti.length > 0 || ((line || stop) && now - touched < RING), key)) return pointer();
  draw(ctx, view, { S: ghost && moving ? { ...S, pieces: S.pieces.filter((q) => q !== moving) } : S, d, t: calm.matches && !d ? 1 : anim, life: roads, calm: calm.matches, alpha: hold ? 1 : Math.min(1, acc / DT), litter, spots: mode === 'place' ? spotList : null, ghost, lineKey: stop ? 'shuttle' : line?.key, out: outside(), outWarn: outside() && ['idle', 'card'].includes(mode) ? outWarn : [], outFloats, knobs, marks: notes, alerts, floats: outside() ? [] : floats, confetti, follow: p && p.st < ABOARD ? p : null, bubble, box: mode === 'card' ? showBox : null, safe, side, top: H > W ? safe.t + 52 : safe.t + 60, dusk: dusk() }, W, H, dpr);
  pointer(); cost.push(performance.now() - t0); if (cost.length > 240) cost.shift();
}
function softCard() { const c = $('dock').firstChild; if (!c) return; const n = cardFor(); if (mode !== 'card') return; const a = c.querySelectorAll('p, small, h2'), b = n.querySelectorAll('p, small, h2'); if (a.length === b.length && c.querySelectorAll('button').length === n.querySelectorAll('button').length) a.forEach((e, i) => { if (e.textContent !== b[i].textContent) e.textContent = b[i].textContent; e.className = b[i].className; }); else dock(); } // new words, same buttons: a tap is never lost
addEventListener('resize', () => { if (innerHeight > innerWidth !== H > W) letGo(); resize(); refresh(); home(true); }); addEventListener('orientationchange', () => setTimeout(() => { resize(); refresh(); home(true); }, 250)); document.fonts?.ready.then(resize);
onTurn((keep) => { letGo(); if (!G || !moved || mode === 'line') { home(true); return; } view = keep(view, W / 2, H / 2); glide = null; }); resize(); startScreen(); if (!store.works) save.told = warnOn = true; next(true);
// For the test script only.
window.lab = { below, idle: { get draws() { return draws; }, get resting() { return rested; }, again: () => { again = true; }, noBeat: () => { beat = Infinity; }, get fingers() { return fingers.size + below.fingers; }, warnNow: () => { if (warnAgain) warnAgain = now; } }, act: (a) => act(G, a), get out() { return { place, bad: outBad, inside: inBad, warn: outWarn, ahead: outAhead, stop, floats: outFloats.length }; }, get low() { return { shown: below.shown, bad: lowBad, ...below.state }; }, get G() { return G; }, get data() { return data; }, get tip() { return tip; }, get state() { return { screen, mode, step: data.intro.on ? intro.STEPS[data.intro.step].id : null, paused, speed, view: { ...view }, sel, line: line && line.key, ghost, alerts: alerts.map((a) => a.text), trouble: trouble.map((a) => ({ x: a.x, text: a.text, mild: !!a.mild })), t: G?.day?.t, cost: cost.slice() }; }, at: (x, y, z = 0) => toScreen(view, x, y, z), jump: (secs) => { while (secs > 0 && live()) { secs -= DT; if (step(G)) { evening(); break; } } seenEvent = G.day?.events.at(-1) || null; refresh(); }, set: (o) => { Object.assign(G.S, o); G.base = JSON.parse(JSON.stringify(G.S)); G.acts = []; refresh(); }, settled: () => !glide && !opening && !lens.busy, pace };
window.lab.today = Object.assign(life, { test: toPerson });
