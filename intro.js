// The guided first day: what each step says, what it points at, and when it is done. No DOM.
// It only watches. Nothing is ever locked: each step looks at the game as it is, so doing things early, late or not at all is fine.
import { N } from './numbers.js';
import { KINDS, T, X, Y, HX, DEEP, keyOf, linesOf, drawTo, spots } from './world.js';

export const fresh = () => ({ on: false, seen: false, slot: 'pebble', step: 0, did: {} }); // `seen`: started once, so it never starts by itself again
export const start = (slot) => ({ on: true, seen: true, slot, step: 0, did: {} });
export function readIntro(o, played) { // `played`: this device already has games from before there was a guide
  if (!o || typeof o !== 'object') return { ...fresh(), seen: !!played };
  const step = Number.isInteger(o.step) ? Math.max(0, Math.min(STEPS.length - 1, o.step)) : 0, did = {}; for (const k of ['goal', 'who', 'fast', 'spot']) if (o.did?.[k]) did[k] = 1;
  return { on: !!o.on, seen: !!(o.seen || o.on), slot: o.slot === 'practice' ? 'practice' : 'pebble', step, did };
}

// A way to draw a line that is allowed right now, for the player to trace.
const SNAKE = [[4, 1], [4, 0], [3, 0], [3, 1], [3, 2], [2, 2], [2, 1], [2, 0], [1, 0], [1, 1], [1, 2]].map(([x, y]) => T(x, y));
export function suggest(S, key) {
  const l = linesOf(S).find((q) => q.key === key); if (!l) return []; const x = X(l.front), y = Y(l.front);
  const ways = key === 'main' ? [SNAKE] : l.k === 'gate' ? [[[0, 1], [0, 2]]] : [...(l.k === 'cafe' ? [[[1, 0], [2, 0], [2, -1]], [[-1, 0], [-2, 0], [-2, -1]]] : [[[1, 0], [1, -1]], [[-1, 0], [-1, -1]]]), [[1, 0], [2, 0]], [[-1, 0], [-2, 0]], [[1, 0]], [[-1, 0]], [[0, -1]]];
  for (const w of ways) {
    const tiles = key === 'main' ? w : w.map(([a, b]) => T(x + a, y + b)), s = { ...S, main: key === 'main' ? [] : S.main, pieces: S.pieces.map((p) => (keyOf(p) === key ? { ...p, rope: [] } : p)) }, r = [];
    for (const t of tiles) drawTo(s, key, r, l.front, t); if (r.join() === tiles.join()) return r;
  }
  return [];
}

// f, the facts: { S, mode, live, paused, speed, line (key), rope (its tiles), drawing (a finger is on it), tool, card ('sec', 'who' or a piece's key), badSpot, people, acted, practice }
const has = (f, k) => f.S.pieces.some((p) => p.k === k), evening = (f) => f.S.phase === 'report', later = (f) => f.S.day > 1;
const lineAt = (f) => ['cafe', 'shop', 'gate'].map((k) => f.S.pieces.find((p) => p.k === k && !p.shut)).find(Boolean); // the best place to practise a second line
const CLOSE = { goal: ['#back', 'Back'], place: ['#cancel', 'Cancel'], line: ['#done', 'Done'], peek: ['#backreport', 'Back to the report'] };
const away = (f) => { const [at, name] = CLOSE[f.mode] || ['#close', 'Close']; return { text: `Tap ${name} to go on with the guide.`, at }; };
const go = (at) => (f, text) => (f.mode === 'idle' ? { text, at } : away(f)); // point at something on the main screen, or at the way back to it
const area = (p, S) => (KINDS[p.k].side === 'run' ? [p.x, -DEEP, p.x + 5, 0] : [p.x, S.w, p.x + KINDS[p.k].size, S.w + 2]);
const mainLine = (f) => { // the player may follow the dashes or draw their own shape: the words and the pointer have to fit both
  const way = suggest(f.S, 'main'), on = f.rope.every((t, i) => t === way[i]); if (!f.rope.length && !way.length) return { text: 'Drag from the ring to draw where people wait.', trace: 'main' };
  if (!on) return { text: 'Your own shape works too. A longer line holds more people. Tap Done when you like it.', at: '#done' };
  return f.rope.length < 6 || f.drawing ? { text: 'Drag from the ring, along the dashes. Without a line, a crowd slows security down.', trace: 'main' } : { text: 'Good. Two people fit on each square. Tap Done.', at: '#done' };
};
const stopped = (f) => f.live && f.paused && f.mode === 'idle' && { text: 'Time is stopped. Tap Play.', at: '#pause' };

