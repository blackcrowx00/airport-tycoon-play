// What lies on top of the picture and always keeps its size on the screen: badges, numbers, labels, warnings, bubbles. Also the small pictures on the buttons.
import { toScreen, down } from './view.js';
import { N } from './numbers.js';
import * as World from './world.js';
import { HX, KINDS, X, Y, FASTROW, DEEP, keyOf } from './world.js';
import { hallOf } from './place.js';
import { canvas } from './paint.js';

export const GOOD = '#0b6a62', BAD = '#a8320a', INK = '#22304a', CREAM = '#fff6de', EDGE = '#2b2013', FONT = 'OpenDyslexic, sans-serif';
export const COLOR = { gate: '#3b5b92', window: '#2f7ea6', bath: '#2f6f94', cafe: '#a4511c', shop: '#8e3b7e', lounge: '#7d2438', seats: '#22756f', long: '#4b5a75', wide: '#4b5a75', main: '#3e4c96', fast: '#8a5a00', tickets: '#1f6b45', baggage: '#7a4a12', parking: '#2b5aa0', shuttle: '#8a5a00', desk: '#1f6b45', kiosk: '#5f4aa8', drop: '#8f4f12', cart: '#a4511c', plant: '#2d6e3e', flowers: '#9c3a63', statue: '#4b5a75', fountain: '#2f6f94', clock: '#6b4423' };
const { TW = 10, COUNTERS = {} } = World; let g; // the context being drawn on
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
const poly = (fill, pts, stroke, w = 1) => { g.beginPath(); for (let i = 0; i < pts.length; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); } };
const line = (color, w, pts, cap = 'round') => { g.beginPath(); for (let i = 0; i < pts.length; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]); g.strokeStyle = color; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.stroke(); };
const dot = (fill, x, y, r, ry = r) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); };

