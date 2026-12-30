// All drawing on the canvas. Plain shapes, no picture files. Reads the game, never changes it.
import { P, toScreen, toWorld, axes, upright, setUpright } from './view.js';
import { N, CHALLENGES } from './numbers.js';
import { HX, KINDS, T, X, Y, LANES, FASTROW, DEEP, GATE, TW, DY, COUNTERS, CHUTE, tix, linesOf, layout, keyOf, ends } from './world.js';
import { extrasOf } from './extras.js';
import { itemsExtras, EXTRA_ICONS } from './extras-view.js';
import { onFloor } from './world.js';
import { groundOutside, itemsOutside, signsOutside, outsideSeen } from './parking-view.js';
import { WALK, LINE, SERVED, SIT, LOOK, ABOARD, GONE, helped, loungeSeat } from './sim.js';

export const GOOD = '#0f766e', BAD = '#b93a0a', INK = '#22304a', FONT = 'OpenDyslexic, sans-serif';
let g; // the context being drawn on
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
const poly = (fill, pts, stroke, w = 1) => { g.beginPath(); for (let i = 0; i < pts.length; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); } };
const line = (color, w, pts, cap = 'round') => { g.beginPath(); for (let i = 0; i < pts.length; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]); g.strokeStyle = color; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.stroke(); };
const dot = (fill, x, y, r, ry = r) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); };
const flat = (x0, y0, x1, y1, z = 0) => [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)];
function box(x0, y0, x1, y1, z0, z1, c, top = shade(c, 1.12)) { // only the faces that look at you
  poly(shade(c, 0.88), [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)]);
  if (axes.x[1] > 0) poly(shade(c, 0.74), [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)]);
  poly(top, flat(x0, y0, x1, y1, z1));
}
const deep = (x, y) => x * axes.x[1] + y * axes.y[1]; // farther down the screen is nearer to you

// ---------- people ----------
const COATS = ['#e4572e', '#2e86ab', '#f2b134', '#3f9b6c', '#8e5ea2', '#d65780', '#4f6d9a', '#7a5c3e'], SKIN = ['#f3c9a5', '#c98d62', '#8d5a3a', '#e8b08a'], HAIR = ['#3b2a20', '#6b4423', '#1d1d24', '#b98a4a', '#8a8a92'], BAGS = ['#c0392b', '#1f7a8c', '#6d597a', '#588157'];
function person(X0, Y0, o) {
  const { look, t, moving, face, sit = false, bag = true, big = false, vest = false, fine = true, z = 0 } = o, s = t * 11 + look, hop = moving ? Math.abs(Math.sin(s)) * 1.8 : 0, coat = vest ? '#5b8c2a' : COATS[look % 8];
  g.save(); g.translate(X0, Y0 - z); g.scale(1.12 * face, 1.12);
  if (fine) dot('rgba(30,40,70,.2)', -1, 0, 8, 3.2);
  if (big) { g.fillStyle = BAGS[(look >> 3) % 4]; g.fillRect(-18, -17, 11, 16); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(-18, -11, 11, 2.4); if (fine) line('#5b6472', 1.4, [[-10, -17], [-4, -15]]); } else if (bag) { g.fillStyle = BAGS[(look >> 3) % 4]; g.fillRect(-14, -12, 7, 11); if (fine) line('#5b6472', 1.2, [[-9, -12], [-3, -14]]); }
  g.translate(0, -hop + (sit ? 5 : 0));
  if (!sit) { const k = moving ? Math.sin(s) * 3 : 0; line('#34405c', 3, [[-1.6, -7], [-1.6 + k, -0.6 + hop]]); line('#34405c', 3, [[1.8, -7], [1.8 - k, -0.6 + hop]]); } else line('#34405c', 3, [[-1, -7], [4, -7], [4, -4]]);
  g.fillStyle = coat; g.beginPath(); g.roundRect(-5, -18, 10, 12.5, 4); g.fill(); if (vest) { g.fillStyle = '#e9f58a'; g.fillRect(-5, -13, 10, 2.4); }
  dot(SKIN[look % 4], 0.6, -22.5, 5); dot(HAIR[look % 5], -0.6, -24.8, 5, 3.3); if (fine) dot(INK, 3.2, -21.8, 0.9);
  if (vest) { const w = moving ? 0 : Math.sin(t * 9) * 4; line('#8a5a2b', 2, [[5, -15], [10 + w, 0]]); line('#e0b84a', 5, [[8 + w, 0], [13 + w, 0]], 'butt'); }
  g.restore();
}