export const STEPS = [
  { id: 'goal', done: (f, did) => did.goal && f.mode !== 'goal',
    show: (f) => (f.mode === 'goal' ? { text: 'Reach all three by the end of day 8 and you win. Tap Back.', at: '#back' } : go('#strip')(f, 'This box shows your goal and your money. Tap it.')) },
  { id: 'line', done: (f) => f.S.main.length > 0 && f.mode !== 'line',
    show: (f) => (f.mode === 'line' && f.line === 'main' ? mainLine(f)
      : f.mode === 'card' && f.card === 'sec' ? { text: 'Tap Draw line.', at: '#drawline' } : go({ box: [0, 0, HX, 8] })(f, 'Everyone goes through security first. Tap the security room.')) },
  { id: 'cafe', done: (f) => has(f, 'cafe'),
    show: (f) => (f.S.money < N.price.cafe ? { text: 'A café is next, but there is not enough money for one now. You can build it later.', next: 'Next' }
      : !spots(f.S, 'cafe').length ? { text: 'A café is next, but its wall is full. Move or remove something there if you want one.', next: 'Next' }
      : f.mode === 'tray' ? { text: 'Tap Café.', at: '#tray [data-k=cafe]' } : f.mode === 'place' && f.tool === 'cafe' ? { text: 'Drag it to a spot you like, then tap Build.', at: '#ok' } : go('#build')(f, 'People arrive hungry. Tap Build.')) },
  { id: 'rope', done: (f) => f.mode !== 'line' && f.S.pieces.some((p) => p.rope?.length),
    show: (f) => {
      const p = lineAt(f), name = p && { cafe: 'café', shop: 'shop', gate: 'gate' }[p.k], own = f.mode === 'line' && f.line !== 'main' && f.line !== 'fast'; if (!p || (!own && !suggest(f.S, keyOf(p)).length)) return { text: 'Cafés, shops and gates can have their own line too. There is no room for one here now.', next: 'Next' };
      if (own) return f.rope.length && !f.drawing ? { text: 'Good. Cafés, shops and gates can all have a line. Tap Done.', at: '#done' } : { text: 'Drag from the ring, along the dashes. Now people wait here, not in the way.', trace: f.line };
      return f.mode === 'card' && /^(cafe|shop|gate)/.test(f.card) && !f.S.pieces.find((q) => keyOf(q) === f.card)?.shut ? { text: `Give this ${f.card.startsWith('cafe') ? 'café' : f.card.slice(0, 4)} its own line. Tap Draw line.`, at: '#drawline' } : go({ box: area(p, f.S) })(f, `The ${name} needs a line too. Tap the ${name}.`);
    } },
  { id: 'clean', done: (f) => f.S.cleaners > 0 && f.mode !== 'manage',
    show: (f) => (f.mode === 'manage' ? (f.S.cleaners ? { text: 'Hired. If security gets slow, add a lane here with its +. Now tap Close.', at: '#close' } : { text: 'Tap + next to Cleaners to hire one.', at: '#cleanMore' }) : go('#manage')(f, 'Litter costs you stars. Tap Manage.')) },
  { id: 'open', done: (f) => f.live, show: (f) => go('#open')(f, 'You are ready. Tap Open the doors.') },
  { id: 'who', done: (f, did) => did.who && !(f.mode === 'card' && f.card === 'who'),
    show: (f) => (f.mode === 'card' && f.card === 'who' ? { text: 'The bubble is what they think. The card is what they are doing. Tap Close.', at: '#close' } : f.mode !== 'idle' ? away(f) : f.people ? { text: 'Tap a passenger to see what they want.', at: 'who' } : stopped(f) || { text: 'Here come your first passengers.' }) },
  { id: 'fast', done: (f, did) => did.fast, show: (f) => stopped(f) || go('#speed')(f, f.speed > 1 ? 'Twice as fast. Tap it once more.' : 'Tap 1x to make time go faster.') },
  { id: 'watch', done: () => false, show: (f) => stopped(f) || { text: 'Now watch the day. If a sign pops up, tap it. Your report comes in the evening.' } },
  { id: 'report', done: (f) => !evening(f),
    show: (f, did) => (f.mode === 'peek' ? { text: 'This is the place on the map, and what to do about it. Tap Back to the report.', at: '#backreport' } : f.mode !== 'report' ? away(f)
      : did.spot ? { text: 'You know what to fix now. Tap Get ready for day 2.', at: '#next' } : { text: 'Your evening report. + helped you, ! hurt you. Tap the !', at: '.why.bad' }) },
  { id: 'fix', done: (f) => !f.practice && (f.acted || f.live),
    show: (f) => { const h = f.S.history.at(-1)?.hurt; return { text: `${h?.fix ? `The report says: ${h.fix[0].toLowerCase()}${h.fix.slice(1)}. ` : ''}${f.practice ? 'That is the whole guide!' : 'Try that, and the airport is yours!'}`, at: f.mode === 'idle' && h?.fix ? aim(h.fix) : null, next: f.practice ? 'Finish' : 'Got it' }; } },
];
// Which button the report's advice is about. Advice about a line on the map has none.
export const aim = (fix) => (/^Tap/.test(fix) ? null : /\blanes?\b|cleaner|Fast Lane|scanner|\bads\b/i.test(fix) ? '#manage' : /^(build|another|add seats|a big window|more places)|another shop|wider|hall longer/i.test(fix) ? '#build' : null);
const at = (id) => STEPS.findIndex((s) => s.id === id);
export function note(I, f) { // things that count whenever they happen, also ahead of their step
  if (f.mode === 'goal') I.did.goal = 1; if (f.mode === 'card' && f.card === 'who') I.did.who = 1; if (f.live && f.speed > 2) I.did.fast = 1; if (f.mode === 'peek' && f.badSpot) I.did.spot = 1;
}
export function follow(I, f) { // move past everything that is done, or whose time has gone. Returns true when the step changed.
  if (!I.on) return false; const was = I.step; note(I, f);
  if (evening(f)) I.step = Math.max(I.step, at('report')); else if (later(f)) I.step = Math.max(I.step, at('fix'));
  while (I.on && STEPS[I.step].done(f, I.did)) next(I); return !I.on || I.step !== was;
}
export function next(I) { if (I.step >= STEPS.length - 1) I.on = false; else I.step++; }
export const show = (I, f) => STEPS[I.step].show(f, I.did);
