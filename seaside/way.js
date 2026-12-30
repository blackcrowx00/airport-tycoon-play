// A way to drive: corners [x, y, how round], one stop, and slower where it bends. Cars and tugs use it.
const clamp = (v) => Math.max(0, Math.min(1, v)), STEP = 0.12;
export function way(corners, stop, wait, fast, slow) {
  const pts = [], add = (x0, y0, x1, y1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / STEP)); for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, fast]); }; let at = corners[0];
  for (let i = 1; i < corners.length; i++) {
    const [x, y, r = 0] = corners[i], next = corners[i + 1]; if (!next || !r) { add(at[0], at[1], x, y); at = [x, y]; continue; }
    const a = Math.hypot(x - at[0], y - at[1]) || 1, b = Math.hypot(next[0] - x, next[1] - y) || 1, u = [(x - at[0]) / a, (y - at[1]) / a], v = [(next[0] - x) / b, (next[1] - y) / b], turn = u[0] * v[1] - u[1] * v[0], angle = Math.atan2(turn, u[0] * v[0] + u[1] * v[1]), d = r * Math.tan(Math.abs(angle) / 2), s = [x - u[0] * d, y - u[1] * d], side = Math.sign(turn), c = [s[0] - u[1] * r * side, s[1] + u[0] * r * side], a0 = Math.atan2(s[1] - c[1], s[0] - c[0]), n = Math.max(1, Math.round(r * Math.abs(angle) / STEP));
    add(at[0], at[1], ...s); for (let k = 0; k < n; k++) pts.push([c[0] + Math.cos(a0 + angle * k / n) * r, c[1] + Math.sin(a0 + angle * k / n) * r, slow]); at = [x + v[0] * d, y + v[1] * d];
  } pts.push([...at, fast]);
  let halt = 0; if (stop) pts.forEach((p, i) => { if (Math.hypot(p[0] - stop[0], p[1] - stop[1]) < Math.hypot(pts[halt][0] - stop[0], pts[halt][1] - stop[1])) halt = i; }); // how fast it can be at each point: it brakes and speeds up gently
  const v = pts.map((p) => p[2]), last = pts.length - 1, ends = stop ? [halt] : []; for (const i of ends) v[i] = 0.2; for (let i = last - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 5 * STEP)); for (let i = 1; i <= last; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 4 * STEP));
  const time = [0]; for (let i = 1; i <= last; i++) time.push(time[i - 1] + 2 * STEP / (v[i] + v[i - 1]) + (i === halt + 1 && stop ? wait : 0));
  return { time, total: time[last], there: time[halt], halt, last, spot(k) { const i = Math.max(0, Math.min(last - 1, Math.floor(k))), f = k - i, a = pts[i], b = pts[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }, along(t) { if (t <= 0) return 0; let a = 0, b = last; while (b - a > 1) { const m = (a + b) >> 1; if (time[m] <= t) a = m; else b = m; } const gap = time[b] - time[a], w = a === halt && stop ? wait : 0; return a + clamp((t - time[a] - w) / (gap - w)); } };
}
