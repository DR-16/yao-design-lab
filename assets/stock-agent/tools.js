/* Stock Agent · the tools the sheet passes on its way across the table: a cutting wheel, two stamps, a reading lens.
   They come from the same workshop as the recorder: brass feet, steel rods, round edges. */

import { THREE, PI, mix } from '../lab/kit.js';
import { outline, sweep, turned, block, knurl, wire, fuse, tray } from './shapes.js';

/* a sheet with round corners and round edges, lying on y */
export function slab(W, D, H, r, y = 0, edge = 0.17, seg = 10) { const b = Math.min(edge, H * 0.48), g = sweep(outline([[-D / 2, -W / 2, r], [-D / 2, W / 2, r], [D / 2, W / 2, r], [D / 2, -W / 2, r]], { seg }), 0, H, { r0: b, r1: b, seg: 4 }); g.rotateZ(PI / 2); g.translate(0, y, 0); return g; }

const collar = (T, x, y, z, s = 1.35) => { T.put('brass', block(s, s, s, 0.26, 4), { at: [x, y, z] }); const k = knurl(0.52, 0.5, 26, 0.05); k.rotateX(PI / 2); T.put('brass', k, { at: [x, y, z + s / 2 - 0.05] }); };
const foot = (T, x, z, r = 1.95) => T.put('brass', turned([[0, 0], [r, 0, 0.08], [r, 0.42, 0.14], [r * 0.5, 0.7, 0.2], [0.68, 1.15, 0.1], [0, 1.15]], 48, 4), { at: [x, 0, z] });
const lying = (from, to, r) => { const g = turned([[0, from], [r, from, 0.12], [r, to, 0.12], [0, to]], 26, 3); g.rotateZ(-PI / 2); return g; };      // a rod along x
/* one stout post beside the paper, and an arm that reaches over it as far as `end`: the other side of the sheet stays free */
function arm(T, { post, end, high, bar = 0.5 }) {
  foot(T, post, 0, 2.7); T.put('steel', turned([[0, 1], [0.56, 1], [0.56, high + 0.95, 0.14], [0, high + 0.95]], 30, 3), { at: [post, 0, 0] }); collar(T, post, high, 0, 1.75);
  T.put('steel', lying(end, post + 1.7, bar), { at: [0, high, 0] }); T.put('brass', turned([[0, -0.1], [bar + 0.12, -0.1, 0.08], [bar + 0.12, 0.42, 0.2], [0, 0.42]], 28, 3).rotateZ(PI / 2), { at: [end + 0.1, high, 0] });
}
/* two posts and a rod across the paper */
function gate(T, { half, high, z = 0, bar = 0.42 }) {
  for (const s of [-1, 1]) { foot(T, s * half, z); T.put('steel', turned([[0, 1], [0.4, 1], [0.4, high + 0.75, 0.12], [0, high + 0.75]], 26, 3), { at: [s * half, 0, z] }); collar(T, s * half, high, z); }
  T.put('steel', lying(-half - 1.25, half + 1.25, bar), { at: [0, high, z] });
}

