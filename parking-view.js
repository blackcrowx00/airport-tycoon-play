// Drawing for parking and shuttles, in the same plain shapes as render.js. Reads the day, never changes it.
// Three parts, so render.js can weave them in: groundOutside (flat, first), itemsOutside (adds [depth, draw] pairs to the list that gets sorted) and signsOutside (last, always the same size on the screen).
import { P, axes, toScreen, toWorld } from './view.js';
import { PARK as K } from './numbers.js';
import { NEAR, FAR, STOP, WEST, ROAD_Y, IN_Y, OUT_Y, PATH_Y, KERB_X, SOUTH, GATE_X, GATE_Y, kerbY, slotAt, spaces, stopXY, onLoop, lineHolds, lot, bus, closed, CAR, YARD } from './parking.js';

let g, ox = 0;
const FONT = 'OpenDyslexic, sans-serif', INK = '#22304a', BAD = '#b93a0a', GOOD = '#0f766e', PARKC = '#2b5aa0', BUSC = '#8a5a00', TAR = '#bcc3cb', LINEC = 'rgba(255,255,255,.85)';
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
const Q = (x, y, z = 0) => P(x + ox, y, z), deep = (x, y) => (x + ox) * axes.x[1] + y * axes.y[1];
const poly = (fill, pts, stroke, w = 1) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); } };
const line = (c, w, pts, cap = 'round') => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.strokeStyle = c; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.stroke(); };
const dot = (c, x, y, r, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); };
const flat = (x0, y0, x1, y1, z = 0) => [Q(x0, y0, z), Q(x1, y0, z), Q(x1, y1, z), Q(x0, y1, z)];
function box(x0, y0, x1, y1, z0, z1, c, top = shade(c, 1.12)) { poly(shade(c, 0.88), [Q(x0, y1, z0), Q(x1, y1, z0), Q(x1, y1, z1), Q(x0, y1, z1)]); if (axes.x[1] > 0) poly(shade(c, 0.74), [Q(x1, y0, z0), Q(x1, y1, z0), Q(x1, y1, z1), Q(x1, y0, z1)]); poly(top, flat(x0, y0, x1, y1, z1)); }
const arrow = (x, y, dx, dy, c = LINEC, s = 0.45) => line(c, 3, [Q(x - dx * s - dy * s, y - dy * s - dx * s), Q(x + dx * s * 0.6, y + dy * s * 0.6), Q(x - dx * s + dy * s, y - dy * s + dx * s)]);

