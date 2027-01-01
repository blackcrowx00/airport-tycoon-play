// Reads the packed index of the pictures (web/art/corner.js, web/art/upright.js), as tools/art/ship.cjs writes it: rows of numbers, two letters for each.
export function unpack(D) {
  const { letters, ...all } = D, B = letters.length, at = new Map([...letters].map((c, i) => [c, i])), names = Object.keys(D.sheets), rows = (s, wide, fix) => { const out = []; for (let i = 0; i < s.length; i += wide * 2) { const r = []; for (let k = 0; k < wide * 2; k += 2) r.push(at.get(s[i + k]) * B + at.get(s[i + k + 1]) - 1000); fix?.(r); out.push(r); } return out; };
  const cut = (r) => { r[0] = names[r[0]]; r[7] /= 10; }, shade = (r) => { r[0] /= 10; r[1] = names[r[1]]; }, each = (o, fn) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fn(v)]));
  return { ...all, people: { ...D.people, frames: rows(D.people.frames, 6), shadows: rows(D.people.shadows, 6) }, pics: each(D.pics, (p) => ({ ...p, cut: rows(p.cut, 8, cut), shade: rows(p.shade, 8, shade), ...(p.paint !== undefined && { paint: rows(p.paint, 7) }), ...(p.vars && { vars: each(p.vars, (l) => rows(l, 7)) }) })) };
}