// ---------- signs are drawn once and kept as small pictures: quicker, and each can have its own light, shade and shadow ----------
let D = 1, fontOk = false; const kept = new Map(); // D: points on the screen for each of ours
const measure = (text) => { g.font = `14px ${FONT}`; return g.measureText(text).width; };
function stamp(id, w, h, make) { // `make` draws around the middle
  fontOk ||= !!document.fonts?.check?.(`14px ${FONT.split(',')[0]}`); const key = `${id}|${D}`; let c = fontOk && kept.get(key); if (c) return c; if (kept.size > 300) kept.clear();
  const was = g; [c, g] = canvas(Math.ceil(w * D), Math.ceil(h * D)); g.setTransform(D, 0, 0, D, c.width / 2, c.height / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; make(); g = was; kept.set(key, c); return c;
}
const show = (c, x, y) => g.drawImage(c, Math.round(x * D - c.width / 2) / D, Math.round(y * D - c.height / 2) / D, c.width / D, c.height / D);
const shadow = (on = true) => { g.shadowColor = on ? 'rgba(14,20,30,.55)' : 'transparent'; g.shadowBlur = on ? 3 * D : 0; g.shadowOffsetY = on ? 1.6 * D : 0; };
function enamel(r, color, tip = 0) { // a round painted sign with a cream rim. tip: how far its point reaches down
  const shape = (e) => { g.beginPath(); if (tip) { g.arc(0, 0, r + e, Math.PI * 0.68, Math.PI * 0.32); g.lineTo(0, r + tip + e * 1.4); g.closePath(); } else g.arc(0, 0, r + e, 0, 7); g.fill(); };
  shadow(); g.fillStyle = EDGE; shape(3); shadow(false); g.fillStyle = CREAM; shape(2); const f = g.createRadialGradient(-r * 0.4, -r * 0.55, r * 0.1, 0, 0, r * 1.05); f.addColorStop(0, shade(color, 1.28)); f.addColorStop(0.55, color); f.addColorStop(1, shade(color, 0.7)); dot(f, 0, 0, r);
}
function plate(w, h, top, low, edge, t, r) { // a flat sign: edge, light along the top, shade along the bottom
  shadow(); g.fillStyle = edge; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.fill(); shadow(false); const f = g.createLinearGradient(0, -h / 2, 0, h / 2); f.addColorStop(0, top); f.addColorStop(1, low); g.fillStyle = f; g.beginPath(); g.roundRect(t - w / 2, t - h / 2, w - 2 * t, h - 2 * t, r - t); g.fill();
  g.save(); g.clip(); g.lineWidth = 2.4; const e = g.createLinearGradient(0, -h / 2, 0, h / 2); e.addColorStop(0, 'rgba(255,255,255,.6)'); e.addColorStop(0.3, 'rgba(255,255,255,.08)'); e.addColorStop(0.7, 'rgba(0,0,0,.05)'); e.addColorStop(1, 'rgba(0,0,0,.4)'); g.strokeStyle = e; g.beginPath(); g.roundRect(t - w / 2, t - h / 2, w - 2 * t, h - 2 * t, r - t); g.stroke(); g.restore();
}

// ---------- icons ----------
const ICON = {
  cafe: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 6, y - 3, 9, 9, 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.arc(x + 4, y + 1, 3, -1.4, 1.4); g.stroke(); line('#fff', 1.6, [[x - 3, y - 9], [x - 3, y - 6]]); line('#fff', 1.6, [[x + 1, y - 9], [x + 1, y - 6]]); },
  shop: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 6, y - 3, 12, 10, 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y - 3, 3.6, Math.PI, 0); g.stroke(); },
  bath: (x, y) => { dot('#fff', x - 4, y - 5, 2.3); g.fillStyle = '#fff'; g.fillRect(x - 6.4, y - 2, 4.8, 9); dot('#fff', x + 4, y - 5, 2.3); poly('#fff', [[x + 4, y - 3], [x + 8, y + 4], [x, y + 4]]); g.fillRect(x + 2.4, y + 3, 3.2, 4); },
  lounge: (x, y) => { g.fillStyle = '#fff'; for (const [a, b, w, h, r] of [[-5.4, -8, 10.8, 11, 3.6], [-8.8, -2.4, 4.4, 8.6, 2.1], [4.4, -2.4, 4.4, 8.6, 2.1], [-5, 1.6, 10, 4.6, 1]]) { g.beginPath(); g.roundRect(x + a, y + b, w, h, r); g.fill(); } for (const a of [-6.4, 6.4]) line('#fff', 2.2, [[x + a, y + 6], [x + a, y + 8.2]], 'butt'); line(COLOR.lounge, 1.3, [[x - 4.2, y + 1.2], [x + 4.2, y + 1.2]], 'butt'); for (const s of [-1, 1]) line(COLOR.lounge, 1.2, [[x + s * 4.4, y - 2.2], [x + s * 4.4, y + 6]], 'butt'); }, // an armchair
  seats: (x, y) => { line('#fff', 2.6, [[x - 5, y - 7], [x - 4, y + 1], [x + 4, y + 1], [x + 4, y + 7]]); line('#fff', 2.6, [[x - 4, y + 1], [x - 4, y + 7]]); },
  lounge: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 4.6, y - 7.5, 9.2, 9, 3); g.fill(); g.beginPath(); g.roundRect(x - 8, y - 2, 4.4, 7.5, 2); g.roundRect(x + 3.6, y - 2, 4.4, 7.5, 2); g.roundRect(x - 5, y + 0.4, 10, 5.1, 1); g.fill(); line('#fff', 2, [[x - 5, y + 5], [x - 5, y + 8]]); line('#fff', 2, [[x + 5, y + 5], [x + 5, y + 8]]); }, // an armchair
  cart: (x, y) => { g.fillStyle = '#fff'; g.fillRect(x - 6, y, 12, 6); g.fillRect(x - 0.8, y - 6, 1.6, 7); g.beginPath(); g.moveTo(x - 9, y - 4); g.quadraticCurveTo(x, y - 12, x + 9, y - 4); g.fill(); },
  plant: (x, y) => { dot('#fff', x, y - 3, 6, 5.5); g.fillRect(x - 4, y + 3.5, 8, 5); },
  flowers: (x, y) => { for (const [a, b] of [[-5, -2], [0, -5], [5, -2]]) dot('#fff', x + a, y + b, 3); g.fillRect(x - 8, y + 3, 16, 4.5); },
  statue: (x, y) => { g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y - 3, 5, 0, 7); g.stroke(); g.fillRect(x - 5, y + 4, 10, 4); },
  fountain: (x, y) => { dot('#fff', x, y - 6, 3); g.fillRect(x - 8, y + 2, 16, 5); g.fillRect(x - 1, y - 4, 2, 7); },
  clock: (x, y) => { dot('#fff', x, y, 8); line('#6b4423', 2, [[x, y - 5], [x, y], [x + 4, y + 1.5]]); },
  fast: (x, y) => { for (const a of [-5, 1]) line('#fff', 2.8, [[x + a, y - 6], [x + a + 5, y], [x + a, y + 6]]); },
  gate: (x, y) => { g.save(); g.translate(x, y); g.scale(0.9, 0.9); poly('#fff', [[-9, 1], [9, -4], [9, -1], [2, 3], [-2, 9], [-4, 9], [-2, 3], [-7, 4]]); g.restore(); },
  window: (x, y) => { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x - 7, y - 6, 14, 12); line('#fff', 2, [[x, y - 6], [x, y + 6]]); line('#fff', 2, [[x - 7, y], [x + 7, y]]); },
  desk: (x, y) => { g.save(); g.translate(x, y); g.rotate(-0.35); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-8, -5, 16, 10, 2); g.fill(); line(COLOR.desk, 1.6, [[3, -4], [3, 4]], 'butt'); line(COLOR.desk, 1.6, [[-5, -1.5], [0, -1.5]]); line(COLOR.desk, 1.6, [[-5, 1.8], [-1, 1.8]]); g.restore(); },
  kiosk: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 6, y - 8, 12, 9, 2); g.fill(); g.fillRect(x - 1.5, y, 3, 6); g.fillRect(x - 5, y + 5, 10, 2.4); g.fillStyle = COLOR.kiosk; g.fillRect(x - 3.6, y - 5.6, 7.2, 4.2); },
  drop: (x, y) => { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x - 2.6, y - 8, 5.2, 4); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 8, y - 4.5, 16, 11, 2); g.fill(); line(COLOR.drop, 1.6, [[x - 4, y - 4], [x - 4, y + 6]], 'butt'); line(COLOR.drop, 1.6, [[x + 4, y - 4], [x + 4, y + 6]], 'butt'); },
  tickets: (x, y) => ICON.desk(x, y),
  baggage: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 7, y - 4, 14, 9, 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.strokeRect(x - 3, y - 7, 6, 3); line('#fff', 2.2, [[x - 8, y + 8], [x + 8, y + 8]]); },
  parking: (x, y) => { line('#fff', 3, [[x - 3.4, y + 7.5], [x - 3.4, y - 7]]); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 3.4, y - 7); g.lineTo(x + 0.6, y - 7); g.arc(x + 0.6, y - 3, 4, -Math.PI / 2, Math.PI / 2); g.lineTo(x - 3.4, y + 1); g.stroke(); },
  shuttle: (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 8, y - 6, 16, 11, 2.5); g.fill(); g.fillStyle = COLOR.shuttle; for (const a of [-6, -1.8, 2.4]) g.fillRect(x + a, y - 3.8, 3.4, 3.6); dot('#fff', x - 4.4, y + 5.4, 2.6); dot('#fff', x + 4.4, y + 5.4, 2.6); },
  main: (x, y) => { line('#fff', 2.6, [[x - 7, y + 6], [x - 7, y - 5], [x, y - 5], [x, y + 5], [x + 7, y + 5], [x + 7, y - 4]]); line('#fff', 2.6, [[x + 3.8, y - 2], [x + 7, y - 6], [x + 10, y - 2]]); },
  long: (x, y) => { line('#fff', 2.6, [[x - 7, y], [x + 7, y]]); line('#fff', 2.6, [[x + 3, y - 4], [x + 7, y], [x + 3, y + 4]]); line('#fff', 2.6, [[x - 7, y - 6], [x - 7, y + 6]]); },
  wide: (x, y) => { line('#fff', 2.6, [[x, y - 7], [x, y + 7]]); line('#fff', 2.6, [[x - 4, y - 3], [x, y - 7], [x + 4, y - 3]]); line('#fff', 2.6, [[x - 4, y + 3], [x, y + 7], [x + 4, y + 3]]); },
};
const badge = (k, x, y, r = 13) => { r = Math.round(r); show(stamp(`badge ${k} ${r}`, 2 * r + 16, 2 * r + 18, () => { enamel(r, COLOR[k]); g.scale(r / 13, r / 13); ICON[k](0, 0); }), x, y); };
export const symbol = (x, y, good, r = 11, color = good ? GOOD : BAD) => show(stamp(`symbol ${good} ${r} ${color}`, 2 * r + 16, 2 * r + 18, () => { enamel(r, color); if (good) { line('#fff', 3, [[-r / 2, 0], [r / 2, 0]]); line('#fff', 3, [[0, -r / 2], [0, r / 2]]); } else { line('#fff', r * 0.3, [[0, -r * 0.55], [0, r * 0.1]]); dot('#fff', 0, r * 0.55, r * 0.18); } }), x, y);
export function pill(text, x, y, fill, ink = '#fff') { // y is the bottom
  const w = Math.ceil(measure(text)) + 18; show(stamp(`pill ${text} ${fill}`, w + 12, 40, () => { plate(w, 26, ink === '#fff' ? shade(fill, 1.12) : fill, ink === '#fff' ? shade(fill, 0.86) : '#f3e2b6', EDGE, 1.4, 7); g.font = `14px ${FONT}`; g.fillStyle = ink; g.fillText(text, 0, 1.4); }), x, y - 12);
}

