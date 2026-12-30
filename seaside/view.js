// Terminal tiles to screen points and back, and where to look. No DOM. x runs along the hall, y across it, z goes up.
// The pictures are drawn from two angles, and these numbers have to match them (tools/art/view.js).
// corner: one tile along the hall goes 36 right and 18 down. upright: 12 right and 36 down, so the hall runs mostly down the screen.
const ANGLES = { corner: { x: [36, 18], y: [-36, 18] }, upright: { x: [12, 36], y: [-48, 9] } }, TALL = { corner: 1.9, upright: 1.41 }; // TALL: z is counted so that a person is 27 tall
export let axes = ANGLES.corner, upright = false, angle = 'corner'; // upright: is the phone held upright? angle: the one on the screen now
const point = (o, tall, x, y, z = 0) => [x * o.x[0] + y * o.y[0], x * o.x[1] + y * o.y[1] - z * tall], tileOf = (o, v, sx, sy) => { const X = sx / v.zoom + v.camX, Y = sy / v.zoom + v.camY, [a, b] = o.x, [c, d] = o.y, D = a * d - b * c; return [(X * d - Y * c) / D, (Y * a - X * b) / D]; };
export const P = (x, y, z = 0) => point(axes, TALL[angle], x, y, z);
export const toScreen = (v, x, y, z = 0) => { const [X, Y] = P(x, y, z); return [(X - v.camX) * v.zoom, (Y - v.camY) * v.zoom]; };
export const toWorld = (v, sx, sy) => tileOf(axes, v, sx, sy);

// ---------- which angle ----------
// Sideways phones and computers always use the corner angle. An upright phone uses the one chosen in Settings. render.js opens its pictures, then calls turnTo: until they are there, nothing changes.
let chosen = 'corner', always = null; const heard = [];
export const setUpright = (on) => { upright = on; };
export const setChosen = (name) => { chosen = ANGLES[name] ? name : 'corner'; };
export const setAngle = (name) => { always = ANGLES[name] ? name : null; }; // for the checks: one angle for every screen, or null
export const wanted = () => always || (upright ? chosen : 'corner');
export const onTurn = (fn) => heard.push(fn); // fn(keep): keep(v, sx, sy) is the same view after the turn, with the same tile under that point of the screen
export function turnTo(name) {
  if (name === angle) return; const old = axes; angle = name; axes = ANGLES[name];
  const keep = (v, sx, sy) => { const [X, Y] = P(...tileOf(old, v, sx, sy)); return { zoom: v.zoom, camX: X - sx / v.zoom, camY: Y - sy / v.zoom }; }; for (const fn of heard) fn(keep);
}
export const down = () => axes.x[1] > axes.x[0]; // does the hall run down the screen, or across it?
export const tile = () => Math.abs(axes.x[0] * axes.y[1] - axes.x[1] * axes.y[0]) / Math.max(Math.hypot(...axes.x), Math.hypot(...axes.y)); // the narrowest way across a tile, at zoom 1