/* ---------------------------------------------------------------- the wheel */
export const WHEEL = 1.9;
export function buildCutter(M) {
  const group = new THREE.Group(), T = tray(), F = tray(), HIGH = 7.4; arm(T, { post: 18.6, end: -1.9, high: HIGH, bar: 0.44 }); T.make(group, M);
  const fork = new THREE.Group(); group.add(fork);                                      // comes down; y = 0 is the paper, measured where the edge touches it
  F.put('brass', block(1.9, 1.7, 1.5, 0.3, 4), { at: [0, HIGH, 0] }); F.put('steel', turned([[0, 0], [0.34, 0, 0.05], [0.34, 1.5, 0.1], [0, 1.5]], 24, 3), { at: [0, HIGH + 0.8, 0] }); F.put('brass', knurl(0.86, 0.56, 40, 0.06), { at: [0, HIGH + 1.9, 0] }); F.put('brass', turned([[0, 0.55], [0.8, 0.55, 0.12], [0.8, 0.62], [0, 0.72]], 32, 3), { at: [0, HIGH + 1.9, 0] });
  for (const s of [-1, 1]) F.put('steel', sweep(outline([[-0.62, HIGH - 0.7, 0.1], [0.62, HIGH - 0.7, 0.1], [0.40, WHEEL - 0.42, 0.38], [-0.40, WHEEL - 0.42, 0.38]].reverse(), { seg: 5 }), s * 0.38 - 0.08, s * 0.38 + 0.08, { r0: 0.03, r1: 0.03, seg: 2 }));
  { const p = turned([[0, -0.66], [0.2, -0.66, 0.05], [0.2, 0.66, 0.05], [0, 0.66]], 20, 2); p.rotateZ(PI / 2); F.put('brass', p, { at: [0, WHEEL, 0] }); }
  F.make(fork, M);
  /* the disc: ground to an edge, five round windows, so that you see it turn */
  const wheel = new THREE.Group(); wheel.position.y = WHEEL; fork.add(wheel);
  const ring = (r0, r1, x, seg = 96, holes = 5) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, PI * 2); const c = new THREE.Path(); c.absarc(0, 0, r0, 0, PI * 2, true); s.holes.push(c); for (let i = 0; i < holes; i++) { const h = new THREE.Path(), a = i / holes * PI * 2; h.absarc(Math.cos(a) * 1.0, Math.sin(a) * 1.0, 0.24, 0, PI * 2, true); s.holes.push(h); } const g = new THREE.ShapeGeometry(s, seg / 3); g.rotateY(PI / 2); g.translate(x, 0, 0); return g; };
  const flip = (g) => { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return g; };
  const edge = turned([[1.55, -0.055], [WHEEL + 0.015, 0], [1.55, 0.055]], 96, 1); edge.rotateZ(PI / 2);
  const hub = turned([[0, -0.2], [0.46, -0.2, 0.05], [0.46, 0.2, 0.05], [0, 0.2]], 36, 2); hub.rotateZ(PI / 2);
  const g = fuse([edge, hub, ring(0.3, 1.56, 0.055), flip(ring(0.3, 1.56, -0.055))]), disc = new THREE.Mesh(g, M.spun); disc.name = 'wheel'; wheel.add(disc);
  return { group, set(down, turn) { fork.position.y = 1.6 * (1 - down); wheel.rotation.x = turn; } };
}