// ---------- cars, buses, people ----------
const PAINT = ['#d9503a', '#3d7fb5', '#e8b83c', '#f4f5f7', '#4c5566', '#57a06b', '#a9b2bf', '#8b5a9c', '#c98552'], COATS = ['#e4572e', '#2e86ab', '#f2b134', '#3f9b6c', '#8e5ea2', '#d65780', '#4f6d9a', '#7a5c3e'], SKIN = ['#f3c9a5', '#c98d62', '#8d5a3a', '#e8b08a'], HAIR = ['#3b2a20', '#6b4423', '#1d1d24', '#b98a4a', '#8a8a92'];
function block(x, y, hx, hy, a, b, w, z0, z1, side, top) { // a box that can point any way: from `a` behind its middle to `b` in front, `w` to each side
  const c = [[b, w], [b, -w], [a, -w], [a, w]].map(([f, s]) => [x + hx * f - hy * s, y + hy * f + hx * s]);
  for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4], nx = -(q[1] - p[1]), ny = q[0] - p[0], out = nx * ((p[0] + q[0]) / 2 - x - hx * (a + b) / 2) + ny * ((p[1] + q[1]) / 2 - y - hy * (a + b) / 2) > 0 ? 1 : -1; if ((nx * axes.x[1] + ny * axes.y[1]) * out <= 0) continue; poly(shade(side, Math.abs(ny) > Math.abs(nx) ? 0.86 : 0.74), [Q(...p, z0), Q(...q, z0), Q(...q, z1), Q(...p, z1)]); }
  poly(top, c.map((p) => Q(...p, z1)));
}
function car(x, y, hx, hy, look, fine) {
  const c = PAINT[look % PAINT.length]; if (!fine) { block(x, y, hx, hy, -0.85, 0.85, 0.42, 2, 9, c, shade(c, 1.08)); block(x, y, hx, hy, -0.55, 0.25, 0.34, 9, 14, '#56708f', shade(c, 1.1)); return; }
  block(x, y, hx, hy, -0.95, 0.95, 0.5, 0, 0.1, '#7d8794', 'rgba(30,40,70,.16)'); block(x, y, hx, hy, -0.88, 0.88, 0.43, 1.5, 9, c, shade(c, 1.1)); block(x, y, hx, hy, -0.6, 0.32, 0.36, 9, 15, '#5d7a9c', shade(c, 1.14));
  for (const s of [-0.28, 0.28]) { const [a, b] = Q(x + hx * 0.89 - hy * s, y + hy * 0.89 + hx * s, 6); dot('#fff3b8', a, b, 1.7); }
}
function coach(b, k, fine) {
  const s = b.ps + (b.s - b.ps) * k, [x, y, hx, hy] = onLoop(s); block(x, y, hx, hy, -2, 1.8, 0.62, 0, 0.1, '#7d8794', 'rgba(30,40,70,.18)'); block(x, y, hx, hy, -1.9, 1.7, 0.56, 3, 12, '#f0b429', '#f0b429'); block(x, y, hx, hy, -1.86, 1.66, 0.55, 12, 22, '#4f7294', '#fff8e6'); block(x, y, hx, hy, -1.9, 1.7, 0.56, 22, 25, '#f0b429', '#ffd873');
  if (fine) for (let i = 0; i < b.on.length; i++) { const f = 1.3 - Math.floor(i / 2) * 0.52, [a, c] = Q(x + hx * f, y + hy * f + 0.57, 15); if (i % 2 === 0 || b.on.length > 6) dot(SKIN[b.on[i] % 4], a + (i % 2) * 5, c, 2.8); }
}
function walker(X, Y, o) {
  const { look, t, moving, face, fine } = o, s = t * 11 + look, hop = moving ? Math.abs(Math.sin(s)) * 1.8 : 0; g.save(); g.translate(X, Y); g.scale(1.12 * face, 1.12); if (fine) { dot('rgba(30,40,70,.2)', -1, 0, 8, 3.2); g.fillStyle = ['#c0392b', '#1f7a8c', '#6d597a', '#588157'][(look >> 3) % 4]; g.fillRect(-14, -12, 7, 11); line('#5b6472', 1.2, [[-9, -12], [-3, -14]]); }
  g.translate(0, -hop); const k = moving ? Math.sin(s) * 3 : 0; line('#34405c', 3, [[-1.6, -7], [-1.6 + k, -0.6 + hop]]); line('#34405c', 3, [[1.8, -7], [1.8 - k, -0.6 + hop]]); g.fillStyle = COATS[look % 8]; g.beginPath(); g.roundRect(-5, -18, 10, 12.5, 4); g.fill(); dot(SKIN[look % 4], 0.6, -22.5, 5); dot(HAIR[look % 5], -0.6, -24.8, 5, 3.3); if (fine) dot(INK, 3.2, -21.8, 0.9); g.restore();
}

