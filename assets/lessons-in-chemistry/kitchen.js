/* Lessons in Chemistry · the second room: the television kitchen.
   Same coordinates as the laboratory: the thermometer stands on x = 0, z = 0 and does not move
   when the room changes. The cooker and the long counter are the front of the set (layer FG),
   the wall with the refrigerator, the blackboard and the shelves is behind it (layer BG).
   Counter top y = 1.42, floor y = -7.6. Stations along the counter: pan x = 0, letters x = 6.5, five flasks x = 19 */

import { THREE, NOISE, PI, mix, clamp, FG, BG } from '../lab/kit.js';
import { Batch, box, cyl, lathe, ring, ball, tube, bar, plate, roundRect } from './parts.js';
import { steamMaterial } from './glass.js';
import { buildSheets, formula } from './paper.js';
import { buildFive } from './five.js';
import { TOP, FLOOR, MAIL, FIVE, HOLD, HAND, PRINT } from './plan.js';

const WALL = -17, FRIDGE_Z = -10.4;
const LANTERNS = [[[-6.2, 11.2, 5.2], [4.6, 1.8, 0.2], 1.0, 0.86], [[26.0, 12.4, 6.5], [18.6, 2.2, -0.6], 1.0, 0.86]];                        // where they hang, what they are pointed at, size, how far down the shaft of light can be seen

