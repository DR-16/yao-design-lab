/* Lessons in Chemistry · one green liquid, one question, five flasks.
   The tube divides exactly where the game does: once at the question, then into two on one side
   and three on the other. The liquid arrives in two waves, because the first version had two
   endings and the five came a day later. */

import { THREE, PI, mix, ease } from '../lab/kit.js';
import { Batch, box, cyl, ring, ball, bar, curve } from './parts.js';
import { flaskMaterial, flaskProfile, thinGlass } from './glass.js';
import { PRINT } from './plan.js';

const COLOURS = [0xf0a800, 0x20967a, 0x80cbc4, 0xa8d870, 0x6a6a7a];       // the game's own, A to E
const TONES = [[0xb87600, 0xffd040, [0.10, 0.30, 2.6]], [0x0a5648, 0x30c8aa, [1.9, 0.28, 0.62]], [0x3f8f86, 0xb0f2e4, [0.95, 0.20, 0.30]], [0x5c8f2a, 0xd8ff8c, [0.55, 0.20, 1.5]], [0x33333b, 0xa2a2ae, [0.75, 0.75, 0.66]]];       // each of them as a liquid: in depth, and where light gathers
const FX = [-2.62, -1.48, -0.34, 1.22, 2.36], R = 0.50, FY = 0.17 + R, J1 = 4.35, JL = [FX[1], 2.95], JR = [(FX[3] + FX[4]) / 2, 2.95];

