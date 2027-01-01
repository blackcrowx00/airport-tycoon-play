// The regions on the start screen: which levels each one has, how many of them are won, and which one to play next. No page here.
import { CHALLENGES, REGIONS } from './numbers.js';
import { yearOf } from './game.js';
const isWon = (best, ch) => !!best[ch]?.won;
// Every region that has levels, in the order of REGIONS. Inside, the levels keep the order of CHALLENGES.
export const regions = (levels = CHALLENGES, places = REGIONS) => Object.entries(places).map(([key, r]) => ({ key, ...r, levels: Object.keys(levels).filter((ch) => levels[ch].region === key) })).filter((r) => r.levels.length);
export const wonIn = (region, best) => region.levels.filter((ch) => isWon(best, ch)).length;
// The next level that isn't won yet, after `from`: first in its own region, where those before it come last, then in the regions after it, and around. Never `from` itself. Null when there is none.
export function nextLevel(best, from = null, list = regions()) {
  const at = list.findIndex((r) => r.levels.includes(from)), home = at < 0 ? [] : list[at].levels, i = home.indexOf(from), far = [...list.slice(at + 1), ...list.slice(0, Math.max(0, at))].flatMap((r) => r.levels);
  return [...home.slice(i + 1), ...home.slice(0, Math.max(0, i)), ...far].find((ch) => !isWon(best, ch)) || null;
}
// The rent of a level, in words for its card. Null where there is none, or where yearly checks come with it and tell it themselves.
export function rentSays({ rent, checks, days }) {
  if (!rent || checks) return null; const last = yearOf(days), runs = []; // years in a row with the same rent
  for (let y = 1; y <= last; y++) { const n = rent[Math.min(rent.length, y) - 1]; if (runs.at(-1)?.n === n) runs.at(-1).to = y; else runs.push({ n, from: y, to: y }); }
  if (!runs.some((r) => r.n)) return null; const first = runs.find((r) => r.n); // "a day" is said once
  return `Rent: ${runs.map((r) => (r.n ? `$${r.n.toLocaleString('en-US')}${r === first ? ' a day' : ''}` : 'none') + (runs.length < 2 ? '' : r.from === r.to ? ` in year ${r.from}` : r.to === last ? ` from year ${r.from}` : ` in years ${r.from} to ${r.to}`)).join(', ')}.`;
}
