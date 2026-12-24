/* Compare · the few geometry tools the car is made with.
   A car body is one continuous skin. It is described by a net of control points (rings from the sill up to
   the roof, stations from the middle of the tail round to the middle of the nose) and evaluated as a cubic
   B-spline, so curvature never jumps and reflections run over it without a kink.
   Panels, windows, seals and linings are all cut from that same skin. */

import { THREE } from '../lab/kit.js';

const B = (t, o) => { const t2 = t * t, t3 = t2 * t; o[0] = (1 - 3 * t + 3 * t2 - t3) / 6; o[1] = (4 - 6 * t2 + 3 * t3) / 6; o[2] = (1 + 3 * t + 3 * t2 - 3 * t3) / 6; o[3] = t3 / 6; };
const D = (t, o) => { const t2 = t * t; o[0] = (-3 + 6 * t - 3 * t2) / 6; o[1] = (-12 * t + 9 * t2) / 6; o[2] = (3 + 6 * t - 9 * t2) / 6; o[3] = 3 * t2 / 6; };

export class Skin {
  /* net[k][i] = [x, y, z]; x = 0 at the first and last station; the last ring lies on x = 0 */
  constructor(net, { closeTop = true, flip: turned = false } = {}) {
    this.turned = turned;                                                        // the net is drawn the other way round: its outside is on the other side
    const K = this.K = net.length, N = this.N = net[0].length, W = N + 2, P = this.P = new Float64Array((K + 2) * W * 3); this.W = W;
    const put = (k, i, p) => { const o = ((k + 1) * W + i + 1) * 3; P[o] = p[0]; P[o + 1] = p[1]; P[o + 2] = p[2]; };
    const flip = (p) => [-p[0], p[1], p[2]], on = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
    const rows = [net[0].map((p, i) => on(p, net[1][i])), ...net, closeTop ? net[K - 2].map(flip) : net[K - 1].map((p, i) => on(p, net[K - 2][i]))];
    rows.forEach((r, k) => { r.forEach((p, i) => put(k - 1, i, p)); put(k - 1, -1, flip(r[1])); put(k - 1, N, flip(r[N - 2])); });
    this.bu = new Float64Array(4); this.bv = new Float64Array(4); this.du = new Float64Array(4); this.dv = new Float64Array(4);
  }
  /* o = { p: Vector3, n: Vector3 }; negative u is the other side of the car, and so is u beyond the middle of the nose */
  at(u, v, o = { p: new THREE.Vector3(), n: new THREE.Vector3() }, off = 0) {
    let s = u < 0 ? -1 : 1; u = Math.abs(u); if (u > this.N - 1) { s = -s; u = Math.max(0, 2 * (this.N - 1) - u); } v = Math.min(this.K - 1, Math.max(0, v));
    const iu = Math.min(this.N - 2, Math.floor(u)), iv = Math.min(this.K - 2, Math.floor(v)), { bu, bv, du, dv, P, W } = this;
    B(u - iu, bu); B(v - iv, bv); D(u - iu, du); D(v - iv, dv);
    let x = 0, y = 0, z = 0, ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const q = ((iv + j) * W + iu + i) * 3, w = bu[i] * bv[j], a = du[i] * bv[j], b = bu[i] * dv[j], X = P[q], Y = P[q + 1], Z = P[q + 2];
      x += w * X; y += w * Y; z += w * Z; ax += a * X; ay += a * Y; az += a * Z; bx += b * X; by += b * Y; bz += b * Z;
    }
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { nx = 0; ny = 1; nz = 0; } else { const f = this.turned ? -l : l; nx /= f; ny /= f; nz /= f; }
    o.p.set((x + nx * off) * s, y + ny * off, z + nz * off); o.n.set(nx * s, ny, nz); return o;
  }
}

export const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
/* grid lines, denser around the given places: [[from, to, steps], …] */
export const lines = (...s) => { const o = []; for (const [a, b, n] of s) for (const x of span(a, b, n)) if (!o.length || x > o[o.length - 1] + 1e-7) o.push(x); return o; };

/* a piece of the skin. keep(u, v, p) > 0 stays, the edge is cut exactly; push(u, v, p) moves the surface along its normal;
   mirror also makes the other side. uv = raw (u, v), uv1 = metres along the skin (for grain and drops) */
