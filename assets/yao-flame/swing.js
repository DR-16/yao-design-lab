/* YAO FLAME · a stroke, and what it leaves in the air.

   The racket turns about the hand; as in every real stroke the strings face the way they go. Behind it stay the outlines of its rim, like on
   a photograph taken with a stroboscope: thin rings in the colour of its strings, one after another along the way it has come, the oldest ones faintest. */

import { THREE } from '../lab/kit.js';
import { outline } from './racket.js';

export const HAND = 0.75;                             // the hand holds it here (units up from the butt)
const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), u = new THREE.Vector3(), n = new THREE.Vector3(), x = new THREE.Vector3(), M = new THREE.Matrix4();
/* angle: 0 upright, positive = forward; turn: which way forward is, seen from above (0 = towards +z) */
export function stroke(angle, turn, hand, middle, out) { d.set(Math.sin(turn), 0, Math.cos(turn)); u.copy(up).multiplyScalar(Math.cos(angle)).addScaledVector(d, Math.sin(angle)); n.copy(up).multiplyScalar(-Math.sin(angle)).addScaledVector(d, Math.cos(angle)); x.crossVectors(u, n); out.q.setFromRotationMatrix(M.makeBasis(x, u, n)); out.p.copy(hand).addScaledVector(u, middle - HAND); return out; }

/* a flat ring as wide as a pencil line round the head: x, y on the rim, then the way out */
function ring(N = 180) {
  const p = [], n = [], ix = [], rim = outline(N); for (let i = 0; i <= N; i++) { const [x, y, ox, oy] = rim[i % N]; for (const k of [0, 1]) { p.push(x, y, k); n.push(ox, oy); } } for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aOut', new THREE.Float32BufferAttribute(n, 2)); g.setIndex(ix); return g;
}
/* the rings: number i stands where the head was at the i-th share of the stroke, and is seen once the racket has gone on from there */
export function buildRings(S, dyes, sizes, counts) {
  return dyes.map((c, k) => {
    const U = { uHand: { value: new THREE.Vector3() }, uTurn: { value: 0 }, uFrom: { value: 0 }, uEnd: { value: 1 }, uTo: { value: 0 }, uHead: { value: sizes[k] }, uDye: { value: new THREE.Vector3(...c) }, uGlow: { value: 0 } }, g = ring(); g.instanceCount = counts[k];
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`attribute vec2 aOut; uniform vec3 uHand; uniform float uTurn,uFrom,uEnd,uTo,uHead; varying float vK;
        void main(){ float a=mix(uFrom,uEnd,float(gl_InstanceID)/${counts[k].toFixed(1)}), past=uTo-a; vK=smoothstep(.0,.05,past)*exp(-max(past,0.)*2.6);
          vec2 p=vec2(position.x*uHead,6.75-(6.75-position.y)*uHead)+aOut*position.z*.016; vec3 d=vec3(sin(uTurn),0.,cos(uTurn)), y=vec3(0.,1.,0.)*cos(a)+d*sin(a), n=vec3(0.,-1.,0.)*sin(a)+d*cos(a); gl_Position=projectionMatrix*viewMatrix*vec4(uHand+cross(y,n)*p.x+y*(p.y-${HAND.toFixed(3)}),1.); }`,
      fragmentShader: 'uniform vec3 uDye; uniform float uGlow; varying float vK; void main(){ float k=clamp(vK*uGlow,0.,1.); gl_FragColor=vec4(uDye*1.5*k,k*.92); }' }));
    m.frustumCulled = false; m.renderOrder = 13; m.visible = false; S.scene.add(m); return { U, mesh: m, show(on) { m.visible = on; } };
  });
}
/* one such ring that stands still: the head of another racket, to compare */
export function buildOutline(S, c) { const m = new THREE.Mesh(ring(), new THREE.ShaderMaterial({ uniforms: { uDye: { value: new THREE.Vector3(...c) }, uK: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec2 aOut; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy+aOut*position.z*.016,0.,1.); }', fragmentShader: 'uniform vec3 uDye; uniform float uK; void main(){ gl_FragColor=vec4(uDye*1.5,uK); }' })); m.geometry.instanceCount = 1; m.frustumCulled = false; m.renderOrder = 14; m.visible = false; S.scene.add(m); return m; }
