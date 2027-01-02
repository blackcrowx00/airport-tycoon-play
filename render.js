// Draws the game. Reads it, never changes it. The pictures are made by tools/art: place.js says what stands where, stage.js puts it together, marks.js draws what lies on top.
import { angle, setAngle, setChosen, turnTo, upright, wanted } from './view.js';
import { N } from './numbers.js';
import { linesOf, layout, keyOf, ends, lounges, KINDS, HX, X, Y, DEEP, LANES, FASTROW, COUNTERS, CHUTE } from './world.js';
import { extrasOf } from './extras.js';
import { WALK, LINE, SIT, SERVED, ABOARD, GONE, timeLeft, helped } from './sim.js';
import { traffic, passing, signs } from './parking-view.js';
import { outsideOn } from './parking.js';
import { openArt } from './paint.js';
import { Stage } from './stage.js';
import { place, piece, airline, looks, off, later, hallOf, staffed, frontOf, grounds } from './place.js';
import * as life from './life.js';
import { planeAt, stands } from './planes.js';
export { planeAt };
import { marks, moods, redo } from './marks.js';
export { thumb, signAt, COLOR, GOOD, BAD } from './marks.js';

// ---------- the pictures: one angle is open at a time ----------
let stage = null, opening = null, since = 0, key = ''; /* what lies on the stage now */ const again = {}, ask = new URLSearchParams(globalThis.location?.search).get('camera'), now = () => performance.now(), other = { corner: 'upright', upright: 'corner' }; if (ask) setAngle(ask); // ?camera=corner or upright: one angle for every screen, for trying things out
// Opens an angle's pictures. The old angle stays on the screen until the new one is ready, and simply stays when it can't be had. Says whether it worked.
function open(name) {
  if (opening) return opening.name === name ? opening.job : opening.job.then(() => open(name)); if (stage?.name === name) return Promise.resolve(true); since = now();
  const job = openArt(name).then((art) => { const old = stage; stage = new Stage(art); stage.name = name; key = ''; turnTo(name); old?.close(); return true; }, (e) => { console.warn(e.message); again[name] = now() + (stage ? 30000 : 2500); return false; }).then((ok) => { opening = null; return ok; }); opening = { name, job }; return job;
}
export const settle = (v, W, H, r, down = 0) => !stage || stage.settle(v.camX, v.camY + down * stage.art.view.up, v.zoom * r, W * r, H * r), renew = () => { if (stage) stage.k = 0; }; // is everything there to show this view with r points for each of the page's? And: start again at the best size
// The game is in front again. Did the device throw pictures away in the meantime? Then they are made again: all of them, or only what was put together from the art. Says whether it had to.
export function remake() { const gone = !opening && stage?.lost(); if (!gone) return false; if (gone === 'art') { stage.close(); stage = null; key = ''; } else stage.clear(); redo(); return true; }
export const loading = () => !!opening; // pictures on their way: keep drawing until they are there
export const unsettled = () => !!opening || (!!stage && !stage.steady); // draw on, even if nothing moves: the picture is not finished
const missing = (name) => now() < (again[name] || 0);
export async function setCamera(name) { // what an upright phone shows. False: those pictures can't be had right now, so nothing changed
  const was = wanted(), look = ask || name; setChosen(name); if (!upright || wanted() === was) return true; delete again[look]; const ok = await open(wanted()); if (!ok) setChosen(was); return ok;
}
// For whoever draws a frame, up here or on the baggage level: the open pictures, or null while there are none (and then it says so on the canvas). `lay` puts pieces on the stage when what they show has changed. `last` comes at the end of a frame.
export function ready(ctx, W, H, dpr) { const look = missing(wanted()) && stage?.name !== wanted() ? other[wanted()] : wanted(); if (stage?.name !== look && !opening && !missing(look)) open(look); if (!stage) wait(ctx, W, H, dpr); return stage; }
export const lay = (name, list, floors) => { if (name !== key) { key = name; stage.set(list(), floors); } }, last = (ctx, W, H, dpr) => { if (opening && now() - since > 500) turning(ctx, W, H, dpr); };
function turning(g, W, H, dpr) { const text = 'Turning the camera'; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.font = '15px OpenDyslexic, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(text).width + 28; g.fillStyle = '#22304a'; g.beginPath(); g.roundRect((W - w) / 2, H * 0.4 - 18, w, 36, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(text, W / 2, H * 0.4); }
function wait(g, W, H, dpr) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#5f8f1c'; g.fillRect(0, 0, W, H); if (now() - since < 600 && !missing('corner')) return; g.font = '16px OpenDyslexic, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(missing('corner') ? 'The pictures did not load. Trying again.' : 'Opening the airport', W / 2, H * 0.4); }
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k);
// ---------- people ----------
const oddBags = new Set(), handed = (p) => clamp((1 - p.timer / (N[p.line]?.time || 1) - 0.25) / 0.75); // how far a bag has got from the hand to the belt
const EIGHTH = Math.PI / 4, facing = (hx, hy) => ((Math.round(Math.atan2(hx, hy) / EIGHTH) % 8) + 8) % 8, TRAVELLERS = 10, HAND = ['case', 'pack', 'tote', 'case', 'duffel', '', 'pack', 'case'], LIGHT = ['tote', '', 'pack', ''], walked = new WeakMap();
const isLate = (d, p) => { const left = timeLeft(d, p); return left < 9 && left > -1 && p.st === WALK && p.moving; }; // out of time and not in a line: they run
// What someone carries. A large bag for the counter if the game gave them one, otherwise something they take on board.
function luggage(p, kid) { if (p.bag) return p.odd ? 'board' : 'big'; const i = p.look >> 6; return kid ? ['pack-small', '', 'pack-small'][i % 3] : p.big ? LIGHT[i % 4] : HAND[i % 8]; }
const guest = (p) => p.st === SERVED && !p.moving && !!p.line?.startsWith('lounge'); // in a chair in a lounge: the bags stand somewhere else
export function traveller(d, p, k) {
  const x = p.px + (p.x - p.px) * k, y = p.py + (p.y - p.py) * k; let q = walked.get(p); if (!q) walked.set(p, (q = { x, y, far: (p.look || 0) % 97 * 0.13 })); const m = Math.hypot(x - q.x, y - q.y); if (m < 1.5) q.far += m * 1.5; q.x = x; q.y = y;
  const kind = p.look % TRAVELLERS, kid = kind > 7, sit = p.st === SIT || guest(p), late = isLate(d, p), scan = p.st === SERVED && (p.line === 'main' || p.line === 'fast'); let bag = scan || (p.st === SERVED && p.bag && (p.line === 'desk' || p.line === 'drop') && handed(p) > 0) ? '' : luggage(p, kid); if (sit) bag = ''; else if (!p.moving && (bag === 'case' || bag === 'big')) bag += '-still';
  return { x, y, type: kind, set: (p.look >> 3) % 4, pose: sit ? 'sit' : late ? 'run' : p.moving ? 'walk' : 'stand', dir: sit ? 0 : facing(p.hx, p.hy), walked: q.far, bag, bagSet: (p.look >> 9) % 4 };
}
// Someone outside. They look as they will in the hall.
function outsider(o, p, x, y) {
  const q0 = o.who?.[p.id] || p, look = q0.look; let q = walked.get(p); if (!q) walked.set(p, (q = { x, y, far: look % 97 * 0.13 })); const m = Math.hypot(x - q.x, y - q.y); if (m < 1.5) q.far += m * 1.5; q.x = x; q.y = y; const kind = look % TRAVELLERS, kid = kind > 7; let bag = luggage(q0, kid); if (!p.moving && (bag === 'case' || bag === 'big')) bag += '-still';
  return { x, y, type: kind, set: (look >> 3) % 4, pose: p.moving ? 'walk' : 'stand', dir: facing(p.hx, p.hy), walked: q.far, bag, bagSet: (look >> 9) % 4 };
}
export function counters(S, d, pal, kinds, jobs, people, things, t, calm) {
  const h = hallOf(S); if (!h) return; // a clerk at each open counter, the bag on its little belt while someone is helped, and the bags on their way to the hatch
  const on = !h.shut, bag = (look, up) => 'belt-bag:' + (up ? 'board-up' : oddBags.has(look) ? 'board' : ['case', 'case', 'duffel', 'box'][(look >> 3) % 4]) + '~' + pal.cases[(look >> 9) % 4], k = people.k;
  for (const [key, at] of [['desk', 0.33], ['drop', 0.17]]) for (let i = 0; i < staffed(h, key); i++) { const x = COUNTERS[key].x[i], p = d.rt[key]?.busy[i]; people.push({ x: x + at, y: 0.57, type: kinds[(i + (key === 'drop')) % 2 ? 'staff-m' : 'staff-f'], set: jobs.gate, pose: p || (calm ? 0 : Math.sin(t * 0.7 + x * 2.1) > 0.7) ? 'work' : 'stand', dir: 0 }); if (!p) continue; const q = handed(p); things.push({ id: 'counter-lamp', x, y: 0 }); if (p.bag && q > 0) { if (p.odd) oddBags.add(p.look); things.push({ id: bag(p.look, p.odd), x: x + (key === 'desk' ? 0.42 : 0.27), y: 0.5 * (1 - clamp((q - 0.6) / 0.4)) }); } }
  for (let i = 0; i < staffed(h, 'kiosk'); i++) if (d.rt.kiosk?.busy[i]) things.push({ id: 'machine-lit', x: COUNTERS.kiosk.x[i], y: 7 });
  if (on) { const go = calm ? 0 : (t * N.belt) % 0.8; for (let i = 0; i < 11; i++) { const left = -8.7 + i * 0.8 + go, right = -0.3 - i * 0.8 - go; if (left < -4.05) things.push({ id: 'belt-slat', x: left, y: 0 }); if (right > -2.95) things.push({ id: 'belt-slat', x: right, y: 0 }); } }
  if (helped(S) && on) { people.push({ x: -5.4, y: 4.6, type: kinds['staff-f'], set: jobs.gate, pose: calm || Math.sin(t * 0.6) < 0.4 ? 'stand' : 'work', dir: 1 }); things.push({ id: 'helper-sign', x: -5.55, y: 4.0, shade: true }); } // with nine counters open, someone gets people ready
  for (const b of d.belt) { const way = b.x < CHUTE ? 1 : -1, x = b.x + way * N.belt * (d.t - (1 - k) * N.tick - b.t); if (Math.abs(x - b.x) < Math.abs(CHUTE - b.x) - 0.58) things.push({ id: bag(b.look), x: x - 0.4, y: 0 }); }
}
function staff(S, d, gates, pal, kinds, jobs, people, things, t, calm) {
  const lanes = [...LANES.slice(0, S.lanes).map((y, i) => [y, d.rt.main?.busy[i], N.security]), ...(S.fast ? [[FASTROW, d.rt.fast?.busy[0], N.fastTime]] : [])], beat = calm ? 0 : t; // at each open lane: a guard, and a tray that goes through while someone is checked
  for (const [y, p, time] of lanes) { people.push({ x: 6.62, y: y + 0.13, type: kinds[y % 2 ? 'staff-m' : 'staff-f'], set: jobs.guard, pose: p ? 'work' : 'stand', dir: 6 }); if (!p) continue; const q = 1 - clamp(p.timer / (time * (S.scanner ? N.scanner : 1))), x = q * 1.12; if (x < 0.22 || x > 0.8) things.push({ id: 'tray:' + ['bag', 'coat', 'shoes'][p.look % 3], x: 5 + x, y }); if (q > 0.2 && q < 0.75 && (calm || Math.sin(beat * 9) > -0.3)) things.push({ id: 'scan-light', x: 5, y }); }
  gates.forEach((p, i) => { const f = d.flights.find((q) => q.g === p.x && (d.air ? q.off === null : d.t < q.dep)); if (off(S, p) || !f) return; const left = f.dep - N.boardClose - d.t; people.push({ x: p.x + 1, y: -DEEP + 0.16, type: kinds[i % 2 ? 'staff-m' : 'staff-f'], set: jobs.gate, pose: left < N.boardOpen && left > 0 ? 'work' : 'stand', dir: left < N.boardOpen ? 1 : 0 }); });
  counters(S, d, pal, kinds, jobs, people, things, t, calm);
  for (const p of S.pieces) { if ((p.k !== 'cafe' && p.k !== 'shop') || p.shut || d.rt[keyOf(p)]?.shut) continue; const busy = d.rt[keyOf(p)]?.busy || [], at = p.k === 'cafe' ? [1.0, 2.35] : [1.55], size = KINDS[p.k].size; at.forEach((a, i) => people.push({ x: p.x + (p.flip ? size - a : a), y: S.w + 1.42, type: kinds[(p.x + i) % 2 ? 'staff-m' : 'staff-f'], set: p.k === 'cafe' ? jobs.cafe : jobs.clerk, pose: busy[i] || (calm ? 0 : Math.sin(t * 0.8 + p.x + i * 2) > 0.4) ? 'work' : 'stand', dir: 4 })); }
  for (const p of lounges(S)) { const west = X(ends(S, p)[0]) === p.x, busy = d.rt[keyOf(p)]?.busy.some(Boolean); people.push({ x: west ? p.x + 0.3 : p.x + KINDS.lounge.size - 0.3, y: S.w + 0.3, type: kinds[p.x % 2 ? 'staff-m' : 'staff-f'], set: jobs.clerk, pose: !calm && busy && Math.sin(t * 0.5 + p.x) > 0.5 ? 'work' : 'stand', dir: 4 }); } // the host of a lounge, beside its way in
  for (const c of d.cleaners) { const x = c.px + (c.x - c.px) * people.k, y = c.py + (c.y - c.py) * people.k; let q = walked.get(c); if (!q) walked.set(c, (q = { x, y, far: 0 })); q.far += Math.hypot(x - q.x, y - q.y) * 1.5; q.x = x; q.y = y; const mop = c.on && !c.moving; people.push({ x, y, type: kinds.cleaner, set: c.n % 4, pose: mop ? 'mop' : c.moving ? 'walk' : 'stand', step: mop ? (calm ? 1 : Math.floor(t * 5) & 3) : 0, dir: mop ? 1 : facing(c.hx || 0, c.hy || 1), walked: q.far, bag: '' }); if (mop && y < S.w) things.push({ id: 'mop-cart', x: x - 1.1, y: y - 0.75 }, { id: 'wet-sign', x: x + 0.05, y: y - 0.1 }); }
}
// ---------- outside, the same for both floors ----------
export const planesOf = (S, d, gates) => { const isFar = (gx) => gates.findIndex((p) => p.x === gx) % 2 === 1, fly = []; gates.forEach((p, i) => { if (off(S, p)) return; const a = planeAt(d, p.x, isFar); if (a) fly.push([p, a, i]); }); return fly; }; // [gate, where its plane is, number]
// Planes, tugs and cars. `s.life` is a clock of its own that stands still while the game is paused. The tugs go by the day's clock, because they work around its flights. `bridges`: false when the floor they hang on is lifted off.
export function outside(S, d, s, gates, fly, bridges) {
  const { view: { palette: pal } } = stage.art, t = s.t, end = HX + S.L, last = end + (S.pend.long || 0), off0 = frontOf(S), clock = s.life ?? t;
  // Planes: in, waiting, pushed back, turned, away along the taxi lane. Those on their way go behind the ones at their gates.
  const { away, list } = stands(S, d, gates, fly, pal, { t, calm: s.calm, bridges, loader: stage.kinds.loader }); for (const [, a, i] of fly) if (a.gone > 0.4 && a.gone < 2.4) stage.art.get(airline(pal, i, S).id([30, 60, 90][Math.min(2, ((a.gone - 0.4) / 0.6) | 0)])); // the turned pictures are painted just before they are needed, one at a time
  const busy = !!d && d.next < d.people?.length, carts = life.tugs(d, d && d.t - (1 - s.alpha) * N.tick, gates.map((p, i) => ({ x: p.x, far: i % 2 === 1 })), s.calm), at = (i) => carts.filter((m) => m.at === i);
  const road = outsideOn(S) || d?.out ? traffic(S, d?.out, off0, { ...s, up: 1.02 * stage.art.view.up }, pal, (p, x, y) => outsider(d.out, p, x, y)) : { things: [...passing(clock, off0, busy, pal, s.calm), ...traffic(S, null, off0, s, pal).things], people: [] };
  return { fly, last, things: road.things, people: road.people, movers: [...away, ...at(-1).sort((a, b) => a.x + a.y - b.x - b.y), ...gates.flatMap((p, i) => [...at(i), ...list[i]]), ...at(gates.length)] }; // a tug beside a plane is behind it, and in front of the one before
}
// ---------- one frame. See main.js, which fills in `s`. ----------
let plan = null, planKey = ''; // where the seats and closed corners are only changes when something is built or drawn
export function draw(ctx, v, s, W, H, dpr) {
  const { S, d } = s, t = s.t, lines = linesOf(S), gates = S.pieces.filter((p) => p.k === 'gate'); if (!ready(ctx, W, H, dpr)) return; const fly = planesOf(S, d, gates);
  const { view: { palette: pal }, people: { jobs } } = stage.art, doors = new Set(), states = {};
  for (const [p, a] of fly) if (a.f && d) { const left = a.f.dep - N.boardClose - d.t; if (left < N.boardOpen && left > 0) doors.add(p); }
  for (const p of S.pieces) { const l = looks[p.k], r = d ? d.rt[keyOf(p)] : { dirt: p.dirt || 0 }; if (p.k === 'gate') states[keyOf(p)] = { door: doors.has(p) }; else if (l) states[keyOf(p)] = { more: r?.shut || p.shut ? l[1] : p.k === 'bath' ? (r?.dirt > 0.45 ? l[0] : '') : r?.busy?.some(Boolean) ? l[0] : '' }; }
  for (const q of extrasOf(S, d)) states[q.key] = { cart: q.state };
  const shape = [S.L, S.w, S.main, S.fast, S.fastRope, ...S.pieces.map((p) => `${p.k}${p.x}_${p.y}${p.flip}${p.rope}`)].join('|'); if (shape !== planKey) { planKey = shape; plan = layout(S, lines); }
  const plans = [shape, S.lanes, S.scanner, S.day, S.pend.long, S.pend.wide, S.pend.tickets, JSON.stringify(S.ups || ''), S.pieces.map((p) => `${p.shut}${p.from}`), s.lineKey, !!d, !!s.out, Object.values(states).map((q) => q.more || q.door || q.cart || '')].join('|'); lay(plans, () => place(S, plan, pal, { lineKey: s.lineKey, live: s.lineKey === 'shuttle', day: !!d, low: s.out, slant: stage.name === 'corner', states }));
  const people = [], things = s.litter.filter(([, a]) => a > 0.12).map(([q, a]) => ({ id: 'litter:' + 'abcd'[q % 4], x: X(q), y: Y(q), still: true, alpha: Math.min(1, 0.45 + a) })), felt = []; people.k = s.alpha;
  if (d) {
    for (let i = d.first || 0; i < d.next; i++) { const p = d.people[i]; if (p.st === GONE || p.st === ABOARD || (p.st === SERVED && p.line?.startsWith('bath'))) continue; const q = traveller(d, p, s.alpha); people.push(q); if (p.sayT > 4.4 || q.pose === 'run') felt.push([p, q]); }
    staff(S, d, gates, pal, stage.kinds, jobs, people, things, t, s.calm);
  }
  const puffs = []; for (const p of S.pieces) { const m = states[keyOf(p)]?.more, bad = p.k === 'bath' && m; if (m !== 'cafe-busy' && m !== 'lounge-busy' && !bad) continue; if (m === 'lounge-busy') { for (let i = 0; i < 5; i++) { const q = ((s.calm ? 0 : t * 0.55) + i * 0.382) % 1; puffs.push([p.x + 3.56 + Math.sin(t * 1.3 + i * 2) * 0.05, S.w + 1.76, 1.45 + q * 0.95, 2.6 + q * 4.2, '250,250,246', 0.62 * (1 - q)]); } continue; } for (let i = 0; i < (bad ? 7 : 5); i++) { const q = ((s.calm ? 0 : t * (bad ? 0.3 : 0.55)) + i * 0.382) % 1, a = bad ? 0.7 + ((i * 1.7) % 2.8) : 1.82 + (i % 2) * 0.55; puffs.push([p.x + (p.flip ? 4 - a : a) + Math.sin(t * 1.3 + i * 2) * 0.05, S.w + (bad ? 1.1 : 0.92), (bad ? 1.0 : 1.45) + q * (bad ? 1.2 : 0.95), 2.6 + q * (bad ? 6 : 4.2), bad ? '118,122,30' : '250,250,246', 0.62 * (1 - q)]); } } // steam over a busy coffee machine and a lounge's pot, and a smell you can see over a dirty bathroom
  const paint = []; if (s.spots) for (const p of s.spots) { const { size, side } = KINDS[p.k], y0 = side === 'run' ? -0.5 : side === 'wall' ? S.w - 0.35 : p.y, y1 = side === 'run' ? 0.15 : side === 'wall' ? S.w : p.y + KINDS[p.k].deep; paint.push(['rgba(255,216,79,.72)', [[p.x, y0], [p.x + size, y0], [p.x + size, y1], [p.x, y1]], '#7a4a00']); }
  if (s.box) { const [x0, y0, x1, y1] = s.box; paint.push(['rgba(255,240,170,.18)', [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], '#e4572e']); }
  let ghost = null; if (s.ghost) { ghost = { list: [], no: !!s.ghost.no }; piece(S, s.ghost, gates.length, pal, { put: (id, x, y) => ghost.list.push({ id, x, y }) }); if (s.ghost.k === 'gate') for (let y = -DEEP; y < 0; y++) for (let x = 0; x < 5; x++) ghost.list.unshift({ id: 'carpet~' + pal.rugs[gates.length % 12], x: s.ghost.x + x, y }); }
  const out = outside(S, d, s, gates, fly, true); things.push(...out.things); people.push(...out.people);
  stage.frame(ctx, v.camX, v.camY, v.zoom * dpr, W * dpr, H * dpr, { movers: out.movers, people, things, paint, ghost, puffs });
  if (S.ups?.parking || S.ups?.shuttle) signs(ctx, v, S, d?.out, frontOf(S), s, W, H, dpr);
  ctx.imageSmoothingEnabled = true; moods(ctx, v, felt, dpr, W, H); marks(ctx, v, { ...s, lines }, W, H, dpr, fly, (i) => pal.gates[i % 12]); last(ctx, W, H, dpr);
}
globalThis.scene = { get stage() { return stage; }, get ready() { return stage?.name === angle && !opening; }, get angle() { return angle; } }; // for the checks
void later; void HX; void LINE;