export function patch(skin, us, vs, { keep = null, off = 0, push = null, mirror = true, inside = false, metric = null } = {}) {
  const pos = [], nor = [], uv = [], uv1 = [], idx = [], o = { p: new THREE.Vector3(), n: new THREE.Vector3() }, a = { p: new THREE.Vector3(), n: new THREE.Vector3() }, b = { p: new THREE.Vector3(), n: new THREE.Vector3() };
  const d1 = new THREE.Vector3(), d2 = new THREE.Vector3();
  const vert = (u, v) => {
    skin.at(u, v, o, off);
    if (push) {
      const h = push(u, v, o.p), e = 0.004, ua = u + e, vb = v + e;
      skin.at(ua, v, a, off); a.p.addScaledVector(a.n, push(ua, v, a.p)); skin.at(u, vb, b, off); b.p.addScaledVector(b.n, push(u, vb, b.p));
      const s = o.n.clone(); o.p.addScaledVector(o.n, h); d1.subVectors(a.p, o.p); d2.subVectors(b.p, o.p); o.n.crossVectors(d1, d2); if (o.n.lengthSq() < 1e-18) o.n.copy(s); else o.n.normalize(); if (o.n.dot(s) < 0) o.n.negate();
    }
    const i = pos.length / 3; pos.push(o.p.x, o.p.y, o.p.z); nor.push(o.n.x, o.n.y, o.n.z); uv.push(u, v); const m = metric ? metric(u, v, o.p) : [u, v]; uv1.push(m[0], m[1]); return i;
  };
  const U = us.length, V = vs.length, id = new Int32Array(U * V).fill(-1), K = new Float32Array(U * V).fill(1);
  if (keep) for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { skin.at(us[i], vs[j], o, off); K[j * U + i] = keep(us[i], vs[j], o.p) || 1e-9; }
  const V0 = (i, j) => { const q = j * U + i; if (id[q] < 0) id[q] = vert(us[i], vs[j]); return id[q]; };
  const cuts = new Map();
  const cut = (i0, j0, i1, j1) => {                                         // where the edge between two grid points leaves the piece
    const q0 = j0 * U + i0, q1 = j1 * U + i1, key = q0 < q1 ? q0 * 4e6 + q1 : q1 * 4e6 + q0; if (cuts.has(key)) return cuts.get(key);
    let t0 = 0, t1 = 1, k0 = K[q0], k1 = K[q1], t = k0 / (k0 - k1);
    for (let n = 0; n < 4; n++) { const u = us[i0] + (us[i1] - us[i0]) * t, v = vs[j0] + (vs[j1] - vs[j0]) * t; skin.at(u, v, o, off); const k = keep(u, v, o.p); if ((k > 0) === (k0 > 0)) { t0 = t; k0 = k; } else { t1 = t; k1 = k; } if (Math.abs(k0 - k1) < 1e-12) break; t = t0 + (t1 - t0) * Math.min(.95, Math.max(.05, k0 / (k0 - k1))); }
    const m = vert(us[i0] + (us[i1] - us[i0]) * t, vs[j0] + (vs[j1] - vs[j0]) * t); cuts.set(key, m); return m;
  };
  const tri = (A, B2, C) => {
    const c = [A, B2, C], k = c.map(([i, j]) => K[j * U + i] > 0), n = k[0] + k[1] + k[2]; if (!n) return;
    if (n === 3) { idx.push(V0(...A), V0(...B2), V0(...C)); return; }
    const out = []; for (let q = 0; q < 3; q++) { const p = c[q], r = c[(q + 1) % 3]; if (k[q]) out.push(V0(...p)); if (k[q] !== k[(q + 1) % 3]) out.push(cut(...p, ...r)); }
    for (let q = 1; q < out.length - 1; q++) idx.push(out[0], out[q], out[q + 1]);
  };
  for (let j = 0; j < V - 1; j++) for (let i = 0; i < U - 1; i++) {
    if ((i + j) & 1) { tri([i, j], [i + 1, j], [i + 1, j + 1]); tri([i, j], [i + 1, j + 1], [i, j + 1]); } else { tri([i, j], [i + 1, j], [i, j + 1]); tri([i + 1, j], [i + 1, j + 1], [i, j + 1]); }
  }
  if (mirror) {
    const n = pos.length / 3, m = idx.length;
    for (let i = 0; i < n; i++) { pos.push(-pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); nor.push(-nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); uv.push(-uv[i * 2], uv[i * 2 + 1]); uv1.push(-uv1[i * 2], uv1[i * 2 + 1]); }
    for (let i = 0; i < m; i += 3) idx.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n);
  }
  if (inside) for (let i = 0; i < nor.length; i++) nor[i] = -nor[i];
  if (inside !== skin.turned) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } }
  return build(pos, nor, uv, idx, uv1);
}

export function build(pos, nor, uv, idx, uv1 = null) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (uv1) g.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  return g;
}

