/* Stock Agent · how things get their shape.

   Every solid here is an outline with rounded corners that is drawn along a line (a housing, a rail) or turned round an
   axis (a knob, a bottle). The normals come from the outline itself, so each edge has a real radius and a clean highlight. */

import { THREE, PI, clamp } from '../lab/kit.js';

/* corners: [[z, y, radius], …] → points { z, y, nz, ny }. Running clockwise (z to the right, y up) the normals point outwards; side = -1 turns them round */
export function outline(corners, { seg = 7, closed = true, side = 1 } = {}) {
  const out = [], n = corners.length, left = (dz, dy) => [-dy * side, dz * side];
  for (let i = 0; i < n; i++) {
    const [z, y, r = 0] = corners[i], a = corners[(i + n - 1) % n], b = corners[(i + 1) % n], end = !closed && (i === 0 || i === n - 1);
    let az = a[0] - z, ay = a[1] - y, bz = b[0] - z, by = b[1] - y; const la = Math.hypot(az, ay), lb = Math.hypot(bz, by); az /= la; ay /= la; bz /= lb; by /= lb;
    if (end) { const [nz, ny] = i ? left(-az, -ay) : left(bz, by); out.push({ z, y, nz, ny }); continue; }
    const [iz, iy] = left(-az, -ay), [oz, oy] = left(bz, by);
    if (r <= 0) { out.push({ z, y, nz: iz, ny: iy }, { z, y, nz: oz, ny: oy }); continue; }
    const half = Math.acos(clamp(az * bz + ay * by, -1, 1)) / 2, d = r / Math.tan(half), m = Math.hypot(az + bz, ay + by) || 1, cz = z + (az + bz) / m * r / Math.sin(half), cy = y + (ay + by) / m * r / Math.sin(half);
    const a0 = Math.atan2(y + ay * d - cy, z + az * d - cz); let da = Math.atan2(y + by * d - cy, z + bz * d - cz) - a0; if (da > PI) da -= 2 * PI; if (da < -PI) da += 2 * PI;
    const s = Math.sign(Math.cos(a0) * iz + Math.sin(a0) * iy) || 1, k = Math.max(2, Math.ceil(seg * Math.abs(da) / (PI / 2)));
    for (let j = 0; j <= k; j++) { const t = a0 + da * j / k, c = Math.cos(t), q = Math.sin(t); out.push({ z: cz + c * r, y: cy + q * r, nz: c * s, ny: q * s }); }
  }
  return out;
}

function build(pos, nor, uv, idx) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

/* the outline drawn along x from x0 to x1; r0, r1: how round its two ends are */
export function sweep(line, x0, x1, { r0 = 0, r1 = 0, seg = 6, closed = true, caps = true, grow = 0 } = {}) {
  const st = [], pos = [], nor = [], uv = [], idx = [];
  if (r0 > 0) for (let k = 0; k <= seg; k++) { const f = (1 - k / seg) * PI / 2; st.push([x0 + r0 - r0 * Math.sin(f), r0 * (1 - Math.cos(f)), Math.cos(f), -Math.sin(f)]); } else st.push([x0, 0, 1, 0]);
  if (r1 > 0) for (let k = 0; k <= seg; k++) { const f = k / seg * PI / 2; st.push([x1 - r1 + r1 * Math.sin(f), r1 * (1 - Math.cos(f)), Math.cos(f), Math.sin(f)]); } else st.push([x1, 0, 1, 0]);
  const n = line.length, m = closed ? n + 1 : n; let run = 0;
  for (let i = 0; i < m; i++) { const p = line[i % n], q = line[(i + n - 1) % n]; if (i) run += Math.hypot(p.z - q.z, p.y - q.y); for (const [x, inset, c, s] of st) { pos.push(x, p.y - p.ny * (inset - grow), p.z - p.nz * (inset - grow)); nor.push(s, p.ny * c, p.nz * c); uv.push(x, run); } }
  const w = st.length; for (let i = 0; i < m - 1; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  if (closed && caps) for (const [e, s, r] of [[st[0], -1, r0], [st[w - 1], 1, r1]]) {
    const ring = line.map((p) => new THREE.Vector2(p.z - p.nz * (r - grow), p.y - p.ny * (r - grow))), base = pos.length / 3; ring.forEach((p) => { pos.push(e[0], p.y, p.x); nor.push(s, 0, 0); uv.push(p.x, p.y); });
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring, [])) idx.push(base + a, base + b, base + c);
  }
  return build(pos, nor, uv, idx);
}