/* --------------------------------------------------------------- the stamps */
export const DIE = [8.3, 5.3];
export function buildStamps(M, { at }) {                                        // at: the middle of the left and of the right stamp
  const POST = 19.4, group = new THREE.Group(), pivot = new THREE.Group(), T = tray(), HIGH = 9.2; pivot.position.x = POST; group.position.x = -POST; pivot.add(group);      // the whole press swings round its post
  arm(T, { post: POST, end: at[0] - 1.9, high: HIGH, bar: 0.5 });
  const heads = at.map((x) => {
    T.put('brass', block(2.0, 1.9, 1.9, 0.42, 4), { at: [x, HIGH, 0] });
    const g = new THREE.Group(), P = tray(); g.position.x = x; group.add(g);     // y = 0: the rubber on the paper
    P.put('rubber', slab(DIE[0] - 0.24, DIE[1] - 0.24, 0.3, 0.5, 0, 0.04)); P.put('brass', slab(DIE[0], DIE[1], 0.34, 0.62, 0.3, 0.09)); P.put('black', slab(DIE[0] - 0.5, DIE[1] - 0.5, 1.15, 0.9, 0.64, 0.42));
    P.put('brass', turned([[0, 0], [1.3, 0, 0.1], [1.02, 0.34, 0.16], [0.56, 0.56, 0.1], [0, 0.56]], 40, 3), { at: [0, 1.78, 0] });
    P.put('steel', turned([[0, 1.7], [0.42, 1.7], [0.42, 12.2], [0, 12.2]], 26, 2)); P.put('brass', turned([[0, 0], [0.82, 0, 0.08], [0.82, 0.34, 0.08], [0, 0.34]], 32, 2), { at: [0, 3.2, 0] });
    P.put('black', turned([[0, 11.7], [0.6, 11.7, 0.1], [0.72, 12.2, 0.3], [1.55, 13.0, 0.5], [1.45, 14.0, 0.6], [0, 14.2]], 44, 5));
    P.make(g, M);
    return g;
  });
  T.make(group, M);
  /* a spring under the bar; it is squeezed when the stamp goes up */
  const turns = 8, pts = []; for (let i = 0; i <= turns * 14; i++) { const a = i / 14 * PI * 2; pts.push([Math.cos(a) * 0.7, i / (turns * 14), Math.sin(a) * 0.7]); }
  const coil = wire(pts, 0.075, { smooth: false, round: 7 }), springs = heads.map((h) => { const m = new THREE.Mesh(coil, M.steel); m.position.set(h.position.x, 0, 0); group.add(m); return m; });
  function set(i, up) { const h = heads[i]; h.position.y = up; const from = up + 3.54, to = HIGH - 1.0; springs[i].position.y = from; springs[i].scale.y = Math.max(0.3, to - from); }      // up: cm above the paper
  set(0, RAISED); set(1, RAISED); return { group: pivot, set, heads };
}
export const RAISED = 4.1;