// ---------- icons: always the same size on the screen ----------
const ICON = {
  cafe: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 6, y - 3, 9, 9, 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.arc(x + 4, y + 1, 3, -1.4, 1.4); g.stroke(); line('#fff', 1.6, [[x - 3, y - 9], [x - 3, y - 6]]); line('#fff', 1.6, [[x + 1, y - 9], [x + 1, y - 6]]); },
  shop: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 6, y - 3, 12, 10, 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y - 3, 3.6, Math.PI, 0); g.stroke(); },
  bath: (x, y) => { dot('#fff', x - 4, y - 5, 2.3); g.fillStyle = '#fff'; g.fillRect(x - 6.4, y - 2, 4.8, 9); dot('#fff', x + 4, y - 5, 2.3); poly('#fff', [[x + 4, y - 3], [x + 8, y + 4], [x, y + 4]]); g.fillRect(x + 2.4, y + 3, 3.2, 4); },
  seats: (x, y) => { line('#fff', 2.6, [[x - 5, y - 7], [x - 4, y + 1], [x + 4, y + 1], [x + 4, y + 7]]); line('#fff', 2.6, [[x - 4, y + 1], [x - 4, y + 7]]); },
  lounge: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 4.6, y - 7.5, 9.2, 9, 3); g.fill(); g.beginPath(); g.roundRect(x - 8, y - 2, 4.4, 7.5, 2); g.roundRect(x + 3.6, y - 2, 4.4, 7.5, 2); g.roundRect(x - 5, y + 0.4, 10, 5.1, 1); g.fill(); line('#fff', 2, [[x - 5, y + 5], [x - 5, y + 8]]); line('#fff', 2, [[x + 5, y + 5], [x + 5, y + 8]]); }, // an armchair
  fast: (x, y) => { for (const a of [-5, 1]) line('#fff', 2.8, [[x + a, y - 6], [x + a + 5, y], [x + a, y + 6]]); },
  gate: (x, y) => { g.save(); g.translate(x, y); g.scale(0.9, 0.9); poly('#fff', [[-9, 1], [9, -4], [9, -1], [2, 3], [-2, 9], [-4, 9], [-2, 3], [-7, 4]]); g.restore(); },
  window: (x, y) => { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x - 7, y - 6, 14, 12); line('#fff', 2, [[x, y - 6], [x, y + 6]]); line('#fff', 2, [[x - 7, y], [x + 7, y]]); },
  desk: (x, y) => { g.save(); g.translate(x, y); g.rotate(-0.35); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-8, -5, 16, 10, 2); g.fill(); line(COLOR.desk, 1.6, [[3, -4], [3, 4]], 'butt'); line(COLOR.desk, 1.6, [[-5, -1.5], [0, -1.5]]); line(COLOR.desk, 1.6, [[-5, 1.8], [-1, 1.8]]); g.restore(); },
  kiosk: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 6, y - 8, 12, 9, 2); g.fill(); g.fillRect(x - 1.5, y, 3, 6); g.fillRect(x - 5, y + 5, 10, 2.4); g.fillStyle = COLOR.kiosk; g.fillRect(x - 3.6, y - 5.6, 7.2, 4.2); },
  drop: (x, y) => { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x - 2.6, y - 8, 5.2, 4); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 8, y - 4.5, 16, 11, 2); g.fill(); line(COLOR.drop, 1.6, [[x - 4, y - 4], [x - 4, y + 6]], 'butt'); line(COLOR.drop, 1.6, [[x + 4, y - 4], [x + 4, y + 6]], 'butt'); },
  tickets: (x, y) => ICON.desk(x, y),
  parking: (x, y) => { line('#fff', 3, [[x - 3.4, y + 7.5], [x - 3.4, y - 7]]); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 3.4, y - 7); g.lineTo(x + 0.6, y - 7); g.arc(x + 0.6, y - 3, 4, -Math.PI / 2, Math.PI / 2); g.lineTo(x - 3.4, y + 1); g.stroke(); },
  shuttle: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 8, y - 6, 16, 11, 2.5); g.fill(); g.fillStyle = COLOR.shuttle; for (const a of [-6, -1.8, 2.4]) g.fillRect(x + a, y - 3.8, 3.4, 3.6); dot('#fff', x - 4.4, y + 5.4, 2.6); dot('#fff', x + 4.4, y + 5.4, 2.6); },
  baggage: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 7, y - 4, 14, 9, 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.strokeRect(x - 3, y - 7, 6, 3); line('#fff', 2.2, [[x - 8, y + 8], [x + 8, y + 8]]); },
  main: (x, y) => { line('#fff', 2.6, [[x - 7, y + 6], [x - 7, y - 5], [x, y - 5], [x, y + 5], [x + 7, y + 5], [x + 7, y - 4]]); line('#fff', 2.6, [[x + 3.8, y - 2], [x + 7, y - 6], [x + 10, y - 2]]); },
  long: (x, y) => { line('#fff', 2.6, [[x - 7, y], [x + 7, y]]); line('#fff', 2.6, [[x + 3, y - 4], [x + 7, y], [x + 3, y + 4]]); line('#fff', 2.6, [[x - 7, y - 6], [x - 7, y + 6]]); },
  wide: (x, y) => { line('#fff', 2.6, [[x, y - 7], [x, y + 7]]); line('#fff', 2.6, [[x - 4, y - 3], [x, y - 7], [x + 4, y - 3]]); line('#fff', 2.6, [[x - 4, y + 3], [x, y + 7], [x + 4, y + 3]]); },
};
export const COLOR = { gate: '#3b5b92', window: '#2f7ea6', bath: '#2f6f94', cafe: '#a4511c', shop: '#8e3b7e', lounge: '#7d2438', seats: '#22756f', long: '#4b5a75', wide: '#4b5a75', main: '#3e4c96', fast: '#8a5a00', tickets: '#1f6b45', baggage: '#7a4a12', parking: '#2b5aa0', shuttle: '#8a5a00', desk: '#1f6b45', kiosk: '#5f4aa8', drop: '#8f4f12' };
for (const k in EXTRA_ICONS) { COLOR[k] = EXTRA_ICONS[k].color; ICON[k] = (x, y) => EXTRA_ICONS[k].art(g, x, y); }
const KIND_FLOOR = { cafe: '#f3c79a', shop: '#e6bfe0', bath: '#b9dcec', lounge: '#d9a7a0' };
function badge(k, x, y, r = 13) { dot('#fff', x, y, r + 2); dot(COLOR[k], x, y, r); g.save(); g.translate(x, y); g.scale(r / 13, r / 13); ICON[k](0, 0); g.restore(); }
export function thumb(cv, k) { const S = 3; cv.width = 34 * S; cv.height = 34 * S; g = cv.getContext('2d'); g.setTransform(S, 0, 0, S, 0, 0); badge(k, 17, 17, 14); }
function symbol(x, y, good, r = 11, color = good ? GOOD : BAD) { dot('#fff', x, y, r + 2); dot(color || BAD, x, y, r); if (good) { line('#fff', 3, [[x - r / 2, y], [x + r / 2, y]]); line('#fff', 3, [[x, y - r / 2], [x, y + r / 2]]); } else { line('#fff', 3.4, [[x, y - r * 0.55], [x, y + 1]]); dot('#fff', x, y + r * 0.55, 1.9); } }
function pill(text, x, y, fill, ink = '#fff', edge = null) { // y is the bottom
  g.font = `14px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(text).width + 16; g.fillStyle = fill; g.beginPath(); g.roundRect(x - w / 2, y - 24, w, 24, 8); g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 2; g.stroke(); } g.fillStyle = ink; g.fillText(text, x, y - 11); return w;
}

// ---------- planes, seen from above ----------
const TAILS = ['#e4572e', '#2e86ab', '#8e5ea2', '#3f9b6c', '#d99a1c', '#d65780', '#4f6d9a'];
function plane(x, y, turn, up, color) {
  const lay = (dx, dy, dz, k) => { const [a, b] = P(x + dx, y + dy, dz), z = g.getTransform(); g.setTransform(z.a * 1, 0, 0, z.d, z.e, z.f); g.transform(axes.x[0] * k, axes.x[1] * k, axes.y[0] * k, axes.y[1] * k, a, b); g.rotate(turn); };
  const shape = (body, wing, tail) => { // nose toward +y, one unit is a tile
    poly(wing, [[-0.3, -0.2], [-2.3, -1.5], [-2.3, -1.95], [-0.3, -1.5]]); poly(wing, [[0.3, -0.2], [2.3, -1.5], [2.3, -1.95], [0.3, -1.5]]);
    poly(tail, [[-0.2, -3], [-0.95, -3.55], [-0.95, -3.85], [-0.1, -3.6]]); poly(tail, [[0.2, -3], [0.95, -3.55], [0.95, -3.85], [0.1, -3.6]]);
    g.fillStyle = wing; g.beginPath(); g.roundRect(-1.35, -1.5, 0.3, 0.75, 0.12); g.roundRect(1.05, -1.5, 0.3, 0.75, 0.12); g.fill();
    g.fillStyle = body; g.beginPath(); g.roundRect(-0.42, -3.8, 0.84, 5, [0.3, 0.3, 0.42, 0.42]); g.fill();
  };
  g.save(); g.globalAlpha = Math.max(0.05, 0.2 - up / 900); lay(0.25, 0.25, 0, 1); shape('#1e2846', '#1e2846', '#1e2846'); g.restore();
  g.save(); lay(0, 0, 14 + up, 1 + up / 700); shape('#fbfcfe', '#c3cede', color); g.fillStyle = color; g.fillRect(-0.42, -2.7, 0.84, 0.35); poly(color, [[-0.09, -2.6], [0.09, -2.6], [0.06, -3.9], [-0.06, -3.9]]); g.fillStyle = '#3f6d8f'; g.beginPath(); g.roundRect(-0.27, 0.75, 0.54, 0.22, 0.08); g.fill(); g.fillStyle = '#9db4cc'; for (let i = 0; i < 6; i++) { g.fillRect(-0.36, 0.3 - i * 0.42, 0.1, 0.16); g.fillRect(0.26, 0.3 - i * 0.42, 0.1, 0.16); } g.restore();
}
const ease = (k) => k * k * (3 - 2 * k);
export function planeAt(d, gx) { // where this gate's plane is right now
  const home = { x: gx + 2.5, y: -DEEP - 1.7, turn: 0, up: 0 }; if (!d) return home; const t = d.t, f = d.flights.find((q) => q.g === gx && t < q.dep + 9); if (!f) return null;
  if (t >= f.dep) { const a = t - f.dep; if (a < 3) return { ...home, y: home.y - 5.5 * ease(a / 3) }; const b = Math.min(1, (a - 3) / 1.4), c = Math.max(0, a - 4); return { x: home.x + c * c * 1.9, y: home.y - 5.5, turn: -Math.PI / 2 * ease(b), up: Math.max(0, c - 1.6) ** 2 * 42 }; }
  const first = !d.flights.some((q) => q.g === gx && q.dep < f.dep); if (first) return { ...home, f }; const come = t - (f.dep - N.planeIn); if (come < 0) return null; if (come < 4) { const k = 1 - (1 - come / 4) ** 2; return { ...home, y: home.y - 13 * (1 - k) }; } return { ...home, f };
}

// ---------- the building ----------
function ground(S, t, calm) {
  const road = tix(S) ? -TW : 0, L = S.L, x1 = HX + L;
  poly('#a9b7c4', flat(-3, -21, x1 + 40, -0.02)); for (let i = -2; i < x1 + 38; i += 3) line('rgba(255,255,255,.7)', 3, [P(i, -11.4), P(i + 1.5, -11.4)], 'butt');
  for (const p of S.pieces) if (p.k === 'gate') line('#f0c94a', 2.4, [P(p.x + 2.5, -11.4), P(p.x + 2.5, -DEEP - 2)], 'butt');
  poly('#c4c9cf', flat(road - 3.4, -21, road - 0.8, 13)); for (let i = -6; i < 6; i++) line('rgba(255,255,255,.7)', 3, [P(road - 2.1, i * 2), P(road - 2.1, i * 2 + 1)], 'butt');
  for (let i = 0; i < x1 / 5.3; i++) { const x = 1 + i * 5.3 + (i % 3), y = 8.8 + (i * 7 % 3) * 0.7, [a, b] = P(x, y), s = calm ? 0 : Math.sin(t * 0.9 + i) * 1.2; if (x > x1 + 1) continue; dot('rgba(30,60,50,.18)', a + 2, b, 13, 5); line('#80563a', 4, [[a, b], [a, b - 12]]); dot('#3c8a4e', a + s * 0.4, b - 19, 12, 10); dot('#5cae64', a - 3 + s, b - 25, 8, 6.5); }
}
function floors(S) {
  poly('#d5dce6', flat(0, 0, HX, 8)); g.beginPath(); for (let y = 0; y < 8; y++) for (let x = y % 2; x < 8; x += 2) { const q = flat(x, y, x + 1, y + 1); q.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); } g.fillStyle = '#cbd3df'; g.fill();
  poly('#f6efe0', flat(HX, 0, HX + S.L, S.w)); g.beginPath(); for (let y = 0; y < S.w; y++) for (let x = HX + (y % 2); x < HX + S.L; x += 2) { const q = flat(x, y, x + 1, y + 1); q.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); } g.fillStyle = '#ece2cd'; g.fill();
}
const arrow = (x, y, dx, dy, c, s = 0.2) => { line(c, 3, [P(x - dx * s - dy * s, y - dy * s - dx * s), P(x + dx * s * 0.8, y + dy * s * 0.8), P(x - dx * s + dy * s, y - dy * s + dx * s)]); };
function wall(x0, y0, x1, y1, z, c = '#dfe7f0') { poly(c, [P(x0, y0), P(x1, y1), P(x1, y1, z), P(x0, y0, z)]); line('#8497b0', 2.6, [P(x0, y0, z), P(x1, y1, z)]); }

const D = -DEEP, all = GATE.seats.map(() => true);
function gateFloor(p, i, shut, live, lost) { // the room itself: a carpet of its own color, so you see at once which floor belongs to which gate
  const off = p.shut || p.building, x = p.x; poly(off ? '#d3d7dd' : '#e6edf7', flat(x, D, x + 5, 0)); poly(off ? '#b8bec9' : TAILS[i % 7], flat(x + 0.1, -0.13, x + 4.9, -0.02));
  for (const t of shut) if (X(t) >= x && X(t) < x + 5 && Y(t) < 0) { const a = X(t), b = Y(t); poly('#c3cad6', flat(a, b, a + 1, b + 1)); for (const k of [0.25, 0.6, 0.95]) line('#a3aebf', 2, [P(a + k, b), P(a, b + k)], 'butt'); }
  if (live) lost.forEach((gone, k) => { if (!gone) return; const a = x + GATE.seats[k][0], b = GATE.seats[k][1]; if (shut.includes(T(a, b))) return; g.setLineDash([5, 4]); poly(null, flat(a + 0.12, b + 0.12, a + 0.88, b + 0.88), '#6b7486', 2); g.setLineDash([]); });
}
function gateArt(p, n, items, seats = all) {
  const { x } = p, off = p.shut || p.building, H = 24, c = off ? '#b8bec9' : TAILS[n % 7];
  items.push([deep(x, D) - 60, () => {
    wall(x + 0.06, D, x + 4.94, D, H, off ? '#c2c8d2' : '#e6edf6'); poly(c, [P(x + 0.06, D, H - 5), P(x + 4.94, D, H - 5), P(x + 4.94, D, H), P(x + 0.06, D, H)]);
    poly('#8b98b3', flat(x + 2.2, D - 0.95, x + 2.8, D, 10)); poly('#2d4263', [P(x + 2.12, D), P(x + 2.88, D), P(x + 2.88, D, 18), P(x + 2.12, D, 18)]);
  }]);
  for (const q of [0.03, 4.97]) for (let y = D; y < 0; y++) items.push([deep(x + q, y + 0.5) + (q > 1 ? 1 : -1), () => wall(x + q, y, x + q, y + 1, 7, '#cbd6e3')]);
  GATE.seats.forEach(([a, b], i) => { if (!seats[i]) return; items.push([deep(x + a + 0.5, b + 0.3), () => { for (const k of [0.06, 0.52]) { box(x + a + k, b + 0.16, x + a + k + 0.4, b + 0.27, 4, 15, off ? '#8d95a3' : '#2f8f87'); box(x + a + k, b + 0.27, x + a + k + 0.4, b + 0.74, 4, 7, off ? '#9aa2af' : '#43aaa1'); } }]); });
  items.push([deep(x + 1, D + 0.6), () => { box(x + 0.25, D + 0.4, x + 1.8, D + 0.75, 0, 12, off ? '#9aa2af' : c); box(x + 1.3, D + 0.45, x + 1.6, D + 0.55, 12, 18, '#34405c'); }]);
  if (off) items.push([deep(x + 2.5, 0) + 0.3, () => { line('#d14d1e', 4, [P(x + 0.4, -0.05, 8), P(x + 4.6, -0.05, 8)]); line('#fff', 4, [P(x + 1.4, -0.05, 8), P(x + 2.1, -0.05, 8)], 'butt'); line('#fff', 4, [P(x + 3, -0.05, 8), P(x + 3.7, -0.05, 8)], 'butt'); for (const q of [0.4, 2.5, 4.6]) line('#5b6472', 2.4, [P(x + q, -0.05), P(x + q, -0.05, 9)]); }]);
}
export const signAt = (S, p) => [p.x + KINDS[p.k].size / 2, S.w + 1.95, 0]; // where the icon of a room on the wall is
const CHAIRS = ['#8f3247', '#c98a3a', '#3f6f78'];
function loungeArt(S, p, items, t, r, calm) { // two rows of soft chairs with lamps between them, a table with food at the back, and a host at the desk by the door
  const y = S.w, x = p.x, size = KINDS.lounge.size, x1 = x + size, [a] = ends(S, p), host = X(a) === x ? x + 0.32 : x1 - 0.32;
  items.push([deep(x, y) - 69, () => { poly('#e6bcb2', flat(x + 0.35, y + 0.3, x1 - 0.35, y + 1.75)); poly(null, flat(x + 0.5, y + 0.42, x1 - 0.5, y + 1.62), '#fff3dc', 1.6); }]);
  for (let i = 0; i < N.lounge.at; i++) { const [u, v] = loungeSeat(i), c = CHAIRS[((i >> 1) >> 1) % 3], m = x + u, n = y + v; items.push([deep(m, n - 0.2), () => { box(m - 0.23, n - 0.24, m + 0.23, n - 0.1, 0, 14, shade(c, 0.9)); box(m - 0.23, n - 0.1, m + 0.23, n + 0.2, 0, 6, c); }]); }
  for (const u of [1.77, 3.81]) items.push([deep(x + u, y + 0.98), () => { const [m, n] = P(x + u, y + 0.98); line('#5b4a3a', 2, [[m, n], [m, n - 19]]); poly('#ffe39a', [[m - 6, n - 17], [m + 6, n - 17], [m + 3.5, n - 26], [m - 3.5, n - 26]]); dot('rgba(255,226,140,.28)', m, n - 18, 13, 11); }]);
  items.push([deep(x + size / 2, y + 1.86), () => { box(x + 1.3, y + 1.72, x1 - 1.3, y + 1.94, 0, 8, '#fff6e6'); for (let i = 0; i < 5; i++) { const [m, n] = P(x + 1.65 + i * 0.68, y + 1.83, 9); dot('#fff', m, n, 5, 2.6); dot(['#d9482b', '#5b8c2a', '#f2b134', '#7a3f1a', '#5b8c2a'][i], m, n - 1.2, 3, 1.9); if (!calm && !(i % 2)) { const h = (t * 0.5 + i / 5) % 1; dot(`rgba(255,255,255,${0.6 * (1 - h)})`, m, n - 4 - h * 9, 2 + h * 2); } } }]);
  items.push([deep(host, y + 0.42), () => { const [m, n] = P(host, y + 0.3); person(m, n, { look: 6, t, moving: false, face: X(a) === x ? 1 : -1, bag: false, fine: false }); poly('#fff', [[m - 3.6, n - 17], [m, n - 15], [m - 3.6, n - 13]]); poly('#fff', [[m + 3.6, n - 17], [m, n - 15], [m + 3.6, n - 13]]); }]); // with a bow tie
}
function roomArt(S, p, items, t, r, calm) { // a café, shop or bathroom set into the far wall, seen with its roof off
  const { size } = KINDS[p.k], y = S.w, x = p.x, x1 = x + size, c = COLOR[p.k], [a, b] = ends(S, p), door = (u) => X(u) - x;
  items.push([deep(x, y) - 70, () => { poly(KIND_FLOOR[p.k], flat(x + 0.05, y, x1 - 0.05, y + 2)); }]);
  items.push([deep(x + size / 2, y) + 0.2, () => { let u = x + 0.05; for (const d of [door(a), door(b)].sort((m, n) => m - n)) { if (x + d + 0.1 > u) wall(u, y, x + d + 0.1, y, 8); u = x + d + 0.9; } wall(u, y, x1 - 0.05, y, 8); }]);
  const mid = p.k === 'bath' ? 0 : 1; if (p.k === 'lounge') loungeArt(S, p, items, t, r, calm); else items.push([deep(x + size / 2, y + 1.6), () => {
    if (mid) { box(x + 0.3, y + 1.5, x1 - 0.3, y + 1.85, 0, 9, p.k === 'cafe' ? '#c9783c' : '#b065a4'); if (p.k === 'cafe') { for (let i = 0; i < 3; i++) { const [m, n] = P(x + 0.8 + i, y + 1.66, 10); dot('#fff', m, n, 4, 2.4); dot('#7a3f1a', m, n - 0.6, 2.8, 1.5); if (!calm) { const h = (t * 0.6 + i / 3) % 1; dot(`rgba(255,255,255,${0.6 * (1 - h)})`, m + Math.sin(t * 2 + i) * 2, n - 4 - h * 9, 2 + h * 2); } } } else for (let i = 0; i < 4; i++) { const [m, n] = P(x + 0.65 + i * 0.55, y + 1.66, 10); g.fillStyle = ['#ffd166', '#5fc7b4', '#ff8fab', '#fff'][i]; g.fillRect(m - 3, n - 7, 6, 7); } } else {
      for (let i = 0; i < 4; i++) box(x + 0.25 + i * 0.92, y + 0.55, x + 0.25 + i * 0.92 + 0.74, y + 1.8, 0, 13, r?.shut ? '#a59b86' : '#7fb8d3'); if (r && r.dirt > 0.45) for (let i = 0; i < 5; i++) { const [m, n] = P(x + 0.5 + i * 0.75, y + 0.3); dot('rgba(110,85,40,.55)', m, n, 5 + r.dirt * 3, 2.6); }
      if (r?.shut) { line('#d14d1e', 5, [P(x + 0.2, y, 9), P(x1 - 0.2, y, 9)]); } }
  }]);
  items.push([deep(x + size / 2, y + 2), () => { wall(x + 0.05, y + 2, x1 - 0.05, y + 2, 7, shade(c, 1.35)); wall(x + 0.05, y, x + 0.05, y + 2, 7, '#cbd6e3'); wall(x1 - 0.05, y, x1 - 0.05, y + 2, 7, '#cbd6e3'); }]);
}
function security(S, items, t, pend) {
  items.push([deep(5, 0) - 50, () => { wall(0, 0, HX, 0, 22, '#cbd6e8'); wall(0, 0, 0, 3.9, 9, '#cbd6e8'); wall(0, tix(S) ? 6.1 : 5.1, 0, 8, 9, '#cbd6e8'); wall(HX, S.w, HX, 8, 9, '#cbd6e8'); }]);
  for (let y = 0; y < 8; y++) {
    const i = LANES.indexOf(y), fast = y === FASTROW && S.fast, open = fast || (i >= 0 && i < S.lanes);
    if (i < 0 && y !== FASTROW) { items.push([deep(5.5, y + 0.9), () => box(5.36, y, 5.64, y + 1, 0, 11, '#aebbd0')]); continue; }
    if (y === FASTROW && !S.fast) { items.push([deep(5.5, y + 0.9), () => { box(5.36, y, 5.64, y + 1, 0, 11, pend.fast ? '#e2b04a' : '#aebbd0'); }]); continue; }
    items.push([deep(5.5, y + 0.05), () => { poly(open ? '#9fb0cf' : '#b3b9c5', flat(5.05, y + 0.08, 6.4, y + 0.92, 0.5)); box(5.05, y + 0.02, 6.35, y + 0.2, 0, 8, open ? '#56627c' : '#8d95a3'); if (S.scanner && open) box(5.35, y + 0.01, 6, y + 0.21, 8, 15, '#7e6bc4'); box(5.42, y + 0.2, 5.6, y + 0.27, 0, 28, '#7d8aa5'); }]);
    items.push([deep(5.5, y + 0.92), () => { box(5.42, y + 0.86, 5.6, y + 0.94, 0, 28, '#7d8aa5'); poly(fast ? '#e2b04a' : S.scanner ? '#7e6bc4' : '#56627c', [P(5.42, y + 0.2, 26), P(5.42, y + 0.94, 26), P(5.6, y + 0.94, 33), P(5.6, y + 0.2, 33)]); const [m, n] = P(5.5, y + 0.55, 30); if (open) dot(Math.sin(t * 3 + y) > 0 ? '#5dffa0' : '#2f8f5b', m, n, 3.4); else { line('#d14d1e', 4, [P(5.1, y + 0.1, 11), P(5.1, y + 0.95, 11)]); } }]);
  }
}
// The ticket hall: desks and bag drop along the runway side with a belt behind them, machines across from them. Bags ride the belt to the hatch in the middle.
function ticketHall(S, items, t, d, k, calm) {
  const h = tix(S), off = h.shut, L = -TW; poly(off ? '#d3d8d8' : '#dfe9e4', flat(L, 0, 0, 8)); g.beginPath(); for (let y = 0; y < 8; y++) for (let x = L + (y % 2); x < 0; x += 2) { const q = flat(x, y, x + 1, y + 1); q.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); } g.fillStyle = off ? '#c9cfcf' : '#d3e0d9'; g.fill();
  for (let i = 0; i < N.kiosk.most; i++) if (i >= h.machines) { const x = COUNTERS.kiosk.x[i]; g.setLineDash([4, 4]); poly(null, flat(x + 0.2, 7.1, x + 0.8, 7.6), '#a9b8b1', 1.6); g.setLineDash([]); } // room for one more
  items.push([deep(L, 0) - 60, () => {
    wall(L, 0, 0, 0, 22, '#cfe0d8'); wall(L, 0, L, 3.9, 9, '#cfe0d8'); wall(L, 6.1, L, 8, 9, '#cfe0d8'); poly('#4a5262', flat(L + 0.5, 0.06, -0.1, 0.44, 3)); const go = calm || off ? 0 : (t * N.belt) % 0.8;
    for (let x = L + 0.6; x < -0.9; x += 0.8) { const dir = x < CHUTE ? 1 : -1, a = x + (dir > 0 ? go : 0.8 - go); if (a > L + 0.6 && a < -0.2 && Math.abs(a - CHUTE) > 0.55) line('#7d879b', 2, [P(a - 0.08 * dir, 0.12, 3), P(a + 0.08 * dir, 0.25, 3), P(a - 0.08 * dir, 0.38, 3)]); }
    if (d) for (const b of d.belt) { const dir = b.x < CHUTE ? 1 : -1, x = b.x + dir * N.belt * (d.t - (1 - k) * N.tick - b.t); if (Math.abs(x - b.x) < Math.abs(CHUTE - b.x) - 0.3) box(x - 0.2, 0.1, x + 0.2, 0.36, 4, 13, BAGS[(b.look >> 3) % 4]); }
    box(CHUTE - 0.5, 0.02, CHUTE + 0.5, 0.5, 0, 17, '#56627c'); poly('#20293c', [P(CHUTE - 0.38, 0.5, 2), P(CHUTE + 0.38, 0.5, 2), P(CHUTE + 0.38, 0.5, 13), P(CHUTE - 0.38, 0.5, 13)]);
  }]);
  for (const kind of ['desk', 'drop']) COUNTERS[kind].x.forEach((x, i) => { const on = !off && i < h[COUNTERS[kind].n], c = COLOR[kind];
    items.push([deep(x + 0.5, 0.85), () => { if (on) { const [a, b] = P(x + 0.5, 0.58); person(a, b, { look: i * 5 + (kind === 'desk' ? 2 : 9), t, moving: false, face: 1, bag: false, fine: false }); } box(x + 0.08, 0.68, x + 0.92, 0.94, 0, 11, on ? c : '#b3b9c5'); if (on) box(x + 0.18, 0.72, x + 0.4, 0.8, 11, 17, '#34405c'); }]); });
  if (helped(S) && !off) items.push([deep(-5.4, 4.6), () => { const [a, b] = P(-5.4, 4.6); line('#8a5a00', 3, [[a + 7, b - 10], [a + 7, b - 34]]); person(a, b, { look: 4, t, moving: false, face: 1, bag: false, fine: true }); dot('#fff', a + 7, b - 40, 11); dot('#f2b632', a + 7, b - 40, 9); for (const q of [0, 5]) line('#22304a', 2.6, [[a + 2 + q, b - 44], [a + 6 + q, b - 40], [a + 2 + q, b - 36]]); }]); // the helper, with a sign that says "quicker"
  for (let i = 0; i < h.machines; i++) { const x = COUNTERS.kiosk.x[i]; items.push([deep(x + 0.5, 7.4), () => { box(x + 0.22, 7.08, x + 0.78, 7.45, 0, 19, off ? '#a3a8b8' : COLOR.kiosk); if (!off) { const [m, n] = P(x + 0.5, 7.26, 21); dot('#bfe6ff', m, n, 5, 3.2); } }]); }
}
function seatsArt(p, items) { items.push([deep(p.x + 1, p.y + 0.3), () => { for (let i = 0; i < 4; i++) { const a = p.x + 0.06 + i * 0.48; box(a, p.y + 0.16, a + 0.42, p.y + 0.27, 4, 15, '#2f8f87'); box(a, p.y + 0.27, a + 0.42, p.y + 0.74, 4, 7, '#43aaa1'); } }]); }
function windowArt(p, items, S) {
  const { x } = p; items.push([-1e5, () => { poly('rgba(255,236,150,.55)', flat(x + 0.2, 0, x + 4.8, Math.min(S.w, 2.2))); poly('#8b98b3', flat(x, -0.35, x + 5, 0)); }]);
  items.push([deep(x, 0) - 40, () => { poly('rgba(170,225,246,.62)', [P(x + 0.05, 0), P(x + 4.95, 0), P(x + 4.95, 0, 30), P(x + 0.05, 0, 30)], '#4d7fa3', 3); for (let i = 1; i < 4; i++) line('#4d7fa3', 2, [P(x + i * 1.25, 0), P(x + i * 1.25, 0, 30)]); line('rgba(255,255,255,.85)', 3, [P(x + 0.4, 0, 8), P(x + 0.9, 0, 25)]); }]);
}
// A line on the floor: a colored carpet with a rope around it and arrows to the front.
function carpet(rope, k, live) {
  const c = COLOR[k], set = rope;
  for (let i = 0; i < rope.length; i++) { const x = X(rope[i]), y = Y(rope[i]); poly(live ? '#ffe08a' : shade(k === 'fast' ? '#f1d9a0' : k === 'main' ? '#b9c3ea' : k === 'gate' ? '#9dbbe8' : /^ca/.test(k) ? '#f3d0ae' : { lounge: '#eac0bd', desk: '#a9d9bf', kiosk: '#cfc4f0', drop: '#efcfa6' }[k] || '#e8c9e2', 1), flat(x, y, x + 1, y + 1, 0.3)); }
  for (let i = 1; i < rope.length; i++) { const x = X(rope[i]) + 0.5, y = Y(rope[i]) + 0.5, dx = X(rope[i - 1]) + 0.5 - x, dy = Y(rope[i - 1]) + 0.5 - y; arrow(x + dx * 0.5, y + dy * 0.5, dx, dy, shade(c, 1.1), 0.15); }
  return [];
}
function ropes(rope, k, items, dir = 0) { // `dir`: at a cart, the side its stand is on
  const c = COLOR[k]; for (let i = 0; i < rope.length; i++) {
    const x = X(rope[i]), y = Y(rope[i]), joins = [rope[i - 1], rope[i + 1]], has = (a, b) => joins.includes(T(a, b)), last = i === rope.length - 1;
    const wallSide = i === 0 ? (k === 'gate' || k === 'desk' || k === 'drop' ? 'up' : k === 'main' || k === 'fast' || dir > 0 ? 'right' : dir < 0 ? 'left' : 'down') : '';
    const side = (n, a, b, u, v, u2, v2) => { if (has(a, b) || n === wallSide || (last && rope.length > 1 && n === open(rope, i)) || rope.length === 1) return; const m = [(u + u2) / 2, (v + v2) / 2]; items.push([deep(m[0], m[1]), () => { line('#5b6472', 1.8, [P(u, v), P(u, v, 11)]); line('#5b6472', 1.8, [P(u2, v2), P(u2, v2, 11)]); const [p, q] = P(u, v, 10), [r, s] = P(u2, v2, 10), [e, f] = P(m[0], m[1], 7); g.beginPath(); g.moveTo(p, q); g.quadraticCurveTo(e, f, r, s); g.strokeStyle = c; g.lineWidth = 2.6; g.stroke(); }]); };
    side('up', x, y - 1, x + 0.04, y + 0.04, x + 0.96, y + 0.04); side('down', x, y + 1, x + 0.04, y + 0.96, x + 0.96, y + 0.96); side('left', x - 1, y, x + 0.04, y + 0.04, x + 0.04, y + 0.96); side('right', x + 1, y, x + 0.96, y + 0.04, x + 0.96, y + 0.96);
  }
}
const open = (rope, i) => { const dx = X(rope[i]) - X(rope[i - 1]), dy = Y(rope[i]) - Y(rope[i - 1]); return dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up'; }; // people come in at the tail
function wrap(text, max) { const out = ['']; for (const w of text.split(' ')) { const s = out.at(-1) ? out.at(-1) + ' ' + w : w; if (g.measureText(s).width > max && out.at(-1)) out.push(w); else out[out.length - 1] = s; } return out; }

let planKey = '', planWas = null; // where the seats and closed corners are only changes when something is built or drawn
function planOf(S, lines) { const key = [S.L, S.w, S.main, S.fast, S.fastRope, ...S.pieces.map((p) => `${p.k}${p.x}_${p.y}${p.flip}${p.rope}`)].join('|'); if (key !== planKey) { planKey = key; planWas = layout(S, lines); } return planWas; }

// ---------- one frame. See main.js, which fills in `s`. ----------
const inLounge = (p) => p.st === SERVED && !p.moving && !!p.line?.startsWith('lounge');
export function draw(ctx, v, s, W, H, dpr) {
  g = ctx; const { S, d } = s, t = s.t, calm = s.calm, fine = v.zoom > 0.42, z = v.zoom * dpr, items = [], k = s.alpha;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#b7d3c0'; g.fillRect(0, 0, W, H); g.setTransform(z, 0, 0, z, -v.camX * z, -v.camY * z);
  ground(S, t, calm); const out = { S, o: d?.out, t, alpha: k, off: tix(S) ? -TW : 0, calm, live: s.lineKey === 'shuttle', warn: s.outWarn, floats: s.outFloats, person }; const yard = outsideSeen(v, W, H, out.off), near = yard.x0 < 0; if (near) groundOutside(g, out); floors(S);
  if (S.pend.long) { poly('rgba(255,255,255,.35)', flat(HX + S.L, 0, HX + S.L + S.pend.long, S.w), '#8a5a00', 3); } if (S.pend.wide) poly('rgba(255,255,255,.35)', flat(HX, S.w, HX + S.L, S.w + S.pend.wide), '#8a5a00', 3);
  const xs = [[0, 0], [W, 0], [0, H], [W, H]].map((q) => toWorld(v, ...q)[0]), x0 = Math.min(...xs) - 3, x1 = Math.max(...xs) + 3, seen = (a, b = a) => b > x0 && a < x1, shown = (p) => seen(p.x, p.x + 5); // in a long hall most things are off the screen: skip them
  const lines = linesOf(S), gates = S.pieces.filter((p) => p.k === 'gate'), plan = planOf(S, lines), left = (p) => plan.seats[keyOf(p)].map((q) => q >= 0);
  gates.forEach((p, i) => shown(p) && gateFloor({ ...p, building: p.from > S.day }, i, plan.shut, s.lineKey === keyOf(p), left(p).map((q) => !q)));
  for (const [q, amount] of s.litter) { if (!seen(X(q))) continue; const n = Math.ceil(amount * 4), x = X(q), y = Y(q); for (let i = 0; i < n; i++) { const [a, b] = P(x + 0.2 + ((q * 7 + i * 31) % 60) / 100, y + 0.2 + ((q * 13 + i * 17) % 60) / 100); g.fillStyle = ['#fff', '#c8a15a', '#7a8b6a', '#d86a4a'][(q + i) % 4]; g.fillRect(a - 3.5, b - 2.5, 7, 5); g.strokeStyle = 'rgba(60,50,30,.55)'; g.lineWidth = 1; g.strokeRect(a - 3.5, b - 2.5, 7, 5); } }
  // The runway wall, wherever nothing is built into it.
  const used = new Set(S.pieces.filter((p) => KINDS[p.k].side === 'run').flatMap((p) => [0, 1, 2, 3, 4].map((i) => p.x + i))), low = new Set(S.pieces.filter((p) => KINDS[p.k].side === 'wall').flatMap((p) => Array.from({ length: KINDS[p.k].size }, (_, i) => p.x + i)));
  for (let x = HX; x < HX + S.L; x++) { if (!seen(x)) continue; if (!used.has(x)) items.push([deep(x, 0) - 40, () => wall(x, 0, x + 1, 0, 22)]); if (!low.has(x)) items.push([deep(x + 0.5, S.w) + 0.2, () => wall(x, S.w, x + 1, S.w, 8)]); }
  items.push([deep(HX + S.L, S.w / 2) + 6, () => wall(HX + S.L, 0, HX + S.L, S.w, 8, '#cbd6e3')]);
  if (seen(0, HX)) security(S, items, t, S.pend); if (tix(S) && seen(-TW, 0)) ticketHall(S, items, t, d, k, calm); if (S.pend.tickets) poly('rgba(255,255,255,.35)', flat(-TW, 0, 0, 8), '#8a5a00', 3);
  for (const l of lines) if (l.k !== 'bath' && l.rope.some((q) => seen(X(q)))) { const live = s.lineKey === l.key; if (l.rope.length > 1 || live) carpet(l.rope, l.k, live); ropes(l.rope, l.k, items, l.dir); }
  // In and out arrows
  if (tix(S)) for (const k in COUNTERS) if (!tix(S)[COUNTERS[k].n]) { g.globalAlpha = 0.35; arrow(X(COUNTERS[k].front) + 0.5, Y(COUNTERS[k].front) + 0.5, 0, k === 'kiosk' ? 1 : -1, COLOR[k], 0.24); g.globalAlpha = 1; } // not open yet, but its line will start here
  for (const l of lines) { const x = X(l.front) + 0.5, y = Y(l.front) + 0.5, c = COLOR[l.k]; if (l.k === 'gate') { if (!l.p.shut) arrow(x, y, 0, -1, c, 0.24); } else if (l.k === 'main' || l.k === 'fast' || l.dir) arrow(x, y, l.dir || 1, 0, c, 0.24); else if (COUNTERS[l.k]) arrow(x, y, 0, l.k === 'kiosk' ? 1 : -1, c, 0.24); else { arrow(x, y, 0, 1, c, 0.24); arrow(X(l.exit) + 0.5, y, 0, -1, '#7a8395', 0.2); } }
  arrow(0.5, 4.5, 1, 0, '#e4572e', 0.28); if (tix(S)) arrow(-TW + 0.5, DY + 1, 1, 0, '#e4572e', 0.28);
  let n = 0; const signs = [];
  for (const p of S.pieces) {
    if (!shown(p)) { if (p.k === 'gate') n++; continue; }
    if (p.k === 'gate') { gateArt({ ...p, building: p.from > S.day }, n, items, left(p)); signs.push([p.x + 2.5, D, String(n + 1), p, n]); n++; } else if (p.k === 'window') windowArt(p, items, S); else if (p.k === 'seats') seatsArt(p, items); else if (!onFloor(p)) roomArt(S, p, items, t, d ? d.rt[keyOf(p)] : { dirt: p.dirt || 0 }, calm);
  }
  if (s.ghost) { const p = s.ghost, q = [], keep = items.length; if (p.k === 'gate') { items.push([-1e5, () => gateFloor(p, n, [])]); gateArt(p, n, items); } else if (p.k === 'window') windowArt(p, items, S); else if (p.k === 'seats') seatsArt(p, items); else if (onFloor(p)) itemsExtras(g, extrasOf({ pieces: [p] }), items, t, calm); else roomArt(S, p, items, t, null, calm); for (let i = keep; i < items.length; i++) { const f = items[i][1]; items[i][1] = () => { g.globalAlpha = 0.75; f(); g.globalAlpha = 1; }; } }
  // Planes go under the building's own walls but over the runway.
  const { tail } = CHALLENGES[S.ch], fly = []; gates.forEach((p, i) => { if (p.shut || (p.from > S.day)) return; const a = planeAt(d, p.x); if (a && (a.up || shown(p))) { fly.push([p, a, i]); if (!a.up) plane(a.x, a.y, a.turn, 0, tail || TAILS[i % 7]); } });
  if (s.spots) for (const p of s.spots) { const size = KINDS[p.k].size, side = KINDS[p.k].side, y0 = side === 'run' ? -0.5 : side === 'wall' ? S.w : p.y, y1 = side === 'run' ? 0 : side === 'wall' ? S.w + 0.5 : p.y + KINDS[p.k].deep; poly('#ffd84f', flat(p.x, y0, p.x + size, y1)); }
  if (d) {
    for (let i = d.first || 0; i < d.next; i++) { const p = d.people[i]; if (p.st === GONE) continue;
      if (p.st === ABOARD) continue; if (p.st === SERVED && p.line?.startsWith('bath')) continue;
      const x = p.px + (p.x - p.px) * k; if (!seen(x)) continue; const y = p.py + (p.y - p.py) * k, [a, b] = P(x, y), dir = p.hx * axes.x[0] + p.hy * axes.y[0];
      items.push([deep(x, y) + (p.st === SIT ? 3 : 0), () => person(a, b, { look: p.look, t, moving: p.moving, face: dir >= 0 ? 1 : -1, sit: p.st === SIT || inLounge(p), bag: fine && p.st !== SIT && !inLounge(p), big: p.bag, fine, z: p.st === SIT ? 4 : 0 })]); }
    for (const c of d.cleaners) { const x = c.px + (c.x - c.px) * k, y = c.py + (c.y - c.py) * k, [a, b] = P(x, y); items.push([deep(x, y), () => person(a, b, { look: c.n * 5 + 2, t, moving: c.moving, face: c.hx * axes.x[0] + c.hy * axes.y[0] >= 0 ? 1 : -1, bag: false, vest: true, fine: true })]); }
  }
  if (near) itemsOutside(g, out, items, yard, v.zoom);
  itemsExtras(g, extrasOf(S, d).filter((q) => seen(q.x, q.x + q.w)), items, t, calm); // cart, decorations and old things
  items.sort((a, b) => a[0] - b[0]); for (const i of items) i[1]();
  for (const [, a, i] of fly) if (a.up) plane(a.x, a.y, a.turn, a.up, tail || TAILS[i % 7]);
  if (s.box) { const [x0, y0, x1, y1] = s.box; poly(null, flat(x0, y0, x1, y1), '#e4572e', 4); }

  // Everything below keeps its size on the screen.
  g.setTransform(dpr, 0, 0, dpr, 0, 0); if (s.dusk > 0) { g.fillStyle = `rgba(28,38,92,${s.dusk})`; g.fillRect(0, 0, W, H); } else if (s.dusk < 0) { g.fillStyle = `rgba(255,170,90,${-s.dusk})`; g.fillRect(0, 0, W, H); }
  const r = Math.max(10, Math.min(14, v.zoom * 20));
  for (const [x, y, name, p, i] of signs) { const [a, b] = toScreen(v, x, y, 34), a2 = fly.find((f) => f[0] === p)?.[1], f = a2?.f, off = p.shut || p.from > S.day; dot('#fff', a, b, r + 2); dot(off ? '#6b7486' : shade(TAILS[i % 7], 0.72), a, b, r); g.font = `${Math.max(14, r * 1.2)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(name, a, b + 1);
    if (f && d) { const left = Math.max(0, f.dep - N.boardClose - d.t), all = N.boardOpen + 8; if (left < all) { g.strokeStyle = left < 5 ? '#ff9d6e' : '#ffd23f'; g.lineWidth = 4; g.beginPath(); g.arc(a, b, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / all); g.stroke(); } if (v.zoom > 0.55 && left < N.boardOpen) pill(`${f.in} of ${f.n}`, upright ? a + r + 42 : a, upright ? b + 12 : b - r - 7, 'rgba(255,255,255,.94)', INK); } }
  for (const p of S.pieces) if (KINDS[p.k].side === 'wall') { const [a, b] = toScreen(v, ...signAt(S, p)); badge(p.k, a, b, r); if (p.k === 'lounge' && v.zoom > 0.5) { const q = d?.rt[keyOf(p)], n = q ? q.busy.filter(Boolean).length : 0; pill(d ? `${n} of ${N.lounge.at}` : `$${p.fee}`, upright ? a - 28 : a, b + r + (upright ? 12 : 22), d && d.t - (d.loungeFull ?? -99) < 8 ? '#ffe08a' : 'rgba(255,255,255,.94)', INK); } }
  if (S.fast) { const [a, b] = toScreen(v, 5.5, FASTROW + 0.5, 42); if (v.zoom > 0.5) pill('Fast Lane', Math.max(52, a), b, '#8a5a00'); }
  if (tix(S)) for (const kind in COUNTERS) if (tix(S)[COUNTERS[kind].n]) { const x = { desk: -6.5, kiosk: -6, drop: -1.5 }[kind], [a, b] = kind === 'kiosk' ? toScreen(v, x, 8.2) : toScreen(v, x, -0.3, 24); badge(kind, a, b, r); }
  if (tix(S)?.shut || S.pend.tickets) { const [a, b] = toScreen(v, -TW / 2, 4); if (a > -90 && a < W + 90) pill(S.pend.tickets ? 'Opens in the morning' : 'Closed', Math.max(90, Math.min(W - 90, a)), b, S.pend.tickets ? '#8a5a00' : '#4b5a75'); }
  if (S.pend.long || S.pend.wide) { const [a, b] = toScreen(v, HX + S.L + (S.pend.long ? 2.5 : -4), S.w / 2); pill('Opens in the morning', Math.min(W - 90, a), b, '#8a5a00'); }
  for (const p of S.pieces) if (p.from > S.day) { const [a, b] = toScreen(v, p.x + 2.5, -1.6); if (v.zoom > 0.5) pill('Tomorrow', a, b, '#8a5a00'); }
  if (s.knobs) for (const l of lines) if (l.k !== 'bath' && (!s.lineKey || s.lineKey === l.key)) {
    const e = l.rope.at(-1), [a, b] = toScreen(v, X(e) + 0.5, Y(e) + 0.5), big = s.lineKey === l.key; if (l.k === 'gate' && l.p.shut) continue;
    if (big) { const q = 17 + (calm ? 3 : Math.sin(t * 4) * 4); g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(a, b, q, 0, 7); g.stroke(); g.strokeStyle = '#d9480f'; g.lineWidth = 4.5; g.stroke(); } else if (s.knobs === 'all' && v.zoom > 0.4) { dot('#fff', a, b, 7); dot(COLOR[l.k], a, b, 5); }
  }
  if (near) signsOutside(g, v, out, W, H, s.top || 0, H);
  for (const m of s.marks) { const [a, b] = toScreen(v, m.x + 0.5, m.y + 0.5, 20); symbol(a, b, m.good, 12); }
  const put = []; // signs never cover each other: the less urgent one moves down
  for (const a of s.alerts) { let [x, y] = toScreen(v, a.x, a.y, 22); a.sx = x; a.sy = y - 12; if (x < -20 || x > W + 20 || y < 0 || y > H) continue; y = Math.max(y, s.top); const bob = calm ? 0 : Math.sin(t * 4 + a.x) * 2; g.font = `14px ${FONT}`; const w = g.measureText(a.text).width + 40; a.w = w; const X0 = Math.max(4, Math.min(W - w - 4, x - w / 2)); a.sx = X0 + w / 2; for (const q of put.sort((m, n) => m.y - n.y)) if (X0 < q.x + q.w + 4 && q.x < X0 + w + 4 && Math.abs(y - q.y) < 34) y = q.y + 34; put.push({ x: X0, y, w }); a.sy = y - 12; g.fillStyle = a.mild ? '#ffe08a' : '#fff'; g.strokeStyle = a.mild ? INK : BAD; g.lineWidth = 2.5; g.beginPath(); g.roundRect(X0, y - 26 + bob, w, 28, 9); g.fill(); g.stroke(); symbol(X0 + 16, y - 12 + bob, false, 8, a.mild && '#8a5a00'); g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(a.text, X0 + 31, y - 11 + bob); }
  for (const f of s.floats) { const [x, y] = toScreen(v, f.x, f.y, 30); g.globalAlpha = Math.min(1, (f.life - f.age) * 2); const rise = calm ? 0 : f.age * 16; if (f.kind === 'cash') { g.font = `14px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(f.text, x, y - rise); g.fillStyle = GOOD; g.fillText(f.text, x, y - rise); } else pill(f.text, Math.max(60, Math.min(W - 60, x)), y - rise, f.bad ? BAD : GOOD); g.globalAlpha = 1; }
  if (s.follow) { const p = s.follow, [a, b] = toScreen(v, p.px + (p.x - p.px) * k, p.py + (p.y - p.py) * k, 34); poly('#fff', [[a - 10, b - 13], [a + 10, b - 13], [a, b + 2]]); poly('#d9480f', [[a - 7, b - 11.5], [a + 7, b - 11.5], [a, b - 1]]);
    if (s.bubble) { g.font = `14px ${FONT}`; const L = wrap(s.bubble, Math.min(230, W - 60)), w = Math.max(...L.map((l) => g.measureText(l).width)) + 22, h = L.length * 20 + 12, x = Math.max(s.safe.l, Math.min(W - w - s.safe.r, a - w / 2)), y = Math.max(s.top, b - h - 18); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill(); g.stroke(); g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle'; L.forEach((l, i) => g.fillText(l, x + 11, y + 16 + i * 20)); } }
  for (const c of s.confetti) { g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.fillStyle = c.c; g.fillRect(-4, -2.5, 8, 5); g.restore(); }
}
