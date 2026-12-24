/* STILL, as it stands on the home page: the needle has gone through a fold of ivory cloth, its thread hangs in the air.
   From the side it is a tangle; when it has turned to face you, it is the logo. */

import { THREE, PI, clamp, mix, ease, glide } from '../lab/kit.js';
import { jersey, paint } from './cloth.js';
import { LONG, EYE, THREAD, needleGeometry, butterfly } from './needle.js';

const K = 0.0447, FOOT = 0.10;                                                       // 1 mm of the page = K here; the point has gone through and ends inside the cloth

export function build(S, { phone = false } = {}) {
  const group = new THREE.Group(), turn = new THREE.Group(); group.add(turn);

  /* needle and thread stand along +y; in needle.js they lie along +z */
  const stand = new THREE.Group(); stand.rotation.x = -PI / 2; stand.scale.setScalar(K); stand.position.y = FOOT; turn.add(stand);
  const steel = S.std({ color: 0xe2ddd3, metalness: 0.85, roughness: 0.27 }, 2.1), g = needleGeometry(0.085);
  /* the room is violet, and steel mirrors all of it: this needle keeps the light, the dark and the warmth of the fire, but not the violet */
  steel.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 c=outgoingLight; float l=dot(c,vec3(.30,.52,.18)), cold=clamp((c.b-c.r)/max(l,1e-4)*2.2+.25,0.,1.); outgoingLight=mix(c,l*vec3(1.05,1.,.94),cold); }\n#include <opaque_fragment>`); };
  for (const k of ['head', 'shaft']) { const m = S.add(g[k], steel, stand); m.scale.set(1.25, 1.25, 1); }                                          // a little stronger than on the page: it is seen from further away
  const b = butterfly(420), pts = []; for (let i = 0; i < b.n; i++) pts.push(new THREE.Vector3(b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2] + EYE));
  const rose = S.phys({ color: 0xcf9d97, roughness: 0.62, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xf2c9c2), emissive: 0x7a4540, emissiveIntensity: 0.75 }, 0.22);        // it keeps its own colour in the fire light
  const line = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), phone ? 520 : 960, THREAD * 1.6, 9);
  { /* the twist, as a ripple in the tube */ const p = line.attributes.position, n = line.attributes.normal, u = line.attributes.uv; for (let i = 0; i < p.count; i++) { const w = 0.046 * Math.sin(u.getY(i) * PI * 6 + u.getX(i) * 620); p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w); } }
  S.add(line, rose, stand);

  /* the cloth: a square of ivory knit that has fallen over a small rise. In the middle it stands up round the needle, towards the edge it lies in folds */
  const N = phone ? 64 : 96, cloth = new THREE.PlaneGeometry(2, 2, N, N), p = cloth.attributes.position, bend = (a) => 0.5 + 0.5 * Math.sin(a * 5 + 1.5 * Math.sin(a * 2 + 0.6) + 0.7);
  const hill = (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x), f = bend(a), out = ease(r, 0.16, 0.95); return 0.40 * Math.exp(-((r / 0.34) ** 2)) * (0.86 + 0.14 * f) + 0.21 * f * f * out * (1 - 0.42 * ease(r, 0.78, 1.25)) + 0.045 * (0.5 + 0.5 * Math.sin(a * 13 + 4 * r)) * out * (1 - 0.6 * f) + 0.012; };
  for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), k = 1 - 0.13 * u * u * v * v, a = Math.atan2(v, u), pull = 1 - 0.055 * bend(a) * Math.max(Math.abs(u), Math.abs(v)) ** 2, x = u * 1.12 * k * pull + 0.02 * Math.sin(v * 5), y = v * 0.98 * k * pull + 0.02 * Math.sin(u * 6 + 1); p.setXYZ(i, x, y, hill(x, y)); }
  cloth.rotateX(-PI / 2); cloth.computeVertexNormals();
  /* the last row of stitches comes up from the edge to the needle */
  { const q = [], way = (t) => { const a = mix(3.75, 4.62, t), r = mix(1.02, 0.075, t); return [Math.cos(a) * r, Math.sin(a) * r]; }, R = 0.0175, n = 7;
    for (let i = 0; i < n; i++) { const pts = []; for (let j = 0; j <= 6; j++) { const [x, y] = way((i + 0.14 + 0.62 * j / 6) / n), e = Math.sin(j / 6 * PI); pts.push(new THREE.Vector3(x, hill(x, y) + R * mix(-0.6, 0.9, Math.sqrt(e)), -y)); } q.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, R, 7)); }
    for (const g of q) S.add(g, rose, group); }
  const flat = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); flat.needsUpdate = true;
  const ivory = S.phys({ color: 0xbfb29b, roughness: 0.95, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xe9dcc4), normalMap: flat, normalScale: new THREE.Vector2(0.9, 0.9), side: THREE.DoubleSide }, 0.55); S.add(cloth, ivory, group);
  { const uv = cloth.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3.3, uv.getY(i) * 2.9); }
  jersey(S, phone ? 512 : 1024).then((j) => {                                         // the same knit as on the page, as an ordinary normal map; it arrives a moment later
    const n = paint(S, phone ? 512 : 1024, phone ? 512 : 1024, 'uniform sampler2D tA; void main(){ vec4 a=texture2D(tA,vUv); vec2 m=a.gb*2.-1.; gl_FragColor=vec4(m*.5+.5,.5+.5*sqrt(max(0.,1.-dot(m,m))),1.); }', { tA: { value: j.a } });
    for (const t of [j.h, j.a, j.b]) t.dispose(); ivory.normalMap = n; S.touch();
  });

  return { group, tick(dt, k, clock) {
    turn.rotation.y = mix(-0.95, 0, glide(k, 0, 0.42)) + 0.22 * glide(k, 0.62, 1);     // a tangle, then the logo, then it turns away
    stand.position.y = FOOT + 0.006 * Math.sin(clock * 0.9);
  } };
}
