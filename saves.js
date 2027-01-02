// Saving on this device. Works the same, minus the memory, when storage is missing or refuses.
import { pack, unpack, modern } from './game.js';
import { CHALLENGES } from './numbers.js';
import { fresh, readIntro } from './intro.js';
const KEY = 'airport-terminal-test-1', COPY = 'airport-seaside-saves-1'; // COPY: where the second copy of the game kept its own games (seaside/, for the flight on 2026-12-30)
export const COUNTS = { starts: 'Challenges started', restarts: 'Tried again', won: 'Won', missed: 'Missed', days: 'Days played', builds: 'Things built', moves: 'Things moved', lines: 'Lines drawn', redraws: 'Lines redrawn', follows: 'Passengers followed', halls: 'Ticket halls built', bags: 'Bags checked', lows: 'Baggage levels built', loaded: 'Bags put on planes', leftBehind: 'Bags left behind', parks: 'Car parks built', parked: 'Cars parked', shuttles: 'Shuttles bought', rides: 'Shuttle rides', towers: 'Control towers built', sent: 'Planes you sent first', playOns: 'Played on after the end' };
export const blank = () => ({ games: {}, best: {}, counts: Object.fromEntries(Object.keys(COUNTS).map((k) => [k, 0])), dates: [], tips: {}, moved: {}, offered: {}, intro: fresh(), sound: true });
// A game saved in the middle of a day, or in the evening, is played again from the morning to get the day back. That takes time, so the start screen waits with it: `later` holds the save
// exactly as it was found, and that is what is written back until `ready` has played it. `S` is that morning, enough to say which day it is.
const start = (save, later) => { if (!later || !Array.isArray(save?.acts) || !(save.acts.length || save.tick)) return unpack(save); const G = unpack({ ...save, acts: [], tick: 0 }); return G && { S: G.S, later: save }; };
export const ready = (G) => { if (!G.later) return G; let H = null; try { H = unpack(G.later); } catch { /* then from its morning */ } return H || unpack({ ...G.later, acts: [], tick: 0 }); };
export function read(text, later = false) {
  const out = blank(); let o; try { o = JSON.parse(text); } catch { return out; } if (!o || typeof o !== 'object') return out;
  for (const k in out.counts) if (Number.isFinite(o.counts?.[k])) out.counts[k] = o.counts[k];
  if (Array.isArray(o.dates)) out.dates = o.dates.filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).slice(-60); if (o.tips && typeof o.tips === 'object') out.tips = { ...o.tips }; out.sound = o.sound !== false; if (Object.hasOwn(CHALLENGES, o.last)) out.last = o.last; for (const k of [...Object.keys(CHALLENGES), 'practice']) { let was = 3, lines = 0; try { [, was, lines] = modern(o.games?.[k]); } catch { /* a broken save has no news */ } const n = lines || o.moved?.[k] === 1 ? 1 : (was < 3 && k !== 'practice') || o.moved?.[k] ? 2 : 0; if (n) out.moved[k] = n; } // news to be told once: 1 is about gate lines and longer halls, 2 about longer halls only
  for (const ch in CHALLENGES) { const b = o.best?.[ch]; if (b && Number.isFinite(b.score)) out.best[ch] = { score: b.score, won: !!b.won, day: b.day | 0 }; let G = null; try { G = start(o.games?.[ch], later); } catch { /* a broken save is no save */ } if (G && G.S.ch === ch) out.games[ch] = G; }
  for (const ch in CHALLENGES) if (o.offered?.[ch] && typeof o.offered[ch] === 'object') out.offered[ch] = { ...o.offered[ch] };
  out.intro = readIntro(o.intro, out.counts.starts > 0 || Object.keys(out.games).length > 0);
  if (out.intro.on) { let G = null; const { slot } = out.intro; if (slot === 'practice') { try { G = unpack(o.games?.practice); } catch { /* start it again */ } if (G && G.S.ch === 'pebble') out.games.practice = G; } if (!out.games[slot]) out.intro.on = false; }
  return out;
}
// The second copy's games come over for levels that were never played here (the owner, 2027-01-01). Nothing that is here is overwritten, and the copy keeps its own. Says which levels came.
export function fill(data, copy) {
  const came = Object.keys(CHALLENGES).filter((ch) => !data.games[ch] && !data.best[ch] && (copy.games[ch] || copy.best[ch])); if (!came.length) return came;
  for (const ch of came) for (const k of ['games', 'best', 'offered', 'moved']) if (copy[k][ch]) data[k][ch] = copy[k][ch];
  if (!data.last && came.includes(copy.last)) data.last = copy.last; if (!data.intro.seen) data.intro = copy.intro.on && came.includes(copy.intro.slot) ? copy.intro : { ...copy.intro, on: false }; return came; // a guided day goes on where it was
}
export function openStore(get = () => globalThis.localStorage) {
  let works = true, came = [];
  return {
    get works() { return works; }, get came() { return came; }, // came: levels whose game came from the second copy at this start
    load(later = false) { // the games first, and only then a small try at writing: on a device that is full they can still be read, and a blank start would be written over them by the next save that fits
      let s, d; try { s = get(); d = read(s.getItem(KEY), later); } catch { works = false; return blank(); }
      try { const copy = COPY && s.getItem(COPY); if (copy) came = fill(d, read(copy, later)); } catch { /* then without them */ }
      try { s.setItem(KEY + '-try', '1'); s.removeItem(KEY + '-try'); } catch { works = false; } return d;
    },
    save(d) { try { get().setItem(KEY, JSON.stringify({ ...d, games: Object.fromEntries(Object.entries(d.games).map(([k, G]) => [k, G.later || pack(G)])) })); works = true; } catch { works = false; } return works; },
  };
}
