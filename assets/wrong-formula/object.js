/* The Wrong Formula, as it stands on the home page: a school slate on its stand, the right formula on it,
   the Moon on its circle around the Earth in front, and the one red apple on the ledge. */

import { THREE, SURFACE, PI, clamp, ease } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { chalk, GREEN, INK } from './chalk.js';
import { write } from './glyphs.js';
import { matter, buildApple } from './board.js';

/* several boxes as one thing; the grain runs along the longer side */
function carpentry(S, list) {
  const P = [], N = [], T = [], I = [], o = new THREE.Object3D(), v = new THREE.Vector3(), n = new THREE.Vector3();
  list.forEach(([w, h, d, x, y, z, rx = 0, rz = 0], k) => { const g = S.boxUV(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.18), 0.33, w >= h), a = g.attributes, b = P.length / 3; o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.updateMatrix(); for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrix); n.fromBufferAttribute(a.normal, i).applyQuaternion(o.quaternion); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); T.push(a.uv.getX(i) + k * 0.37, a.uv.getY(i) + k * 0.21); } if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + b); else for (let i = 0; i < a.position.count; i++) I.push(i + b); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
}

export function build(S, { phone = false } = {}) {
  const C = chalk(S), group = new THREE.Group(), wood = S.bake(512, 512, SURFACE.walnut), oak = matter(S, C, 'plain', { map: wood, color: 0xb59c86, roughness: 0.55, env: 0.6 }), W = 2.36, H = 1.78, F = 0.13, Y = 0.39;
  /* the slate leans back a little; everything drawn on it leans with it */
  const lean = new THREE.Group(); lean.position.set(0, Y, -0.10); lean.rotation.x = -0.16; group.add(lean);
  S.add(new THREE.BoxGeometry(W - F, H - F, 0.05), matter(S, C, 'slate', { map: wood, color: 0x2a3335, roughness: 0.75, env: 0.35 }), lean).position.set(0, H / 2, -0.02);
  S.add(carpentry(S, [[W, F, 0.13, 0, F / 2, 0], [W, F, 0.13, 0, H - F / 2, 0], [F, H - 2 * F + 0.02, 0.12, -W / 2 + F / 2, H / 2, 0], [F, H - 2 * F + 0.02, 0.12, W / 2 - F / 2, H / 2, 0]]), oak, lean);
  S.add(carpentry(S, [[W + 0.10, 0.075, 0.50, 0, 0.365, 0.16], [W + 0.10, 0.10, 0.05, 0, 0.385, 0.425], [0.12, 0.34, 0.62, -0.86, 0.17, 0.0], [0.12, 0.34, 0.62, 0.86, 0.17, 0.0], [1.72, 0.09, 0.09, 0, 0.14, 0.0], [0.10, 1.50, 0.08, -0.62, 0.74, -0.61, 0.24], [0.10, 1.50, 0.08, 0.62, 0.74, -0.61, 0.24], [1.24, 0.08, 0.07, 0, 0.62, -0.64, 0.24], [0.12, 0.10, 1.12, -0.86, 0.05, -0.20], [0.12, 0.10, 1.12, 0.86, 0.05, -0.20]]), oak, group);

  const f = write('F=GMm÷r²', { size: 0.255, w: 0.041, gap: 0.22, pr: 0.98, seed: 4 }), x = -f.width / 2; f.list.forEach((s) => { s.p = s.p.map(([a, b, c]) => [a + x, b + 0.225, c + 0.012]); s.step = 0.024; }); C.line(f.list, { flat: 0.5, tooth: 0.95, sides: 6, cast: false, self: 0.15, parent: lean });
  const chart = (url) => { const map = new THREE.TextureLoader().load(url.href, () => S.touch()); map.colorSpace = THREE.NoColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = S.aniso; return map; };
  const DIR = [0.5, 0.62, 0.45], R = 0.295, r0 = 0.50, sky = new THREE.Group(); sky.position.set(0, 1.10, 0.36); sky.rotation.x = 0.10; lean.add(sky);
  const ball = (r, a, b, look, lines) => { const m = S.add(new THREE.SphereGeometry(1, a, b), C.solid({ look, map: chart(look === 1 ? new URL('./globe.webp', import.meta.url) : new URL('./moon.webp', import.meta.url)), lines: lines / r, size: r, dir: DIR, rim: look === 1 ? 0.30 : 0.36, low: look === 1 ? 0.46 : 0.7, tone: look === 1 ? 4.2 : 6 }), sky); m.scale.setScalar(r); return m; }, earth = ball(R, phone ? 40 : 56, phone ? 28 : 40, 1, 14), moon = ball(0.098, 28, 20, 2, 7);
  const ring = C.line([{ p: Array.from({ length: 97 }, (_, i) => { const a = i / 96 * PI * 2; return new THREE.Vector3(Math.cos(a) * r0, Math.sin(a) * r0, 0); }), raw: true, loop: true, w: 0.024, pr: 1, wob: 0.0015, at: [0, 1], fade: [1, 1] }], { flat: 0.85, own: true, tooth: 1.1, sides: 5, ink: GREEN, self: 0.14, parent: sky });
  const apple = buildApple(S, C, { wood, detail: phone ? 28 : 40 }); apple.scale.setScalar(0.43); apple.position.set(0.95, 0.402, 0.21); apple.rotation.set(0.05, 0.7, -0.07); group.add(apple);
  const stub = S.add(new THREE.CylinderGeometry(0.026, 0.026, 0.26, 14), matter(S, C, 'chalk', { map: wood, color: new THREE.Color(...INK), roughness: 1, env: 0.12 }), group); stub.position.set(-0.62, 0.429, 0.27); stub.rotation.set(0, 0.35, PI / 2, 'YXZ');

  return { group, tick(dt, k = 0, clock = 0) { const a = clock * 0.95; earth.rotation.set(0.28, 0.95 + 0.55 * Math.sin(clock * 0.24), -0.28, 'ZXY');      /* it only sways: the other side is nearly all sea */ moon.position.set(Math.cos(a) * r0, Math.sin(a) * r0, 0); ring.U.uWrite.value = ease(clamp(k * 3.2), 0, 1); } };
}