/* built in a few steps with a pause between them, so that the first room keeps moving meanwhile */
export async function buildKitchen(S, { room2, pause = async () => {} }) {
  const { scene, bake, add, std, phys, glsl, onLayers, cv, tex, rnd, phone } = S;
  const kit = new THREE.Group(), back = new THREE.Group(); kit.visible = false; scene.add(kit); kit.add(back);

  /* ------------------------------------------------------------- materials */
  const mint = phys({ color: 0xb5cda9, roughness: 0.34, clearcoat: 0.42, clearcoatRoughness: 0.20 }, 0.75), cream = phys({ color: 0xe4dcc3, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.16 }, 0.65);
  const chrome = std({ color: 0xd4d6cf, metalness: 1, roughness: 0.16 }, 1.2), nickel = std({ color: 0xc9ccc4, metalness: 1, roughness: 0.24 }, 1.2), black = std({ color: 0x101311, roughness: 0.55, metalness: 0.2 }, 0.7), steelDark = std({ color: 0x2b302d, roughness: 0.45, metalness: 0.7 }, 0.9), cork = std({ color: 0x8a5d36, roughness: 0.85 }, 0.3);
  const cabinet = phys({ color: 0xe4dcc3, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.16 }, 0.65);                                   // the same cream on the counter: the lamps hang high, so it gets darker towards the floor
  cabinet.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHigh=(modelMatrix*vec4(position,1.)).y;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=mix(.30,1.,smoothstep(-7.8,.2,vHigh));'); };
  const lino = bake(1024, 1024, `vec2 p=vUv*vec2(6.,6.); float m=fbm(p*1.7)+.5*fbm(p*6.+4.), f=vn(p*70.); c=mix(vec3(.0135,.034,.024),vec3(.026,.058,.041),m*.7)*(.86+.28*f);`);
  const topMat = phys({ map: lino, roughness: 0.50, clearcoat: 0.18, clearcoatRoughness: 0.42 }, 0.45);

  /* -------------------------------------------------------------- the counter */
  const B = new Batch(S, kit), X0 = 1.5, X1 = 23.6, CW = X1 - X0, CX = (X0 + X1) / 2;
  { const g = box(CW, 0.22, 6.7, 0.07, 3), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 7, p.getZ(i) / 7); B.put(g, topMat, [CX, TOP - 0.11, -1.30]); }
  for (const dy of [-0.05, -0.11, -0.17]) B.put(bar([X0, TOP + dy, 2.055], [X1 + 0.02, TOP + dy, 2.055], 0.020, 8), chrome);                                                  // ribbed metal edge of the fifties
  B.put(box(0.06, 0.24, 6.7, 0.02), chrome, [X1 + 0.02, TOP - 0.11, -1.30]);
  B.put(box(CW, 7.9, 6.0, 0.05), cabinet, [CX, TOP - 0.24 - 3.95, -1.20]); B.put(box(CW, 0.85, 5.4, 0.03), black, [CX, FLOOR + 0.42, -1.35]);
  { const doors = 6, w = CW / doors; for (let i = 0; i < doors; i++) { const x = X0 + w * (i + 0.5); const D = w - 0.14, F = (cy, h, s) => {                                                    // a frame out of one piece, and a panel set back in it
      const e = 0.028, f = roundRect(D - 2 * e, h - 2 * e, 0.03), c = [(D - 2 * s) / 2 + e, (h - 2 * s) / 2 + e], hole = new THREE.Path(); hole.moveTo(-c[0], -c[1]); hole.lineTo(-c[0], c[1]); hole.lineTo(c[0], c[1]); hole.lineTo(c[0], -c[1]); hole.closePath(); f.holes.push(hole);
      B.put(plate(f, 0.10, e, 2, 6), cabinet, [x, cy, 1.75]); B.put(box(D - 2 * s + 0.04, h - 2 * s + 0.04, 0.06, 0), cabinet, [x, cy, 1.79]); }; F(TOP - 1.10, 1.35, 0.17); F(TOP - 4.52, 5.2, 0.40); B.put(box(1.1, 0.10, 0.12, 0.04), chrome, [x, TOP - 1.10, 1.94]); B.put(box(1.1, 0.10, 0.12, 0.04), chrome, [x, TOP - 2.32, 1.94]); } }

  /* --------------------------------------------------------------- the cooker */
  const SX = -2.3, SW = 7.6;                                                       // from -6.1 to 1.5
  { B.put(box(SW, 0.26, 6.8, 0.12, 4), mint, [SX, TOP - 0.13, -1.25]); B.put(box(SW - 0.04, 8.3, 6.3, 0.14, 3), mint, [SX, TOP - 0.2 - 4.15, -1.15]); B.put(box(SW - 0.1, 0.5, 5.4, 0.03), black, [SX, FLOOR + 0.25, -1.35]);
    B.put(box(SW - 0.35, 0.92, 0.16, 0.07, 3), cream, [SX, TOP - 0.80, 2.02]); B.put(bar([SX - SW / 2 + 0.1, TOP - 1.36, 2.04], [SX + SW / 2 - 0.1, TOP - 1.36, 2.04], 0.035, 10), chrome);
    for (let i = 0; i < 5; i++) { const x = SX + (i - 2) * 1.38; B.put(cyl(0.27, 0.30, 0.10, 36), chrome, [x, TOP - 0.80, 2.14], [PI / 2, 0, 0]); B.put(cyl(0.21, 0.25, 0.26, 36), black, [x, TOP - 0.80, 2.28], [PI / 2, 0, 0]); B.put(box(0.07, 0.40, 0.10, 0.03), cream, [x, TOP - 0.80, 2.42], [0, 0, i === 3 ? -0.9 : 0]); }
    B.put(box(SW - 0.5, 4.9, 0.20, 0.16, 4), mint, [SX, TOP - 4.10, 2.02]); B.put(box(3.7, 1.9, 0.08, 0.20, 4), black, [SX, TOP - 4.35, 2.12]); for (const [w, h, x, y] of [[3.9, 0.07, 0, 0.97], [3.9, 0.07, 0, -0.97], [0.07, 1.95, 1.93, 0], [0.07, 1.95, -1.93, 0]]) B.put(box(w, h, 0.07, 0.03), chrome, [SX + x, TOP - 4.35 + y, 2.16]);
    B.put(tube([[SX - 3.0, TOP - 2.10, 2.10], [SX - 3.0, TOP - 2.10, 2.42], [SX - 2.6, TOP - 2.10, 2.50], [SX + 2.6, TOP - 2.10, 2.50], [SX + 3.0, TOP - 2.10, 2.42], [SX + 3.0, TOP - 2.10, 2.10]], 0.085, 70, 12), chrome); B.put(box(SW - 0.5, 1.15, 0.18, 0.10, 3), mint, [SX, TOP - 7.32, 2.02]); B.put(box(2.2, 0.10, 0.12, 0.04), chrome, [SX, TOP - 7.12, 2.16]);
    /* the panel at the back, with its clock */
    B.put(box(SW, 2.0, 0.55, 0.20, 5), mint, [SX, TOP + 0.92, -4.35]); B.put(box(SW - 0.5, 0.05, 0.50, 0.02), chrome, [SX, TOP + 1.95, -4.35]); B.put(ring(0.52, 0.055, 48, 10), chrome, [SX, TOP + 1.05, -4.05]); B.put(cyl(0.50, 0.50, 0.05, 48), cream, [SX, TOP + 1.05, -4.07], [PI / 2, 0, 0]); B.put(box(0.035, 0.30, 0.02, 0.01), black, [SX, TOP + 0.92, -4.03]); B.put(box(0.03, 0.40, 0.02, 0.01), black, [SX, TOP + 1.24, -4.03]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; B.put(box(0.026, i % 3 ? 0.07 : 0.12, 0.02, 0.005), black, [SX + Math.sin(a) * 0.40, TOP + 1.05 + Math.cos(a) * 0.40, -4.035], [0, 0, -a]); } for (const x of [-2.2, 2.2]) { B.put(box(1.5, 0.62, 0.06, 0.06, 3), cream, [SX + x, TOP + 1.05, -4.06]); for (let i = -2; i <= 2; i++) { const X = SX + x + i * 0.27, Y = TOP + 0.98; B.put(cyl(0.098, 0.100, 0.03, 32), chrome, [X, Y, -4.018], [PI / 2, 0, 0]); B.put(lathe([[0, 0], [0.080, 0], [0.074, 0.10], [0.062, 0.115], [0, 0.118]], 32), black, [X, Y, -4.005], [PI / 2, 0, 0]); B.put(box(0.012, 0.056, 0.012, 0.003), cream, [X, Y + 0.030, -3.886]); B.put(box(0.018, 0.09, 0.02, 0.004), black, [X, TOP + 1.20, -4.025]); } } }
  /* four places to cook: drip bowl, burner, iron grate */
  const iron = std({ color: 0x141716, roughness: 0.62, metalness: 0.35 }, 0.7), PANC = [0.12, 0.10];
  for (const [x, z] of [[PANC[0], PANC[1]], [-4.45, 0.10], [PANC[0], -2.75], [-4.45, -2.75]]) {
    B.put(lathe([[1.17, 0.0], [1.155, 0.030], [1.11, 0.050], [1.03, 0.046], [0.80, 0.012], [0.40, 0.008], [0.0, 0.008]], 56), chrome, [x, TOP, z]); B.put(lathe([[0, 0.17], [0.40, 0.17], [0.46, 0.14], [0.46, 0.09], [0.36, 0.05], [0.30, 0.0]].reverse(), 48), black, [x, TOP, z]);
    B.put(ring(1.12, 0.045, 56, 8), iron, [x, TOP + 0.13, z], [PI / 2, 0, 0]); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; B.put(box(0.94, 0.085, 0.09, 0.025), iron, [x + Math.cos(a) * 0.72, TOP + 0.185, z - Math.sin(a) * 0.72], [0, a, 0]); }
  }
  /* the ring stand, brought along from the laboratory */
  { const ST = [1.78, -0.78], b = (y) => { B.put(box(0.26, 0.30, 0.24, 0.05), steelDark, [ST[0], y, ST[1]]); B.put(cyl(0.035, 0.035, 0.30, 12), nickel, [ST[0] + 0.20, y, ST[1]], [0, 0, PI / 2]); B.put(box(0.05, 0.22, 0.09, 0.02), nickel, [ST[0] + 0.36, y, ST[1]]); };
    B.put(box(2.15, 0.17, 1.35, 0.07, 3), steelDark, [2.66, TOP + 0.09, ST[1]]); B.put(cyl(0.16, 0.20, 0.22, 24), steelDark, [ST[0], TOP + 0.26, ST[1]]); B.put(cyl(0.062, 0.062, 6.9, 24), nickel, [ST[0], TOP + 3.55, ST[1]]);
    const y = HOLD; b(y); B.put(bar([ST[0] - 0.05, y, ST[1]], [0.16, y, -0.07], 0.038, 16), nickel); B.put(box(0.18, 0.13, 0.20, 0.03), nickel, [0.12, y, -0.04], [0, 0.42, 0]); B.put(cyl(0.095, 0.095, 0.16, 20), cork, [0, y, 0]); }
  { const [tw, g] = cv(256, 384); g.fillStyle = '#e6dcc0'; g.fillRect(0, 0, 256, 384); g.fillStyle = 'rgba(190,96,20,.55)'; for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 16, 0, 32, 384); for (let i = 0; i < 6; i++) g.fillRect(0, i * 64 + 16, 256, 32);
    const t = new THREE.PlaneGeometry(1.7, 3.0, 40, 30), p = t.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = 1.5 - p.getY(i), fold = Math.sin(u * 7.2 + 0.8) * 0.055 * Math.min(1, v * 1.2); if (v < 0.30) { const a = v / 0.30 * PI; p.setXYZ(i, u, 0.10 * Math.sin(a) + 0.0, 0.11 * -Math.cos(a)); } else p.setXYZ(i, u * (1 - 0.05 * (v - 0.3)) + 0.02 * Math.sin(v * 2), -(v - 0.30), 0.11 + fold + 0.02 * v); } t.computeVertexNormals();
    const m = add(t, std({ map: tex(tw), roughness: 0.95, side: THREE.DoubleSide }, 0.15), kit); m.position.set(SX + 1.35, TOP - 2.10, 2.50); }
  { const glass = add(lathe([[0.030, 0.265], [0.034, 0.275], [0.050, 0.300], [0.061, 0.325]], 40), phys({ color: 0xdfe6da, roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide }, 1.2), kit, true, false), hg = add(lathe([[0, 0], [0.022, 0.003], [0.040, 0.016], [0.048, 0.045], [0.048, 0.205], [0.040, 0.238], [0.031, 0.262], [0.030, 0.275]], 40), phys({ color: 0xb4bcb6, metalness: 0.42, roughness: 0.20, clearcoat: 1, clearcoatRoughness: 0.05 }, 1.6), kit, true, false); for (const o of [glass, hg]) o.position.set(0, 1.735, 0); }
  const front = B.flush();

  await pause();
  /* ---------------------------------------------------------------- the pan */
  const PY = 1.655, pan = new THREE.Group(); pan.position.set(PANC[0], PY, PANC[1]); kit.add(pan);
  const seasoned = bake(1024, 1024, `vec2 p=(vUv-.5)*2.; float r=length(p), a=atan(p.y,p.x); float n=fbm(p*5.+3.), s=fbm(vec2(a*3.,r*22.)), pit=vn(p*170.);
    c=vec3(.0105,.0098,.0090)*(.75+.6*n)+vec3(.012,.008,.005)*smoothstep(.45,.75,s); c*=.86+.26*pit;`), seasonedR = bake(1024, 1024, `vec2 p=(vUv-.5)*2.; float r=length(p); float oil=smoothstep(.34,.62,fbm(p*2.6+8.)); c=vec3(mix(.56,.17,oil*smoothstep(.98,.60,r))+.10*(vn(p*150.)-.5));`, { colorSpace: THREE.NoColorSpace });
  const castIron = phys({ map: seasoned, roughnessMap: seasonedR, roughness: 1, metalness: 0.15, clearcoat: 0.0 }, 0.9);
  { const flat = (g) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.7 + 0.5, p.getZ(i) / 2.7 + 0.5); return g; };
    const b = new Batch(S, pan); b.put(flat(lathe([[0, 0], [0.98, 0], [1.03, 0.02], [1.255, 0.40], [1.285, 0.425], [1.275, 0.45], [1.235, 0.445], [1.195, 0.40], [1.01, 0.095], [0.955, 0.068], [0.80, 0.060], [0, 0.058]], phone ? 72 : 112)), castIron);
    const s = new THREE.Shape(); s.moveTo(1.18, -0.17); s.bezierCurveTo(1.55, -0.10, 2.3, -0.11, 2.75, -0.17); s.absarc(2.78, 0, 0.17, -PI / 2, PI / 2); s.bezierCurveTo(2.3, 0.11, 1.55, 0.10, 1.18, 0.17); const hole = new THREE.Path(); hole.absellipse(2.72, 0, 0.115, 0.06, 0, PI * 2); s.holes.push(hole);
    const h = plate(s, 0.05, 0.028, 3); h.rotateX(-PI / 2); h.rotateY(-2.18); h.translate(0, 0.345, 0); b.put(flat(h), castIron); b.flush(); }

  /* ---------------------------------------------------------------- the egg
     one mesh for the white: a thin rounded puddle, thicker around the yolk. uCook 0 → 1 lets it set, rim first. */
  const EGG = [0.36, 0.30], cook = { value: 0 }, eggU = { uCook: cook, uTime: S.U.time, uYolk: { value: new THREE.Vector2(0.06, -0.05) } };
  const outline = (a) => 0.70 + 0.075 * Math.sin(2 * a + 0.8) + 0.055 * Math.sin(3 * a + 2.4) + 0.030 * Math.sin(5 * a + 0.4) + 0.018 * Math.sin(9 * a + 1.1);
  const eggHeight = (x, z, rho) => { const e = 0.050 * Math.sqrt(Math.max(0, 1 - Math.pow(rho, 7))), d = Math.hypot(x - 0.06, z + 0.05), t = clamp((0.54 - d) / 0.42); return e + 0.085 * t * t * (3 - 2 * t); };
  const white = new THREE.Group(); white.position.set(EGG[0] - PANC[0], 0.060, EGG[1] - PANC[1]); pan.add(white);
  { const NR = phone ? 26 : 44, NA = phone ? 110 : 200, pos = [], uv = [], idx = []; for (let j = 0; j <= NR; j++) { const rho = Math.pow(j / NR, 0.62); for (let i = 0; i <= NA; i++) { const a = i / NA * PI * 2, r = outline(a) * rho, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, eggHeight(x, z, rho), z); uv.push(rho, a / (PI * 2)); } }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal; for (let j = 0; j <= NR; j++) { const a = j * (NA + 1), b = a + NA, x = (n.getX(a) + n.getX(b)) / 2, y = (n.getY(a) + n.getY(b)) / 2, z = (n.getZ(a) + n.getZ(b)) / 2; n.setXYZ(a, x, y, z); n.setXYZ(b, x, y, z); }
    const m = phys({ color: 0xffffff, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }, 0.9);
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, eggU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEgg; varying vec2 vRho; uniform float uCook,uTime;' + NOISE)
        .replace('#include <begin_vertex>', 'vEgg=position; vRho=uv; float set_=smoothstep(uv.x-.30,uv.x+.02,1.-(1.-uCook)*1.0); vec3 transformed=position; transformed.y+=(vn(position.xz*9.+3.)-.42)*.030*set_*smoothstep(1.,.8,uv.x)*smoothstep(0.,.3,uv.x)+.010*set_*smoothstep(.78,.98,uv.x)*vn(position.xz*26.);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEgg; varying vec2 vRho; uniform float uCook,uTime; uniform vec2 uYolk; float gSet,gRim,gBub; vec3 gUnder;' + NOISE)
        .replace('#include <map_fragment>', `
          { float rho=vRho.x, nz=(fbm(vEgg.xz*4.5+2.)-.5)*.50+(vn(vEgg.xz*17.)-.5)*.07, d=length(vEgg.xz-uYolk);
            float reach=mix(1.22,-.42,uCook), q0=rho+nz*.5-.20*smoothstep(.56,.26,d); gSet=smoothstep(reach-.10,reach+.34,q0);                 // how far in from the rim it has turned white
            gRim=smoothstep(.905,1.,rho+nz*.20)*smoothstep(.74,1.,uCook);                                                                     // crisp lace at the very end
            vec2 q=vEgg.xz*6.+vec2(vn(vEgg.xz*9.),vn(vEgg.zx*9.))*1.8; vec3 pan=vec3(.0125,.0112,.0095)*(.6+.9*fbm(q)); float lens=smoothstep(.80,.95,rho)*smoothstep(1.,.965,rho);
            gUnder=pan*1.1+vec3(.052,.050,.030)*(.30+.70*smoothstep(.60,.16,d))+vec3(.16,.14,.08)*lens*.55;                                      // still clear: you look through it at the iron
            float threads=smoothstep(.45,.8,fbm(vEgg.xz*vec2(9.,7.)+nz*3.))*smoothstep(.0,.25,gSet)*(1.-gSet);                                   // cloudy threads run ahead of the front
            vec3 milk=mix(vec3(.30,.335,.30),vec3(.80,.785,.715),smoothstep(.15,.95,gSet)); milk=mix(milk,vec3(.80,.74,.60),smoothstep(.40,.12,d)*.55);
            float k=clamp(pow(gSet,1.15)+threads*.45,0.,1.); diffuseColor.rgb=mix(gUnder,milk,k); diffuseColor.rgb*=1.-.10*smoothstep(.5,.8,fbm(vEgg.xz*11.+9.))*gSet;
            diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.55,.31,.10),vec3(.17,.070,.018),smoothstep(.35,.8,vn(vEgg.xz*40.))),gRim*.88); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.09,.46,gSet)+.25*gRim;')
        .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float t=uTime, ed=smoothstep(.80,.97,vRho.x)*smoothstep(.02,.12,uCook); vec2 c=vEgg.xz*34.; float b1=vn(c+vec2(0.,t*1.7)), b2=vn(c.yx*1.3-vec2(t*2.1,0.)); vec2 g=vec2(vn(vEgg.xz*13.+.05)-vn(vEgg.xz*13.-vec2(.05,0.)),vn(vEgg.xz*13.+7.05)-vn(vEgg.xz*13.+7.))*1.5*(.18+gSet)+vec2(vn(vEgg.xz*30.+.06)-vn(vEgg.xz*30.-.06),vn(vEgg.zx*30.+.06)-vn(vEgg.zx*30.-.06))*1.1*gSet+(vec2(b1,b2)-.5)*.9*ed; normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*.55); }`)
        .replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*gSet*vec3(.030,.032,.024); outgoingLight+=vec3(.95,.45,.05)*(.35+.65*gSet)*exp(-max(0.,length(vEgg.xz-uYolk)-.27)*17.)*.12; #include <opaque_fragment>`.replace('; #include', ';\n#include')); };
    add(g, m, white);
    const yolk = phys({ color: 0xf09400, roughness: 0.20, clearcoat: 1, clearcoatRoughness: 0.03 }, 0.9);
    yolk.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '{ float f=1.-saturate(dot(normal,normalize(vViewPosition))); outgoingLight+=vec3(.95,.30,.004)*(.055+.16*f*f); }\n#include <opaque_fragment>'); };
    const yg = lathe([[0, 0.205], [0.075, 0.202], [0.15, 0.186], [0.215, 0.150], [0.262, 0.098], [0.285, 0.040], [0.285, -0.03]].reverse(), 64); add(yg, yolk, white).position.set(0.06, 0.075, -0.05); }

  /* ------------------------------------------------- gas under the pan, steam over it */
  const gas = glsl('attribute float aI; uniform float uTime; varying vec2 vQ; varying float vI; void main(){ vQ=uv; vI=aI; vec3 c=(modelMatrix*instanceMatrix*vec4(0.,position.y,0.,1.)).xyz; vec3 r=normalize(cross(vec3(0.,1.,0.),cameraPosition-c)); vec4 o=instanceMatrix*vec4(0.,position.y,0.,1.); vec3 out_=normalize(vec3(instanceMatrix[3].x,0.,instanceMatrix[3].z)); vec3 w=c+r*position.x+out_*position.y*position.y*2.6; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', NOISE + `
    uniform float uTime,uGas; varying vec2 vQ; varying float vI; void main(){ float x=abs(vQ.x-.5)*2., y=vQ.y/(uGas*(.80+.20*vn(vec2(vI*7.,uTime*9.)))); float w=.72*sqrt(max(0.,1.-y*y))*(1.-.3*y); float b=smoothstep(w,w*.35,x)*step(y,1.), k=exp(-pow((x-.30*(1.-y*1.7))/.16,2.))*step(y,.60); gl_FragColor=vec4((vec3(.035,.17,.36)*b*(.6+.8*y)+vec3(.16,.62,.90)*k*.9)*.95,1.); }`, { uGas: { value: 1 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  { const g = new THREE.PlaneGeometry(0.13, 0.20, 1, 4); g.translate(0, 0.10, 0); const n = 26; g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => i)), 1)); const m = new THREE.InstancedMesh(g, gas, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const a = i / n * PI * 2; o.position.set(Math.cos(a) * 0.47, 0, Math.sin(a) * 0.47); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.position.set(PANC[0], TOP + 0.10, PANC[1]); m.frustumCulled = false; m.renderOrder = 2; kit.add(m); }
  const steam = steamMaterial(S, 0xc4c0b2);
  { const g = new THREE.PlaneGeometry(2.6, 3.4, 1, 6); g.translate(0, 1.7, 0); const m = add(g, steam, kit, false, false); m.position.set(PANC[0], PY + 0.1, PANC[1] - 0.1); m.renderOrder = 6; }

  await pause();
  /* --------------------------------------------------------------- the letters */
  const [ec] = cv(2048, 1024), envT = tex(ec), PINK = ['#e9e0c8', '#efe8d6', '#dcd8c4', '#d8dfd2', '#e6d6b8', '#f0ead8', '#e2dcc6', '#d5dbd6'];
  const drawLetters = () => { const g = ec.getContext('2d'); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, W = 512, H = 320;
    for (let k = 0; k < 12; k++) { const x = (k % 4) * W, y = Math.floor(k / 4) * 341; g.fillStyle = PINK[k % 8]; g.fillRect(x, y, W, 341);
      if (k > 9) { g.strokeStyle = 'rgba(90,75,40,.38)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + W / 2, y + 190); g.lineTo(x + W, y); g.stroke(); g.beginPath(); g.moveTo(x, y + H); g.lineTo(x + 196, y + 142); g.moveTo(x + W, y + H); g.lineTo(x + W - 196, y + 142); g.stroke(); continue; }                 // some lie face down
      if (k === 3 || k === 7) { for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#a8392c' : '#2c6a5a'; const L = 26; for (const yy of [y, y + H + 5]) { g.beginPath(); g.moveTo(x + i * L, yy); g.lineTo(x + i * L + 14, yy); g.lineTo(x + i * L + 6, yy + 16); g.lineTo(x + i * L - 8, yy + 16); g.fill(); } } }       // air mail
      const sx = x + W - 104, sy = y + 34; g.fillStyle = ['#a8432f', '#2f6b4a', '#7c3b6a', '#3b5d86', '#9a6a1c'][k % 5]; g.fillRect(sx, sy, 72, 88); g.fillStyle = 'rgba(255,250,230,.85)'; g.fillRect(sx + 8, sy + 8, 56, 56); g.fillStyle = ['#a8432f', '#2f6b4a', '#7c3b6a', '#3b5d86', '#9a6a1c'][k % 5]; g.beginPath(); g.arc(sx + 36, sy + 38, 17, 0, 7); g.fill(); g.fillStyle = 'rgba(255,250,230,.95)'; g.font = '500 20px Arial'; g.fillText('3c', sx + 24, sy + 82);
      g.strokeStyle = 'rgba(20,24,22,.55)'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); for (let q = 0; q <= 20; q++) g.lineTo(sx - 150 + q * 8, sy + 24 + i * 13 + Math.sin(q * 0.9) * 4); g.stroke(); } g.beginPath(); g.arc(sx - 190, sy + 48, 42, 0, 7); g.stroke();
      g.fillStyle = k % 3 === 1 ? '#22313a' : k % 3 ? '#1c2420' : '#2a2140'; g.font = `400 ${40 + r() * 8}px ${HAND}`; g.save(); g.translate(x + 120, y + 196); g.rotate((r() - 0.5) * 0.05); g.fillText('Elizabeth Zott', 0, 0); g.font = `400 34px ${HAND}`; g.fillText('KCTV', 34, 50); g.fillText('California', 60, 96); g.restore();
      g.fillStyle = 'rgba(30,34,30,.55)'; for (let i = 0; i < 3; i++) g.fillRect(x + 26, y + 34 + i * 15, 70 + r() * 60, 3.4); }
    envT.needsUpdate = true; };
  drawLetters();
  const mail = []; { const N = phone ? 120 : 210, EW = 1.62, EH = 1.0, cell = 0.10, gx = 90, gz = 56, H = new Float32Array(gx * gz), gauss = () => (rnd() + rnd() + rnd() - 1.5) * 0.9, ix = (x) => clamp(Math.round(x / cell + gx / 2), 0, gx - 1) | 0, iz = (z) => clamp(Math.round(z / cell + gz / 2), 0, gz - 1) | 0;
    for (let i = 0; i < N; i++) { const k = i / N, x = clamp(gauss() * mix(1.9, 2.9, k), -3.1, 3.1), z = clamp(gauss() * mix(1.25, 1.75, k) - 0.1, -1.9, 1.45), yaw = rnd() * PI * 2, c = Math.cos(yaw), s = Math.sin(yaw);
      /* it comes to rest on the best plane through what already lies under it, a little above the mean */
      let m = 0, gu = 0, gv = 0, uu = 0, vv = 0, top = 0, n = 0; for (let a = -3; a <= 3; a++) for (let b = -2; b <= 2; b++) { const u = a / 3 * EW * 0.44, v = b / 2 * EH * 0.42, h = H[iz(z - u * s + v * c) * gx + ix(x + u * c + v * s)]; m += h; gu += h * u; gv += h * v; uu += u * u; vv += v * v; top = Math.max(top, h); n++; }
      m /= n; const tu = clamp(gu / uu * 0.8, -0.30, 0.30), tv = clamp(gv / vv * 0.8, -0.30, 0.30); let lift = 0; for (let a = -3; a <= 3; a++) for (let b = -2; b <= 2; b++) { const u = a / 3 * EW * 0.44, v = b / 2 * EH * 0.42; lift = Math.max(lift, H[iz(z - u * s + v * c) * gx + ix(x + u * c + v * s)] - (m + tu * u + tv * v)); }
      const y = m + lift * 0.42 + 0.014; for (let a = -8; a <= 8; a++) for (let b = -5; b <= 5; b++) { const u = a / 8 * EW * 0.5, v = b / 5 * EH * 0.5, q = iz(z - u * s + v * c) * gx + ix(x + u * c + v * s), h = y + tu * u + tv * v + 0.014; if (h > H[q]) H[q] = Math.min(h, H[q] + 0.045); }
      const up = new THREE.Vector3(-(tu * c + tv * s), 1, Math.max(-0.10, -(-tu * s + tv * c))).normalize(), to = [MAIL[0] + x, TOP + y, MAIL[2] + z];
      mail.push({ to, up: [up.x, up.y, up.z], yaw, cell: Math.floor(rnd() * 12), delay: Math.pow(k, 0.62) * 0.94, from: [Math.min(10.2, to[0] * 0.6 + 1.4 + (rnd() - 0.5) * 11), 10 + rnd() * 3, to[2] + (rnd() - 0.5) * 4 - 1], c1: [Math.min(9.0, to[0] - 0.8 + (rnd() - 0.5) * 7), 7.8, to[2] + (rnd() - 0.5) * 3], c2: [Math.min(8.8, to[0] + (rnd() - 0.5) * 3.2), 4.2 + rnd() * 1.4, to[2] + (rnd() - 0.5) * 1.4] }); } }
  const letters = buildSheets(S, mail, { size: [1.62, 1.0], atlas: envT, cols: 4, rows: 3, thick: 0.022, dur: 0.22, flap: 0.35, segs: [4, 2], rest: true, through: 0, rough: 0.85, env: 0.15 }); kit.add(letters.mesh);
  const five = buildFive(S, { at: FIVE, room: room2 }); kit.add(five.group);
  onLayers(kit, FG);

  await pause();
  /* ================================================================= the wall behind (layer BG) */
  const W = new Batch(S, back, { cast: false, recv: false });
  const tileC = bake(1024, 1024, `vec2 t=vUv*8., f=abs(fract(t)-.5), i=floor(t); float g=smoothstep(.482,.462,max(f.x,f.y)), id=h21(i); vec3 tile=mix(vec3(.46,.53,.40),vec3(.60,.64,.49),id)*(.92+.12*fbm(vUv*40.)); c=mix(vec3(.16,.18,.13),tile,g);`, { wrap: THREE.RepeatWrapping });
  const tileN = bake(1024, 1024, `vec2 t=vUv*8., f=fract(t)-.5, i=floor(t); vec2 e=smoothstep(.40,.48,abs(f))*sign(f); vec2 w=(vec2(h21(i),h21(i+7.))-.5)*.10+(vec2(vn(t*2.),vn(t.yx*2.+5.))-.5)*.05; vec3 n=normalize(vec3(-e*.0+e*.9+w,1.)); c=n*.5+.5;`, { colorSpace: THREE.NoColorSpace, wrap: THREE.RepeatWrapping });
  const tiles = phys({ map: tileC, normalMap: tileN, roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.12 }, 0.5), plaster = std({ color: 0x8fa886, roughness: 0.9 }, 0.2), trim = phys({ color: 0x1d5140, roughness: 0.3, clearcoat: 0.6 }, 0.6), oak = std({ color: 0x8d6a3e, roughness: 0.6 }, 0.35), jade = phys({ color: 0x86b79a, roughness: 0.24, clearcoat: 0.7, clearcoatRoughness: 0.1 }, 0.8), milk = phys({ color: 0xe9e2cc, roughness: 0.3, clearcoat: 0.6 }, 0.7), board = std({ color: 0x14241c, roughness: 0.95 }, 0.15), wood = std({ color: 0x5f4227, roughness: 0.75 }, 0.3);
  const WX0 = -13.5, WX1 = 29.4, WT = 10.4, split = 5.6;
  { const g = new THREE.PlaneGeometry(WX1 - WX0, split - FLOOR), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * (WX1 - WX0) / 8.8, uv.getY(i) * (split - FLOOR) / 8.8); W.put(g, tiles, [(WX0 + WX1) / 2, (split + FLOOR) / 2, WALL]); W.put(box(WX1 - WX0, 0.34, 0.16, 0.05), trim, [(WX0 + WX1) / 2, split + 0.1, WALL + 0.06]); W.put(new THREE.PlaneGeometry(WX1 - WX0, WT - split), plaster, [(WX0 + WX1) / 2, (WT + split) / 2, WALL]); W.put(box(WX1 - WX0 + 0.4, 0.30, 0.5, 0.04), oak, [(WX0 + WX1) / 2, WT + 0.05, WALL - 0.1]); }
  for (let x = WX0; x <= WX1 + 0.1; x += (WX1 - WX0) / 6) W.put(box(0.35, WT - FLOOR, 0.35, 0), wood, [x, (WT + FLOOR) / 2, WALL - 0.45]);                                                 // it is only a set: the back of the wall is bare wood
  /* refrigerator: round shoulders, one big door, a lever */
  const FX = 5.95, FW = 7.0, FH = 15.4, fr = new THREE.Group(); back.add(fr);
  { const cy = FLOOR + 0.35 + FH / 2; W.put(box(FW, FH, 5.9, 0.85, 7), cream, [FX, cy, FRIDGE_Z - 3.0]); W.put(box(FW - 0.16, FH - 2.7, 0.62, 0.30, 6), cream, [FX, cy + 1.22, FRIDGE_Z - 0.16]); W.put(box(FW - 0.16, 2.3, 0.5, 0.22, 5), cream, [FX, cy - FH / 2 + 1.35, FRIDGE_Z - 0.22]);
    W.put(box(FW - 0.9, 0.12, 0.10, 0.04), chrome, [FX, cy - FH / 2 + 2.0, FRIDGE_Z + 0.06]); W.put(box(0.34, 2.5, 0.32, 0.14, 4), chrome, [FX + FW / 2 - 0.62, cy + 1.0, FRIDGE_Z + 0.42]); W.put(box(0.44, 0.5, 0.40, 0.12, 4), chrome, [FX + FW / 2 - 0.62, cy + 2.1, FRIDGE_Z + 0.24]); W.put(box(0.44, 0.5, 0.40, 0.12, 4), chrome, [FX + FW / 2 - 0.62, cy - 0.1, FRIDGE_Z + 0.24]); W.put(box(FW - 1.2, 0.5, 4.8, 0.05), black, [FX, FLOOR + 0.3, FRIDGE_Z - 3.2]); }
  /* the note on its door */
  const [fc] = cv(640, 768), noteT = tex(fc), drawNote = () => { const g = fc.getContext('2d'); g.fillStyle = '#fbf6e4'; g.fillRect(0, 0, 640, 768); g.strokeStyle = 'rgba(58,138,58,.28)'; g.lineWidth = 2; for (let y = 96; y < 768; y += 74) { g.beginPath(); g.moveTo(0, y); g.lineTo(640, y); g.stroke(); } g.fillStyle = '#1c2b26'; g.textBaseline = 'alphabetic'; g.font = `400 78px ${HAND}`; g.fillText("don't forget", 56, 214); g.fillText('the egg', 56, 322); g.font = `400 164px ${HAND}`; g.fillText('78 °C', 52, 566); g.strokeStyle = 'rgba(214,110,4,.9)'; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(54, 640); g.bezierCurveTo(200, 612, 380, 668, 586, 622); g.stroke(); noteT.needsUpdate = true; };
  drawNote();
  { const g = new THREE.PlaneGeometry(1.75, 2.1, 8, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.02 + 0.10 * Math.pow(clamp((-y - 0.1) / 0.95), 2) * (0.6 + 0.4 * x)); } g.computeVertexNormals(); const m = add(g, std({ map: noteT, roughness: 0.85, side: THREE.DoubleSide }, 0.15), back, false, true); m.position.set(3.95, 5.95, FRIDGE_Z + 0.16); m.rotation.z = 0.045; W.put(cyl(0.13, 0.15, 0.10, 24), trim, [3.95, 6.86, FRIDGE_Z + 0.24], [PI / 2, 0, 0]); }
  { const [sc, h] = cv(128, 160), w = h.createImageData(128, 160); for (let y = 0; y < 160; y++) for (let x = 0; x < 128; x++) { const dx = Math.max(0, Math.abs(x - 63.5) - 46) / 18, dy = Math.max(0, Math.abs(y - 79.5) - 62) / 18, k = Math.max(0, 1 - Math.hypot(dx, dy)); w.data[(y * 128 + x) * 4 + 3] = 150 * k * k; } h.putImageData(w, 0, 0);
    const m = add(new THREE.PlaneGeometry(2.30, 2.70), new THREE.MeshBasicMaterial({ map: tex(sc), transparent: true, depthWrite: false, color: 0x1c1a10 }), back, false, false); m.position.set(4.03, 5.83, FRIDGE_Z + 0.157); m.rotation.z = 0.045; m.renderOrder = 1; }                  // the shadow of the note
  /* window with a cafe curtain, on the left */
  const day = glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', NOISE + 'uniform float uK; varying vec2 vUv; void main(){ float h=vUv.y; vec3 c=mix(vec3(1.,.70,.30),vec3(.50,.66,.40),smoothstep(.30,1.,h)); float t=smoothstep(.42,.34,h+.10*fbm(vUv*vec2(6.,3.))); c=mix(c,vec3(.05,.16,.09),t); gl_FragColor=vec4(c*uK,1.); }', { uK: { value: 0.9 } });
  { const x = -6.4, y = 5.0; const m = add(new THREE.PlaneGeometry(6.6, 6.2), day, back, false, false); m.position.set(x, y, WALL + 0.05); for (const [w, h, dx, dy] of [[7.3, 0.42, 0, 3.25], [7.7, 0.5, 0, -3.3], [0.42, 6.6, 3.4, 0], [0.42, 6.6, -3.4, 0], [0.22, 6.4, 0, 0], [6.6, 0.22, 0, 0.3]]) W.put(box(w, h, 0.42, 0.05), milk, [x + dx, y + dy, WALL + 0.2]);
    const cloth = std({ color: 0xd9d3b4, roughness: 0.95, side: THREE.DoubleSide }, 0.15), g = new THREE.PlaneGeometry(6.7, 3.0, 120, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = (1.5 - p.getY(i)) / 3; p.setZ(i, Math.sin(u * 7.4 + Math.sin(u * 1.7) * 1.2) * (0.10 + 0.14 * v)); } g.computeVertexNormals(); W.put(g, cloth, [x, y - 1.75, WALL + 0.62]); W.put(bar([x - 3.6, y - 0.22, WALL + 0.62], [x + 3.6, y - 0.22, WALL + 0.62], 0.06, 10), chrome); }
  /* blackboard: chemistry in the kitchen */
  const [bc] = cv(1024, 640), chalkT = tex(bc), drawBoard = () => { const g = bc.getContext('2d'); g.fillStyle = '#14261d'; g.fillRect(0, 0, 1024, 640); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(200,220,200,${0.012 + 0.01 * (i % 3)})`; g.beginPath(); g.ellipse((i * 211) % 1024, (i * 137) % 640, 170, 46, i, 0, 7); g.fill(); } g.fillStyle = 'rgba(236,240,222,.92)'; formula(g, 'CH_3COOH', 70, 150, 78); formula(g, 'CH_3COO^- + H^+', 230, 262, 78); g.font = `400 58px ${HAND}`; g.fillText('caramel =', 70, 400); g.fillText('dehydration', 90, 486); g.fillText('+ Maillard reaction', 90, 572); g.strokeStyle = 'rgba(236,240,222,.85)'; g.lineWidth = 6; g.lineCap = 'round'; for (const [y, a, b, h] of [[226, 96, 200, -13], [248, 200, 96, 13]]) { g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.lineTo(b + (a > b ? 18 : -18), y + h); g.stroke(); } g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(760 + Math.cos(i / 6 * PI * 2) * 74, 500 + Math.sin(i / 6 * PI * 2) * 74); g.stroke(); g.beginPath(); g.moveTo(834, 500); g.lineTo(910, 500); g.stroke(); chalkT.needsUpdate = true; };
  drawBoard();
  { const x = 16.4, y = 7.35; const m = add(new THREE.PlaneGeometry(6.2, 3.9), std({ map: chalkT, roughness: 0.95 }, 0.1), back, false, true); m.position.set(x, y, WALL + 0.20); for (const [w, h, dx, dy] of [[6.7, 0.28, 0, 2.05], [6.7, 0.28, 0, -2.05], [0.28, 4.3, 3.2, 0], [0.28, 4.3, -3.2, 0]]) W.put(box(w, h, 0.34, 0.05), oak, [x + dx, y + dy, WALL + 0.18]); W.put(box(5.6, 0.10, 0.5, 0.03), oak, [x, y - 2.22, WALL + 0.42]); }
  /* shelves: pale green glassware, cream tins with green lids */
  { const cup = lathe([[0, 0], [0.24, 0], [0.26, 0.05], [0.42, 0.20], [0.50, 0.50], [0.53, 0.66], [0.49, 0.66], [0.45, 0.50], [0.36, 0.22], [0, 0.10]], 36), bowl = lathe([[0, 0], [0.34, 0], [0.36, 0.06], [0.78, 0.36], [0.96, 0.74], [0.92, 0.75], [0.74, 0.40], [0, 0.12]], 44), tin = (h, r) => lathe([[0, 0], [r, 0], [r + 0.02, 0.03], [r + 0.02, h], [r - 0.02, h + 0.02], [0, h + 0.02]], 40), lid = (r) => lathe([[r + 0.05, 0], [r + 0.05, 0.16], [r - 0.06, 0.25], [0.14, 0.28], [0.12, 0.40], [0.08, 0.46], [0, 0.47]], 40), jug = lathe([[0, 0], [0.42, 0], [0.50, 0.08], [0.62, 0.55], [0.55, 1.05], [0.38, 1.45], [0.42, 1.72], [0.38, 1.72], [0.33, 1.45], [0.48, 1.0], [0, 0.6]], 40);
    const shelf = (x0, x1, y) => { W.put(box(x1 - x0, 0.20, 1.7, 0.04), oak, [(x0 + x1) / 2, y - 0.10, WALL + 0.95]); for (const x of [x0 + 0.6, x1 - 0.6]) W.put(box(0.16, 0.9, 1.3, 0.04), oak, [x, y - 0.62, WALL + 0.75]); }, z = WALL + 0.95;
    shelf(22.6, 28.6, 7.5); shelf(22.6, 28.6, 4.35); shelf(-1.7, 2.0, 7.9);
    for (const [x, h, r] of [[23.5, 1.45, 0.52], [24.75, 1.2, 0.46], [25.85, 0.95, 0.40]]) { W.put(tin(h, r), milk, [x, 7.5, z]); W.put(lid(r), trim, [x, 7.5 + h, z]); } W.put(jug.clone(), jade, [27.3, 7.5, z]); for (let i = 0; i < 4; i++) { W.put(cup.clone(), jade, [23.3 + i * 1.2, 4.35, z]); if (i < 3) W.put(cup.clone(), jade, [23.9 + i * 1.2, 4.35 + 0.0, z - 0.6]); } W.put(bowl.clone(), jade, [27.8, 4.35, z - 0.1]); W.put(bowl.clone(), jade, [27.8, 4.62, z - 0.1]);
    W.put(bowl.clone(), jade, [0.1, 7.9, z]); W.put(tin(1.1, 0.42), milk, [-1.0, 7.9, z]); W.put(lid(0.42), trim, [-1.0, 9.0, z]); W.put(cup.clone(), jade, [1.35, 7.9, z]); }
  /* wall clock: six o'clock */
  { const x = 1.15, y = 2.7; W.put(cyl(1.0, 1.05, 0.22, 56), trim, [9.95 + x, 5.2 + y, WALL + 0.14], [PI / 2, 0, 0]); W.put(cyl(0.86, 0.86, 0.26, 56), milk, [9.95 + x, 5.2 + y, WALL + 0.14], [PI / 2, 0, 0]); W.put(box(0.07, 0.62, 0.03, 0.02), black, [9.95 + x, 5.2 + y + 0.30, WALL + 0.30]); W.put(box(0.09, 0.44, 0.03, 0.02), black, [9.95 + x, 5.2 + y - 0.22, WALL + 0.30]); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; W.put(box(0.05, 0.13, 0.02, 0.01), black, [9.95 + x + Math.sin(a) * 0.70, 5.2 + y + Math.cos(a) * 0.70, WALL + 0.285], [0, 0, -a]); } }
  await pause(); const wall = W.flush();
  /* linoleum floor */
  const chk = bake(1024, 1024, `vec2 t=vUv*8., i=floor(t); float k=mod(i.x+i.y,2.); vec2 f=abs(fract(t)-.5); float g=smoothstep(.494,.484,max(f.x,f.y)); float n=fbm(vUv*vec2(30.,30.)+i*3.7), m=fbm(vUv*90.); c=mix(vec3(.030,.085,.060),vec3(.50,.49,.36),k)*(.80+.30*n+.12*m)*mix(.6,1.,g);`, { wrap: THREE.RepeatWrapping });
  { const g = new THREE.PlaneGeometry(WX1 - WX0 + 3, 34), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * (WX1 - WX0 + 3) / 16, uv.getY(i) * 34 / 16); g.rotateX(-PI / 2); add(g, phys({ map: chk, roughness: 0.30, clearcoat: 0.4, clearcoatRoughness: 0.2 }, 0.35), back, false, true).position.set((WX0 + WX1) / 2, FLOOR, WALL + 17); }

  /* ------------------------------------------------- ON AIR */
  const [oc] = cv(768, 256), airT = tex(oc), drawAir = () => { const g = oc.getContext('2d'); g.fillStyle = '#1b0504'; g.fillRect(0, 0, 768, 256); const gr = g.createRadialGradient(384, 128, 20, 384, 128, 420); gr.addColorStop(0, '#d8281a'); gr.addColorStop(1, '#5e0d08'); g.fillStyle = gr; g.fillRect(14, 14, 740, 228); g.fillStyle = '#fff0d8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 176px ${PRINT}`; g.fillText('ON AIR', 384, 138); g.textAlign = 'left'; airT.needsUpdate = true; };
  drawAir();
  const air = glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', 'uniform sampler2D tMap; uniform float uOn; varying vec2 vUv; void main(){ vec3 c=texture2D(tMap,vUv).rgb; float w=smoothstep(.55,.9,c.g); gl_FragColor=vec4(mix(c*.035+w*vec3(.030,.024,.018),c*1.10+w*vec3(.85,.52,.36),uOn),1.); }', { tMap: { value: airT }, uOn: { value: 0 } });
  const sign = new THREE.Group(); sign.position.set(4.7, 8.75, -8.2); back.add(sign);
  { const b = new Batch(S, sign, { cast: false, recv: false }); b.put(box(4.4, 1.62, 0.62, 0.10, 3), steelDark, [0, 0, -0.34]); for (const x of [-1.6, 1.6]) b.put(bar([x, 0.8, -0.34], [x, 9, -0.34], 0.045, 8), steelDark); for (const [w, h, dx, dy] of [[4.4, 0.12, 0, 0.75], [4.4, 0.12, 0, -0.75], [0.12, 1.6, 2.14, 0], [0.12, 1.6, -2.14, 0]]) b.put(box(w, h, 0.12, 0.04), steelDark, [dx, dy, 0]); b.flush(); add(new THREE.PlaneGeometry(4.16, 1.38), air, sign, false, false).position.z = 0.02; }

  await pause();
  /* ------------------------------------------------- the studio around it: only seen when the camera draws back */
  const studio = new THREE.Group(); kit.add(studio);
  { const s = new Batch(S, studio, { recv: false }), grey = phys({ color: 0x5f7268, roughness: 0.40, clearcoat: 0.5 }, 1.0), rubber = std({ color: 0x0c0f0d, roughness: 0.8 }, 0.4), lens = phys({ color: 0x07090a, roughness: 0.08, clearcoat: 1 }, 1.6), X = -10.6, Y = 3.1, Zc = 3.4;
    s.put(box(6.4, 4.3, 3.1, 0.42, 5), grey, [X, Y, Zc]); s.put(box(6.5, 0.16, 3.2, 0.05), chrome, [X, Y + 0.55, Zc]); s.put(box(3.4, 1.0, 2.2, 0.25, 4), grey, [X - 0.9, Y + 2.55, Zc]); s.put(cyl(1.45, 1.45, 0.42, 48), chrome, [X + 3.35, Y - 0.35, Zc], [0, 0, PI / 2]);
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, r = 0.78, y = Y - 0.35 + Math.sin(a) * r, z = Zc + Math.cos(a) * r, L = [1.5, 0.8, 1.05, 0.6][i]; s.put(cyl(0.42, 0.50, L, 32), rubber, [X + 3.5 + L / 2, y, z], [0, 0, PI / 2]); s.put(cyl(0.38, 0.38, 0.06, 32), lens, [X + 3.5 + L, y, z], [0, 0, PI / 2]); s.put(ring(0.45, 0.05, 32, 8), chrome, [X + 3.5 + L, y, z], [0, PI / 2, 0]); }
    s.put(box(1.7, 1.5, 1.7, 0.2, 3), rubber, [X - 3.9, Y + 0.7, Zc]); s.put(bar([X - 3.2, Y - 1.3, Zc + 1.3], [X - 6.2, Y - 2.6, Zc + 1.6], 0.09, 12), chrome); s.put(ball(0.17, 16, 12), rubber, [X - 6.2, Y - 2.6, Zc + 1.6]);
    s.put(cyl(0.75, 0.9, 0.7, 32), chrome, [X, Y - 2.45, Zc]); s.put(cyl(0.46, 0.46, 5.2, 32), chrome, [X, Y - 5.2, Zc]); s.put(cyl(0.72, 0.95, 3.2, 32), grey, [X, FLOOR + 2.5, Zc]); s.put(lathe([[0, 0], [2.7, 0], [2.8, 0.16], [2.6, 0.55], [1.2, 1.0], [0, 1.05]], 48), grey, [X, FLOOR + 0.25, Zc]); s.put(ring(1.9, 0.10, 48, 10), rubber, [X, FLOOR + 3.7, Zc], [PI / 2, 0, 0]);
    s.put(tube([[X - 3.4, Y - 1.2, Zc - 0.8], [X - 5.4, Y - 4.2, Zc - 1.0], [X - 4.6, FLOOR + 1.0, Zc - 0.2], [X - 7.5, FLOOR + 0.12, Zc + 1.5], [X - 14, FLOOR + 0.12, Zc + 0.5]], 0.14, 60, 10), rubber);
    /* studio lanterns: a round housing with a lens, four doors to trim the light, a fork to hang it by, and the shaft it draws in the dusty air */
    const tin = std({ color: 0x3a453f, metalness: 0.75, roughness: 0.36 }, 2.4), lampFace = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 4.0, 2.4) }), UP = new THREE.Vector3(0, 1, 0), o = new THREE.Vector3(), q = new THREE.Quaternion();
    const shaft = glsl('varying vec3 vN,vV,vP; varying float vD; void main(){ vD=uv.y; vP=position; vec4 w=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-w.xyz; gl_Position=projectionMatrix*w; }', NOISE + 'uniform float uTime,uK; varying vec3 vN,vV,vP; varying float vD; void main(){ float f=abs(dot(normalize(vN),normalize(vV))), d=clamp(vD,0.,1.), haze=.55+.9*fbm(vec2(vP.x*.35+vP.z*.2,vP.y*.22+uTime*.05)); float a=pow(max(f,1e-4),1.8)*pow(d,1.7)*smoothstep(0.,.30,d)*haze; gl_FragColor=vec4(vec3(1.,.80,.50)*a*uK,1.); }', { uK: { value: 0.13 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [at, to, k, reach] of LANTERNS) {
      o.set(at[0] - to[0], at[1] - to[1], at[2] - to[2]); const far = o.length(); o.divideScalar(far); q.setFromUnitVectors(UP, o); const set = (g, m, dy = 0) => { g.scale(k, k, k); if (dy) g.translate(0, dy * k, 0); g.applyQuaternion(q); g.translate(...at); s.put(g, m); };
      set(lathe([[0.98, 0], [1.16, 0], [1.18, 0.04], [1.18, 0.24], [1.04, 0.30], [1.04, 1.50], [1.10, 1.54], [1.10, 1.62], [0.98, 1.68], [0.98, 1.80], [0.80, 1.98], [0.46, 2.22], [0, 2.26]], 44), tin); set(lathe([[0, 0.10], [0.98, 0.10], [0.98, 0]], 40), rubber); { const f = new THREE.CircleGeometry(0.94, 40); f.rotateX(PI / 2); set(f, lampFace, 0.02); }
      for (let i = 0; i < 4; i++) { const g = box(i % 2 ? 1.15 : 1.75, 0.95, 0.035, 0.012, 1); g.translate(0, -0.475, 0); g.rotateX(i % 2 ? 0.42 : 0.62); g.translate(0, 0.02, -1.13); g.rotateY(i * PI / 2); set(g, tin); }
      const [hx, hy, hz] = [at[0] + o.x * 0.9 * k, at[1] + o.y * 0.9 * k, at[2] + o.z * 0.9 * k]; for (const e of [-1, 1]) s.put(tube([[hx + 1.16 * k * e, hy, hz], [hx + 1.32 * k * e, hy + 0.9 * k, hz], [hx, hy + 1.75 * k, hz]], 0.06 * k, 24, 8), tin); s.put(bar([hx, hy + 1.7 * k, hz], [hx, 24, hz], 0.07, 8), rubber);
      { const L = reach * far, g = new THREE.CylinderGeometry(0.94 * k, 0.94 * k + L * 0.20, L, 48, 1, true); g.translate(0, -L / 2, 0); g.applyQuaternion(q); g.translate(...at); const m = add(g, shaft, studio, false, false); m.renderOrder = 9; }
    }
    s.flush().forEach((m) => { if (m.material === lampFace) m.castShadow = false; }); }
  const [kc] = cv(512, 144), plateT = tex(kc), drawPlate = () => { const g = kc.getContext('2d'); g.fillStyle = '#1c3a2c'; g.fillRect(0, 0, 512, 144); g.strokeStyle = g.fillStyle = '#e8e0c4'; g.lineWidth = 6; g.strokeRect(12, 12, 488, 120); g.font = `500 98px ${PRINT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('K C T V', 256, 78); plateT.needsUpdate = true; };      // the station in the game
  drawPlate(); add(new THREE.PlaneGeometry(3.0, 0.84), std({ map: plateT, roughness: 0.45 }, 0.6), studio, false, false).position.set(-10.9, 2.35, 4.965);
  add(ball(0.20, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 0.35, 0.18) }), studio, false, false).position.set(-9.3, 6.35, 3.4);      // the red lamp that says: this camera is live
  onLayers(studio, FG);
  onLayers(back, BG);
  return { group: kit, back, studio, five, pan, white, cook, gas, steam, letters, air, sign, day, front, wall, drawText() { drawLetters(); drawNote(); drawBoard(); drawAir(); drawPlate(); five.draw(); }, mint, cream, chrome, tiles };
}