// ---------- the ground ----------
const dash = (x0, y0, x1, y1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2)); g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 0.5) / n; g.moveTo(...Q(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a)); g.lineTo(...Q(x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)); } g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.6; g.lineCap = 'butt'; g.stroke(); };
function marks(S, far) { // white lines around the spaces, all in one stroke
  const q = far ? FAR : NEAR, u = far ? bus(S) : lot(S); g.beginPath(); for (let i = 0; i < u.rows; i++) for (const s of [-1, 1]) { const x = q.x(i), a = x + s * 0.8, b = x + s * 2.7; for (let j = 0; j < q.side; j++) { const y = q.y(j); g.moveTo(...Q(a, y - 0.62)); g.lineTo(...Q(b, y - 0.62)); if (j === q.side - 1 || (!far && j === 4)) { g.moveTo(...Q(a, y + 0.62)); g.lineTo(...Q(b, y + 0.62)); } } } g.strokeStyle = LINEC; g.lineWidth = 2; g.lineCap = 'butt'; g.stroke();
}
// What the screen shows, in this module's own tiles.
export function outsideSeen(v, W, H, off = 0) { const c = [[0, 0], [W, 0], [0, H], [W, H]].map((q) => toWorld(v, ...q)), x = c.map((q) => q[0] - off), y = c.map((q) => q[1]); return { x0: Math.min(...x) - 2, x1: Math.max(...x) + 2, y0: Math.min(...y) - 2, y1: Math.max(...y) + 2 }; }
// `s`: { S, o, t, alpha, off, calm, live, person }. `o` is the day, or null. `off` moves everything along x (minus the length of the ticket hall). `live`: the shuttle line is being drawn. `person`: render.js's own, if given.
export function groundOutside(ctx, s) {
  g = ctx; ox = s.off || 0; const { S } = s, u = lot(S), b = bus(S), far = b ? FAR.x(b.rows - 1) - 2.9 : 0, west = WEST - 14;
  if (!u && !b) return; poly('#b9c1c9', flat(west, ROAD_Y - 1, -0.8, ROAD_Y + 0.95)); poly('#c4c9cf', flat(-3.5, ROAD_Y - 1, -0.8, SOUTH + 14)); poly('#dcd8cc', flat(-0.8, -4, -0.05, SOUTH - 3)); dash(west, ROAD_Y, -4, ROAD_Y); dash(-2.2, ROAD_Y + 1.5, -2.2, SOUTH + 12);
  const places = u ? u.kerb : K.least.kerb; for (let i = 0; i < places; i++) poly('rgba(255,214,79,.5)', flat(KERB_X - 0.62, kerbY(i) - 1, KERB_X + 0.62, kerbY(i) + 1), '#c98a00', 1.6);
  if (u) {
    const x0 = NEAR.x(u.rows - 1) - 2.9, shut = closed(u); poly(shut ? '#c9cdd2' : TAR, flat(x0, IN_Y - 0.9, -5, OUT_Y + 0.9)); poly(TAR, flat(GATE_X[0] - 0.9, ROAD_Y + 0.9, (u.gates > 1 ? GATE_X[1] : GATE_X[0]) + 0.9, IN_Y)); poly(TAR, flat(-5.2, OUT_Y - 0.9, -3.4, OUT_Y + 0.9));
    if (u.quick) poly('rgba(255,214,79,.34)', flat(NEAR.x(0) - 2.7, IN_Y + 1, NEAR.x(0) + 2.7, OUT_Y - 0.9)); poly('#d9d6cb', flat(x0, PATH_Y - 0.52, -3.5, PATH_Y + 0.52)); g.beginPath(); for (let i = 0; i < u.rows; i++) for (let k = 0; k < 4; k++) { const x = NEAR.x(i) - 0.7 + k * 0.4; g.moveTo(...Q(x, PATH_Y - 0.45)); g.lineTo(...Q(x, PATH_Y + 0.45)); } for (let k = 0; k < 5; k++) { g.moveTo(...Q(-3.3 + k * 0.5, PATH_Y - 0.45)); g.lineTo(...Q(-3.3 + k * 0.5, PATH_Y + 0.45)); } g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'butt'; g.stroke();
    marks(S, false); for (let i = 0; i < u.rows; i++) { arrow(NEAR.x(i), -2, 0, 1); arrow(NEAR.x(i), 6, 0, 1); } arrow(-7, OUT_Y, 1, 0);
    if (u.rows < K.most.rows && !s.o) { g.setLineDash([7, 6]); poly(null, flat(x0 - 5.3, IN_Y - 0.9, x0 - 0.1, OUT_Y + 0.9), 'rgba(255,255,255,.75)', 2.4); g.setLineDash([]); }
  }
  if (b) {
    poly(closed(b) ? '#c9cdd2' : '#c6cbd0', flat(far, FAR.inY - 0.9, FAR.x(0) + 2.8, FAR.outY + 0.9)); poly('#c6cbd0', flat(west, FAR.inY - 0.8, far, FAR.inY + 0.8)); poly('#c6cbd0', flat(west, FAR.outY - 0.8, far, FAR.outY + 0.8)); marks(S, true); arrow(far - 2, FAR.inY, 1, 0); arrow(far - 2, FAR.outY, -1, 0);
    if (b.rows < K.most.frows && !s.o) { g.setLineDash([7, 6]); poly(null, flat(far - 5.3, FAR.inY + 1, far - 0.1, FAR.outY - 1), 'rgba(255,255,255,.75)', 2.4); g.setLineDash([]); }
    g.lineWidth = 1; poly('#b9c1c9', flat(-42.6, 11.95, -2.9, 15.3)); poly('#b7d3c0', flat(-40.4, 13.35, -5.2, 13.85)); poly('#dcd8cc', flat(-6.2, 11, -3.5, 11.95)); arrow(-20, 12.7, 1, 0); arrow(-20, 14.6, -1, 0);
    poly('#c6cbd0', flat(STOP.x, STOP.y - 0.1, STOP.x + STOP.w, 11)); poly('#e6dfcd', flat(STOP.x - 1.6, 11, STOP.x + STOP.w + 1, 11.95)); const rope = [STOP.front, ...(b.line || [])], used = new Set(rope.filter((t) => t < STOP.w * 2).map((t) => t % STOP.w));
    g.beginPath(); for (let i = 0; i <= STOP.w; i++) { g.moveTo(...Q(STOP.x + i, 9)); g.lineTo(...Q(STOP.x + i, 10.9)); } g.strokeStyle = LINEC; g.lineWidth = 2; g.stroke(); for (const c of used) poly('#e6dfcd', flat(STOP.x + c, 8.95, STOP.x + c + 1, 11));
    if (s.live) for (let t = 0; t < STOP.w * STOP.h; t++) { const [x, y] = stopXY(t); if (!rope.includes(t)) poly('rgba(255,255,255,.35)', flat(x + 0.06, y + 0.06, x + 0.94, y + 0.94), 'rgba(34,48,74,.35)', 1.2); }
    rope.forEach((t, i) => { const [x, y] = stopXY(t); poly(s.live ? '#ffe08a' : '#f1d9a0', flat(x, y, x + 1, y + 1, 0.3)); const [u2, v2] = i ? stopXY(rope[i - 1]) : [x, y + 1]; arrow(x + 0.5 + (u2 - x) * (i ? 0.5 : 0), y + 0.5 + (v2 - y) * (i ? 0.5 : 0.1), u2 - x, v2 - y, BUSC, 0.16); });
  }
}
function tree(x, y, i, s) { const w = s.calm ? 0 : Math.sin(s.t * 0.9 + i) * 1.2, [a, b] = Q(x, y); dot('rgba(30,60,50,.18)', a + 2, b, 13, 5); line('#80563a', 4, [[a, b], [a, b - 12]]); dot('#3c8a4e', a + w * 0.4, b - 19, 12, 10); dot('#5cae64', a - 3 + w, b - 25, 8, 6.5); }
export function itemsOutside(ctx, s, items, seen, zoom = 1) {
  g = ctx; ox = s.off || 0; const { S, o } = s, u = lot(S), b = bus(S), k = s.alpha ?? 1, fine = zoom > 0.42, off = ox, there = (x, y) => x > seen.x0 && x < seen.x1 && y > seen.y0 && y < seen.y1, add = (d, f) => items.push([d, () => { ox = off; f(); }]); if (!u && !b) return;
  for (let i = 0; i < 16; i++) { const x = -29.6 - (i % 3) * 1.1, y = -7.5 + i * 1.2; if (y < 11 && there(x, y) && !(b && x < -33) && (!u || u.rows < 5)) add(deep(x, y), () => tree(x, y, i, s)); } if (!b) for (let i = 0; i < 14; i++) { const x = -34 - i * 2.1, y = -6 + (i * 7 % 13); if (there(x, y)) add(deep(x, y), () => tree(x, y, i, s)); }
  if (u) for (let i = 0; i < u.gates; i++) { const x = GATE_X[i], c = o?.lanes[i]?.now, up = !c || !c.path || c.path.length > 0 || c.timer < 0.3; add(deep(x + 0.8, GATE_Y + 0.9), () => { box(x + 0.68, GATE_Y - 0.1, x + 1.12, GATE_Y + 0.6, 0, 22, PARKC, '#e8eef8'); const y = GATE_Y + 1.15; line('#5b6472', 4, [Q(x + 0.85, y), Q(x + 0.85, y, 12)]); const e = up && !closed(u) && c ? Q(x + 0.6, y, 44) : Q(x - 0.75, y, 12); line('#fff', 5, [Q(x + 0.85, y, 12), e]); g.setLineDash([6, 6]); line('#d14d1e', 5, [Q(x + 0.85, y, 12), e], 'butt'); g.setLineDash([]); }); }
  if (b) { const [x, y] = [STOP.x + STOP.w + 0.75, 11.4]; add(deep(x, y), () => { line('#5b6472', 3.4, [Q(x, y), Q(x, y, 40)]); const [m, n] = Q(x, y, 46); g.fillStyle = BUSC; g.beginPath(); g.roundRect(m - 12, n - 9, 24, 18, 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(m - 7, n - 5, 14, 8, 2); g.fill(); dot('#fff', m - 4, n + 5, 2); dot('#fff', m + 4, n + 5, 2); });
    const rope = [STOP.front, ...(b.line || [])]; rope.forEach((t, i) => { const [x0, y0] = stopXY(t), link = [rope[i - 1], rope[i + 1]]; for (const [n, a, c, d, e] of [[t - 6, x0, y0, x0 + 1, y0], [t + 6, x0, y0 + 1, x0 + 1, y0 + 1], [x0 > STOP.x ? t - 1 : -1, x0, y0, x0, y0 + 1], [x0 < STOP.x + 5 ? t + 1 : -2, x0 + 1, y0, x0 + 1, y0 + 1]]) { if (link.includes(n) || (i === 0 && n === t + 6) || rope.length === 1) continue; if (i === rope.length - 1) { const [pu, pv] = stopXY(rope[i - 1]); if (Math.abs((a + d) / 2 - x0 - 0.5 - (x0 - pu) * 0.5) + Math.abs((c + e) / 2 - y0 - 0.5 - (y0 - pv) * 0.5) < 0.1) continue; } add(deep((a + d) / 2, (c + e) / 2), () => { line('#5b6472', 1.8, [Q(a, c), Q(a, c, 11)]); line('#5b6472', 1.8, [Q(d, e), Q(d, e, 11)]); const [p, q] = Q(a, c, 10), [r, w] = Q(d, e, 10), [m, z] = Q((a + d) / 2, (c + e) / 2, 7); g.beginPath(); g.moveTo(p, q); g.quadraticCurveTo(m, z, r, w); g.strokeStyle = BUSC; g.lineWidth = 2.6; g.stroke(); }); } }); }
  if (o) {
    for (const c of o.cars) { if (c.st === YARD) continue; const x = c.px + (c.x - c.px) * k, y = c.py + (c.y - c.py) * k; if (there(x, y)) add(deep(x, y) + 0.4, () => car(x, y, c.hx, c.hy, c.look, fine)); }
    for (const q of o.buses) { const [x, y] = onLoop(q.s); if (there(x, y)) add(deep(x, y) + 0.8, () => coach(q, k, fine)); }
    const man = s.person || walker; for (const p of [...o.people, ...o.home]) { if (p.car === undefined) continue; if (p.st !== undefined && (p.st < CAR + 1 || p.st > 4)) continue; const x = p.px + (p.x - p.px) * k, y = p.py + (p.y - p.py) * k; if (!there(x, y)) continue; const [a, c] = Q(x, y); add(deep(x, y), () => man(a, c, { look: p.look, t: s.t, moving: p.moving, face: p.hx * axes.x[0] + p.hy * axes.y[0] >= 0 ? 1 : -1, bag: fine, fine })); }
  } else for (const far of [false, true]) for (const [n] of (far ? b : u)?.over || []) { const q = slotAt(far, n); if (there(q.x, q.y)) add(deep(q.x, q.y) + 0.4, () => car(q.x, q.y, q.hx, q.hy, n * 7 + 3, fine)); } // the evening: the cars that stay the night
}
function pill(text, x, y, fill, ink = '#fff') { g.font = `14px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(text).width + 16; g.fillStyle = fill; g.beginPath(); g.roundRect(x - w / 2, y - 24, w, 24, 8); g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = ink; g.fillText(text, x, y - 11); return w; }
// `v` is the view, with its own offset already in `off`. Call with the transform set to plain screen points. Signs never cover each other.
export function signsOutside(ctx, v, s, W, H, top = 0, bottom = H) {
  g = ctx; ox = s.off || 0; const { S, o } = s, u = lot(S), b = bus(S), put = [], at = (x, y, z) => toScreen(v, x + ox, y, z), sign = (text, x, y, z, fill, ink) => { let [a, c] = at(x, y, z); if (a < -30 || a > W + 30 || c < top - 10 || c > bottom + 30) return; g.font = `14px ${FONT}`; const w = g.measureText(text).width + 18; a = Math.max(w / 2 + 3, Math.min(W - w / 2 - 3, a)); c = Math.max(top + 26, Math.min(bottom - 2, c)); for (let i = 0; i < 6; i++) for (const q of put) if (Math.abs(q.a - a) < (q.w + w) / 2 + 3 && Math.abs(q.c - c) < 27) c = q.c + 27; put.push({ a, c, w }); pill(text, a, c, fill, ink); return [a, c - 12, w]; };
  for (const w of s.warn || []) if (w.ref !== 'parking') w.at = sign(w.text, w.x, w.y, 34, w.level > 1 ? BAD : '#ffe08a', w.level > 1 ? '#fff' : INK);
  const free = (far, list, map) => list.reduce((n, k) => n + !(map ? map[k] : (far ? b : u).over.some((q) => q[0] === k)), 0);
  if (u) { const n = free(false, spaces(S, false), o?.near); sign(closed(u) ? 'Car park closed' : n ? `Car park: ${n} free` : 'Car park: full', NEAR.x((u.rows - 1) / 2), OUT_Y + 1.6, 0, closed(u) ? '#5c667d' : n ? PARKC : BAD); }
  if (b) { const n = free(true, spaces(S, true), o?.far); sign(closed(b) ? 'Far lot closed' : n ? `Far lot: ${n} free` : 'Far lot: full', FAR.x((b.rows - 1) / 2) - 1, -7.2, 0, closed(b) ? '#5c667d' : n ? BUSC : BAD); if (o && o.q.length) sign(`${o.q.length} in line, holds ${lineHolds(S)}`, -37, 9.4, 30, 'rgba(255,255,255,.95)', INK); }
  if (s.live) { const [x, y] = stopXY(b.line?.at(-1) ?? STOP.front), [a, c] = at(x + 0.5, y + 0.5, 0), q = 17 + (s.calm ? 3 : Math.sin(s.t * 4) * 4); g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(a, c, q, 0, 7); g.stroke(); g.strokeStyle = '#d9480f'; g.lineWidth = 4.5; g.stroke(); }
  for (const f of s.floats || []) { const [a, c] = at(f.x, f.y, 26); g.globalAlpha = Math.max(0, Math.min(1, (1.6 - f.age) * 2)); if (f.k === 'cash') { g.font = `14px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(`+$${f.n}`, a, c - f.age * 16); g.fillStyle = GOOD; g.fillText(`+$${f.n}`, a, c - f.age * 16); } else pill(f.k === 'full' ? 'No space' : 'Too late', a, c - f.age * 16, BAD); g.globalAlpha = 1; }
}
// The parts of the map worth going to, for fit() in view.js.
export const AREAS = { all: (S) => (bus(S) ? { x0: FAR.x(bus(S).rows - 1) - 4, x1: 0, y0: -11, y1: 15.5 } : { x0: NEAR.x(3) - 3, x1: 0, y0: -11, y1: 13 }), parking: (S) => ({ x0: NEAR.x((lot(S)?.rows || 1) - 1) - 3.2, x1: 0, y0: -11, y1: 11 }), kerb: () => ({ x0: -11, x1: 1, y0: -10, y1: 12 }), shuttle: (S) => ({ x0: FAR.x((bus(S)?.rows || 1) - 1) - 3, x1: -31, y0: -7, y1: 15.5 }), stop: () => ({ x0: -41.5, x1: -32, y0: 8, y1: 14 }), gates: () => ({ x0: -22, x1: -1, y0: -11.5, y1: 0 }) };
