/* Lessons in Chemistry · small tools for building furniture.
   A Batch collects many simple shapes and hands them over as one mesh per material,
   so a stove with forty parts costs the graphics card three draws and not forty. */

import { THREE, PI, V2 } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), K = new THREE.Vector3();

export const box = (w, h, d, r = 0.04, seg = 2) => (r > 0 ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)) : new THREE.BoxGeometry(w, h, d));
export const cyl = (r1, r2, h, seg = 32, open = false) => new THREE.CylinderGeometry(r1, r2, h, seg, 1, open);
export const lathe = (pts, seg = 48) => new THREE.LatheGeometry(V2(pts), seg);
export const ring = (r, t, seg = 48, rs = 10, arc = PI * 2) => new THREE.TorusGeometry(r, t, rs, seg, arc);
export const ball = (r, a = 24, b = 16) => new THREE.SphereGeometry(r, a, b);
export const curve = (pts, closed = false, tension = 0.5) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', tension);
export const tube = (pts, r, seg = 40, rs = 10, closed = false) => new THREE.TubeGeometry(pts.getPoint ? pts : curve(pts, closed), seg, r, rs, closed);
/* a straight bar between two points */
export function bar(a, b, r, seg = 16, r2 = r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r2, r, A.distanceTo(B), seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g;
}
export function place(geo, at = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
  M.compose(P.set(...at), Q.setFromEuler(E.set(...rot, 'YXZ')), Array.isArray(scale) ? K.set(...scale) : K.setScalar(scale)); return geo.applyMatrix4(M);
}
/* a flat outline with thickness and softened edges, lying in the xy plane */
export function plate(shape, depth, bevel = 0.02, seg = 2, curveSegments = 24) {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: seg, curveSegments });
}
export function roundRect(w, h, r, x = -w / 2, y = -h / 2) {
  const s = new THREE.Shape(); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, PI / 2, PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, PI, PI * 1.5); return s;
}

export class Batch {
  constructor(S, parent, { cast = true, recv = true } = {}) { this.S = S; this.parent = parent; this.map = new Map(); this.cast = cast; this.recv = recv; }
  put(geo, mat, at, rot, scale) {
    if (at || rot || scale) place(geo, at, rot, scale);
    let g = geo; if (!g.index) { const n = g.attributes.position.count, idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    g.morphAttributes = {}; g.groups = [];
    if (!this.map.has(mat)) this.map.set(mat, []); this.map.get(mat).push(g); return this;
  }
  flush(out = []) {
    for (const [mat, list] of this.map) { const m = new THREE.Mesh(list.length > 1 ? mergeGeometries(list, false) : list[0], mat); m.castShadow = this.cast; m.receiveShadow = this.recv; this.parent.add(m); out.push(m); if (list.length > 1) list.forEach((g) => g.dispose()); }
    this.map.clear(); return out;
  }
}
