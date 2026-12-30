// What this phone prefers: the camera and the sound. Kept apart from the games, so no save is touched. Where nothing can be saved, it lasts until the page closes.
// To connect it: call startSettings(data.sound) once, before the first drawing, and showSettings($('ask')) from a button. The day waits while #ask is open.
import { setCamera } from './render.js';
import { setSound, play } from './sound.js';
const KEY = 'airport-seaside-settings-1', FILES = globalThis.GAME_FILES || {}, ANGLES = [['corner', 'Corner'], ['upright', 'Upright']];
const now = { camera: 'corner', sound: true }; let kept = true;
export const settings = () => ({ ...now });
export function readSettings(text, sound = true) { // broken or missing settings are no problem. sound: what an older version had stored with the games
  let o = null; try { o = JSON.parse(text); } catch { /* start fresh */ } o = o && typeof o === 'object' ? o : {}; return { camera: o.camera === 'upright' ? 'upright' : 'corner', sound: typeof o.sound === 'boolean' ? o.sound : sound !== false };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(now)); kept = true; } catch { kept = false; } }
export function startSettings(sound) { let text = null; try { text = localStorage.getItem(KEY); } catch { kept = false; } Object.assign(now, readSettings(text, sound)); setSound(now.sound); setCamera(now.camera); }

// When the small picture is missing: the hall as a plain drawing, lying the way that angle shows it.
function plain(name) {
  const [a, b, c, d] = name === 'corner' ? [36, 18, -36, 18] : [12, 36, -48, 9], z = 4.1, at = (x, y) => [50 + (x * a + y * c) * z / 14, 50 + (x * b + y * d) * z / 14].map((v) => v.toFixed(1)).join(), box = (x0, y0, x1, y1, fill) => `<polygon points="${at(x0, y0)} ${at(x1, y0)} ${at(x1, y1)} ${at(x0, y1)}" fill="${fill}"/>`;
  const s = document.createElement('span'); s.className = 'plain'; s.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${box(-4, -1.6, 4, 1.6, '#8797b3')}${box(-4, -1.6, -2.4, 1.6, '#5f7396')}${[-1.9, 0.1, 2.1].map((x) => box(x, -1.4, x + 1.6, -0.2, '#fffdf8')).join('')}</svg>`; return s;
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
export function showSettings(host, done = () => {}) {
  const card = el('div', 'card'), pair = el('div', 'pick'), say = el('p', 'load'), sound = el('button', '', ''), close = el('button', 'main', 'Done'), row = el('div', 'row'), title = el('h2', '', 'Settings'); let busy = false;
  card.id = 'settings'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-labelledby', 'setname'); title.id = 'setname'; pair.setAttribute('role', 'group'); pair.setAttribute('aria-label', 'Camera when your phone is upright'); say.setAttribute('role', 'status'); say.hidden = true; const side = el('p', 'sideways', 'Held sideways, the game always uses Corner.'), tell = (text) => { say.textContent = text; say.hidden = !text; };
  const buttons = ANGLES.map(([name, word]) => { const b = el('button', '', ''), im = el('img'); b.id = `cam-${name}`; im.alt = ''; im.onerror = () => im.replaceWith(plain(name)); im.src = FILES[`art/${name}.webp`] || `art/${name}.webp`; b.append(im, el('span')); b.onclick = () => choose(name); pair.append(b); return [name, word, b]; });
  const show = (wait = '') => { for (const [name, word, b] of buttons) { const on = now.camera === name; b.setAttribute('aria-pressed', on); b.lastChild.textContent = wait === name ? 'Opening' : `${on ? '\u2713 ' : ''}${word}`; } sound.textContent = `Sound ${now.sound ? 'on' : 'off'}`; sound.setAttribute('aria-pressed', now.sound); };
  const store = () => { save(); if (!kept) tell("This browser won't save. Your choice lasts until you close the page."); };
  async function choose(name) {
    if (busy || name === now.camera) return; busy = true; tell(''); show(name); const ok = await setCamera(name); busy = false; if (ok) { now.camera = name; store(); play.tile(3); } else tell(`Those pictures aren't on this phone yet. Go online, then try again. Until then it stays on ${ANGLES.find(([n]) => n === now.camera)[1]}.`); show();
  }
  sound.id = 'setsound'; sound.onclick = () => { now.sound = !now.sound; setSound(now.sound); store(); show(); play.tile(3); }; close.id = 'setdone'; close.onclick = () => { host.hidden = true; done(); };
  row.append(sound, close); card.append(title, el('p', '', 'Camera when your phone is upright'), pair, side, say, row); show(); host.replaceChildren(card); host.hidden = false;
}
