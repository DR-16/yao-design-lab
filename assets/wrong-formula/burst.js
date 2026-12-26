/* The Wrong Formula · when the Moon hits the Earth. Grains, crumbs and a cloud, thrown once and then left to gravity:
   where each of them is depends only on the time since the blow, so scrolling back puts the Moon together again. */

import { THREE, PI, clamp, mix, ease } from '../lab/kit.js';

export const G = 9.8 * 0.62;                                   // units are 10 cm; slower than life, so that the eye can follow

/* floor(x, z) → height of what is under it. Returns when a throw lands on it */
function landing(p, v, floor) {
  let t = 0; for (let i = 0; i < 90; i++) { t += 0.045; const y = p[1] + v[1] * t - 0.5 * G * t * t, f = floor(p[0] + v[0] * t, p[2] + v[2] * t); if (y < f) { const a = 0.5 * G, b = -v[1], c = f - p[1]; return Math.max(0.01, (b * -1 + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a)); } } return t;
}

export function buildBurst(S, C, { at, inward, radius, floor, phone = false, light = 1.15 }) {
  let sd = 4711; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, group = new THREE.Group(), N = new THREE.Vector3(...inward).normalize(), back = N.clone().negate(), side = new THREE.Vector3(-N.y, N.x, 0), out = new THREE.Vector3(0, 0, 1);
  const aim = (spread) => { const a = rnd() * PI * 2, s = Math.pow(rnd(), 0.6) * spread, v = back.clone().multiplyScalar(0.55 + 0.5 * rnd()).addScaledVector(side, Math.cos(a) * s * 1.5).addScaledVector(out, Math.sin(a) * s * 0.9 + 0.12); return v; };
  /* grains */
  const grains = C.dust(phone ? 1500 : 3200, () => { const v = aim(1.0), k = 0.7 + 5.4 * Math.pow(rnd(), 2.2), p = [at[0] + (rnd() - 0.5) * radius, at[1] + (rnd() - 0.5) * radius, at[2] + (rnd() - 0.5) * radius * 1.4], w = [v.x * k, v.y * k + 0.9 * rnd(), v.z * k * 0.8]; return { p, v: w, born: rnd() * 0.10, land: landing(p, w, floor), size: 0.012 + 0.050 * Math.pow(rnd(), 3) }; }, { gravity: G, light }); group.add(grains);
  /* crumbs: the Moon in pieces */
  const n = phone ? 34 : 60, geo = new THREE.IcosahedronGeometry(1, 1); { const p = geo.attributes.position, h = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((q) => q.toFixed(3)).join(); h[k] = h[k] || 0.70 + 0.55 * rnd(); p.setXYZ(i, p.getX(i) * h[k], p.getY(i) * h[k] * 0.82, p.getZ(i) * h[k]); } geo.computeVertexNormals(); }
  const crumbs = new THREE.InstancedMesh(geo, C.stick({ tooth: 1.1, deep: 0.03 }), n), o = new THREE.Object3D(), list = []; crumbs.castShadow = crumbs.receiveShadow = true; crumbs.frustumCulled = false; group.add(crumbs);
  for (let i = 0; i < n; i++) { const big = Math.pow(rnd(), 1.5), s = radius * mix(0.10, 0.40, big), a = rnd() * PI * 2, b = Math.acos(2 * rnd() - 1), r = (radius - s) * Math.pow(rnd(), 0.4), p = [at[0] + back.x * radius * 0.4 + Math.sin(b) * Math.cos(a) * r, at[1] + back.y * radius * 0.4 + Math.sin(b) * Math.sin(a) * r, at[2] + Math.cos(b) * r], v = aim(0.75), k = mix(3.4, 1.3, big) * (0.6 + 0.7 * rnd()), w = [v.x * k, v.y * k + 0.8, v.z * k], T = landing([p[0], p[1] - s * 0.6, p[2]], w, floor); list.push({ p, v: w, T, s, r: [rnd() * 6, rnd() * 6, rnd() * 6], w: [(rnd() - 0.5) * 9, (rnd() - 0.5) * 9, (rnd() - 0.5) * 9], hop: 0.16 + 0.12 * rnd() }); }
  /* the cloud */
  const puffs = 16, pg = new THREE.PlaneGeometry(1, 1), cloud = new THREE.InstancedMesh(pg, S.glsl(`varying vec2 vUv; varying float vA,vS; uniform float uT; void main(){ vUv=uv; vS=instanceMatrix[3].x*3.1+instanceMatrix[3].y*1.7; vec4 c=viewMatrix*modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float s=length(instanceMatrix[0].xyz); c.xy+=position.xy*s; vA=clamp(length(instanceMatrix[1].xyz)/s,0.,1.); gl_Position=projectionMatrix*c; }`,
    `varying vec2 vUv; varying float vA,vS; uniform sampler2D tGrain; uniform vec3 uInk; void main(){ vec2 q=vUv-.5; float r=length(q)*2.; vec3 g=texture2D(tGrain,vUv*.16+fract(vS)).rgb; float a=smoothstep(1.,.12,r+(g.b-.5)*.9)*(.35+.9*g.b); gl_FragColor=vec4(uInk*(.80+.35*(vUv.y-.4)+.25*(.5-vUv.x)),a*vA); }`,
    { tGrain: C.tGrain, uInk: { value: new THREE.Color(0.80, 0.78, 0.72).multiplyScalar(light * 0.62) } }, { transparent: true, depthWrite: false }), puffs); cloud.frustumCulled = false; cloud.renderOrder = 8; group.add(cloud);
  const puff = Array.from({ length: puffs }, () => { const v = aim(1.1); return { v: v.multiplyScalar(0.5 + 1.5 * rnd()), s: 0.5 + 1.0 * rnd(), z: rnd() * 0.5 }; });

  /* t: seconds since the blow */
  function set(t, k = 1) {      // k: how much of it is still there
    group.visible = t > 0 && k > 0.01; if (!group.visible) return; grains.U.uT.value = t; grains.U.uK.value = k;
    list.forEach((c, i) => { let u = Math.min(t, c.T), y = c.p[1] + c.v[1] * u - 0.5 * G * u * u, x = c.p[0] + c.v[0] * u, z = c.p[2] + c.v[2] * u, spin = u; if (t > c.T) { const vy = Math.abs(c.v[1] - G * c.T) * c.hop, T2 = 2 * vy / G, q = Math.min(t - c.T, T2); y += vy * q - 0.5 * G * q * q; x += c.v[0] * q * 0.35; z += c.v[2] * q * 0.35; spin += q * 0.5; } o.position.set(x, y, z); o.rotation.set(c.r[0] + c.w[0] * spin, c.r[1] + c.w[1] * spin, c.r[2] + c.w[2] * spin); o.scale.setScalar(c.s * k); o.updateMatrix(); crumbs.setMatrixAt(i, o.matrix); }); crumbs.instanceMatrix.needsUpdate = true;
    puff.forEach((c, i) => { const k = 1 - Math.exp(-t * 1.9), a = ease(t, 0, 0.10) * Math.exp(-t * 0.95) * 0.42; o.position.set(at[0] + c.v.x * k, at[1] + c.v.y * k - 0.18 * t * t * 0.5, at[2] + 0.4 + c.v.z * k + c.z); o.rotation.set(0, 0, 0); const s = c.s * (0.5 + 1.9 * k); o.scale.set(s, s * Math.max(a, 1e-4), 1); o.updateMatrix(); cloud.setMatrixAt(i, o.matrix); }); cloud.instanceMatrix.needsUpdate = true;
  }
  /* the same throw over another floor: when every piece of it lies still there */
  function onto(under) {
    const { position: P, aV: V, aR: R } = grains.geometry.attributes, three = (q, i) => [q.getX(i), q.getY(i), q.getZ(i)]; for (let i = 0; i < R.count; i++) R.setY(i, landing(three(P, i), three(V, i), under)); R.needsUpdate = true;
    for (const c of list) c.T = landing([c.p[0], c.p[1] - c.s * 0.6, c.p[2]], c.v, under);
  }
  return { group, set, onto, grains, crumbs, cloud };
}
