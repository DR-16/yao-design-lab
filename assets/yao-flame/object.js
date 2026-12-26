/* YAO FLAME, as it stands on the home page: three of his rackets lean against one another, raspberry, lime and ice blue. Where two string beds
   lie behind each other their colours mix, as in his photograph of the ten. In front of them, large, the shuttlecock.
   The same shapes and the same lacquer as on the page. Black lacquer is only what it mirrors, so it brings its own surroundings:
   a warm lamp from the front right, the fire behind it, a cool strip on the left. They keep to the visitor, not to the rackets;
   that is why the lights run over the frames when these turn. */

import { THREE, ease } from '../lab/kit.js';
import { racketGeometry, racketMaterial, stringGeometry, stringMaterial, lettering, lamps } from './racket.js';
import { shuttleGeometry, shuttleMaterial, LEAN, LOW } from './shuttle.js';

const K = 0.378, CROSS = 2.35, FRONT = 0.30;          // 10 cm of a racket = K here, so it is 2.55 high; they cross where the grip ends, a little in front of the middle
/* one after the other from the back to the front: colour of the strings, size of its model (scene.js), how far it leans, how far in front, a little turn */
const THREE_OF_THEM = [
  { dye: [0.50, 1.00, 1.16], size: [0.925, 0.943], lean: -0.325, z: -0.10, turn: -0.16 },
  { dye: [0.86, 1.14, 0.045], size: [0.975, 0.90], lean: 0.0, z: 0.0, turn: 0.03 },
  { dye: [1.25, 0.030, 0.20], size: [1, 1], lean: 0.325, z: 0.10, turn: 0.16 },
];

export function build(S, { phone = false } = {}) {
  const group = new THREE.Group(), L = lamps(), put = (o) => { group.add(o); return o; };
  const geo = racketGeometry('light'), lacquer = racketMaterial(L.U, { text: lettering(S, false), many: true }), rackets = put(new THREE.InstancedMesh(geo, lacquer, 3)); rackets.castShadow = true; rackets.frustumCulled = false;
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(THREE_OF_THEM.flatMap((a) => a.size)), 2));
  const nylon = stringMaterial(L.U, 3), strings = put(new THREE.Mesh(stringGeometry([0, 1, 2], phone ? 16 : 22), nylon)); strings.renderOrder = 2; strings.frustumCulled = false; nylon.uniforms.uBold.value = 1.5;
  const places = THREE_OF_THEM.map((a, i) => {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, a.turn, a.lean, 'YZX')); m.scale(new THREE.Vector3(K, K, K)); m.premultiply(new THREE.Matrix4().makeTranslation(0, 0, a.z + FRONT));
    const at = new THREE.Vector3(0, CROSS, 0).applyMatrix4(m), low = new THREE.Vector3(0.165 * -Math.sign(a.lean), 0, 0).applyMatrix4(m); m.premultiply(new THREE.Matrix4().makeTranslation(-at.x, -low.y, 0));      // all three go through one point, and stand on their grips
    rackets.setMatrixAt(i, m); nylon.size[i].set(...a.size); nylon.dye[i].set(...a.dye, 1); return m;
  });
  strings.onBeforeRender = () => { places.forEach((m, i) => nylon.at[i].multiplyMatrices(rackets.matrixWorld, m)); S.renderer.getDrawingBufferSize(nylon.uniforms.uPix.value); };      // the strings are drawn where the rackets are
  const bird = put(new THREE.Mesh(shuttleGeometry(false), shuttleMaterial(L.U))); bird.castShadow = true; bird.scale.setScalar(0.72); bird.position.set(0.22, LOW * 0.72, 1.03); bird.rotation.set(0, 3.36, Math.PI / 2 - LEAN, 'YXZ');

  /* where the lights are, seen by the visitor: x to the right, y up, z towards him */
  const o = new THREE.Vector3(), x = new THREE.Vector3(), z = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), at = ([a, b, c]) => [o.x + x.x * a + z.x * c, o.y + b, o.z + x.z * a + z.z * c];
  const lamp = (u, p, c, f = 1) => { L.U[u].value.set(...at(p)); L.U[u + 'C'].value.set(c[0] * f, c[1] * f, c[2] * f); };
  L.U.uSky.value.set(0.040, 0.036, 0.050); L.U.uGnd.value.set(0.040, 0.020, 0.016);

  function tick(dt, k, clock) {
    group.updateWorldMatrix(true, false); o.setFromMatrixPosition(group.matrixWorld); z.copy(S.camera.position).sub(o).setY(0); if (z.lengthSq() < 1e-6) z.set(0, 0, 1); z.normalize(); x.crossVectors(up, z);
    const f = 1 + 0.10 * Math.sin(clock * 7.3) * Math.sin(clock * 4.1 + 1.7) + 0.07 * Math.sin(clock * 2.6), on = ease(k, 0, 0.25) * (1 - ease(k, 0.8, 1));
    lamp('uKey', [6.4, 6.2, 4.2], [128, 119, 106]); lamp('uGlow', [-3.0, 2.2, -6.4], [34, 10.5, 2.0], f);
    L.panel(0, at([3.6, 3.4, 5.6]), at([0, 1.2, 0]), 1.3, 5.4, [22, 20.6, 18], 0.45);
    L.panel(1, at([-2.6, 2.6, -5.6]), at([0, 1.3, 0]), 3.6, 7.0, [4.6 * f, 1.35 * f, 0.18 * f], 0.8);
    L.panel(2, at([-4.6, 2.0, 3.2]), at([0, 1.2, 0]), 0.8, 6.4, [12, 11.6, 14.5], 0.5);
    L.panel(3, at([0.2, -0.5, 8.0]), at([0, 1.0, 0]), 6.0, 6.4, [1.5, 1.42, 1.45], 0.95);      // he looks down on them a little, so the front of the frames mirrors what lies before his feet
    L.panel(4, at([4.6, 2.6, -3.8]), at([0, 1.3, 0]), 0.8, 6.0, [7.0, 3.6, 1.9], 0.5);
    lacquer.uniforms.uHeat.value = (0.30 + 0.12 * Math.sin(clock * 1.7)) * on;      // the flame lines on the shafts glow a little while somebody looks
  }
  tick(0, 0, 0); return { group, tick };
}
