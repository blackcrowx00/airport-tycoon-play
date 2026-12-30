// One gate's line for all the other gates. Every gate room is laid out the same, so the tiles only move along the hall. No DOM.
import { T, X, Y, check, keyOf } from './world.js';

export const LINEWHY = { linesame: 'Every gate has this line already', linenofit: 'This line does not fit in any other gate' };
const moved = (from, p) => from.rope.map((t) => T(X(t) + p.x - from.x, Y(t)));
const others = (S, from) => S.pieces.filter((p) => p.k === 'gate' && p !== from), source = (S, key) => S.pieces.find((p) => p.k === 'gate' && keyOf(p) === key && p.rope?.length);
export const canCopy = (S, key) => { const from = source(S, key); return !!from && others(S, from).some((p) => moved(from, p).join() !== (p.rope || []).join()); }; // is there a gate with another line? Quick: it doesn't ask yet whether it fits
// What would happen: `got` is who gets it, with the tiles, `kept` is where it is not allowed, by the same rules as a line drawn by hand, and `had` is who has it already. Changes nothing.
export function sameLine(S, key) {
  const from = source(S, key); if (!from) return null; const s = { ...S, pieces: S.pieces.map((p) => (p.k === 'gate' ? { ...p } : p)) }, out = { got: {}, kept: [], had: [] };
  for (const p of others(s, source(s, key))) { const was = p.rope || [], rope = moved(from, p), k = keyOf(p); if (rope.join() === was.join()) { out.had.push(k); continue; } p.rope = rope; if (check(s)) { p.rope = was; out.kept.push(k); } else out.got[k] = rope; }
  return out;
}
export function copyLine(S, { key }) { // the action: null, or why not
  const q = sameLine(S, key); if (!q) return 'gone'; if (!Object.keys(q.got).length) return q.kept.length ? 'linenofit' : 'linesame';
  for (const p of S.pieces) if (Object.hasOwn(q.got, keyOf(p))) p.rope = q.got[keyOf(p)]; return check(S);
}
export function copySays(S, q) { // how many got it, how many didn't, and the way back
  const gates = S.pieces.filter((p) => p.k === 'gate').map(keyOf), n = Object.keys(q.got).length, no = q.kept.map((k) => gates.indexOf(k) + 1);
  const kept = !no.length ? '' : no.length > 3 ? ` ${no.length} gates keep their own: it does not fit there.` : no.length > 1 ? ` Gates ${no.slice(0, -1).join(', ')} and ${no.at(-1)} keep their own: it does not fit there.` : ` Gate ${no[0]} keeps its own: it does not fit there.`;
  return `${n} ${n > 1 ? 'gates' : 'gate'} got this line.${kept} Undo takes it back.`;
}