// ---------- where to look ----------
export const ZOOM = [0.3, 2.4], WORK = 15, DRAW = 38; // WORK, DRAW: how wide a tile has to be on the screen, at its narrowest, to run a hall and to draw a line with a finger
export function zoomAt(v, sx, sy, zoom) {
  const z = Math.max(Math.min(ZOOM[0], v.zoom), Math.min(ZOOM[1], zoom));
  v.camX += sx / v.zoom - sx / z; v.camY += sy / v.zoom - sy / z; v.zoom = z;
}
const edges = (area) => { const c = (area.hull || [[area.x0, area.y0], [area.x1, area.y0], [area.x1, area.y1], [area.x0, area.y1]]).map(([x, y]) => P(x, y)), X = c.map((p) => p[0]), Y = c.map((p) => p[1]); return [Math.min(...X), Math.min(...Y) - 14, Math.max(...X), Math.max(...Y)]; };
// Show the tiles x0..x1 by y0..y1 (or the corners in `hull`) inside a box on the screen, no closer than `max`, no farther than `min`.
export function fit(area, box, max = 1.5, min = ZOOM[0]) {
  const [X0, Y0, X1, Y1] = edges(area), zoom = Math.max(min, Math.min(max, box.w / (X1 - X0), box.h / (Y1 - Y0)));
  return { zoom, camX: (X0 + X1) / 2 - (box.x + box.w / 2) / zoom, camY: (Y0 + Y1) / 2 - (box.y + box.h / 2) / zoom };
}
// The corners of a hall from x0 to x1: rooms on one side all along, gates on the other from tile g on.
export const hull = (x0, x1, g, up = 4.6, low = 8) => ({ hull: [[x0, -0.4], [x0, low], [x1, low], [x1, -up], [g, -up]] });
// A view of part of a hall, at this zoom, with y in the middle: the first and the last tile it may be centred on. There, the whole of that end is in view.
export function ends(x0, x1, y, box, zoom, up = 4.6, low = 8) {
  const all = (down() ? [1] : [0, 1]).map((i) => [axes.x[i], axes.y[i], (i ? box.h : box.w) / zoom / 2]), lo = x0 + Math.min(...all.flatMap(([a, c, half]) => [0, low].map((q) => (c * (q - y) + half) / a))), hi = x1 + Math.max(...all.flatMap(([a, c, half]) => [-up, low].map((q) => (c * (q - y) - half) / a)));
  return lo > hi ? [(x0 + x1) / 2, (x0 + x1) / 2] : [Math.max(x0, lo), Math.min(x1, hi)];
}
// Where a hall slants down the screen, the part in view slides sideways too. This puts what is in view of `area` in the middle of the box. Too wide for that? Then the room at its first or last end stays whole.
export function centred(v, box, area) {
  const c = area.hull.map(([x, y]) => P(x, y)), lo = v.camY + box.y / v.zoom, hi = lo + box.h / v.zoom, X = []; c.forEach(([x, y], i) => { const [u, w] = c[(i + 1) % c.length]; if (y >= lo && y <= hi) X.push(x); for (const at of [lo, hi]) if ((y < at) !== (w < at)) X.push(x + ((u - x) * (at - y)) / (w - y)); });
  if (!X.length) return v; const a = Math.min(...X), b = Math.max(...X), wide = (b - a) * v.zoom > box.w, first = wide && a <= Math.min(...c.map((q) => q[0])) + 1, last = wide && b >= Math.max(...c.map((q) => q[0])) - 1;
  return { ...v, camX: first && !last ? a - box.x / v.zoom : last && !first ? b - (box.x + box.w) / v.zoom : (a + b) / 2 - (box.x + box.w / 2) / v.zoom };
}
export const shown = (box, zoom) => Math.min(box.h / axes.x[1], box.w / axes.x[0]) / zoom; // how many tiles of the hall fit in a box
// Close enough to draw: all of `area` if its tiles come out wide enough (area.min: a little less will do), otherwise the part around tile (x, y).
export function closeUp(area, box, x, y, max = 2.2) {
  const all = fit(area, box, max, 0.01), need = DRAW / tile(); if (all.zoom >= (area.min || DRAW) / tile()) return all;
  const [X0, Y0, X1, Y1] = edges(area), [X, Y] = P(x, y), keep = (p, a, b, half) => (b - a <= half * 2 ? (a + b) / 2 : Math.max(a + half, Math.min(b - half, p))), w = box.w / need / 2, h = box.h / need / 2;
  return { zoom: need, camX: keep(X, X0, X1, w) - (box.x + box.w / 2) / need, camY: keep(Y, Y0, Y1, h) - (box.y + box.h / 2) / need };
}
// A finger that draws towards the edge of the box, and stays there a moment, takes the view along, but never past `area`. drag: { from: where it touched down, p: where it is }. Moves v and says whether it did.
export function follow(v, area, box, drag, dt) {
  const { p, from } = drag, [X0, Y0, X1, Y1] = edges(area), go = [0, 0]; let at = false; for (const [i, a, n, lo, hi, cam] of [[0, box.x, box.w, X0, X1, 'camX'], [1, box.y, box.h, Y0, Y1, 'camY']]) {
    const m = Math.min(64, n * 0.2), near = Math.max(0, Math.min(1, (a + m - p[i]) / m)), far = Math.max(0, Math.min(1, (p[i] - a - n + m) / m)), way = p[i] < from[i] - 12 ? -near : p[i] > from[i] + 12 ? far : 0; if (!way) continue; at = true; if (!(drag.rest > 0.15)) continue;
    if ((hi - lo) * v.zoom <= n + 1) continue; // all of it is on the screen already
    const step = (way * 300 * dt) / v.zoom, first = v[cam] + a / v.zoom, last = first + n / v.zoom; go[i] = way < 0 ? Math.max(step, Math.min(0, lo - 20 - first)) : Math.min(step, Math.max(0, hi + 20 - last)); v[cam] += go[i];
  }
  drag.rest = at ? (drag.rest || 0) + dt : 0; return Math.abs(go[0]) + Math.abs(go[1]) > 0.01;
}
