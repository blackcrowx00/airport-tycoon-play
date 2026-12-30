// Terminal tiles to screen points and back. No DOM. x runs along the hall, y across it, z goes up.
// Sideways phones see the hall run left to right. Upright ones see it run down the screen.
const SIDEWAYS = { x: [38, 3], y: [-11, 25] }, UPRIGHT = { x: [5, 34], y: [-33, 5] };
export let axes = SIDEWAYS, upright = false;
export const setUpright = (on) => { axes = on ? UPRIGHT : SIDEWAYS; upright = on; };
export const P = (x, y, z = 0) => [x * axes.x[0] + y * axes.y[0], x * axes.x[1] + y * axes.y[1] - z];
export const toScreen = (v, x, y, z = 0) => { const [X, Y] = P(x, y, z); return [(X - v.camX) * v.zoom, (Y - v.camY) * v.zoom]; };
export function toWorld(v, sx, sy) {
  const X = sx / v.zoom + v.camX, Y = sy / v.zoom + v.camY, [a, b] = axes.x, [c, d] = axes.y, D = a * d - b * c;
  return [(X * d - Y * c) / D, (Y * a - X * b) / D];
}
export const ZOOM = [0.3, 2.4];
export function zoomAt(v, sx, sy, zoom) {
  const z = Math.max(ZOOM[0], Math.min(ZOOM[1], zoom));
  v.camX += sx / v.zoom - sx / z; v.camY += sy / v.zoom - sy / z; v.zoom = z;
}
// Show the tiles x0..x1 by y0..y1 inside a box on the screen, no closer than `max`, no farther than `min`.
export function fit(area, box, max = 1.5, min = ZOOM[0]) {
  const c = [[area.x0, area.y0], [area.x1, area.y0], [area.x1, area.y1], [area.x0, area.y1]].map(([x, y]) => P(x, y));
  const X0 = Math.min(...c.map((p) => p[0])), X1 = Math.max(...c.map((p) => p[0])), Y0 = Math.min(...c.map((p) => p[1])) - 14, Y1 = Math.max(...c.map((p) => p[1]));
  const zoom = Math.max(min, Math.min(max, box.w / (X1 - X0), box.h / (Y1 - Y0)));
  return { zoom, camX: (X0 + X1) / 2 - (box.x + box.w / 2) / zoom, camY: (Y0 + Y1) / 2 - (box.y + box.h / 2) / zoom };
}
