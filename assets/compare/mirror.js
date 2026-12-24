/* Compare · the rear-view mirror: wide, softly squared, a little narrower at the bottom. In the cabin it is where the drive ends,
   on the home page it stands behind the car. Metres, as in the car; the glass faces +z. */
import { span, build } from './geo.js';

export const MIRROR_W = 0.324, MIRROR_H = 0.108;

/* n = points round the outline → { shell: housing and polished rim, edge: the bevel that catches the light, face: the glass, uv 0…1 } */
export function mirrorParts(n) {
  const oval = (k, z, inset = 0) => span(0, n - 1, n - 1).map((i) => { const a = i / n * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), y = Math.sign(q) * Math.pow(Math.abs(q), .40) * (MIRROR_H / 2 - inset) * k, x = Math.sign(c) * Math.pow(Math.abs(c), .34) * (MIRROR_W / 2 - inset) * k * (1 + .035 * (y / (MIRROR_H / 2))); return [x, y + .0035 * (1 - (x / (MIRROR_W / 2)) ** 2) * (q > 0 ? 1 : -.6), z]; });
  const ring = (j, i) => j * n + (i % n), rings = [oval(1, -.0016, .0030), oval(1, .0004, .0012), oval(1, .0002, 0), oval(1.004, -.0040), oval(1.006, -.0110), oval(.985, -.0220), oval(.90, -.0320), oval(.70, -.0385), oval(.36, -.0415), oval(.02, -.0420)], idx = [];
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) idx.push(ring(j, i), ring(j + 1, i), ring(j, i + 1), ring(j, i + 1), ring(j + 1, i), ring(j + 1, i + 1));
  const A = oval(1, -.0010, .0030), B = oval(1, .0012, .0052), ep = [], eu = [], ei = []; for (let i = 0; i < n; i++) { ep.push(...A[i], ...B[i]); eu.push(i / n, 0, i / n, 1); const a = i * 2, b = ((i + 1) % n) * 2; ei.push(a, b, a + 1, b, b + 1, a + 1); }
  const fp = [0, 0, .0010], fu = [.5, .5], fi = []; for (const [x, y, z] of oval(1, .0010, .0050)) { fp.push(x, y, z); fu.push(x / (MIRROR_W - .010) + .5, y / (MIRROR_H - .010) + .5); } for (let i = 0; i < n; i++) fi.push(0, i + 1, (i + 1) % n + 1);
  return { shell: build(rings.flat(2), null, null, idx), edge: build(ep, null, eu, ei), face: build(fp, null, fu, fi) };
}
