// The round signs on the map: a gate's number, the icon of a room on the wall, and the umbrella of a coffee cart. Which one is under this finger?
// People stand right behind them, so signs are asked first. No DOM, and it changes nothing.
import { DEEP, KINDS, cartEnds, onFloor } from './world.js';
import { toScreen } from './view.js';
import { signAt } from './render.js';

export const REACH = 22; // screen points from the middle of a sign, however small it is drawn: a target of 44
export const signOf = (S, p) => (p.k === 'gate' ? [p.x + 2.5, -DEEP, 34] : KINDS[p.k].side === 'wall' ? signAt(S, p) : p.k === 'cart' ? cartEnds(p)[0].map((v) => v + 0.5).concat(32) : null); // where render.js draws it: tile, tile, height
export function signUnder(view, S, [x, y], alerts = []) { // the nearest one, or null. A sign of trouble lies on top of these, so where one can be seen it wins
  if (alerts.some((a) => a.w && Math.abs(x - a.sx) < a.w / 2 && Math.abs(y - a.sy) < 15)) return null; let best = null, bd = REACH;
  for (const p of S.pieces) { const at = signOf(S, p); if (!at) continue; const [a, b] = toScreen(view, ...at), n = Math.hypot(a - x, b - y); if (n < bd) { bd = n; best = p; } } return best;
}
export const floorThing = (S, x, y) => S.pieces.find((p) => onFloor(p) && x >= p.x && x < p.x + KINDS[p.k].size && y >= p.y && y < p.y + KINDS[p.k].deep) || null; // what stands on this spot of the floor
