// Puts the pictures together on the canvas. Knows nothing about airports: only pictures, places and depth. The pictures are made by tools/art, and opened and painted by paint.js.
//   far layer    ground and things behind the building
//   movers       planes, their bridges and the carts around them. The crew beside them comes right after them
//   near layer   the building and everything on this side of it
//   people       and cars and small things, sorted by depth, together with the pieces of the building that stand in front of them (lids)
// A name that ends in ^ asks for a piece that was made for the low ground, standing on the high ground instead.
// There is one canvas to draw on, and everything drawn on it is a fixed picture: finished once, and never written on again. A phone copies a whole canvas each time it is written on after it was read, so nothing that is read in a frame is written on in that frame. (Only while the view zooms, the picture goes through `soft`.)
// The picture is kept in cells: far, near, and both with the planes that stand still between them. Where a plane moves, the layers are drawn one by one until it is gone.
import { canvas, sheet, fixed, empties } from './paint.js';
import { SIZES } from './pace.js';
const CH = 256, CELL = 128, G = -2.1, GRASS = '#5f8f1c', RUN = 1.9; // RUN: metres in one full cycle of running
const SCALE = { dad: 1.03, beard: 1.05, elder: 0.97, boy: 0.66, girl: 0.66 }, grow = (b, x, y, w, h) => { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x + w); b[3] = Math.max(b[3], y + h); }, none = () => [1e9, 1e9, -1e9, -1e9];