/* the outline of a region g(u, v) < 0 that surrounds (uc, vc), as points on the skin */
export function outline(g, uc, vc, n = 96, ru = 8, rv = 8) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, c = Math.cos(a) * ru, s = Math.sin(a) * rv; let lo = 0, hi = 1;
    for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (g(uc + c * m, vc + s * m) < 0) lo = m; else hi = m; }
    out.push([uc + c * lo, vc + s * lo]);
  }
  return out;
}
/* even spacing along such an outline, in metres on the skin */
export function even(skin, loop, step, closed = true) {
  const pts = loop.map(([u, v]) => skin.at(u, v).p.clone()), n = loop.length, m = closed ? n : n - 1, L = [0];
  for (let i = 0; i < m; i++) L.push(L[i] + pts[i].distanceTo(pts[(i + 1) % n]));
  const total = L[m], k = Math.max(8, Math.round(total / step)), out = []; let j = 0;
  for (let i = 0; i < (closed ? k : k + 1); i++) { const d = total * i / k; while (j < m - 1 && L[j + 1] < d) j++; const t = (d - L[j]) / Math.max(1e-9, L[j + 1] - L[j]), a = loop[j], b = loop[(j + 1) % n]; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  return out;
}

/* a small profile carried along a line on the skin: seals, trims, the turned-in edge of a panel.
   profile = [[across, up], …] in metres; across points to the outside of a loop that runs anticlockwise */
export function rim(skin, loop, profile, { closed = true, side = 1, mirror = false } = {}) {
  const o = { p: new THREE.Vector3(), n: new THREE.Vector3() }, n = loop.length, P = [], N = [], T = new THREE.Vector3(), X = new THREE.Vector3();
  for (const [u, v] of loop) { skin.at(u, v, o); P.push(o.p.clone()); N.push(o.n.clone()); }
  return carry(P, N, profile, { closed, side, mirror });
}
export function carry(P, N, profile, { closed = true, side = 1, mirror = false } = {}) {
  const n = P.length, m = profile.length, pos = [], nor = [], uv = [], uv1 = [], idx = [], T = new THREE.Vector3(), X = new THREE.Vector3(); let run = 0;
  const pn = profile.map((_, k) => { let a = 0, b = 0; for (const [i, j] of [[k - 1, k], [k, k + 1]]) if (i >= 0 && j < m) { const dx = profile[j][0] - profile[i][0], dy = profile[j][1] - profile[i][1], l = Math.hypot(dx, dy) || 1; a += -dy / l; b += dx / l; } const l = Math.hypot(a, b) || 1; return [a / l, b / l]; });
  for (let i = 0; i < n; i++) {
    const a = P[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; T.subVectors(b, a).normalize(); X.crossVectors(T, N[i]).normalize().multiplyScalar(side); if (i) run += P[i].distanceTo(P[i - 1]);
    for (let k = 0; k < m; k++) { const [ac, up] = profile[k], [na, nu] = pn[k]; pos.push(P[i].x + X.x * ac + N[i].x * up, P[i].y + X.y * ac + N[i].y * up, P[i].z + X.z * ac + N[i].z * up); nor.push(X.x * na + N[i].x * nu, X.y * na + N[i].y * nu, X.z * na + N[i].z * nu); uv.push(i / n, k / (m - 1)); uv1.push(run, ac + up); }
  }
  const r = closed ? n : n - 1;
  for (let i = 0; i < r; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = ((i + 1) % n) * m + k; if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
  if (mirror) { const c = pos.length / 3, q = idx.length; for (let i = 0; i < c; i++) { pos.push(-pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); nor.push(-nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); uv.push(uv[i * 2], uv[i * 2 + 1]); uv1.push(uv1[i * 2], uv1[i * 2 + 1]); } for (let i = 0; i < q; i += 3) idx.push(idx[i] + c, idx[i + 2] + c, idx[i + 1] + c); }
  return build(pos, nor, uv, idx, uv1);
}
/* the surface between two loops with the same number of points */
export function bridge(A, Bp, { closed = true, flip = false } = {}) {
  const n = A.length, pos = [], uv = [], idx = []; for (let i = 0; i < n; i++) { pos.push(A[i].x, A[i].y, A[i].z, Bp[i].x, Bp[i].y, Bp[i].z); uv.push(i / n, 0, i / n, 1); }
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = i * 2, b = ((i + 1) % n) * 2; if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return build(pos, null, uv, idx);
}

/* several geometries as one, so they cost one draw call. list = [geometry | [geometry, Matrix4]] */
export function merge(list) {
  const pos = [], nor = [], uv = [], uv1 = [], idx = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(); let has1 = true;
  for (const e of list) { const g = Array.isArray(e) ? e[0] : e; if (!g.attributes.uv1) has1 = false; }
  for (const e of list) {
    const [g, m] = Array.isArray(e) ? e : [e, null], p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, t1 = g.attributes.uv1, base = pos.length / 3, turn = m && m.determinant() < 0; if (m) nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); if (m) v.applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0); if (has1) uv1.push(t1.getX(i), t1.getY(i));
    }
    const ix = g.index ? g.index.array : span(0, p.count - 1, p.count - 1).map(Math.round);
    for (let i = 0; i < ix.length; i += 3) if (turn) idx.push(ix[i] + base, ix[i + 2] + base, ix[i + 1] + base); else idx.push(ix[i] + base, ix[i + 1] + base, ix[i + 2] + base);
  }
  return build(pos, nor, uv, idx, has1 ? uv1 : null);
}
