/* DR Gesture Core, as it stands on the home page: a hand of light with the ball lying in it.
   While you look at it, the hand opens and the light answers: violet asleep, in bloom, a star. */

import { THREE, PI, clamp } from '../lab/kit.js';
import { createHand, holding, CM } from './hand.js';
import { createCore } from './core.js';

const ACTS = [['hold', 0, 0], ['open', 1, 1], ['four', 5, 0.85]];                 // pose, form, bloom

export function build(S, { phone = false } = {}) {
  const group = new THREE.Group(), K = 0.76, HIGH = 1.29, num = (v) => ({ value: v });      // K: the shell is 2 units wide here, its middle 1.29 above the ground
  const res = num(new THREE.Vector2(1, 1)), core = createCore(S, { inside: phone ? 2600 : 4600, shell: phone ? 1500 : 2600, plain: true }), hand = createHand(S, { grains: phone ? 2200 : 4200, round: 14, among: true, u: { uRes: res } }), U = core.U;
  U.uRes = res; core.points.position.y = HIGH; core.points.scale.setScalar(K); core.points.renderOrder = 20; group.add(hand.group, core.points);      // the hand first, then the grains: those behind it stay hidden, those in front lie over it
  const [wx, wy, wz, ...way] = holding(0.86, -1.00, 0.08, [0.08, -0.86, -0.50], K), at = [wx, HIGH + wy, wz], turn = way.slice(0, 3), arm = way[3];

  /* the light it throws on the ground */
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48).rotateX(-PI / 2), new THREE.ShaderMaterial({ uniforms: { uC: num(new THREE.Color()) }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'varying vec2 vP; void main(){ vP=position.xz/1.25; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 uC; varying vec2 vP; void main(){ float r=dot(vP,vP); gl_FragColor=vec4(uC*exp(-r*3.4)*(1.-r),1.); }' }));
  pool.position.y = 0.006; pool.renderOrder = 4; group.add(pool);

  const s = { mode: 0, vel: 0, open: 0, spin: 0 }, orb = new THREE.Vector3(), scale = new THREE.Vector3(), dir = new THREE.Matrix3(), v = new THREE.Vector3(), camera = S.camera;
  let last = -1;
  function tick(dt, k = 0, clock = 0) {
    const act = k < 0.36 ? 0 : k < 0.68 ? 1 : 2, [pose, mode, open] = ACTS[act], first = last < 0; last = act;
    group.updateWorldMatrix(true, false); const M = group.matrixWorld; scale.setFromMatrixScale(M); dir.setFromMatrix4(M).multiplyScalar(1 / scale.x);

    for (let n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n, q = 0; q < n; q++) { s.vel += ((mode - s.mode) * 40 - s.vel * 12) * h; s.mode = clamp(s.mode + s.vel * h, -0.2, 5.2); }
    s.open += (open - s.open) * (first ? 1 : 1 - Math.exp(-dt * 7)); s.spin += dt * 0.16;
    U.uFlow.value += dt; const flow = U.uFlow.value; U.uSpin.value = flow * 0.6; U.uBeat.value = flow * 2.8; U.uOrbit.value = flow * 0.16; U.uMode.value = s.mode; U.uVel.value = s.vel; U.uOpen.value = s.open; U.uScale.value = 1; U.uGain.value = 1.5;
    const c = Math.cos(s.spin), i = Math.sin(s.spin); U.uTurn.value.set(c, 0, i, 0, 1, 0, -i, 0, c);

    /* the hand is worked out where the group stands, then carried along with it */
    hand.pose(pose, clock); hand.go(at, turn, arm); hand.step(dt, clock, first);
    hand.P.forEach((p) => { p.sub(hand.at).multiplyScalar(K).add(v.copy(hand.at)).applyMatrix4(M); });
    hand.U.uX.value.applyMatrix3(dir); hand.U.uZ.value.applyMatrix3(dir); hand.U.uCm.value = CM * K * scale.x;

    S.renderer.getDrawingBufferSize(res.value); const px = camera.projectionMatrix.elements[5] * res.value.y * 0.5; U.uPx.value = px * K * scale.x;
    orb.set(0, HIGH, 0).applyMatrix4(M); const far = orb.distanceTo(camera.position); U.uFocus.value = far - 0.6; U.uLens.value = 2.5;
    const g = core.glow(); hand.U.uOrb.value.copy(orb); hand.U.uBall.value = (0.48 + 0.45 * clamp(s.mode)) * K * scale.x; hand.U.uGlow.value.copy(g).multiplyScalar(1.7); pool.material.uniforms.uC.value.copy(g).multiplyScalar(0.55);
  }
  return { group, tick };
}
