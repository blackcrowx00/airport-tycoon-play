// The last step of every picture: from light to the colour on the screen, and back. The same sums as in tools/art, so what is painted on the phone looks like the rest.
export const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const N = 2048, TOP = 4; // light from 0 to TOP
const curve = (q, l) => { let v = l * q.exposure; if (v > q.knee) v = q.knee + (1 - q.knee) * (1 - Math.exp(-(v - q.knee) / (1 - q.knee))); return v ** (1 / 2.2); };
const ends = (q, i, v) => (q.lift * q.shadow[i] + (v + (v * v * (3 - 2 * v) - v) * q.contrast) * (q.top - q.lift) * q.tone[i]) * 255;
export function finisher(q) {
  const up = new Float32Array(N + 1), out = [0, 1, 2].map((i) => Float32Array.from({ length: N + 1 }, (_, j) => Math.min(255, ends(q, i, j / N)))), s = q.saturation; for (let j = 0; j <= N; j++) up[j] = curve(q, (j / N) ** 2 * TOP);
  const read = (l) => { const f = Math.sqrt(Math.min(TOP, Math.max(0, l)) / TOP) * N, j = Math.min(N - 1, f | 0); return up[j] + (up[j + 1] - up[j]) * (f - j); }, clip = (v) => (v < 0 ? 0 : v > 1 ? N : (v * N + 0.5) | 0);
  return (r, g, b, to) => { r = read(r); g = read(g); b = read(b); const l = r * 0.3 + g * 0.59 + b * 0.11; to[0] = out[0][clip(l + (r - l) * s)]; to[1] = out[1][clip(l + (g - l) * s)]; to[2] = out[2][clip(l + (b - l) * s)]; };
}
export function undoer(q) {
  const back = [0, 1, 2].map((i) => { const t = new Float32Array(256); let j = 0; for (let v = 0; v < 256; v++) { while (j < N && ends(q, i, j / N) < v) j++; t[v] = j / N; } return t; }), down = new Float32Array(N + 1), s = 1 / q.saturation; let j = 0; for (let v = 0; v <= N; v++) { while (j < N * 4 && curve(q, (j / N / 4) ** 2 * TOP) < v / N) j++; down[v] = (j / N / 4) ** 2 * TOP; }
  const read = (v) => down[v < 0 ? 0 : v > 1 ? N : (v * N + 0.5) | 0];
  return (r, g, b, to) => { r = back[0][r]; g = back[1][g]; b = back[2][b]; const l = r * 0.3 + g * 0.59 + b * 0.11; to[0] = read(l + (r - l) * s); to[1] = read(l + (g - l) * s); to[2] = read(l + (b - l) * s); };
}
