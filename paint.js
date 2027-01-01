// Opens the pictures of one camera angle and paints them. They are made by tools/art. No airports in here: only pictures and colours.
// Pieces that come in many colours are stored once, in grey, with a mask that says which points take which paint. A name such as gate-wall:open~#1f8a96,#fff6de~7 asks for that piece in those colours, with the small differences called 7.
import { finisher, undoer, linear } from './tone.js';
const FILES = globalThis.GAME_FILES || {}; // the one-file version of the game carries its pictures inside the page. GAME_AT: where the game is, for a test page in another folder
export const canvas = (w, h, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', o); x.imageSmoothingEnabled = false; return [c, x]; };
// A canvas that turns into a fixed picture once it is finished: quicker to copy from, frame after frame.
const OFF = typeof OffscreenCanvas !== 'undefined' && !!OffscreenCanvas.prototype.transferToImageBitmap;
export const sheet = (w, h, o) => { const c = OFF && new OffscreenCanvas(w, h), x = c && c.getContext('2d', o); if (!x) return canvas(w, h, o); x.imageSmoothingEnabled = false; return [c, x]; };
export const fixed = (c) => (c.transferToImageBitmap ? c.transferToImageBitmap() : c);
// Which of these pictures came back empty? A tablet may throw them away while the game is in the background, and says nothing. Each is drawn very small on a loud colour, and all of that is read once. A picture that is gone leaves the colour as it was, or black.
export function empties(pics) {
  const N = 8, row = 32, [c, x] = canvas(row * N, Math.max(1, Math.ceil(pics.length / row)) * N); x.fillStyle = '#f0f'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingEnabled = true; pics.forEach((p, i) => { try { x.drawImage(p, (i % row) * N, Math.floor(i / row) * N, N, N); } catch { /* not a picture any more */ } });
  const d = x.getImageData(0, 0, c.width, c.height).data, w = c.width; c.width = 0; return pics.map((_, i) => { for (let j = 0; j < N * N; j++) { const q = ((Math.floor(i / row) * N + Math.floor(j / N)) * w + (i % row) * N + (j % N)) * 4, [r, g, b] = [d[q], d[q + 1], d[q + 2]]; if (!(r > 250 && g < 5 && b > 250) && r + g + b > 12) return false; } return true; });
}
const picture = (file) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error(`no picture ${file}`)); im.src = FILES[file] || (globalThis.GAME_AT || '') + file; }).then((im) => (globalThis.createImageBitmap ? createImageBitmap(im) : im));
const points = (pic) => { const [c, x] = canvas(pic.width, pic.height, { willReadFrequently: true }); x.drawImage(pic, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; c.width = 0; pic.close?.(); return d; };

export async function openArt(name) {
  const { default: D } = await (name === 'upright' ? import('./art/upright.js') : import('./art/corner.js')), names = Object.keys(D.sheets), pics = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await picture(`art/${name}/${n}.webp`)]))), { people, steps, mask, ...sheets } = pics;
  const size = [mask.width, mask.height], m = points(mask), code = new Uint16Array(size[0] * size[1]); for (let i = 0; i < code.length; i++) code[i] = ((m[i * 4] / 17) << 8) | ((m[i * 4 + 1] / 17) << 4) | (m[i * 4 + 2] / 17);
  const [sw, sh] = [steps.width, steps.height], s = points(steps), [feet, x] = sheet(sw, sh), im = new ImageData(sw, sh); for (let i = 0; i < sw * sh; i++) { im.data[i * 4] = 16; im.data[i * 4 + 1] = 24; im.data[i * 4 + 2] = 38; im.data[i * 4 + 3] = 255 - s[i * 4]; } x.putImageData(im, 0, 0);
  return new Art({ ...D, sheets, code, codeW: size[0], steps: fixed(feet), crowd: dress(D.people, people, D.view.render) });
}
export class Art {
  constructor(o) { Object.assign(this, o); this.painted = new Map(); this.undo = undoer(this.view.render); this.finish = finisher(this.view.render); this.base = linear(this.view.neutral)[0]; const [c, x] = sheet(this.crowd[0].width, this.crowd[0].height); x.drawImage(this.crowd[0], 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgb(22,34,74)'; x.fillRect(0, 0, c.width, c.height); this.dark = fixed(c); } // dark: everyone's shape in the colour of shade, laid over whoever stands in it
  get(id) { const p = this.pics[id] || this.painted.get(id); if (p) return p; return this.paint(id); }
  // About 5 ms for a large plane on a computer. Every painted picture is kept until `forget` finds that nothing uses it.
  paint(id) {
    const [name, colours, part] = id.split('~'), p = this.pics[name]; if (!p?.paint) throw new Error(`no picture ${id}`); const mine = p.cut.map((_, i) => p.paint.filter((q) => q[0] === i)), W = p.cut.reduce((a, c, i) => a + (mine[i].length ? c[3] : 0), 0), H = Math.max(...p.cut.map((c, i) => (mine[i].length ? c[4] : 1))), [out, g] = sheet(W || 1, H), { undo, finish } = this;
    const mix = colours.split(',').map((c) => linear(c).map((v) => v / this.base - 1)), k = new Float32Array(4096 * 3); for (let i = 0; i < 4096; i++) { const s = [i >> 8, (i >> 4) & 15, i & 15]; for (let c = 0; c < 3; c++) k[i * 3 + c] = 1 + mix.reduce((a, m, j) => a + (m[c] * s[j]) / 15, 0); }
    let at = 0; const cut = p.cut.map((c, i) => {
      if (!mine[i].length) return c; const [s, sx, sy, w, h, ...rest] = c, share = new Uint16Array(w * h); for (const [n, mx, my, mw, mh, x, y] of [...mine[i], ...((part && p.vars?.[part]) || [])]) if (n === i) for (let j = 0; j < mh; j++) share.set(this.code.subarray((my + j) * this.codeW + mx, (my + j) * this.codeW + mx + mw), (y + j) * w + x);
      const [t, x] = canvas(w, h, { willReadFrequently: true }); x.drawImage(this.sheets[s], sx, sy, w, h, 0, 0, w, h); const im = x.getImageData(0, 0, w, h), a = im.data, v = [0, 0, 0];
      for (let j = 0, q = 0; j < share.length; j++, q += 4) if (share[j] && a[q + 3]) { undo(a[q], a[q + 1], a[q + 2], v); const e = share[j] * 3; finish(v[0] * k[e], v[1] * k[e + 1], v[2] * k[e + 2], v); a[q] = v[0]; a[q + 1] = v[1]; a[q + 2] = v[2]; }
      t.width = 0; g.putImageData(im, at, 0); at += w; return [id, at - w, 0, w, h, ...rest];
    });
    const r = { ...p, cut, bytes: W * H * 4 }; this.sheets[id] = fixed(out); this.painted.set(id, r); return r;
  }
  forget(used, room = 24e6) { let sum = 0; for (const p of this.painted.values()) sum += p.bytes; for (const [id, p] of this.painted) { if (sum <= room) return; if (used.has(id)) continue; this.sheets[id].close?.(); delete this.sheets[id]; this.painted.delete(id); sum -= p.bytes; } }
  get all() { return [...Object.values(this.sheets), ...this.crowd, this.dark, this.steps]; }
  close() { for (const s of this.all) if (s.close) s.close(); else s.width = 0; }
  get open() { let n = this.code.length * 2; for (const b of this.all) n += b.width * b.height * 4; return n; }
}

// People arrive as light only: how much sun (13 steps), how much sky (8 steps), and which part of the body. Here they get four sets of clothes. Luggage comes last on the sheet and has four colours of its own.
function dress(P, pic, render) {
  const w = pic.width, h = pic.height, a = points(pic), finish = finisher(render), L = P.light, SUN = 13, SKY = 8, size = SUN * SKY, owner = new Uint8Array(w * h), v = [0, 0, 0], dark = (c) => linear(c).map((q) => q * 0.42), who = [...P.types.map((t) => t.id), 'bags'];
  P.frames.forEach(([x, y, fw, fh], i) => { let o = who.length - 1; while (o > 0 && i < (P.starts[o] ?? P.bags[0].first)) o--; for (let j = y; j < y + fh; j++) owner.fill(o, j * w + x, j * w + x + fw); });
  const code = new Uint16Array(w * h), full = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) { const q = i * 4; if (!a[q + 2]) continue; const g = Math.round(a[q + 1] / 8), al = g >> 3; code[i] = Math.round((a[q + 2] - 10) / 20) * size + Math.round(a[q] / 20) * SKY + (g & 7); full[i] = al === 3 ? 255 : al === 2 ? 190 : al ? 120 : 60; }
  return [0, 1, 2, 3].map((set) => {
    const table = who.map((id) => { const o = P.wear[id][set], parts = [linear(o.skin), linear(o.hair), linear(o.top), linear(o.legs), linear(o.bag), dark(o.bag), linear(o.hat), dark(o.hat), linear('#241c1a'), linear('#241e20'), linear('#d8b86a'), linear(o.extra)], t = new Uint32Array(parts.length * size); parts.forEach((c, r) => { for (let s = 0; s < SUN; s++) for (let k = 0; k < SKY; k++) { const l = c.map((q, i) => q * ((s / (SUN - 1)) * L.sun[i] + ((k * 1.2) / (SKY - 1)) * L.sky[i])); finish(l[0], l[1], l[2], v); t[r * size + s * SKY + k] = (v[0] | 0) | ((v[1] | 0) << 8) | ((v[2] | 0) << 16); } }); return t; });
    const [c, x] = sheet(w, h), im = new ImageData(w, h), to = new Uint32Array(im.data.buffer); for (let i = 0; i < to.length; i++) if (full[i]) to[i] = (table[owner[i]][code[i]] | (full[i] << 24)) >>> 0; x.putImageData(im, 0, 0); return fixed(c);
  });
}
