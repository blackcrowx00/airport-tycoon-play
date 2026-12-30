// Draws the baggage level. Plain shapes in the style of render.js, no picture files. Reads the game, never changes it.
import { P, toScreen, toWorld, axes, upright } from './view.js';
import { BAGGAGE as B } from './numbers.js';
import { HX } from './world.js';
import { net, gatesOf, level, pillar, tile, tx, ty, WIDE, MOUTH, PILEAT, CORNERAT, BELT, FLOOR, HAND } from './baggage.js';

export const INK = '#22304a', GOOD = '#0f766e', BAD = '#b93a0a', FONT = 'OpenDyslexic, sans-serif', TAILS = ['#e4572e', '#2e86ab', '#8e5ea2', '#3f9b6c', '#d99a1c', '#d65780', '#4f6d9a'];
const BAGS = ['#c0392b', '#1f7a8c', '#6d597a', '#588157', '#d08c2f', '#3a5a9b'], H = 5; // H: how high a belt stands
let g; const shades = new Map(), shade = (hex, k) => { const id = hex + k; let c = shades.get(id); if (!c) { c = '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join(''); shades.set(id, c); } return c; };
const poly = (fill, pts, stroke, w = 1) => { g.beginPath(); for (let i = 0; i < pts.length; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); } };
const line = (color, w, pts, cap = 'round') => { g.beginPath(); for (let i = 0; i < pts.length; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]); g.strokeStyle = color; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.stroke(); };
const dot = (fill, x, y, r, ry = r) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); };
const flat = (x0, y0, x1, y1, z = 0) => [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)];
function box(x0, y0, x1, y1, z0, z1, c, top = shade(c, 1.12)) { // only the faces that look at you
  poly(shade(c, 0.88), [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)]); if (axes.x[1] > 0) poly(shade(c, 0.74), [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)]); poly(top, flat(x0, y0, x1, y1, z1));
}
const deep = (x, y) => x * axes.x[1] + y * axes.y[1];
function pill(text, x, y, fill, ink = '#fff', edge = null) { g.font = `14px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(text).width + 16; g.fillStyle = fill; g.beginPath(); g.roundRect(x - w / 2, y - 24, w, 24, 8); g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 2; g.stroke(); } g.fillStyle = ink; g.fillText(text, x, y - 11); return w; }
const mark = (x, y, color, r = 11) => { dot('#fff', x, y, r + 2); dot(color, x, y, r); line('#fff', 3.2, [[x, y - r * 0.55], [x, y + 1]]); dot('#fff', x, y + r * 0.55, 1.9); };

function suitcase(x, y, z, b) { // look and odd shapes. Odd bags are long: skis, a tuba, a rug
  const c = BAGS[(b.look >> 3) % BAGS.length], s = b.big ? [0.4, 0.13, 6] : [0.24, 0.17, 7 + (b.look % 3) * 2]; box(x - s[0], y - s[1], x + s[0], y + s[1], z, z + s[2], b.big ? '#8a6a3a' : c);
  if (b.big) for (const k of [-0.2, 0.2]) poly('#f0c94a', flat(x + k - 0.04, y - s[1], x + k + 0.04, y + s[1], z + s[2])); else line('#2b3242', 1.6, [P(x - 0.08, y, z + s[2]), P(x - 0.08, y, z + s[2] + 2.5), P(x + 0.08, y, z + s[2] + 2.5), P(x + 0.08, y, z + s[2])]);
}
function handler(x, y, o) { // a person in a bright vest
  const [a, b] = P(x, y), s = o.t * 11 + o.i * 3, hop = o.moving ? Math.abs(Math.sin(s)) * 1.8 : 0, k = o.moving ? Math.sin(s) * 3 : 0; g.save(); g.translate(a, b); g.scale(1.15 * o.face, 1.15); dot('rgba(30,40,70,.22)', 0, 0, 8, 3.2); g.translate(0, -hop);
  line('#34405c', 3, [[-1.6, -7], [-1.6 + k, -0.6 + hop]]); line('#34405c', 3, [[1.8, -7], [1.8 - k, -0.6 + hop]]); g.fillStyle = '#e8762c'; g.beginPath(); g.roundRect(-5, -18, 10, 12.5, 4); g.fill(); g.fillStyle = '#fbf08a'; g.fillRect(-5, -13, 10, 2.4); dot(['#f3c9a5', '#c98d62', '#8d5a3a', '#e8b08a'][o.i % 4], 0.6, -22.5, 5); dot('#f2c230', 0, -25, 5.4, 3.2); dot(INK, 3.2, -21.8, 0.9);
  for (let i = 0; i < o.n; i++) { g.fillStyle = BAGS[(o.i + i) % 6]; g.fillRect(5, -15 - i * 6, 8, 5.4); } g.restore();
}
function plane(x, y, color) { // from above, nose toward the building, like the ones upstairs
  const m = g.getTransform(), [a, b] = P(x, y, 14); g.save(); g.setTransform(m.a, 0, 0, m.d, m.e, m.f); g.transform(axes.x[0], axes.x[1], axes.y[0], axes.y[1], a, b); const wing = '#c3cede';
  poly(wing, [[-0.3, -0.2], [-2.3, -1.5], [-2.3, -1.95], [-0.3, -1.5]]); poly(wing, [[0.3, -0.2], [2.3, -1.5], [2.3, -1.95], [0.3, -1.5]]); poly(color, [[-0.2, -3], [-0.95, -3.55], [-0.95, -3.85], [-0.1, -3.6]]); poly(color, [[0.2, -3], [0.95, -3.55], [0.95, -3.85], [0.1, -3.6]]);
  g.fillStyle = '#fbfcfe'; g.beginPath(); g.roundRect(-0.42, -3.8, 0.84, 5, [0.3, 0.3, 0.42, 0.42]); g.fill(); g.fillStyle = color; g.fillRect(-0.42, -2.7, 0.84, 0.35); g.fillStyle = '#3f6d8f'; g.beginPath(); g.roundRect(-0.27, 0.75, 0.54, 0.22, 0.08); g.fill(); g.fillStyle = '#5b6472'; g.fillRect(0.1, 0.1, 0.32, 0.45); g.restore();
}
const ease = (k) => k * k * (3 - 2 * k);
function planeAt(d, gx) { // y of the plane at this gate, or null when none is there
  const home = -4.6; if (!d) return home; const f = d.flights.filter((q) => q.g === gx && d.t < q.dep + 3).sort((a, b) => a.dep - b.dep)[0]; if (!f) return null; if (d.t >= f.dep) return home - 9 * ease((d.t - f.dep) / 3); if (!f.open) return home; const k = (d.t - f.open + 3) / 3; return k < 0 ? null : home - 9 * (1 - ease(Math.min(1, k)));
}
const side = (x, y, b) => { const n = Math.abs(b) === 1 ? [b, 0] : [0, Math.sign(b)]; return [x + 0.5 + n[0] * 0.5, y + 0.5 + n[1] * 0.5]; };
export function bagAt(b, alpha = 0) { // where a bag on a belt is: in at one side of its tile, out at the other
  if (b.st !== BELT) return [b.x, b.y]; const x = tx(b.tile), y = ty(b.tile), q = Math.min(1, (b.p + alpha * 0.1) / b.dwell), [a, c] = q < 0.5 ? side(x, y, -b.came) : side(x, y, b.go), k = q < 0.5 ? q * 2 : 2 - q * 2; return [a + (x + 0.5 - a) * k, c + (y + 0.5 - c) * k];
}
const TOP = '#4a566b', arm = (x, y, s) => (s === 1 ? [x + 0.5, y + 0.13, x + 1, y + 0.87] : s === -1 ? [x, y + 0.13, x + 0.5, y + 0.87] : s === WIDE ? [x + 0.13, y + 0.5, x + 0.87, y + 1] : [x + 0.13, y, x + 0.87, y + 0.5]);
function belt(n, t, s, run) {
  const x = tx(t), y = ty(t), outs = (n.outs.get(t) || []).map((o) => o - t), ins = (n.ins.get(t) || []).map((o) => o - t); if (n.mouths.includes(t)) ins.push(-1); const arms = [...new Set([...outs, ...ins])], live = n.live.has(t), top = s ? '#c98a12' : live ? TOP : '#8d95a3', low = shade(top, 0.6);
  for (const a of arms) { const [x0, y0, x1, y1] = arm(x, y, a); poly(low, [P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, H), P(x0, y1, H)]); if (axes.x[1] > 0) poly(low, [P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, H), P(x1, y0, H)]); }
  box(x + 0.13, y + 0.13, x + 0.87, y + 0.87, 0, H, '#6b768a', top); for (const a of arms) poly(top, flat(...arm(x, y, a), H));
  const mid = P(x + 0.5, y + 0.5, H), k = live && run ? (run % 1) : 0.5; for (const o of outs) { const a = [o === 1 ? 1 : o === -1 ? -1 : 0, Math.abs(o) === WIDE ? Math.sign(o) : 0], q = [x + 0.5 + a[0] * (k * 0.5 + 0.05), y + 0.5 + a[1] * (k * 0.5 + 0.05)]; line('rgba(255,255,255,.75)', 2.4, [P(q[0] - a[0] * 0.13 - a[1] * 0.16, q[1] - a[1] * 0.13 - a[0] * 0.16, H), P(q[0], q[1], H), P(q[0] - a[0] * 0.13 + a[1] * 0.16, q[1] - a[1] * 0.13 + a[0] * 0.16, H)]); }
  if (n.sorters.has(t)) { dot('#ffd23f', mid[0], mid[1], 7, 5.4); dot(INK, mid[0], mid[1], 3, 2.3); } else if (n.joins.has(t)) { dot('#fff', mid[0], mid[1], 5, 4); }
}

// One frame. `s`: { S, d, t (seconds, for things that only move), alpha, calm, path, pathOk, pick (tiles of a chosen belt), draw (drawing now), gate (chosen gate), alerts, floats, label }
export function drawBaggage(ctx, v, s, W, H0, dpr) {
  g = ctx; const { S, d, t, calm } = s, n = net(S), lv = level(S), z = v.zoom * dpr, items = [], add = (x, y, f, by = 0) => items.push([deep(x, y) + by, f]), al = s.alpha || 0; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#8fa39a'; g.fillRect(0, 0, W, H0); g.setTransform(z, 0, 0, z, -v.camX * z, -v.camY * z);
  const xs = [[0, 0], [W, 0], [0, H0], [W, H0]].map((q) => toWorld(v, ...q)[0]), x0 = Math.min(...xs) - 3, x1 = Math.max(...xs) + 3, seen = (a, b = a) => b > x0 && a < x1, end = HX + S.L, R = B.rows, gates = gatesOf(S);
  // Outside, where the carts drive and the planes stand
  poly('#a9b7c4', flat(-2, -12, end + 3, 0)); for (let x = Math.max(-1, Math.floor(x0 / 3) * 3); x < Math.min(end + 2, x1); x += 3) line('rgba(255,255,255,.75)', 3, [P(x, -3.3), P(x + 1.4, -3.3)], 'butt');
  gates.forEach((p, i) => { if (!seen(p.x, p.x + 5) || p.shut || p.from > S.day) return; const y = planeAt(d, p.x); if (y !== null) plane(p.x + 2.5, y, TAILS[i % 7]); });
  // The floor
  poly('#ccd3de', flat(0, 0, HX, R)); poly('#d9d7d0', flat(HX, 0, end, R)); g.beginPath(); for (let y = 0; y < R; y++) for (let x = Math.max(HX, Math.floor(x0)); x < Math.min(end, x1); x++) if ((x + y) % 2) { const q = flat(x, y, x + 1, y + 1); q.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); } g.fillStyle = '#cfccc3'; g.fill();
  if (s.draw) { g.beginPath(); for (let y = 0; y <= R; y++) { g.moveTo(...P(Math.max(HX, x0), y)); g.lineTo(...P(Math.min(end, x1), y)); } for (let x = Math.max(HX, Math.floor(x0)); x <= Math.min(end, x1); x++) { g.moveTo(...P(x, 0)); g.lineTo(...P(x, R)); } g.strokeStyle = 'rgba(34,48,74,.16)'; g.lineWidth = 1; g.stroke(); }
  for (const [a, b, c, e] of [[-0.1, 0, 4.7, 0], [HX, 0, end, 0]]) for (let x = a; x < c; x += 1) if (seen(x)) { const q = Math.min(c, x + 1); if (!gates.some((p) => x >= p.x && x < p.x + 5)) poly('#b9c4d1', [P(x, b), P(q, e), P(q, e, 16), P(x, b, 16)]); }
  for (let y = 0; y < R; y++) poly('#b9c4d1', [P(-0.1, y), P(-0.1, y + 1), P(-0.1, y + 1, 14), P(-0.1, y, 14)]);
  // A dock beside each plane
  const signs = []; gates.forEach((p, i) => {
    if (!seen(p.x, p.x + 5)) return; const off = p.shut || p.from > S.day, c = off ? '#b8bec9' : TAILS[i % 7], k = d?.docks.get(p.x), list = k?.bags || [], wants = !off && !n.served.has(p.x); poly(off ? '#d3d7dd' : '#eef2f7', flat(p.x + 0.1, -1.9, p.x + 4.9, 0)); poly(c, flat(p.x + 0.1, -2.05, p.x + 4.9, -1.9)); poly(null, flat(p.x + 0.1, -1.9, p.x + 4.9, 0), s.gate === p.x ? '#d9480f' : s.draw && wants ? '#e0a800' : shade(c, 0.85), s.gate === p.x || (s.draw && wants) ? 4 : 1.6);
    if (n.ins.has(tile(p.x + 2, -1))) box(p.x + 2.13, -0.5, p.x + 2.87, 0, 0, H, '#6b768a', TOP); const shelf = lv.racks.includes(p.x); if (shelf) for (const u of [0.3, 3.1]) add(p.x + u + 0.7, -1.7, () => { box(p.x + u, -1.8, p.x + u + 1.5, -1.45, 0, 12, '#8a94a6', '#b8c1cf'); });
    list.forEach((b, j) => { const col = j % 6, row = (j / 6) | 0; add(p.x + 0.6, -1.2 + (row % 2) * 0.55, () => suitcase(p.x + 0.55 + col * 0.76 + (col > 2 ? 0.1 : 0), -1.15 + (row % 2) * 0.6, Math.floor(row / 2) * 9, b), 1 + j * 0.01); });
    signs.push([p, i, off, wants, k]);
  });
  // The machine room: the chute, the heaps, the screening machines
  if (seen(-1, HX)) {
    add(0.8, 1.4, () => { box(0.15, 1.2, 1.1, 2, 0, 30, '#8fa0b8'); poly('#5b6a80', [P(0.35, 2, 22), P(0.95, 2, 22), P(1.15, 2.9, 2), P(0.2, 2.9, 2)]); });
    (d?.pile || []).slice(0, 60).forEach((b, j) => { const r = j % 15, x = 1.5 + (r % 5) * 0.6, y = 2.5 + ((r / 5) | 0) * 0.62, zz = ((j / 15) | 0) * 8; add(1, 3, () => suitcase(x, y, zz, b), 2 + j * 0.01 + y); }); (d?.corner || []).slice(0, 24).forEach((b, j) => add(4, 0.4, () => suitcase(2.3 + (j % 4) * 0.85, 0.4 + (((j / 4) | 0) % 2) * 0.5, ((j / 8) | 0) * 6, b), 1 + j * 0.01));
    B.mouths.forEach((y, i) => { const own = i < lv.machines, m = d?.machines[i]; if (!own) { g.setLineDash([6, 5]); poly('rgba(255,255,255,.35)', flat(5, y - 0.1, 7.7, y + 1.1), '#7b869a', 2); g.setLineDash([]); return; }
      box(4.7, y + 0.13, 8, y + 0.87, 0, H, '#6b768a', TOP); const held = m?.held > 1; add(6.3, y + 1, () => { box(5.3, y - 0.05, 7.3, y + 1.05, 0, 25, held ? '#c98a12' : '#6f83a6'); poly('#22304a', axes.x[1] > 20 ? [P(5.6, y + 1.05, 4), P(7, y + 1.05, 4), P(7, y + 1.05, 15), P(5.6, y + 1.05, 15)] : [P(5.6, y + 1.05, 4), P(7, y + 1.05, 4), P(7, y + 1.05, 15), P(5.6, y + 1.05, 15)]); if (m?.bag) { const k = 1 - Math.max(0, m.timer) / (m.time || 1), [a, b] = P(5.6 + 1.4 * k, y + 1.05, 5), [c, e] = P(5.6 + 1.4 * k, y + 1.05, 14); line('#7df0c0', 3, [[a, b], [c, e]]); if (m.time > 2) { const [q, w] = P(6.3, y + 0.5, 30); mark(q, w, '#a86400', 8); } } }); });
  }
  // Belts, then everything that stands or moves, far to near
  const picked = new Set(s.pick || []), run = d && !calm ? d.t * (lv.fast ? B.belt.fast : B.belt.pace) : 0; for (const k of n.tiles.slice().sort((a, b) => deep(tx(a), ty(a)) - deep(tx(b), ty(b)))) if (seen(tx(k))) belt(n, k, picked.has(k), run);
  for (let x = Math.max(MOUTH, Math.floor(x0)); x < Math.min(end, x1); x++) for (let y = 0; y < R; y++) if (pillar(x, y)) add(x + 0.5, y + 0.9, () => { for (const [a, b, c] of [[0, 4, '#aab2bf'], [4, 9, '#f0c94a'], [9, 20, '#aab2bf']]) box(x + 0.2, y + 0.2, x + 0.8, y + 0.8, a, b, c); });
  for (let x = Math.max(0, Math.floor(x0)); x < Math.min(end, x1); x++) add(x + 0.5, R + 0.1, () => { poly('#c5ceda', [P(x, R), P(x + 1, R), P(x + 1, R, 9), P(x, R, 9)]); line('#8497b0', 2.4, [P(x, R, 9), P(x + 1, R, 9)]); }); if (seen(end)) for (let y = 0; y < R; y++) add(end, y + 0.5, () => { poly('#b7c1cf', [P(end, y), P(end, y + 1), P(end, y + 1, 9), P(end, y, 9)]); }, 1);
  const stuck = []; if (d) {
    for (const b of d.live) { if (b.st !== BELT && b.st !== FLOOR) continue; const [x, y] = bagAt(b, b.still ? 0 : al); if (!seen(x)) continue; add(x, y, () => suitcase(x, y, b.st === BELT ? H : 0, b), b.st === BELT ? 2 : 0); if (b.still > B.jam) stuck.push([x, y]); }
    for (const c of d.carts) { const x = c.px + (c.x - c.px) * al - (c.out ? 0 : c.i * 1.1 % 3), y = c.py + (c.y - c.py) * al + (c.out ? 0 : c.i % 2 * 0.9 - 0.3), f = c.hx >= 0 ? 1 : -1; if (!seen(x)) continue; add(x, y + 0.3, () => { box(x - 0.45 * f - 0.65, y - 0.28, x - 0.45 * f + 0.65, y + 0.28, 3, 7, '#c4a24a'); c.load.forEach((b, j) => suitcase(x - 0.45 * f - 0.45 + (j % 3) * 0.44, y - 0.05, 7 + ((j / 3) | 0) * 7, b)); box(x + 0.72 * f - 0.4, y - 0.26, x + 0.72 * f + 0.4, y + 0.26, 2, 10, '#e8b92e'); box(x + 0.62 * f - 0.2, y - 0.2, x + 0.62 * f + 0.2, y + 0.2, 10, 18, '#3f6d8f'); }); }
    for (const h of d.handlers) { const x = h.px + (h.x - h.px) * al, y = h.py + (h.y - h.py) * al; if (seen(x)) add(x, y, () => handler(x, y, { t: calm ? 0 : t, i: h.i, moving: h.moving && !calm, face: h.hx * axes.x[0] >= 0 ? 1 : -1, n: h.carry.length || (h.job?.k === 'load' && h.timer > 0 ? 1 : 0) }), 3); }
  }
  items.sort((a, b) => a[0] - b[0]); for (const i of items) i[1]();
  if (s.path?.length) { const p = s.path.map((k) => (ty(k) < 0 ? P(tx(k) + 0.5, -0.35, H) : P(tx(k) + 0.5, ty(k) + 0.5, H))); line('#fff', 17, p); line(s.pathOk ? '#e0a800' : BAD, 11, p); const [a, b] = p.at(-1); dot('#fff', a, b, 11); dot(s.pathOk ? '#e0a800' : BAD, a, b, 7); }

  // Signs keep their size on the screen
  g.setTransform(dpr, 0, 0, dpr, 0, 0); const r = Math.max(11, Math.min(15, v.zoom * 17));
  for (const [p, i, off, wants, k] of signs) { const [a, b] = toScreen(v, p.x + 2.5, -1.9, 20), full = k && k.bags.length >= k.room; dot('#fff', a, b, r + 2); dot(off ? '#6b7486' : shade(TAILS[i % 7], 0.72), a, b, r); g.font = `14px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(String(i + 1), a, b + 1);
    if (d && !off) { const f = d.flights.find((q) => q.g === p.x && !q.gone); if (f && d.t >= f.open) { const left = f.dep - B.close - d.t; g.strokeStyle = left < 8 ? '#ff7a3d' : '#ffd23f'; g.lineWidth = 4; g.beginPath(); g.arc(a, b, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, left / B.planeIn))); g.stroke(); } if (v.zoom > 0.55 && k.bags.length) { const at = upright ? toScreen(v, p.x + 4.2, -1.9, 12) : toScreen(v, p.x + 4, -1.9, 20); pill(`${k.bags.length}/${k.room}`, at[0], at[1] + 12, full ? BAD : '#fff', full ? '#fff' : INK); } }
    else if (wants && s.draw && v.zoom > 0.55) { const [x, y] = toScreen(v, p.x + 2.5, -0.6, 0); pill('No belt', x, y + 12, '#ffe08a', INK); } }
  if (s.draw) for (const m of n.mouths) { const [a, b] = toScreen(v, tx(m) + 0.5, ty(m) + 0.5, H), q = 16 + (calm ? 3 : Math.sin(t * 4) * 3); g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(a, b, q, 0, 7); g.stroke(); g.strokeStyle = n.outs.has(m) ? '#8a94a6' : '#e0a800'; g.lineWidth = 4.5; g.stroke(); }
  if (s.draw) for (const k of n.tiles) if (!n.outs.has(k) && !n.mouths.includes(k)) { const [a, b] = toScreen(v, tx(k) + 0.5, ty(k) + 0.5, H); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(a, b, 13, 0, 7); g.stroke(); g.strokeStyle = '#d9480f'; g.lineWidth = 4; g.stroke(); } // the loose end of a belt
  if (seen(0, HX) && v.zoom > 0.55) { const tag = (text, x, y, up = 0) => { const [a, b] = toScreen(v, x, y, up), w = g.measureText(text).width; pill(text, Math.max(w / 2 + 14, Math.min(W - w / 2 - 14, a)), b, 'rgba(34,48,74,.86)'); }; g.font = `14px ${FONT}`; if (d?.pile.length) tag(`${d.pile.length} waiting`, 2.4, 2.1, 12); if (d?.corner.length) tag(`${d.corner.length} for the cart`, 3.4, -0.1, 14); }
  for (const [x, y] of stuck.slice(0, 40)) { const [a, b] = toScreen(v, x, y, 24); mark(a, b, BAD, 8); }
  const put = [], room = s.box || { x: 6, y: 40, w: W - 12, h: H0 - 80 }; // what is off the screen keeps its sign at the edge, and no sign covers another
  for (const a of s.alerts || []) { let [x, y] = toScreen(v, a.x, a.y, 34); g.font = `14px ${FONT}`; const w = g.measureText(a.text).width / 2 + 10; x = Math.max(w + 6, Math.min((W > H0 ? W : room.x + room.w) - w - 6, x)); y = Math.max(room.y + 24, Math.min(room.y + room.h - 4, y)); for (let k = 0; k < 5; k++) for (const p of put) if (Math.abs(p.x - x) < p.w + w && Math.abs(p.y - y) < 28) y = p.y + 28; put.push({ x, y, w }); a.sx = x; a.sy = y; a.sw = w; pill(a.text, x, y, a.level > 1 ? BAD : '#ffe08a', a.level > 1 ? '#fff' : INK, '#fff'); }
  for (const f of s.floats || []) { const [x, y] = toScreen(v, f.x, f.y, 24); g.globalAlpha = Math.min(1, (f.life - f.age) * 2); pill(f.text, x, y - (calm ? 0 : f.age * 16), f.bad ? BAD : GOOD); g.globalAlpha = 1; }
  if (s.label) { g.font = `14px ${FONT}`; const w = g.measureText(s.label[0]).width / 2 + 10; pill(s.label[0], Math.max(w, Math.min(W - w, s.label[1])), Math.max(30, s.label[2]), s.pathOk ? INK : BAD, '#fff', '#fff'); }
}