/* ----------------------------------------------------------- the reading lens */
export const GLASS = { r: 4.3, y: 4.5, lean: 0.10 };
export function buildLens(M) {
  const group = new THREE.Group(), stand = new THREE.Group(), T = tray(), R = GLASS.r, reach = 11.4; group.add(stand);                                   // origin: under the middle of the glass; the foot stands behind it on the right, on the other strip
  T.put('brass', turned([[0, 0], [3.2, 0, 0.1], [3.2, 0.55, 0.22], [2.0, 1.05, 0.5], [0.85, 1.5, 0.5], [0.62, 2.4, 0.2], [0, 2.4]], 64, 5), { at: [-reach, 0, 0] });
  T.put('brass', wire([[-reach, 2.2, 0], [-reach, 4.6, 0], [-reach + 0.5, 6.7, 0], [-reach + 1.9, 7.45, 0], [-reach + 3.8, 6.9, 0], [-reach + 5.4, 5.5, 0], [-R - 0.75, GLASS.y + 0.12, 0]], (t) => mix(0.44, 0.27, t), { seg: 44, round: 14 }));
  T.put('brass', turned([[0, 0], [0.62, 0, 0.1], [0.62, 0.36, 0.1], [0, 0.36]], 32, 2), { at: [-reach, 2.35, 0] }); T.put('brass', turned([[0, -0.5], [0.36, -0.4, 0.2], [0.5, 0, 0.3], [0.36, 0.4, 0.2], [0, 0.5]], 32, 4), { at: [-R - 0.78, GLASS.y + 0.1, 0] });
  const head = new THREE.Group(); head.position.y = GLASS.y; head.rotation.x = GLASS.lean; group.add(head);
  const H = tray(); H.put('brass', turned([[R - 0.02, -0.42, 0.06], [R + 0.42, -0.42, 0.14], [R + 0.52, 0.0, 0.2], [R + 0.42, 0.42, 0.14], [R - 0.02, 0.42, 0.06]], 96, 4)); H.put('brass', turned([[R + 0.42, 0.42, 0.14], [R - 0.02, 0.42, 0.06], [R - 0.05, 0, 0], [R - 0.02, -0.42, 0.06]], 96, 2)); H.make(head, M); T.make(stand, M); stand.rotation.y = PI + 0.52;
  /* the glass bulges on both sides; what you see through it is worked out in its shader */
  const bulge = 0.62, rings = 14, seg = 72, pos = [], nor = [], idx = [], S = (R * R + bulge * bulge) / (2 * bulge); for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) { const r = i / rings * R * 0.995, a = j / seg * PI * 2, y = Math.sqrt(S * S - r * r) - (S - bulge); pos.push(Math.cos(a) * r, y - 0.12, Math.sin(a) * r); nor.push(Math.cos(a) * r / S, Math.sqrt(1 - (r / S) ** 2), Math.sin(a) * r / S); if (i && j) { const k = i * (seg + 1) + j; idx.push(k, k - 1, k - seg - 1, k - 1, k - seg - 2, k - seg - 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const glass = new THREE.Mesh(g, M.reading); glass.name = 'glass'; glass.renderOrder = 4; head.add(glass);
  return { group, head, glass };
}

/* ------------------------------------------------------------- the computer
   slim, no name on it. The upper edge of its screen has a slot for the paper. z = 0 is the back edge, the screen faces +z */
export const LAPTOP = { w: 35.6, d: 24.6, h: 1.25, sw: 33.4, sh: 20.9 };        // the screen is as wide on the page as in centimetres: two strips of paper are exactly as wide as the two cards on it
export function buildLaptop(M, { lean = 0.35 } = {}) {
  const group = new THREE.Group(), T = tray(), { w, d, h, sw, sh } = LAPTOP;
  T.put('alu', slab(w, d, h, 1.5, 0.22), { at: [0, 0, d / 2] }); T.put('black', block(sw - 2.4, 0.03, 10.6, 0.012, 1), { at: [0, h + 0.215, 8.7] });
  const cols = 14, rows = 5, KW = (sw - 3.2) / cols; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { if (j === rows - 1 && i > 3 && i < 9) { if (i === 4) T.put('keys', block(KW * 5 - 0.32, 0.16, 1.78, 0.07, 2), { at: [(i + 2 - cols / 2 + 0.5) * KW, h + 0.29, 4.4 + j * 2.12] }); continue; } T.put('keys', block(KW - 0.32, 0.16, 1.78, 0.07, 2), { at: [(i - cols / 2 + 0.5) * KW, h + 0.29, 4.4 + j * 2.12] }); }
  T.put('pad', block(12.6, 0.02, 7.6, 0.008, 1), { at: [0, h + 0.222, 19.4] });
  T.make(group, M);
  const lid = new THREE.Group(); lid.position.set(0, h + 0.18, 1.15); group.add(lid);                 // turns round the hinge; at 0 it stands upright
  const L = tray(), hinge = turned([[0, -13], [0.36, -13, 0.06], [0.36, 13, 0.06], [0, 13]], 20, 2); hinge.rotateZ(PI / 2); L.put('alu', hinge);
  const back = slab(w, 22.6, 0.5, 1.5, 0); back.rotateX(PI / 2); back.translate(0, 11.5, -0.5); L.put('alu', back); L.put('steel', block(29.6, 0.12, 0.34, 0.05), { at: [0, 22.8, -0.44] }); L.put('steel', block(29.6, 0.12, 0.16, 0.05), { at: [0, 22.8, 0.09] }); L.put('black', block(29.2, 0.06, 0.4, 0.01, 1), { at: [0, 22.79, -0.13] }); const face = slab(w - 0.3, 22.3, 0.16, 1.35, 0); face.rotateX(PI / 2); face.translate(0, 11.5, 0); L.put('black', face); L.make(lid, M);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), M.screen); screen.position.set(0, 11.62, 0.175); screen.name = 'screen'; lid.add(screen);
  lid.rotation.x = -lean; return { group, lid, screen };
}

/* the last gate: a tall one, the strips run over its rod */
export function buildRod(M, { z, y, r }) { const group = new THREE.Group(), T = tray(); gate(T, { half: 19.4, high: y, z, bar: r }); T.make(group, M); return { group }; }
