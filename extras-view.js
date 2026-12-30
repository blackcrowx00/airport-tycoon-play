// Simple shapes for everything new in the hall, drawn from the list of `extrasOf`. Egret draws them properly later: only this file has to change.
import { P, axes } from './view.js';
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
const poly = (g, fill, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fillStyle = fill; g.fill(); };
const dot = (g, fill, x, y, r, ry = r) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); };
function box(g, x0, y0, x1, y1, z0, z1, c) { // the faces that look at you
  poly(g, shade(c, 0.88), [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)]); if (axes.x[1] > 0) poly(g, shade(c, 0.74), [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)]); poly(g, shade(c, 1.12), [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)]);
}
const leaf = '#3c8a4e', stone = '#b9bdc6', wood = '#9a6236';
const ART = {
  cart(g, q, t, calm) { const [x, y] = q.stand; box(g, x + 0.1, y + 0.2, x + 0.9, y + 0.8, 4, 17, '#a4511c'); const [a, b] = P(x + 0.5, y + 0.5, 34); g.fillStyle = '#5b6472'; g.fillRect(a - 1, b, 2, 17); dot(g, '#fff', a, b + 2, 17, 7); dot(g, '#c9783c', a, b, 17, 7); dot(g, '#fff', a, b - 1, 8, 3); if (q.state !== 'quiet' && !calm) { const h = (t * 0.6) % 1; dot(g, `rgba(255,255,255,${0.6 * (1 - h)})`, a + 9, b + 12 - h * 9, 2 + h * 2); } },
  plant(g, q) { const { x, y } = q; box(g, x + 0.3, y + 0.35, x + 0.7, y + 0.7, 0, 9, '#b5643c'); const [a, b] = P(x + 0.5, y + 0.52, 18); dot(g, leaf, a, b, 10, 8); dot(g, '#5cae64', a - 2, b - 6, 7, 6); },
  flowers(g, q) { const { x, y } = q; box(g, x + 0.1, y + 0.3, x + 1.9, y + 0.75, 0, 8, wood); for (let i = 0; i < 6; i++) { const [a, b] = P(x + 0.25 + i * 0.3, y + 0.52, 12); dot(g, leaf, a, b + 2, 5, 4); dot(g, ['#e4572e', '#ffd23f', '#d65780'][i % 3], a, b - 2, 3.4); } },
  statue(g, q) { const { x, y } = q; box(g, x + 0.2, y + 0.25, x + 0.8, y + 0.8, 0, 9, stone); const [a, b] = P(x + 0.5, y + 0.52, 9); g.strokeStyle = '#4f6d9a'; g.lineWidth = 4; g.beginPath(); g.arc(a, b - 11, 8, 0, 7); g.stroke(); dot(g, '#e4572e', a, b - 11, 3); },
  fountain(g, q, t, calm) { const { x, y } = q, [a, b] = P(x + 1, y + 1, 8), wide = Math.hypot(P(x + 2, y + 1)[0] - P(x, y + 1)[0], 0); box(g, x + 0.08, y + 0.08, x + 1.92, y + 1.92, 0, 8, stone); dot(g, '#7cc4e8', a, b, wide * 0.4, wide * 0.24); g.fillStyle = shade(stone, 0.8); g.fillRect(a - 3, b - 16, 6, 16); dot(g, stone, a, b - 16, 12, 4); const h = calm ? 0 : Math.sin(t * 4); dot(g, '#e2f4fd', a, b - 23 + h, 4, 7); },
  clock(g, q) { const { x, y } = q, [a, b] = P(x + 0.5, y + 0.52, 46); box(g, x + 0.28, y + 0.32, x + 0.72, y + 0.74, 0, 38, wood); dot(g, '#fff', a, b, 11); g.strokeStyle = '#22304a'; g.lineWidth = 2; g.beginPath(); g.arc(a, b, 11, 0, 7); g.moveTo(a, b - 7); g.lineTo(a, b); g.lineTo(a + 5, b + 2); g.stroke(); },
};
// `items`: the list that draw() sorts by depth, together with the people and the seats. Things in front hide things behind.
export function itemsExtras(g, list, items, t, calm) {
  for (const q of list) { const x = q.stand ? q.stand[0] + 0.5 : q.x + q.w / 2, y = (q.stand ? q.stand[1] : q.y) + q.h / 2; items.push([x * axes.x[1] + y * axes.y[1], () => ART[q.k](g, q, t, calm)]); }
}
// Small pictures for the tray, white on a colored dot.
export const EXTRA_ICONS = {
  cart: { color: '#a4511c', art: (g, x, y) => { g.fillStyle = '#fff'; g.fillRect(x - 6, y, 12, 6); g.fillRect(x - 0.8, y - 6, 1.6, 7); g.beginPath(); g.moveTo(x - 9, y - 4); g.quadraticCurveTo(x, y - 12, x + 9, y - 4); g.fill(); } },
  plant: { color: '#2d6e3e', art: (g, x, y) => { dot(g, '#fff', x, y - 3, 6, 5.5); g.fillStyle = '#fff'; g.fillRect(x - 4, y + 3.5, 8, 5); } },
  flowers: { color: '#9c3a63', art: (g, x, y) => { for (const [a, b] of [[-5, -2], [0, -5], [5, -2]]) dot(g, '#fff', x + a, y + b, 3); g.fillStyle = '#fff'; g.fillRect(x - 8, y + 3, 16, 4.5); } },
  statue: { color: '#4b5a75', art: (g, x, y) => { g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y - 3, 5, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.fillRect(x - 5, y + 4, 10, 4); } },
  fountain: { color: '#2f6f94', art: (g, x, y) => { g.fillStyle = '#fff'; g.fillRect(x - 8, y + 2, 16, 5); g.fillRect(x - 1, y - 4, 2, 7); dot(g, '#fff', x, y - 6, 3); } },
  clock: { color: '#6b4423', art: (g, x, y) => { dot(g, '#fff', x, y, 8); g.strokeStyle = '#6b4423'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x, y); g.lineTo(x + 4, y + 1.5); g.stroke(); } },
};
