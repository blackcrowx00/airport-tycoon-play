// How sharp and how often the picture is drawn, for the device it runs on. Only for the eye: the rules keep their own steps.
// The art is stored at one size. Where it can, the canvas gets just as many points as the art has in this view, so the picture is copied once, point for point, and the browser enlarges it for the screen.
export const LEVELS = [ // from the best to what a slow device gets
  { once: 3.7e6, twice: 2.6e6, least: 0.7, gap: 0 }, // once: the most points on the canvas when the picture is copied straight onto it. twice: when it has to be enlarged on the way. least: how much of the screen's own sharpness a straight copy has to keep
  { once: 1.7e6, twice: 1.3e6, least: 0.4, gap: 0 },
  { once: 1.7e6, twice: 1.3e6, least: 0.4, gap: 0.028 }, // gap: seconds between two pictures at least, so every second one on a screen that shows 60: a steady 30
];
export const SLOW = { frame: 1 / 45, watch: 2, steady: [0.031, 0.036], share: 0.85, away: 0.25, settle: 1 }; // a level down when frames take longer than `frame` on average for `watch` seconds. Not when a `share` of them come at the even beat of a screen that only shows 30 (`steady`: a phone that saves power). A gap longer than `away` means the page was away. After a step, `settle` seconds don't count
export const SIZES = [4, 3, 2, 1, 0.875, 0.75, 0.625, 0.5, 0.375, 0.25], QUIET = 0.12; // SIZES: the sizes the picture can be made at, as a part of the art's own (stage.js). QUIET: seconds without zooming before the canvas gets other points
// Points on the canvas for each of the page's own. zoom: how large the picture is shown. area: of the page. device: what the screen has.
export function ratio(zoom, area, device, level = 0) {
  const L = LEVELS[level], own = Math.min(3, device), top = Math.min(own, Math.sqrt(L.twice / area)); let best = 0; for (const k of SIZES) { const r = k / zoom; if (r <= own + 1e-9 && r >= own * L.least && r * r * area <= L.once) { best = r; break; } } return best || Math.max(Math.min(1, own), top);
}
// Watches how long frames take, and goes down a level when the device can't keep up. It never goes up again by itself, so the picture never flickers between two levels.
export class Pace {
  constructor() { this.level = 0; this.start(); }
  start(wait = 0) { this.n = this.sum = this.even = 0; this.wait = wait; }
  // One frame that took dt seconds. busy: something is going on that is slow by itself, such as opening pictures. Says whether the level changed.
  saw(dt, busy = false) {
    if (busy || dt > SLOW.away || dt <= 0) { this.start(this.wait); return false; } if (this.wait > 0) { this.wait -= dt; return false; } this.n++; this.sum += dt; if (dt > SLOW.steady[0] && dt < SLOW.steady[1]) this.even++; if (this.sum < SLOW.watch) return false;
    const slow = this.sum / this.n > SLOW.frame && this.even < this.n * SLOW.share, down = slow && this.level < LEVELS.length - 1; this.start(down ? SLOW.settle : 0); if (down) this.level++; return down;
  }
}
// Gives one canvas the points that suit the zoom, and other ones only after the view has come to rest, when `settle(ratio)` says the picture for them is there.
export class Lens {
  constructor(cv, pace) { this.cv = cv; this.pace = pace; this.ratio = 1; this.quiet = 0; this.busy = false; this.W = this.H = 0; }
  want(zoom) { return ratio(zoom, Math.max(1, this.W * this.H), globalThis.devicePixelRatio || 1, this.pace.level); }
  size(W, H, zoom) { this.W = W; this.H = H; this.take(this.want(zoom)); } // the page has another size: at once
  take(r) { this.ratio = r; this.cv.width = Math.round(this.W * r); this.cv.height = Math.round(this.H * r); }
  drop() { this.cv.width = this.cv.height = 1; this.ratio = this.quiet = 0; this.busy = false; } // nobody sees this canvas now: it holds nothing and waits for nothing. `size` brings it back
  look(dt, moving, zoom, settle) { if (moving || !this.ratio) { this.quiet = 0; return; } const r = this.want(zoom); this.busy = true; this.quiet += dt; if (this.quiet < QUIET && Math.abs(r / this.ratio - 1) > 1e-4) return; if (!settle(r)) return; if (Math.abs(r / this.ratio - 1) > 1e-4) this.take(r); this.busy = false; }
}