// The same signs for the baggage level (baggage-view.js). `begin` first, for each frame.
export const begin = (ctx, dpr) => { g = ctx; D = dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
export { measure, stamp, show, enamel, shade, line, dot, poly };
export const dim = (dusk, W, H) => { if (!dusk) return; g.fillStyle = dusk > 0 ? `rgba(28,38,92,${dusk})` : `rgba(255,170,90,${-dusk})`; g.fillRect(0, 0, W, H); }; // the light of the hour
export const ringAt = (x, y, q) => { g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(x, y, q, 0, 7); g.stroke(); g.strokeStyle = '#d9480f'; g.lineWidth = 4.5; g.stroke(); }; // the end of the line that is being drawn
export const gateSign = (name, q, color, x, y) => show(stamp(`gate ${name} ${q} ${color}`, 2 * q + 16, 2 * q + 18, () => { enamel(q, color); g.font = `${Math.max(14, q * 1.2)}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(name, 0, 1); }), x, y);
export function clock(x, y, q, part, soon) { g.lineCap = 'butt'; for (const [color, w, p] of [[EDGE, 7.4, 1], ['#8d7b56', 4.4, 1], [soon ? '#ff8a4e' : '#ffd23f', 4.4, part]]) { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(x, y, q + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); g.stroke(); } } // the time left, around a gate's sign
export const notice = (text, mild, w, x, y) => show(stamp(`alert ${text} ${!!mild}`, w + 12, 44, () => { plate(w, 30, mild ? '#ffeaa6' : '#fffdf4', mild ? '#ffcf58' : '#f6e6c0', mild ? EDGE : BAD, 2.4, 9); const x = 17 - w / 2; dot(mild ? '#8a5a00' : BAD, x, 0, 9); line('#fff', 2.6, [[x, -4.6], [x, 1]]); dot('#fff', x, 4.8, 1.6); g.font = `14px ${FONT}`; g.textAlign = 'left'; g.fillStyle = INK; g.fillText(text, x + 14, 1.2); }), x, y);
export function cash(text, x, y) { const w = Math.ceil(measure(text)); if (there) show(stamp(`cash ${text}`, w + 34, 30, () => { if (there > 0) g.drawImage(sheet, 13 % 5 * PW + 18, 2 * PH, PH, PH, -w / 2 - 13, -9.5, 19, 19); g.font = `14px ${FONT}`; g.lineJoin = 'round'; g.lineWidth = 4.4; g.strokeStyle = CREAM; g.strokeText(text, 8, 1); g.fillStyle = GOOD; g.fillText(text, 8, 1); }), x, y); }

// ---------- the small pictures on the buttons, made by tools/art/ui.cjs ----------
export const PICS = ['gate', 'cafe', 'shop', 'bath', 'window', 'seats', 'long', 'wide', 'tickets', 'desk', 'kiosk', 'drop', 'main', 'coin', 'baggage', 'parking', 'shuttle', 'cart', 'plant', 'flowers', 'statue', 'fountain', 'clock', 'lounge', 'fast', 'tower'];
const PW = 144, PH = 108, waiting = []; let sheet = null, there = 0; // 0: on its way, 1: ready, -1: missing
function pictures() { if (sheet) return; sheet = new Image(); const done = (n) => () => { there = n; for (const f of waiting.splice(0)) f(); }; sheet.onload = done(1); sheet.onerror = done(-1); sheet.src = globalThis.GAME_FILES?.['art/ui.webp'] || (globalThis.GAME_AT || '') + 'art/ui.webp'; }
if (typeof Image !== 'undefined') pictures();
export function redo() { kept.clear(); for (const cv of document.querySelectorAll('canvas[data-pic]')) thumb(cv, cv.dataset.pic); } // the signs, and the small pictures on the page, once more
export function thumb(cv, k) {
  cv.dataset.pic = k;  cv.width = PW; cv.height = PH; const i = PICS.indexOf(k), draw = () => { if (there > 0 && i >= 0) cv.getContext('2d').drawImage(sheet, (i % 5) * PW, Math.floor(i / 5) * PH, PW, PH, 0, 0, PW, PH); else { const was = [g, D]; g = cv.getContext('2d'); g.setTransform(3, 0, 0, 3, 0, 0); D = 3; badge(k, 24, 18, 14); [g, D] = was; } }; if (there) draw(); else waiting.push(draw);
}

function wrap(text, max) { const out = ['']; for (const w of text.split(' ')) { const s = out.at(-1) ? out.at(-1) + ' ' + w : w; if (g.measureText(s).width > max && out.at(-1)) out.push(w); else out[out.length - 1] = s; } return out; }

// ---------- moods: a small face over someone's head when something happens to them, or a clock when they are running late ----------
const HAPPY = ['ate', 'bought', 'view', 'wc-ok', 'sec-ok', 'ticket', 'bag', 'lounge-out', 'plant', 'flowers', 'statue', 'fountain', 'clock'], FACE = { 'no-food': 'food', 'rush-food': 'food', 'no-wc': 'wc', 'rush-wc': 'wc', shut: 'wc', late: 'late' };
const face = (kind, x, y) => show(stamp(`face ${kind}`, 34, 44, () => {
  enamel(8.5, { happy: '#1f8a4c', sad: '#c23a12', late: '#c23a12', food: '#a4511c', wc: '#2f6f94' }[kind], 5);
  if (kind === 'late') { dot('#fff6de', 0, 0, 6.4); line('#5a1408', 1.7, [[0, -4.2], [0, 0], [3, 1.5]]); }
  else if (kind === 'food') { line('#fff', 1.6, [[-2.8, 4.6], [-2.8, -4.6]]); line('#fff', 1.2, [[-4.6, -4.4], [-4.6, -1.4], [-1, -1.4], [-1, -4.4]]); line('#fff', 1.8, [[2.6, 4.6], [2.6, -4.4]]); dot('#fff', 3, -2.4, 1.5, 2.6); }
  else if (kind === 'wc') { dot('#fff', 0, -3.8, 1.9); poly('#fff', [[-2.6, -1.4], [2.6, -1.4], [1.6, 5], [-1.6, 5]]); }
  else { dot('#fff', -2.8, -2, 1.4); dot('#fff', 2.8, -2, 1.4); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath(); if (kind === 'happy') g.arc(0, 0.6, 4, 0.35, Math.PI - 0.35); else g.arc(0, 6.2, 4, Math.PI + 0.45, -0.45); g.stroke(); }
}), x, y);
export function moods(ctx, v, felt, dpr, W, H) {
  if (v.zoom < 0.42) return; g = ctx; D = dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); const put = []; let n = 0; felt.sort((a, b) => (b[1].pose === 'run') - (a[1].pose === 'run'));
  for (const [p, q] of felt) { if (n > 11) break; const kind = q.pose === 'run' ? 'late' : HAPPY.includes(p.say) ? (p.say === 'sec-ok' && p.look % 4 ? '' : 'happy') : FACE[p.say] || (p.say === 'far' || p.say === 'stroll' || p.say === 'sit' ? '' : 'sad'); if (!kind) continue; const [x, y] = toScreen(v, q.x, q.y, 37); if (x < 8 || y < 8 || x > W - 8 || y > H - 8 || put.some(([a, b]) => Math.abs(a - x) < 17 && Math.abs(b - y) < 17)) continue; put.push([x, y]); n++; face(kind, x, y - 4); }
}
export const signAt = (S, p) => [p.x + KINDS[p.k].size / 2, S.w + 1.95, 0]; // where the icon of a room on the wall is. signs.js finds taps by it
// ---------- everything on top, for one frame. `fly`: where each gate's plane is. ----------
export function marks(ctx, v, s, W, H, dpr, fly, gateColour) {
  begin(ctx, dpr); const { S, d, lines } = s, t = s.t, calm = s.calm, k = s.alpha, gates = S.pieces.filter((p) => p.k === 'gate'), signs = gates.map((p, i) => [p.x + 2.5, -DEEP, String(i + 1), p, i]), tix = hallOf;
  dim(s.dusk, W, H);
  const r = Math.max(10, Math.min(14, v.zoom * 20));
  for (const [x, y, name, p, i] of signs) { const [a, b] = toScreen(v, x, y, 34), a2 = fly.find((f) => f[0] === p)?.[1], f = a2?.f, off = p.shut || p.from > S.day; const q = Math.round(r), left = f && d ? Math.max(0, f.dep - N.boardClose - d.t) : 1e9, all = N.boardOpen + 8;
    if (left < all) clock(a, b, q, left / all, left < 5); // how long the doors stay open
    gateSign(name, q, off ? '#6b7486' : shade(gateColour(i), 0.72), a, b);
    const sky = d?.air && !off ? d.flights.find((q) => q.g === p.x && q.off === null) : null, late = sky ? Math.round(Math.max(sky.dep, sky.sky > 1 ? d.t : 0) - sky.due) : 0; if (sky && v.zoom > 0.4 && (late > N.tower.grace || sky.sky === 1)) pill(late > N.tower.grace ? `${late} s late` : 'Waits to land', a, b + r + 30, late > N.tower.grace ? '#a8320a' : '#fffdf4', late > N.tower.grace ? '#fff' : INK);
    if (v.zoom > 0.55 && left < N.boardOpen) pill(`${f.in} of ${f.n}`, down() ? a + r + 46 : a, down() ? b + 13 : b - r - 10, '#fffdf4', INK); }
  for (const p of S.pieces) if (KINDS[p.k].side === 'wall') { const [a, b] = toScreen(v, ...signAt(S, p)); badge(p.k, a, b, r); if (p.k !== 'lounge' || v.zoom <= 0.5) continue; const n = d?.rt[keyOf(p)]?.busy.filter(Boolean).length || 0, full = d && d.t - (d.loungeFull ?? -99) < 8; pill(d ? `${n} of ${N.lounge.at}` : `$${p.fee}`, down() ? a - 34 : a, b + r + (down() ? 12 : 26), full ? '#ffe08a' : '#fffdf4', INK); } // a lounge: how many guests, or before the day what it asks
  if (S.fast && !s.lineKey) { const [a, b] = toScreen(v, 5.5, FASTROW + 0.5, 42); if (v.zoom > 0.5 && a > -40) pill('Fast Lane', Math.max(52, a), b, '#8a5a00'); }
  if (tix(S)) for (const kind in COUNTERS) if (tix(S)[COUNTERS[kind].n]) { const x = { desk: -6.5, kiosk: -6, drop: -1.5 }[kind], [a, b] = kind === 'kiosk' ? toScreen(v, x, 8.2) : toScreen(v, x, -0.3, 24); badge(kind, a, b, r); }
  if (tix(S)?.shut || S.pend.tickets) { const [a, b] = toScreen(v, -TW / 2, 4); if (a > -90 && a < W + 90) pill(S.pend.tickets ? 'Opens in the morning' : 'Closed', Math.max(90, Math.min(W - 90, a)), b, S.pend.tickets ? '#8a5a00' : '#4b5a75'); }
  if (S.pend.long || S.pend.wide) { const [a, b] = toScreen(v, HX + S.L + (S.pend.long ? 2.5 : -4), S.w / 2); pill('Opens in the morning', Math.min(W - 90, a), b, '#8a5a00'); }
  for (const p of S.pieces) if (p.from > S.day) { const [a, b] = toScreen(v, p.x + 2.5, -1.6); if (v.zoom > 0.5) pill('Tomorrow', a, b, '#8a5a00'); }
  if (s.knobs) for (const l of lines) if (l.k !== 'bath' && (!s.lineKey || s.lineKey === l.key)) {
    const e = l.rope.at(-1), [a, b] = toScreen(v, X(e) + 0.5, Y(e) + 0.5), big = s.lineKey === l.key; if (l.k === 'gate' && l.p.shut) continue;
    if (big) ringAt(a, b, 17 + (calm ? 3 : Math.sin(t * 4) * 4)); else if (s.knobs === 'all' && v.zoom > 0.4) show(stamp(`knob ${l.k}`, 24, 26, () => enamel(5, COLOR[l.k])), a, b);
  }
  for (const m of s.marks) { const [a, b] = toScreen(v, m.x + 0.5, m.y + 0.5, 20); symbol(a, b, m.good, 12); }
  const put = []; // signs never cover each other: the less urgent one moves down
  for (const a of s.alerts) { let [x, y] = toScreen(v, a.x, a.y, 22); a.sx = x; a.sy = y - 12; if (x < -20 || x > W + 20 || y < 0 || y > H) continue; y = Math.max(y, s.top + (W > H ? 26 : 0)); const bob = calm ? 0 : Math.sin(t * 4 + a.x) * 2; const w = Math.ceil(measure(a.text)) + 42; a.w = w; const X0 = Math.max(4, Math.min(W - w - 4 - (s.side || 0), x - w / 2)); a.sx = X0 + w / 2; for (const q of put.sort((m, n) => m.y - n.y)) if (X0 < q.x + q.w + 4 && q.x < X0 + w + 4 && Math.abs(y - q.y) < 34) y = q.y + 34; put.push({ x: X0, y, w }); a.sy = y - 12; notice(a.text, a.mild, w, X0 + w / 2, y - 12 + bob); }
  for (const f of s.floats) { const [x, y] = toScreen(v, f.x, f.y, 30); g.globalAlpha = Math.min(1, (f.life - f.age) * 2); const rise = calm ? 0 : f.age * 16; if (f.kind === 'cash') cash(f.text, x, y - rise); else pill(f.text, Math.max(60, Math.min(W - 60, x)), y - rise, f.bad ? BAD : GOOD); g.globalAlpha = 1; }
  if (s.follow) { const p = s.follow, [a, b] = toScreen(v, p.px + (p.x - p.px) * k, p.py + (p.y - p.py) * k, 34); show(stamp('follow', 34, 34, () => { g.lineJoin = 'round'; shadow(); poly(EDGE, [[-9, -7], [9, -7], [0, 8]], EDGE, 4); shadow(false); poly(CREAM, [[-9, -7], [9, -7], [0, 8]], CREAM, 1.6); poly('#d9480f', [[-6.4, -5.4], [6.4, -5.4], [0, 5.4]]); poly('#f07a40', [[-6.4, -5.4], [0, -5.4], [0, 5.4]]); }), a, b - 7);
    if (s.bubble) { g.font = `14px ${FONT}`; const L = wrap(s.bubble, Math.min(230, W - 60)), w = Math.max(...L.map((l) => g.measureText(l).width)) + 22, h = L.length * 20 + 12, x = Math.max(s.safe.l, Math.min(W - w - s.safe.r, a - w / 2)), y = Math.max(s.top, b - h - 18); g.save(); shadow(); g.fillStyle = EDGE; g.beginPath(); g.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, 11); g.fill(); g.restore(); g.fillStyle = '#fffaec'; g.beginPath(); g.roundRect(x, y, w, h, 9.5); g.fill(); g.strokeStyle = '#e6d3a4'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 8); g.stroke(); g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle'; L.forEach((l, i) => g.fillText(l, x + 11, y + 16 + i * 20)); } }
  for (const c of s.confetti) { g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.fillStyle = c.c; g.fillRect(-4, -2.5, 8, 5); g.restore(); }
}