/* the outline [[radius, height, rounding], …], from the bottom up, turned round the y axis */
export function turned(corners, seg = 48, round = 4) {
  const line = outline(corners, { seg: round, closed: false, side: -1 }), pos = [], nor = [], uv = [], idx = [], n = line.length;
  for (let i = 0; i <= seg; i++) { const a = i / seg * PI * 2, c = Math.cos(a), s = Math.sin(a); line.forEach((p, j) => { pos.push(c * p.z, p.y, s * p.z); nor.push(c * p.nz, p.ny, s * p.nz); uv.push(i / seg, j / (n - 1)); }); }
  for (let i = 0; i < seg; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  return build(pos, nor, uv, idx);
}

/* a box with round edges, its middle in the origin */
export function block(w, h, d, r = 0.1, seg = 3) {
  const z = d / 2, y = h / 2, k = Math.min(r, z * 0.98, y * 0.98); return sweep(outline([[-z, -y, k], [-z, y, k], [z, y, k], [z, -y, k]], { seg }), -w / 2, w / 2, { r0: Math.min(k, w * 0.49), r1: Math.min(k, w * 0.49), seg });
}

/* the milled edge of a knob: `teeth` ridges round a cylinder, standing on y = 0. Every flank is flat, so the light jumps from ridge to ridge */
export function knurl(r, h, teeth, deep = 0.05, soft = 0.06) {
  const pos = [], nor = [], uv = [], idx = [], n = teeth * 2, rows = [[0, 1], [soft, 0], [h - soft, 0], [h, 1]];
  for (let i = 0; i < n; i++) {
    const a = i / n * PI * 2, b = (i + 1) / n * PI * 2, ra = i % 2 ? r : r - deep, rb = i % 2 ? r - deep : r, base = pos.length / 3, dx = Math.cos(b) * rb - Math.cos(a) * ra, dz = Math.sin(b) * rb - Math.sin(a) * ra, l = Math.hypot(dx, dz), nx = dz / l, nz = -dx / l;
    for (const [y, e] of rows) { const k = 1 - e * soft / r; pos.push(Math.cos(a) * ra * k, y, Math.sin(a) * ra * k, Math.cos(b) * rb * k, y, Math.sin(b) * rb * k); for (let q = 0; q < 2; q++) nor.push(nx, 0, nz); uv.push(a, y, b, y); }
    for (let j = 0; j < 3; j++) { const c = base + j * 2; idx.push(c, c + 2, c + 1, c + 1, c + 2, c + 3); }
  }
  return build(pos, nor, uv, idx);
}

/* a wire or tube along points; radius may be a function of 0…1 */
export function wire(points, radius, { seg = 24, round = 10, smooth = true } = {}) {
  const v = points.map((p) => new THREE.Vector3(...p)), curve = smooth ? new THREE.CatmullRomCurve3(v, false, 'centripetal') : null, pos = [], nor = [], uv = [], idx = [], P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), rad = typeof radius === 'function' ? radius : () => radius;
  const n = smooth ? seg : v.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n; if (smooth) { curve.getPointAt(t, P); curve.getTangentAt(t, T); } else { P.copy(v[i]); T.copy(v[Math.min(n, i + 1)]).sub(v[Math.max(0, i - 1)]).normalize(); }
    if (!i) { N.set(0, 1, 0); if (Math.abs(T.y) > 0.9) N.set(1, 0, 0); } N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
    for (let j = 0; j <= round; j++) { const a = j / round * PI * 2, c = Math.cos(a), s = Math.sin(a), nx = N.x * c + B.x * s, ny = N.y * c + B.y * s, nz = N.z * c + B.z * s, r = rad(t); pos.push(P.x + nx * r, P.y + ny * r, P.z + nz * r); nor.push(nx, ny, nz); uv.push(t, j / round); }
  }
  const w = round + 1; for (let i = 0; i < n; i++) for (let j = 0; j < round; j++) { const a = i * w + j; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  return build(pos, nor, uv, idx);
}

/* several shapes → one, so that everything of one material is drawn at once. Each triangle is turned to face the way its normals say */
export function fuse(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, k = 0;
  for (const g of list) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.index ? g.index.count : p.count; pos.set(p.array, v * 3); nor.set(n.array, v * 3); if (u) uv.set(u.array, v * 2);
    for (let i = 0; i < c; i += 3) {
      const a = (g.index ? g.index.array[i] : i) + v, b = (g.index ? g.index.array[i + 1] : i + 1) + v, d = (g.index ? g.index.array[i + 2] : i + 2) + v, A = a * 3, B = b * 3, D = d * 3;
      const x1 = pos[B] - pos[A], y1 = pos[B + 1] - pos[A + 1], z1 = pos[B + 2] - pos[A + 2], x2 = pos[D] - pos[A], y2 = pos[D + 1] - pos[A + 1], z2 = pos[D + 2] - pos[A + 2];
      const f = (y1 * z2 - z1 * y2) * (nor[A] + nor[B] + nor[D]) + (z1 * x2 - x1 * z2) * (nor[A + 1] + nor[B + 1] + nor[D + 1]) + (x1 * y2 - y1 * x2) * (nor[A + 2] + nor[B + 2] + nor[D + 2]);
      idx[k++] = a; if (f < 0) { idx[k++] = d; idx[k++] = b; } else { idx[k++] = b; idx[k++] = d; }
    }
    v += p.count;
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}

/* a tray to collect shapes by material: put('brass', shape, { at, turn, size }), then make(group, materials) */
export function tray() {
  const heap = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    heap,
    put(kind, geo, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 } = {}) { if (Array.isArray(size)) s.set(...size); else s.setScalar(size); m.compose(p.set(...at), q.setFromEuler(e.set(...turn, 'YXZ')), s); geo.applyMatrix4(m); (heap[kind] = heap[kind] || []).push(geo); return geo; },
    make(group, mats) { const out = {}; for (const k of Object.keys(heap)) { const mesh = new THREE.Mesh(fuse(heap[k]), mats[k]); mesh.name = k; group.add(mesh); out[k] = mesh; } return out; },
  };
}