export function buildFive(S, { at, room }) {
  const { add, std, phys, glsl, cv, tex, phone } = S, g = new THREE.Group(); g.position.set(...at);
  const nickel = std({ color: 0xc9ccc4, metalness: 1, roughness: 0.22 }, 1.2), brass = std({ color: 0xb88a48, metalness: 1, roughness: 0.3 }, 1.15), wood = phys({ color: 0x4a2f1b, roughness: 0.5, clearcoat: 0.35 }, 0.5), felt = std({ color: 0x16392b, roughness: 0.95 }, 0.2);
  /* rack */
  const b = new Batch(S, g); b.put(box(6.75, 0.16, 1.5, 0.05, 3), wood, [0, 0.08, 0]);
  for (const x of [-3.2, 3.2]) { b.put(cyl(0.055, 0.055, 5.1, 20), nickel, [x, 2.6, -0.48]); b.put(ball(0.09, 20, 14), nickel, [x, 5.17, -0.48]); b.put(cyl(0.12, 0.14, 0.12, 24), nickel, [x, 0.22, -0.48]); }
  b.put(bar([-3.2, 4.98, -0.48], [3.2, 4.98, -0.48], 0.042, 16), nickel); b.put(bar([-3.2, 1.42, -0.48], [3.2, 1.42, -0.48], 0.034, 16), nickel);
  for (const x of FX) { b.put(ring(R * 0.27 + 0.055, 0.022, 32, 8), nickel, [x, FY + R * 1.62, 0], [PI / 2, 0, 0]); b.put(bar([x, FY + R * 1.62, -0.18], [x, 1.42, -0.48], 0.018, 8), nickel); b.put(ring(0.26, 0.035, 32, 8), felt, [x, 0.185, 0], [PI / 2, 0, 0]); }
  b.put(bar([0, 4.98, -0.48], [0, 4.98, -0.10], 0.030, 10), nickel); b.put(ring(0.30, 0.030, 40, 8), nickel, [0, 4.99, 0.0], [PI / 2, 0, 0]);
  b.put(cyl(0.115, 0.115, 0.20, 24), brass, [0, J1 + 0.24, 0]); b.put(cyl(0.045, 0.045, 0.46, 16), brass, [0, J1 + 0.24, 0.12], [PI / 2, 0, 0]); b.put(box(0.42, 0.075, 0.05, 0.02), brass, [0, J1 + 0.24, 0.37], [0, 0, 0.35]);      // the tap
  b.flush();

  /* tubes: glass outside, liquid inside */
  const P = {
    in: [[0, 5.12, 0], [0, 4.8, 0], [0, J1, 0]], l: [[0, J1, 0], [-0.10, J1 - 0.16, 0], [-0.62, J1 - 0.42, 0], [JL[0] + 0.18, J1 - 0.66, 0], [JL[0], J1 - 0.98, 0], [JL[0], JL[1], 0]], r: [[0, J1, 0], [0.10, J1 - 0.16, 0], [0.68, J1 - 0.42, 0], [JR[0] - 0.20, J1 - 0.66, 0], [JR[0], J1 - 0.98, 0], [JR[0], JR[1], 0]],
  }, down = (j, x) => (Math.abs(x - j[0]) < 0.01 ? [[j[0], j[1], 0], [j[0], 2.3, 0], [x, FY + R * 1.55, 0]] : [[j[0], j[1], 0], [mix(j[0], x, 0.10), j[1] - 0.17, 0], [mix(j[0], x, 0.62), j[1] - 0.36, 0], [mix(j[0], x, 0.95), j[1] - 0.58, 0], [x, j[1] - 0.88, 0], [x, FY + R * 1.55, 0]]);
  const segs = [[P.in, 0, 0.16, 0, -1, -1], [P.l, 0.16, 0.50, -1, 1, -1], [P.r, 0.16, 0.50, 1, 3, -1]];                      // [points, from, to on the way, side, which flask lends its colour, wave of its own]
  FX.forEach((x, i) => segs.push([down(i < 3 ? JL : JR, x), 0.50, 0.92, i < 3 ? -1 : 1, i, i === 1 || i === 3 ? 0 : 1]));
  const glassG = [], wet = [], gg = new Batch(S, g, { cast: false, recv: false }), glass = thinGlass(S, room, { k: 3.4, ink: 0.10, side: THREE.FrontSide }), green = new THREE.Color(0x6fc05a), c0 = new THREE.Color();
  for (const [pts, a, z, side, col, wave] of segs) { const cu = curve(pts), n = pts.length > 3 ? 44 : 14; gg.put(new THREE.TubeGeometry(cu, n, 0.082, 14, false), glass); const t = new THREE.TubeGeometry(cu, n, 0.050, 10, false), uv = t.attributes.uv, m = uv.count, A = new Float32Array(m * 4), C = new Float32Array(m * 3);
    for (let i = 0; i < m; i++) { const u = uv.getX(i); A.set([mix(a, z, u), side, wave < 0 ? 0 : wave, 0], i * 4); c0.copy(green); if (col >= 0) c0.lerp(new THREE.Color(COLOURS[col]), z > 0.6 ? ease(u, 0.1, 0.7) : 0); c0.toArray(C, i * 3); } t.setAttribute('aS', new THREE.BufferAttribute(A, 4)); t.setAttribute('aC', new THREE.BufferAttribute(C, 3)); wet.push(t); }
  gg.flush().forEach((m) => { m.renderOrder = 6; });
  const U = { uW: { value: new THREE.Vector2(0, 0) }, uSide: { value: 0 }, uPick: { value: 0 } };
  const flow = glsl('attribute vec4 aS; attribute vec3 aC; varying vec4 vS; varying vec3 vC,vN,vV; void main(){ vS=aS; vC=aC; vec4 w=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-w.xyz; gl_Position=projectionMatrix*w; }',
    `uniform vec2 uW; uniform float uSide,uTime,uPick; varying vec4 vS; varying vec3 vC,vN,vV; void main(){ float p=vS.z<.5?uW.x:uW.y; if(uSide!=0.&&vS.y==uSide) p=max(p,uPick); if(uSide!=0.&&vS.y==-uSide) p=mix(p,.165,uPick); float d=p*.94-vS.x; vec3 n=normalize(vN); float f=abs(dot(n,normalize(vV))); if(d<.016*(1.-sqrt(max(0.,1.-(1.-f*f)*.98)))) discard; float head=exp(-d*26.)*step(p,.999), run=.5+.5*sin(vS.x*46.-uTime*3.2), gl=pow(max(0.,dot(n,normalize(vec3(-.42,.38,.82)))),40.), bk=pow(max(0.,dot(n,normalize(vec3(.75,-.1,.35)))),6.); float off=(uSide==0.||vS.y==0.)?1.:(vS.y==uSide?1.25:1.); gl_FragColor=vec4((vC*(.10+.40*f*f*f+.09*run+.55*bk)+vC*head*.30+vec3(.85,.80,.62)*gl*.65)*off,1.); }`, U);
  for (const t of wet) { const m = add(t, flow, g, false, false); m.renderOrder = 5; }

  /* flasks: the green one on top, five below */
  const flasks = [], geo = new THREE.LatheGeometry(flaskProfile({ fine: phone ? 0.35 : 0.55 }), phone ? 40 : 64), make = (x, y, r, col, opt = {}) => {
    const lo = new THREE.Color(col[0]), hi = new THREE.Color(col[1]), sg = col[2] || [1.15, 0.34, 1.05];
    const m = flaskMaterial(S, { at: [at[0] + x, at[1] + y, at[2]], size: r, room, level: 0.12, deep: lo.getHex(), bright: hi.getHex(), sigma: sg, lamp: [0.35, 0.62, 0.70], bubbles: phone ? 4 : 8, bounces: 2, cone: 1.2, scatter: 1.5, ...opt }); const o = add(geo, m, g, false, false); o.position.set(x, y, 0); o.scale.setScalar(r); o.renderOrder = 7; flasks.push(m); return m; };
  make(0, 5.12 + 0.56, 0.58, [0x3a8a3a, 0xc8e898], { level: 0.22 }); FX.forEach((x, i) => make(x, FY, R, TONES[i]));

  /* the question, on a cue card, hanging in the fork */
  const [cc] = cv(1024, 700), ct = tex(cc); let answer = 0;
  function draw() { const k = cc.getContext('2d'); k.fillStyle = '#ece5cd'; k.fillRect(0, 0, 1024, 700); k.strokeStyle = '#2c6a3a'; k.lineWidth = 7; k.strokeRect(30, 30, 964, 640); k.fillStyle = '#16301f'; k.textAlign = 'center'; k.textBaseline = 'alphabetic'; k.font = `500 142px ${PRINT}`; k.fillText('CHANGE', 512, 208); k.fillText('THE SHOW?', 512, 350);
    k.font = `500 96px ${PRINT}`; for (const [t, x, a] of [['NO', 262, -1], ['YES', 762, 1]]) { k.fillStyle = '#16301f'; k.textAlign = 'left'; k.strokeStyle = '#16301f'; k.lineWidth = 8; k.strokeRect(x - 116, 494, 78, 78); k.fillText(t, x - 6, 568); if (answer === a) { k.strokeStyle = '#d2660a'; k.lineWidth = 20; k.lineCap = 'round'; k.lineJoin = 'round'; k.beginPath(); k.moveTo(x - 106, 530); k.lineTo(x - 78, 562); k.lineTo(x - 14, 452); k.stroke(); } } ct.needsUpdate = true; }
  draw();
  const card = add(new THREE.BoxGeometry(2.05, 1.4, 0.035), [0, 0, 0, 0, 0, 0].map((_, i) => std(i === 4 ? { map: ct, roughness: 0.8 } : { color: 0xcfc6a6, roughness: 0.85 }, 0.15)), g); card.position.set(0.17, 3.22, -0.03); card.scale.set(0.84, 0.84, 1);
  { const w = new Batch(S, g, { cast: false }); for (const x of [-0.50, 0.84]) { w.put(bar([x, 3.80, -0.03], [x, 4.98, -0.48], 0.008, 6), nickel); w.put(box(0.15, 0.13, 0.10, 0.03), nickel, [x, 3.80, -0.03]); } w.flush(); }

  /* a, b: first and second wave, 0 … 1. side: the side somebody has chosen, whose flasks all fill at once (pick 0 … 1); tick: what is ticked on the card */
  function set(a, b, side = 0, pick = 0, tick = side) {
    U.uW.value.set(a, b); U.uSide.value = side; U.uPick.value = pick; if (tick !== answer) { answer = tick; draw(); }
    flasks.forEach((m, i) => { const u = m.uniforms; if (i === 0) { u.uGlow.value = 0.95; u.uLevel.value = mix(0.30, -0.10, (a + b) / 2); return; }
      const k = i - 1, s = k < 3 ? -1 : 1, w = Math.max(k === 1 || k === 3 ? a : b, side === s ? pick : 0), f = ease(w, 0.88, 1) * (side && side !== s ? 1 - pick : 1), on = side === s ? 1.3 : 1; u.uFill.value = f > 0.01 ? 1 : 0; u.uLevel.value = mix(-0.93, 0.12, Math.pow(f, 0.6)); u.uGlow.value = mix(u.uGlow.value, f * on, S.still ? 1 : 0.2); });
  }
  set(0, 0, 0);
  return { group: g, set, draw, flasks, U };
}