const touch = (q, c) => q[5] < c[5] + c[7] && q[5] + q[3] > c[5] && q[6] < c[6] + c[8] && q[6] + q[4] > c[6]; // a piece of the building and a picture
const EVEN = 12, NEAR = 128, SOON = 30, MOST = 3, PAST = 8, CELLS = 150, PAGE = 512, DARK = 0.42, FEW = 40, MEND = 2; // EVEN: frames without a change before a cell with planes in it is kept as one picture. NEAR: this far around the view cells are made, for a slide that is still to come. SOON: how many frames ahead of a slide, at most MOST steps a frame. PAST: shadows are made at half size, this far past the edge of a cell, so none of them stops short there. CELLS: how many pictures of cells are kept at least, also out of view. PAGE: how wide the pictures of the lids of a cell are. DARK: how dark someone in the shade gets. FEW: up to this many pieces changed at once is a small change (a gate door, a busy counter); MEND: then so many pictures are mended a frame, and the others show the old state for a few frames
const shadeOf = (m) => `${m.id}${m.x},${m.y},shade`, spot = (i, j) => (i + 2048) * 4096 + j + 2048;
// How many to make in this frame, so that each is there in time and no frame gets them all. due: in how many frames each is needed, soonest first.
export const share = (due, most) => Math.min(most, Math.ceil(due.reduce((n, t, i) => Math.max(n, (i + 1) / Math.max(1, t)), 0)));
// The fewest rectangles, more or less, that cover just these cells: [first column, first row, last column + 1, last row + 1]. cells: [column, row], row by row.
export function blocks(cells) {
  const out = []; let run = null; const end = () => { if (!run) return; const o = out.find((q) => q[0] === run[0] && q[2] === run[2] && q[3] === run[1]); if (o) o[3] = run[3]; else out.push(run); run = null; };
  for (const [i, j] of cells) { if (run && run[1] === j && run[2] === i) run[2]++; else { end(); run = [i, j, i + 1, j + 1]; } } end(); return out;
}
export class Stage {
  constructor(art) {
    this.art = art; this.rise = Math.round(G * art.view.up); const { x, z } = art.view; this.ax = x; this.az = z; this.items = []; this.had = new Map(); this.kept = new Map(); this.cells = new Map(); this.grid = new Map(); this.low = new Map(); this.free = new Map(); this.k = 0; this.steady = false; this.floors = []; this.shady = {}; this.left = Infinity; this.rush = true; this.tick = this.built = this.made = this.mends = this.version = this.seen = this.cuts = 0; this.kinds = Object.fromEntries(art.people.types.map((t, i) => [t.id, i])); this.bags = Object.fromEntries(art.people.bags.map((b) => [b.id, b]));
    [this.soft, this.go] = canvas(1, 1, { alpha: false });
    const s = art.view.sun, m = 1.1 / s[1] / art.view.tile; this.fall = [-s[0] * m, -s[2] * m]; // where the shadow of someone's chest falls, in tiles from their feet
  }
  close() { this.art.close(); this.soft.width = this.soft.height = 0; this.clear(); }
  clear() { for (const c of this.kept.values()) c.c?.close?.(); for (const c of this.cells.values()) this.empty(c); this.kept.clear(); this.cells.clear(); this.rush = true; } // everything that is put together from the art. The next frame makes it again
  lost() { const art = this.art.all, gone = empties([...art, ...[...this.cells.values()].flatMap((c) => c.c || [])]); return gone.slice(0, art.length).some(Boolean) ? 'art' : gone.some(Boolean) ? 'cells' : null; } // what a tablet threw away while the game was in the background
  empty(c) { c.c?.close?.(); for (const p of c.lids?.pics || []) p.close?.(); c.c = c.lids = c.sign = c.fix = null; }
  at(x, y) { return [Math.round(x * this.ax[0] + y * this.az[0]), Math.round(x * this.ax[1] + y * this.az[1])]; }
  // A picture, and how far up it moves when it is raised. What it throws its shadow on moves with it.
  piece(id) { if (!id.endsWith('^')) return [this.art.get(id), 0]; const p = this.art.get(id.slice(0, -1)); this.raised ||= new WeakMap(); let q = this.raised.get(p); if (!q) this.raised.set(p, (q = { ...p, level: 0, shade: p.shade.filter((c) => c[0] === G).map((c) => [0, ...c.slice(1)]) })); return [q, this.rise]; }
  // What stands where: [picture, x, y, layer], in drawing order for things that lie flat. Only what a change touches is worked out and drawn again.
  // `floors`: the levels people walk on, for `dusk`.
  set(list, floors = [0]) {
    const next = new Map(), old = this.had, turn = []; for (const [id, x, y, layer = 1] of list) { const k = `${id}@${x},${y},${layer}`; if (next.has(k)) continue; let r = old.get(k); if (!r) { const [p, up] = this.piece(id), [X, Z] = this.at(x, y), Y = Z + up, b = none(); for (const c of p.cut) grow(b, X + c[5], Y + c[6], c[3], c[4]); const s = [...b]; for (const c of p.shade) grow(s, X + c[6], Y + c[7], c[4] * 2, c[5] * 2); r = { k, id: id.replace('^', ''), p, X, Y, Z, layer, b, s }; } next.set(k, r); }
    for (const [k, r] of old) if (!next.has(k)) { turn.push(r); this.file(r, false); } for (const [k, r] of next) if (!old.has(k)) { turn.push(r); this.file(r, true); }
    this.had = next; this.items = [...next.values()]; this.version++; this.free.clear(); const small = turn.length <= FEW; if (!small) this.rush = true; for (const r of turn) this.dirty(r, small); this.dusk(floors, small ? turn : null); if (!small) this.art.forget(new Set(this.items.map((r) => r.id)));
  }
  // Which pieces of the building are near a place: `grid` those that people can stand behind, `low` the others. A piece stays the same one for as long as it stands: the lids know it by that.
  file(r, on) {
    if (r.layer !== 1) return; const grid = r.p.kind === 'solid' && !r.p.back ? this.grid : this.low; for (const q of (r.q ||= r.p.cut.map((c) => [this.art.sheets[c[0]], c[1], c[2], c[3], c[4], r.X + c[5], r.Y + c[6], r.Z + c[7], 0]))) for (let j = Math.floor(q[6] / CELL); j <= (q[6] + q[4]) / CELL; j++) for (let i = Math.floor(q[5] / CELL); i <= (q[5] + q[3]) / CELL; i++) { const k = i * 4096 + j, l = grid.get(k); if (!on) l?.splice(l.indexOf(q), 1); else if (l) l.push(q); else grid.set(k, [q]); }
  }
  // This piece came or went. Its own picture shows in its own layer, and its shadow on every floor of that height. Pictures that show it get a box to mend (`fix`), or after a large change, are made again.
  dirty(r, small) {
    const hits = (b, c) => b[0] < (c.i + 1) * CH + 2 && b[2] > c.i * CH - 2 && b[1] < (c.j + 1) * CH + 2 && b[3] > c.j * CH - 2, add = (c, b) => grow((c.fix ||= none()), b[0] - 2, b[1] - 2, b[2] - b[0] + 4, b[3] - b[1] + 4), falls = r.p.shade.map((c) => [c[0], [r.X + c[6], r.Y + c[7], r.X + c[6] + c[4] * 2, r.Y + c[7] + c[5] * 2]]);
    for (const [k, c] of this.kept) { if (!hits(r.s, c)) continue; if (c.layer === r.layer && hits(r.b, c)) { if (!c.c) { this.kept.delete(k); continue; } add(c, r.b); } for (const [level, b] of falls) if (c.flat.has(level) && hits(b, c)) add(c, b); }
    for (const c of this.cells.values()) if (hits(r.s, c)) { if (!small) { this.empty(c); continue; } if (c.c && c.sign === '') add(c, r.s); else if (c.c) { c.c.close?.(); c.c = c.sign = null; } if (c.lids) for (const q of c.lids.at.keys()) if (q[5] < r.s[2] + 2 && q[5] + q[3] > r.s[0] - 2 && q[6] < r.s[3] + 2 && q[6] + q[4] > r.s[1] - 2) c.lids.old.add(q); }
  }
  // A small map of where the floor lies in shadow, to know who stands in it. turn: what came or went, if that is all that changed.
  dusk(floors, turn) {
    const same = turn && floors.length === this.floors.length && floors.every((v, i) => v === this.floors[i]); if (!same) this.shady = {}; this.floors = floors;
    for (const level of floors) { const m = this.shady[level], b = none(); if (same) { for (const r of turn) if (r.layer === 1) for (const c of r.p.shade) if (c[0] === level) grow(b, r.X + c[6], r.Y + c[7], c[4] * 2, c[5] * 2); if (b[2] < b[0]) continue; } this.shady[level] = m && b[0] >= m.x && b[1] >= m.y && b[2] <= m.x + m.w * 8 && b[3] <= m.y + m.h * 8 ? this.shadeOf(level, m, b) : this.shadeOf(level); }
  }
  shadeOf(level, had, part) { // had, part: only this box of the map we had
    const b = none(), l = []; for (const r of this.items) if (r.layer === 1) for (const c of r.p.shade) if (c[0] === level) { const x = r.X + c[6], y = r.Y + c[7]; if (part && !(x < part[2] + 32 && x + c[4] * 2 > part[0] - 32 && y < part[3] + 32 && y + c[5] * 2 > part[1] - 32)) continue; grow(b, x, y, c[4] * 2, c[5] * 2); l.push([c, r]); } if (!had && !l.length) return null;
    const m = had || { x: b[0], y: b[1], w: Math.ceil((b[2] - b[0]) / 8), h: Math.ceil((b[3] - b[1]) / 8), full: 255 * (1 - this.art.view.shade[0]) }, i0 = had ? Math.max(0, Math.floor((part[0] - m.x) / 8) - 2) : 0, j0 = had ? Math.max(0, Math.floor((part[1] - m.y) / 8) - 2) : 0, w = (had ? Math.min(m.w, Math.ceil((part[2] - m.x) / 8) + 2) : m.w) - i0, h = (had ? Math.min(m.h, Math.ceil((part[3] - m.y) / 8) + 2) : m.h) - j0, [, g] = canvas(w, h, { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'darken'; g.imageSmoothingEnabled = true; for (const [c, r] of l) g.drawImage(this.art.sheets[c[1]], c[2], c[3], c[4], c[5], (r.X + c[6] - m.x) / 8 - i0, (r.Y + c[7] - m.y) / 8 - j0, c[4] / 4, c[5] / 4); const d = g.getImageData(0, 0, w, h).data; m.a ||= new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) m.a[(j + j0) * m.w + i + i0] = d[(j * w + i) * 4]; return m;
  }
  dim(x, y, z = 0) { const m = this.shady[z]; if (!m) return 0; x += this.fall[0]; y += this.fall[1]; const i = ((x * this.ax[0] + y * this.az[0] - m.x) / 8) | 0, j = ((x * this.ax[1] + y * this.az[1] - z * this.art.view.up - m.y) / 8) | 0; return i < 0 || j < 0 || i >= m.w || j >= m.h ? 0 : Math.min(1, (255 - m.a[j * m.w + i]) / m.full); }
  // One layer of one cell, k times the size of the art, or null when nothing is in it.
  chunk(layer, i, j, k) {
    const key = `${layer},${i},${j},${k}`; let c = this.kept.get(key); if (c && !c.fix) { c.used = this.tick; return c.c; } if (c && this.left <= 0) { this.steady = false; c.used = this.tick; return c.c; }
    if (!c && k < 1) { const big = this.kept.get(`${layer},${i},${j},1`); if (big && !big.fix) { const pic = big.c && this.shrunk(big.c, k); this.kept.set(key, { c: pic, layer, i, j, k, flat: new Set(big.flat), used: this.tick }); return pic; } }
    const box = c ? this.inside(c.fix, i, j) : null; if (c && !box) { c.fix = null; c.used = this.tick; return c.c; } this.left--; if (box) this.mends++; const all = !box || (box[2] - box[0]) * (box[3] - box[1]) > CH * CH * 0.6, [raw, flat] = this.compose(layer, i, j, all ? null : box); let pic = raw;
    if (!all) { const [h, x] = sheet(CH * k, CH * k); if (c.c) x.drawImage(c.c, 0, 0); this.patch(x, box, k, [raw], true); raw?.close?.(); pic = fixed(h); for (const v of c.flat) flat.push(v); } else if (raw && k < 1) { pic = this.shrunk(raw, k); raw.close?.(); }
    c?.c?.close?.(); this.kept.set(key, { c: pic, layer, i, j, k, flat: new Set(flat), used: this.tick }); return pic;
  }
  // The box of a cell to draw again, on whole steps of 8 points, so its edges come out as they were at every size.
  inside(f, i, j) { const x0 = i * CH, y0 = j * CH, b = [Math.max(0, Math.floor((f[0] - x0) / 8) * 8), Math.max(0, Math.floor((f[1] - y0) / 8) * 8), Math.min(CH, Math.ceil((f[2] - x0) / 8) * 8), Math.min(CH, Math.ceil((f[3] - y0) / 8) * 8)]; return b[2] <= b[0] || b[3] <= b[1] ? null : b; }
  // Puts these pictures, made at full size, into a box of a picture k times the size.
  patch(x, box, k, pics, bare) { const q = [box[0] * k, box[1] * k, (box[2] - box[0]) * k, (box[3] - box[1]) * k]; if (bare) x.clearRect(...q); else { x.fillStyle = GRASS; x.fillRect(...q); } x.beginPath(); x.rect(...q); x.clip(); x.imageSmoothingEnabled = k < 1; x.imageSmoothingQuality = 'high'; for (const p of pics) if (p) x.drawImage(p, 0, 0, CH * k, CH * k); }
  // A cell where something small changed: only the box around it is drawn again. Its layers need not be there for that.
  mend(c) {
    const box = this.inside(c.fix, c.i, c.j), left = this.left; c.fix = null; if (!box) return; this.mends++; const [h, x] = sheet(CH * c.k, CH * c.k, { alpha: false }); x.drawImage(c.c, 0, 0); this.left = Infinity;
    const own = [0, 1].map((l) => { const q = this.kept.get(`${l},${c.i},${c.j},${c.k}`); return q ? [this.chunk(l, c.i, c.j, c.k)] : null; }), pics = own.map((q, l) => q ? null : this.compose(l, c.i, c.j, box)[0]); this.left = left - 1;
    if (!own[0] && !own[1]) this.patch(x, box, c.k, pics); else { const q = box.map((v) => v * c.k); x.beginPath(); x.rect(q[0], q[1], q[2] - q[0], q[3] - q[1]); x.clip(); x.fillStyle = GRASS; x.fillRect(q[0], q[1], q[2] - q[0], q[3] - q[1]); x.imageSmoothingQuality = 'high'; for (const l of [0, 1]) { const p = own[l] ? own[l][0] : pics[l]; x.imageSmoothingEnabled = !own[l] && c.k < 1; if (p) x.drawImage(p, 0, 0, CH * c.k, CH * c.k); } }
    for (const p of pics) p?.close?.(); c.c.close?.(); c.c = fixed(h);
  }
  // Puts one layer of a cell together from its pieces, at full size, all of it or a box with 8 points around it: [picture or null, the heights of its floors]. Every step is drawn on a sheet of its own, and only read once that sheet is a fixed picture.
  compose(layer, i, j, box) {
    const x0 = i * CH, y0 = j * CH;
    const [a0, b0, a1, b1] = box ? [Math.max(0, box[0] - 8), Math.max(0, box[1] - 8), Math.min(CH, box[2] + 8), Math.min(CH, box[3] + 8)] : [0, 0, CH, CH], x1 = x0 + a1, y1 = y0 + b1, here = this.items.filter((r) => r.s[0] < x1 + PAST && r.s[2] > x0 + a0 - PAST && r.s[1] < y1 + PAST && r.s[3] > y0 + b0 - PAST), mine = here.filter((r) => r.layer === layer && r.b[0] < x1 && r.b[2] > x0 + a0 && r.b[1] < y1 && r.b[3] > y0 + b0), S = this.art.sheets; let any = false; const flats = []; this.built++;
    const fresh = (z = 1, m = 0) => { const [h, q] = sheet(CH / z + m, CH / z + m); if (box) { q.beginPath(); q.rect(a0 / z, b0 / z, (a1 - a0) / z + m, (b1 - b0) / z + m); q.clip(); } return [h, q]; }, [out, g] = fresh(), put = (g, c, r) => g.drawImage(S[c[0]], c[1], c[2], c[3], c[4], r.X + c[5] - x0, r.Y + c[6] - y0, c[3], c[4]);
    for (const level of [G, 0]) {
      const flat = mine.filter((r) => r.p.kind !== 'solid' && r.p.level === level); if (!flat.length) continue; any = true; flats.push(level); const [h1, g1] = fresh(); for (const r of flat) for (const c of r.p.cut) put(g1, c, r); const floor = fixed(h1), dark = []; for (const r of here) for (const c of r.p.shade) if (c[0] === level) dark.push([c, r]);
      if (!dark.length) { g.drawImage(floor, 0, 0); floor.close?.(); continue; }
      const [h2, gs] = fresh(2, PAST); gs.fillStyle = '#fff'; gs.fillRect(0, 0, h2.width, h2.height); gs.globalCompositeOperation = 'darken'; for (const [c, r] of dark) gs.drawImage(S[c[1]], c[2], c[3], c[4], c[5], (r.X + c[6] - x0 + PAST) / 2, (r.Y + c[7] - y0 + PAST) / 2, c[4], c[5]); const shade = fixed(h2); // shadows join, never add up
      const [h3, g2] = fresh(); g2.imageSmoothingEnabled = true; g2.drawImage(shade, -PAST, -PAST, CH + 2 * PAST, CH + 2 * PAST); g2.globalCompositeOperation = 'multiply'; g2.drawImage(floor, 0, 0); g2.globalCompositeOperation = 'destination-in'; g2.drawImage(floor, 0, 0); const both = fixed(h3); g.drawImage(both, 0, 0); for (const q of [floor, shade, both]) q.close?.();
    }
    const up = []; for (const r of mine) if (r.p.kind === 'solid') for (const c of r.p.cut) up.push([r.p.back ? -1e6 + r.Z : r.Z + c[7], c, r]); up.sort((a, b) => a[0] - b[0]); for (const [, c, r] of up) put(g, c, r); any ||= up.length > 0; return [any || box ? fixed(out) : null, flats];
  }
  shrunk(pic, k) { const [h, x] = sheet(CH * k, CH * k); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(pic, 0, 0, CH * k, CH * k); return fixed(h); }
  // One person, with what they carry. Returns pictures from back to front, and the shadow. p: x, y, type, set, pose, dir (0 to 7, 0 looks along +y), walked (metres) or step, bag, bagSet, z (metres).
  body(p) {
    const { people: P, crowd, steps, view } = this.art, sx = p.x * this.ax[0] + p.y * this.az[0], sy = p.x * this.ax[1] + p.y * this.az[1] - (p.z || 0) * view.up, t = P.types[p.type], [first, n] = t.at[p.pose] || t.at.stand, size = SCALE[t.id] || 1, sit = p.pose === 'sit', step = p.pose === 'walk' ? ((p.walked / (P.stride * size)) * 8) & 7 : p.pose === 'run' ? ((p.walked / (RUN * size)) * 4) & 3 : p.step || 0;
    const put = (i, set, dy = 0) => { const f = P.frames[i]; return [crowd[set], f[0], f[1], f[2], f[3], Math.round(sx - f[4]), Math.round(sy + dy) - f[5], f[2], f[3]]; }, pics = [put(first + (sit ? 0 : p.dir * n) + step, p.set)], q = P.shadows[sit ? 144 : (p.bag?.startsWith('case') || p.bag?.startsWith('big') ? 72 : 0) + p.dir * 9 + (p.pose === 'walk' ? step + 1 : p.pose === 'run' ? step * 2 + 1 : 0)];
    if (p.bag) { const b = this.bags[p.bag], a = (p.dir * Math.PI) / 4, wx = b.at[0] * Math.cos(a) + b.at[1] * Math.sin(a), wz = b.at[1] * Math.cos(a) - b.at[0] * Math.sin(a), near = wx * this.ax[1] + wz * this.az[1] > 0, c = put(b.first + p.dir, p.bagSet, b.bob && p.pose === 'walk' ? -P.bob[step] * size : 0); near ? pics.push(c) : pics.unshift(c); }
    return { pics, shade: [steps, q[0], q[1], q[2], q[3], Math.round(sx - q[4] * 2), Math.round(sy - q[5] * 2), q[2] * 2, q[3] * 2], line: p.x * this.ax[1] + p.y * this.az[1] + (sit ? 14 : 0) }; // `line` counts from the floor plan, whatever the height
  }
  view(x, y, w, h) { const { ax, az } = this, k = ax[0] * az[1] - ax[1] * az[0], c = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, b]) => [(a * az[1] - b * az[0]) / k, (b * ax[0] - a * ax[1]) / k]), l = (i) => c.map((q) => q[i]); return { x0: Math.min(...l(0)), x1: Math.max(...l(0)), y0: Math.min(...l(1)), y1: Math.max(...l(1)) }; } // which tiles a box on the picture can show
  // How large the picture is made, for a scale: points of the screen for one of the picture. The sizes are eighths, and whole ones from 1 on: there, every chunk edge falls between two points.
  static size(scale) { for (const k of SIZES) if (Math.abs(scale / k - 1) < 1e-3) return k; return scale >= 0.75 ? Math.max(1, Math.floor(scale)) : scale > 0.4 ? 0.5 : scale > 0.27 ? 0.375 : 0.25; }
  // While the view zooms, the size stays, as long as it looks right, so nothing has to be made again. `settle` gets the cells for the best size ready, a few a call, and says whether all of them are there. A smaller size is made from the cells there are, so nothing is put together again.
  settle(camX, camY, scale, w, h) {
    const k = Stage.size(scale); if (k === this.k || !this.k) return true; const q = Math.min(k, 1), n = CH * k, x = camX * k, y = camY * k; let few = MOST * 3;
    for (let j = Math.floor(y / n); j * n < y + (h / scale) * k; j++) for (let i = Math.floor(x / n); i * n < x + (w / scale) * k; i++) {
      const c = this.cell(i, j, q); const now = this.cells.get(`${i},${j},${Math.min(this.k, 1)}`), lids = () => { if (now?.lids && !c.lids) { this.over(c); few -= 2; } }; if (few <= 0) return false; if (c.c) { lids(); continue; } const from = q < 1 && [1, 0.875, 0.75, 0.625, 0.5].map((b) => b > q && this.cells.get(`${i},${j},${b}`)).find((b) => b && b.c && b.sign === '' && !b.fix); if (from) { c.c = this.shrunk(from.c, q); c.sign = ''; few--; lids(); continue; }
      for (const layer of [0, 1]) { const o = this.kept.get(`${layer},${i},${j},${q}`); if (!o || o.fix) { this.chunk(layer, i, j, q); few -= 3; } else o.used = this.tick; } lids(); }
    if (few < MOST * 3) return false; this.k = k; return true;
  }
  // What is kept about one cell: c, its picture with what stood still in it (`sign` says what that was), and `lids`. now, since: what is in it, and from which frame on. road: something drives or stands here now and then, so its layers are kept too.
  cell(i, j, k) { const key = `${i},${j},${k}`; let c = this.cells.get(key); if (!c) this.cells.set(key, (c = { i, j, k, c: null, sign: null, lids: null, fix: null, now: '', since: this.tick, road: false, used: 0 })); c.used = this.tick; return c; }
  // One frame. camX, camY: the picture point at the top left. scale: screen pixels for one picture point.
  // o.movers: { id, x, y, up } or { who }, from back to front. o.people. o.things: { id, x, y } small pictures among the people, with `up` a little higher, with `shade` a shadow, with `on` [x, y] in front of whatever stands there. o.under(canvas, at, box): drawn on the ground before all these. o.paint: flat colours on the floor. o.ghost: what is being placed.
  frame(ctx, camX, camY, scale, w, h, o) {
    this.tick++; w = Math.round(w); h = Math.round(h); const best = Stage.size(scale), before = this.built; if (!this.k || scale / this.k < 0.72 || scale / this.k >= 2 || (best >= 1 && this.k >= 1)) this.k = best;
    // Everything is counted in points of the picture at size k. When that is the size of the screen, it is drawn straight onto it. Otherwise it is put together in `soft` and enlarged once.
    const k = this.k, direct = Math.abs(scale / k - 1) < 1e-3, small = k < 1, px = direct ? Math.round(camX * k) : Math.floor(camX * k), py = direct ? Math.round(camY * k) : Math.floor(camY * k), pw = direct ? w : Math.ceil((w / scale) * k) + 1, ph = direct ? h : Math.ceil((h / scale) * k) + 1, X0 = px / k, Y0 = py / k, W = pw / k, H = ph / k;
    if (direct) { if (this.soft.width > 1) this.soft.width = this.soft.height = 1; } else if (this.soft.width < pw || this.soft.height < ph) { this.soft.width = Math.max(this.soft.width, pw); this.soft.height = Math.max(this.soft.height, ph); }
    const S = this.art.sheets, g0 = direct ? ctx : this.go, place = () => { g0.globalCompositeOperation = 'source-over'; g0.globalAlpha = 1; g0.setTransform(k, 0, 0, k, -px, -py); g0.imageSmoothingEnabled = small; }, seen = (x, y, w2, h2) => x < X0 + W && x + w2 > X0 && y < Y0 + H && y + h2 > Y0, movers = [];
    for (const m of o.movers) {
      if (m.who) { const b = none(), q = this.body(m.who); for (const c of [...q.pics, q.shade]) grow(b, c[5], c[6], c[7], c[8]); if (seen(b[0], b[1], b[2] - b[0], b[3] - b[1])) movers.push({ who: true, pics: q.pics, shades: [q.shade], up: 0, b }); continue; }
      const b = none(), up = m.up || 0, p = this.art.get(m.id), [X, Y] = this.at(m.x, m.y), pics = p.cut.map((c) => [S[c[0]], c[1], c[2], c[3], c[4], X + c[5], Y + c[6] - up, c[3], c[4]]), shades = p.shade.map((c) => [S[c[1]], c[2], c[3], c[4], c[5], X + c[6], Y + c[7], c[4] * 2, c[5] * 2]); if (!up) for (const c of pics) grow(b, c[5], c[6], c[7], c[8]); for (const c of shades) grow(b, c[5], c[6], c[7], c[8]); movers.push({ pics, shades, up, b, sign: `${m.id}@${X},${Y},${up ? 1 : 0}` }); }
    const laid = new Set(); for (const m of o.things || []) if (m.still && m.shade) { const key = shadeOf(m), [X, Y] = this.at(m.x, m.y), b = none(), shades = this.art.get(m.id).shade.map((c) => [S[c[1]], c[2], c[3], c[4], c[5], X + c[6], Y + c[7], c[4] * 2, c[5] * 2]); let free = this.free.get(key); if (free === undefined) this.free.set(key, (free = !shades.some((c) => this.behind(c, -1e9)))); if (!free) continue; for (const c of shades) grow(b, c[5], c[6], c[7], c[8]); laid.add(key); if (shades.length) movers.push({ pics: [], shades, up: 0, b, sign: key, late: true }); } // what stands still for a while, with nothing in front of its shadow: that shadow is kept with the ground, and not drawn again every frame
    this.left = this.rush ? Infinity : MEND; this.rush = false; const signs = this.ground(g0, k, px, py, pw, ph, movers); this.crew(g0, k, px, py, movers); this.left = Infinity;
    place(); o.under?.(g0, (x, y) => [x * this.ax[0] + y * this.az[0], x * this.ax[1] + y * this.az[1] - G * this.art.view.up], this.view(X0, Y0 + G * this.art.view.up, W, H)); g0.globalAlpha = 1; for (const [fill, pts, dash] of o.paint || []) { g0.beginPath(); pts.forEach(([x, y], i) => { const [X, Y] = this.at(x, y); i ? g0.lineTo(X, Y) : g0.moveTo(X, Y); }); g0.closePath(); g0.fillStyle = fill; g0.fill(); if (dash) { g0.setLineDash([10, 7]); g0.strokeStyle = dash; g0.lineWidth = 3; g0.stroke(); g0.setLineDash([]); } }
    this.people(g0, k, px, py, pw, ph, o, seen, laid); place(); for (const [x, y, z, r, c, a] of o.puffs || []) { g0.fillStyle = `rgba(${c},${a})`; g0.beginPath(); g0.arc(x * this.ax[0] + y * this.az[0], x * this.ax[1] + y * this.az[1] - z * this.art.view.up, r, 0, 7); g0.fill(); } if (o.ghost) this.ghost(g0, o.ghost); for (const m of movers) if (m.up) for (const c of m.pics) if (seen(c[5], c[6], c[7], c[8])) g0.drawImage(...c);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; if (!direct) { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = scale > k ? 'low' : 'medium'; ctx.drawImage(this.soft, camX * k - px, camY * k - py, (w / scale) * k, (h / scale) * k, 0, 0, w, h); }
    if (this.tick % 300 === 0) { this.art.forget(new Set([...this.items, ...o.movers, ...(o.ghost?.list || [])].map((r) => r.id))); if (this.free.size > 500) this.free.clear(); } this.ahead(k, px, py, pw, ph, movers, signs, this.built > before);
  }
  // Everything but people. A cell where nothing changed is one picture. The others are drawn layer by layer, straight onto the canvas.
  ground(g, k, px, py, pw, ph, movers) {
    const kc = Math.min(k, 1), n = CH * k, signs = new Map(), live = []; for (const m of movers) if (!m.who) for (let j = Math.floor((m.b[1] * k - 1) / n); j * n < m.b[3] * k + 1; j++) for (let i = Math.floor((m.b[0] * k - 1) / n); i * n < m.b[2] * k + 1; i++) { const q = spot(i, j); signs.set(q, (signs.get(q) || '') + m.sign + ' '); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = false; this.steady = true;
    for (let j = Math.floor(py / n); j * n < py + ph; j++) for (let i = Math.floor(px / n); i * n < px + pw; i++) { const c = this.cell(i, j, kc), sign = signs.get(spot(i, j)) || ''; if (c.now !== sign) { c.now = sign; c.since = this.tick; c.road = true; } if (c.c && c.sign === sign) { if (c.fix) { if (this.left > 0) this.mend(c); else this.steady = false; } g.drawImage(c.c, i * n - px, j * n - py, n, n); } else { live.push([i, j]); if (!(k > 1 && sign)) this.steady = false; } }
    for (const [a, b, c, d] of blocks(live)) this.part(g, k, [Math.max(px, a * n), Math.max(py, b * n), Math.min(px + pw, c * n), Math.min(py + ph, d * n)], -px, -py, movers); return signs;
  }
  // A box of the picture, layer by layer, moved by (dx, dy). crew: with the crew too.
  part(g, k, [x0, y0, x1, y1], dx, dy, movers, crew) {
    const n = CH * k, kc = Math.min(k, 1), mine = movers.filter((m) => (crew || !m.who) && m.b[0] * k < x1 && m.b[2] * k > x0 && m.b[1] * k < y1 && m.b[3] * k > y0), chunks = (layer) => { g.setTransform(1, 0, 0, 1, dx, dy); g.imageSmoothingEnabled = false; for (let j = Math.floor(y0 / n); j * n < y1; j++) for (let i = Math.floor(x0 / n); i * n < x1; i++) { const c = this.chunk(layer, i, j, kc); if (c) g.drawImage(c, i * n, j * n, n, n); } }, place = () => { g.setTransform(k, 0, 0, k, dx, dy); g.imageSmoothingEnabled = k < 1; };
    const shades = (late) => { g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true; for (const m of mine) if (!m.who && !m.late === !late) for (const c of m.shades) g.drawImage(...c); g.globalCompositeOperation = 'source-over'; if (!late) for (const m of mine) if (m.who) g.drawImage(...m.shades[0]); g.imageSmoothingEnabled = k < 1; };
    g.save(); g.setTransform(1, 0, 0, 1, dx, dy); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = GRASS; g.fillRect(x0, y0, x1 - x0, y1 - y0); chunks(0); place(); shades(false); for (const m of mine) if (!m.up) for (const c of m.pics) g.drawImage(...c); chunks(1); place(); shades(true); g.restore();
  }
  // One cell as one picture, with what stands still in it.
  whole(c, movers) { const n = CH * c.k, [h, g] = sheet(n, n, { alpha: false }); this.part(g, c.k, [c.i * n, c.j * n, (c.i + 1) * n, (c.j + 1) * n], -c.i * n, -c.j * n, movers); return fixed(h); }
  // The crew beside the planes. Most of them stand clear of everything. Around the others, that little box is drawn again, layer by layer, with them between the planes.
  crew(g, k, px, py, movers) {
    const near = []; movers.forEach((m, i) => { if (!m.who) return; const all = [...m.pics, ...m.shades], hit = movers.some((q, j) => !q.up && !q.who && q.pics.some((c) => touch(c, m.shades[0]) || (j > i && m.pics.some((d) => touch(c, d))))) || all.some((c) => this.behind(c, -1e8, true)); if (hit) { near.push(m); return; } g.setTransform(k, 0, 0, k, -px, -py); g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.drawImage(...m.shades[0]); g.imageSmoothingEnabled = k < 1; for (const c of m.pics) g.drawImage(...c); });
    for (const m of near) this.part(g, k, [Math.floor(m.b[0] * k) - 1, Math.floor(m.b[1] * k) - 1, Math.ceil(m.b[2] * k) + 1, Math.ceil(m.b[3] * k) + 1], -px, -py, movers, true);
  }
  // The cells the view is heading for, and those close around it, are made before they are needed: a few steps a frame, soonest first. Pictures far out of view, and layers that only the pictures of cells were made from, are let go.
  ahead(k, px, py, pw, ph, movers, signs, busy) {
    const kc = Math.min(k, 1), n = CH * k, m = NEAR * k, was = this.seenAt; this.seenAt = [px, py, k]; const same = was && was[2] === k, dx = same ? px - was[0] : 0, dy = same ? py - was[1] : 0;
    if (!busy) {
      const far = (v) => Math.max(-2 * n, Math.min(2 * n, v * SOON)), a = px + Math.min(-m, far(dx)), b = py + Math.min(-m, far(dy)), c = px + pw + Math.max(m, far(dx)), d = py + ph + Math.max(m, far(dy)), wait = (lo, hi, v) => (lo < 0 && hi > 0 ? 0 : v > 0 && lo >= 0 ? lo / v : v < 0 && hi <= 0 ? hi / v : SOON * 2), miss = []; // wait: in how many frames the view gets there
      for (let j = Math.floor(b / n); j * n < d; j++) for (let i = Math.floor(a / n); i * n < c; i++) {
        const o = this.cell(i, j, kc), sign = signs.get(spot(i, j)) || '', t = Math.max(wait(i * n - px - pw, i * n + n - px, dx), wait(j * n - py - ph, j * n + n - py, dy)); if (o.now !== sign) { o.now = sign; o.since = this.tick; o.road = true; } if (o.c && o.sign === sign) { if (o.fix) miss.push([t, o, 3]); continue; } const there = [0, 1].every((l) => { const q = this.kept.get(`${l},${i},${j},${kc}`); return q && !q.fix; }), still = !sign || (k <= 1 && this.tick - o.since >= EVEN); if (!there) { miss.push([t, o, 0], [t, o, 1]); if (still) miss.push([t, o, 2]); } else if (still) miss.push([Math.max(t, 8), o, 2]);
      }
      if (miss.length) { miss.sort((p, q) => p[0] - q[0] || p[2] - q[2]); for (const [, o, step] of miss.slice(0, share(miss.map((q) => q[0] - 4), MOST))) if (step === 3) this.mend(o); else if (step < 2) this.chunk(step, o.i, o.j, kc); else { const pic = this.whole(o, movers); o.c?.close?.(); o.c = pic; o.sign = o.now; o.fix = null; } }
    }
    if (this.tick % 16) return; const out = (c, by) => c.k !== kc || (c.i + 1 + by) * n < px || (c.i - by) * n > px + pw || (c.j + 1 + by) * n < py || (c.j - by) * n > py + ph; let sum = 0; for (const c of [...this.cells.values(), ...this.kept.values()]) if (c.c) sum += c.k * c.k;
    for (const [key, c] of this.kept) { const o = this.cells.get(`${c.i},${c.j},${c.k}`); if (c.used < this.tick - 30 && ((o?.c && !o.road) || (sum > CELLS && out(c, 2)))) { c.c?.close?.(); if (c.c) sum -= c.k * c.k; this.kept.delete(key); } }
    for (const [key, c] of this.cells) if (c.used < this.tick - 30 && (sum > CELLS || !c.c) && out(c, 2)) { if (c.c) sum -= c.k * c.k; this.empty(c); this.cells.delete(key); }
  }
  // What is being placed: one see-through picture with a light rim. Where it can't go: red stripes across it and a dark rim, so the shape of it says so too.
  ghost(g, { list, no }) {
    const sign = `${no}|${list.map((m) => `${m.id}@${m.x},${m.y}`)}`; if (sign !== this.ghostly?.sign) {
      const b = none(), up = []; for (const m of list) { const p = this.art.get(m.id), [X, Y] = this.at(m.x, m.y); for (const c of p.cut) { grow(b, X + c[5], Y + c[6], c[3], c[4]); up.push([p.kind !== 'solid' ? -2e6 : p.back ? -1e6 + Y : Y + c[7], c, X, Y]); } } up.sort((p, q) => p[0] - q[0]); const w = b[2] - b[0] + 8, h = b[3] - b[1] + 8, [a, x] = canvas(w, h), [c, y] = canvas(w, h), [r, z] = canvas(w, h);
      for (const [, q, X, Y] of up) x.drawImage(this.art.sheets[q[0]], q[1], q[2], q[3], q[4], X + q[5] - b[0] + 4, Y + q[6] - b[1] + 4, q[3], q[4]); z.drawImage(a, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = no ? '#5c0f0a' : '#fffbe0'; z.fillRect(0, 0, w, h);
      if (no) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(190,40,24,.5)'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,240,225,.92)'; x.lineWidth = 9; x.beginPath(); for (let i = -h; i < w; i += 34) { x.moveTo(i, h); x.lineTo(i + h, 0); } x.stroke(); }
      for (const [i, j] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [2, -2], [-2, 2]]) y.drawImage(r, i, j); y.globalAlpha = 1; y.drawImage(a, 0, 0); this.ghostly = { sign, c, x: b[0] - 4, y: b[1] - 4, w, h };
    }
    const q = this.ghostly; g.globalAlpha = no ? 0.9 : 0.82; g.drawImage(q.c, q.x, q.y); g.globalAlpha = 1;
  }
  // Does anything of the building stand in front of this picture? low: the floor counts too, for who is down on the ground.
  behind(c, line, low) { for (const grid of low ? [this.grid, this.low] : [this.grid]) for (let j = Math.floor(c[6] / CELL); j <= (c[6] + c[8]) / CELL; j++) for (let i = Math.floor(c[5] / CELL); i <= (c[5] + c[7]) / CELL; i++) for (const q of grid.get(i * 4096 + j) || []) if (q[7] > line + 1 && touch(q, c)) return true; return false; }
  // The lids of a cell: every piece of the building someone can stand behind, in the colours the finished picture has there without planes. Drawn over everyone behind it, a lid hides them, and changes nothing where nobody is. So people never have to be cut out. Made when the first person gets behind something in that cell. After a small change, only the ones it touched are made again, on a page of their own.
  over(c) {
    const k = c.k, n = CH * k, x = c.i * n, y = c.j * n, list = new Set(); for (let j = Math.floor((c.j * CH) / CELL); j < ((c.j + 1) * CH) / CELL; j++) for (let i = Math.floor((c.i * CH) / CELL); i < ((c.i + 1) * CH) / CELL; i++) for (const q of this.grid.get(i * 4096 + j) || []) list.add(q);
    if (c.lids?.pics.length > 3) { for (const p of c.lids.pics) p.close?.(); c.lids = null; } const l = (c.lids ||= { pics: [], at: new Map(), old: new Set() }), { at, old } = l, boxes = []; for (const q of at.keys()) if (!list.has(q)) at.delete(q);
    for (const q of list) { if (at.has(q) && !old.has(q)) continue; const a = Math.max(x, Math.floor(q[5] * k)), b = Math.max(y, Math.floor(q[6] * k)), w = Math.min(x + n, Math.ceil((q[5] + q[3]) * k)) - a, h = Math.min(y + n, Math.ceil((q[6] + q[4]) * k)) - b; if (w > 0 && h > 0) boxes.push([q, a, b, w, h]); else at.set(q, null); } old.clear(); if (!boxes.length) return l;
    boxes.sort((p, q) => q[4] - p[4]); let u = 0, v = 0, row = 0, wide = 0; const made = []; for (const [q, a, b, w, h] of boxes) { if (u + w > PAGE) { u = 0; v += row; row = 0; } made.push([q, u, v, w, h, a, b]); u += w; wide = Math.max(wide, u); row = Math.max(row, h); }
    const [sh, g] = sheet(wide, v + row), own = c.c && c.sign === '' && !c.fix, base = own ? c.c : this.whole(c, []); for (const [q, u, v, w, h, a, b] of made) { g.save(); g.beginPath(); g.rect(u, v, w, h); g.clip(); g.imageSmoothingEnabled = k < 1; g.drawImage(q[0], q[1], q[2], q[3], q[4], q[5] * k - a + u, q[6] * k - b + v, q[3] * k, q[4] * k); g.globalCompositeOperation = 'source-atop'; g.imageSmoothingEnabled = false; g.drawImage(base, a - x, b - y, w, h, u, v, w, h); g.restore(); } if (!own) base.close?.();
    const pic = fixed(sh); l.pics.push(pic); this.made++; for (const [q, u, v, w, h, a, b] of made) at.set(q, [u, v, w, h, a, b, pic]); return l;
  }
  // Is the picture of this cell still to be mended? Until then its old lids fit it.
  behindhand(c) { return !!c.fix || [0, 1].some((l) => this.kept.get(`${l},${c.i},${c.j},${c.k}`)?.fix); }
  // People and things from back to front, and between them the lids of what they stand behind, each of them once for everyone.
  people(g, k, px, py, pw, ph, o, seen, laid) {
    const S = this.art.sheets, up = this.art.view.up, kc = Math.min(k, 1), z = k / kc, n = CH * k, list = [], lids = [], feet = new Map(), t = this.tick; this.seen = 0;
    const under = (c, line) => { for (let j = Math.floor(c[6] / CELL); j <= (c[6] + c[8]) / CELL; j++) for (let i = Math.floor(c[5] / CELL); i <= (c[5] + c[7]) / CELL; i++) { const l = this.grid.get(i * 4096 + j); if (l) for (const q of l) if (q[8] !== t && q[7] > line + 1 && touch(q, c)) { q[8] = t; lids.push(q); } } };
    for (const m of o.things || []) { const p = this.art.get(m.id), [X, Q] = this.at(m.x, m.y), Y = Q - (m.up || 0), pics = []; for (const c of p.cut) if (seen(X + c[5], Y + c[6], c[3], c[4])) pics.push([S[c[0]], c[1], c[2], c[3], c[4], X + c[5], Y + c[6], c[3], c[4]]); if (pics.length) { const line = (m.on ? m.on[0] * this.ax[1] + m.on[1] * this.az[1] : Q) + (p.kind === 'solid' ? p.cut[0][7] : this.az[1] * 0.2); list.push({ line, pics, alpha: m.alpha }); for (const c of pics) under(c, line); }
      if (m.shade && !(m.still && laid.has(shadeOf(m)))) for (const c of p.shade) { const q = [S[c[1]], c[2], c[3], c[4], c[5], X + c[6], Q + c[7], c[4] * 2, c[5] * 2]; if (seen(q[5], q[6], q[7], q[8])) { list.push({ line: -1e9, pics: [q], alpha: m.alpha, flat: true }); under(q, -1e9); } } } // shadows of things on wheels: on the ground, under everyone and under what stands on that ground
    for (const p of o.people) {
      const sx = p.x * this.ax[0] + p.y * this.az[0], sy = p.x * this.ax[1] + p.y * this.az[1]; if (!seen(sx - 60, sy - 90, 120, 130 - Math.min(0, p.z || 0) * up)) continue; this.seen++; const at = Math.round(p.x * 3) * 4096 + Math.round(p.y * 3), many = feet.get(at) || 0; feet.set(at, many + 1); // a packed crowd shares its shadows, so they don't add up to black
      const b = this.body(p), shade = many > 1 ? null : b.shade; if (shade) under(shade, b.line); for (const c of b.pics) under(c, b.line); list.push({ line: b.line, pics: b.pics, shade, soft: p.pose === 'sit' ? 0.55 : 1, dim: Math.round(this.dim(p.x, p.y, p.z) * 5) / 5 }); }
    list.sort((a, b) => a.line - b.line); lids.sort((a, b) => a[7] - b[7]); this.cuts = lids.length; let next = 0, sm = null; const smooth = (on) => { if (sm !== on) g.imageSmoothingEnabled = sm = on; }, put = (s) => g.drawImage(s[0], s[1], s[2], s[3], s[4], s[5] * k, s[6] * k, s[7] * k, s[8] * k);
    const lay = (line) => { for (; next < lids.length && lids[next][7] - 1 <= line; next++) { const q = lids[next]; smooth(false); for (let j = Math.floor(Math.max(py, q[6] * k) / n); j * n < Math.min(py + ph, (q[6] + q[4]) * k); j++) for (let i = Math.floor(Math.max(px, q[5] * k) / n); i * n < Math.min(px + pw, (q[5] + q[3]) * k); i++) { const c = this.cell(i, j, kc); let a = c.lids?.at.get(q); if (!c.lids || ((a === undefined || c.lids.old.has(q)) && !this.behindhand(c))) a = this.over(c).at.get(q); if (a) g.drawImage(a[6], a[0], a[1], a[2], a[3], a[4] * z, a[5] * z, a[2] * z, a[3] * z); } } };
    g.setTransform(1, 0, 0, 1, -px, -py); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; for (const r of list) {
      lay(r.line); if (r.shade) { smooth(true); if (r.soft < 1) g.globalAlpha = r.soft; put(r.shade); if (r.soft < 1) g.globalAlpha = 1; } smooth(k < 1 || !!r.flat); if (r.flat) g.globalCompositeOperation = 'multiply'; if (r.alpha !== undefined) g.globalAlpha = r.alpha; for (const s of r.pics) put(s); if (r.flat) g.globalCompositeOperation = 'source-over'; if (r.alpha !== undefined) g.globalAlpha = 1;
      if (r.dim) { g.globalAlpha = DARK * r.dim; for (const s of r.pics) g.drawImage(this.art.dark, s[1], s[2], s[3], s[4], s[5] * k, s[6] * k, s[7] * k, s[8] * k); g.globalAlpha = 1; }
    } lay(1e9);
  }
}
