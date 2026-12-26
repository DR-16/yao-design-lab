/* The Wrong Formula · the board obeys, in one take.

   A classroom in the evening, one lamp, one long slate board. Whatever is drawn on it in chalk is real:
   it comes off the board and moves by the formula that stands underneath.

   Units: 1 = 10 cm; the slate is z = 0, the top of its tray y = 0 (board.js). The camera travels along x.
   t = 0 … 1 runs through the acts below; e = how many screens the page has moved on after that.
   Everything that belongs to the story is a function of t, so scrolling back puts the Moon together again.
   Only what lives by itself (the turning globe, the lessons, the stars, breathing) runs on the clock. */

import { createStage, THREE, PI, clamp, mix, ease, glide, FG, BG } from '../lab/kit.js';
import { chalk, GREEN, INK } from './chalk.js';
import { write } from './glyphs.js';
import { buildBoard, buildDesk, buildStubs, buildEraser } from './board.js';
import { buildSigns, buildBoxes, LINE, SLIM } from './signs.js';
import { LAWS, flight, along } from './law.js';

/* the acts and how long each of them is, in hundredths of a screen height of scrolling */
export const ACTS = [['title', 42], ['toTray', 62], ['tray', 40], ['write', 122], ['toRun', 50], ['run', 84], ['hit', 68], ['toMan', 40], ['walk', 146], ['face', 86], ['back', 52], ['throw', 44], ['crack', 74], ['bed', 74], ['sleep', 82], ['rise', 76], ['orbit', 106], ['play', 112], ['toBox', 54], ['boxes', 62], ['wipe', 52], ['free', 46], ['toTree', 92], ['tree', 68], ['toTower', 84], ['tower', 72], ['toField', 84], ['field', 70], ['toTable', 84], ['table', 80], ['toStars', 108], ['stars', 96], ['clean', 104], ['toEnd', 60], ['end', 54]];

const EARTH = { x: 4.45, y: 6.50, low: 6.02, z: 1.95, R: 1.62 }, MOON = 0.44, R0 = 3.70, TOUCH = (EARTH.R + MOON * 0.80) / R0;
/* where the lessons stand along the board, and where the board stops. On a phone they stand closer together: its window is narrow, and the way from one to the next would be nothing but slate */
const WIDELY = { tree: 30, tower: 50, field: 70, table: 90, stars: 115.2, last: 104 }, CLOSELY = { tree: 27, tower: 41, field: 55, table: 69, stars: 94.2, last: 83 };
const FOV = 35, TAN = Math.tan(FOV * PI / 360);

export function createBoard(canvas, { phone = false, still = false, assets = '', acts = ACTS, onHud = null, gone = null, room = null } = {}) {
  const S = createStage(canvas, { phone, still, assets, fov: FOV, near: 0.3, far: 90, exposure: 1.10, bloom: 0.14, glowFrom: 2.8, clear: 0x060809, blacks: [0.0006, 0.0009, 0.0010], vignette: 0.98 });
  const { scene, camera, spot, light, view } = S, PX = S.PX = { value: 1000 }, AT = phone ? CLOSELY : WIDELY;

  /* ------------------------------------------------ the acts, as pieces of 0 … 1 */
  const total = acts.reduce((s, a) => s + a[1], 0), A = {}; { let x = 0; for (const [k, n] of acts) A[k] = [x / total, (x += n) / total]; }
  const within = (t, k) => clamp((t - A[k][0]) / (A[k][1] - A[k][0])), part = (k, f) => mix(A[k][0], A[k][1], f), span = (t, a, b) => clamp((t - a) / (b - a));

  /* ------------------------------------------------ light: one lamp, high on the left. The rest is the room */
  const key = spot(new THREE.Color(1, 0.950, 0.850), 5200, [-10, 14.5, 14], [0.5, 4.6, 0], 0.70, { shadow: true, near: 4, far: 50, penumbra: 1, radius: 2 });
  const pin = spot(new THREE.Color(1, 0.955, 0.865), 0, [6.5, 9, 7], [8.6, 0.2, 1.0], 0.085, { penumbra: 1 });
  const fill = light(new THREE.DirectionalLight(0xb7c6cf, 0.50)); fill.position.set(7, 9, 20); const hemi = light(new THREE.HemisphereLight(0xa9bcc6, 0x3a332c, 0.80));
  S.environment((panel) => { panel(0xffe9c8, 16, 2.4, 2.4, -9, 12, 9); panel(0x9fb2bd, 0.8, 8, 5, 9, 5, 12); panel(0x6a7478, 0.35, 14, 8, 0, 4, 14); panel(0x2a3032, 0.5, 20, 12, 0, 3, -9); }, 0x060809);

  /* ------------------------------------------------ what is there from the first moment */
  if (phone) S.renderer.shadowMap.type = THREE.PCFSoftShadowMap;      // the shadow picture is half as fine there: without blending between its dots the wood shows them as little squares
  const C = chalk(S), B = buildBoard(S, C, { to: AT.last }); scene.add(B.group); B.U.uLamp.value.set(1.15, 4, 50);
  const D = buildDesk(S, C, B); scene.add(D.group);
  const stubs = buildStubs(S, C, [[0.95, 1.17, .62, .05], [9.95, 1.17, .42, .10], [-3.2, 1.17, .85, .03], [-5.5, .8, .6, -.4], [18.4, 1.17, .5, .02], [24, 1.17, .7, .04], [36, .8, .8, .5], [45, 1.17, .5, .03], [56, 1.17, .85, .06], [63, .7, .6, -.3], [77, 1.17, .7, .04], [84, .8, .5, .4], [97, 1.17, .8, .03]].filter(([x]) => x < AT.last - 1), { wood: B.wood }); scene.add(stubs);      // none beyond the end of the board
  const felt = buildEraser(S, C, { wood: B.wood }); felt.position.set(-1.0, 0.0, 0.76); felt.rotation.y = 0.12; scene.add(felt);

  const chart = (file) => { const map = S.picture(file); map.colorSpace = THREE.NoColorSpace; map.wrapS = THREE.RepeatWrapping; return map; };      // two files: in one picture the colours leak into each other, and craters of the Moon turned up in the Pacific
 
  const DIR = [0.5, 0.62, 0.45], sphere = (r, a, b) => { const g = new THREE.SphereGeometry(1, a, b); return g; };
  const earth = new THREE.Group(), globe = S.add(sphere(1, phone ? 64 : 96, phone ? 44 : 64), C.solid({ look: 1, map: chart('globe.webp'), lines: 8.2, size: EARTH.R, dir: DIR, rim: 0.30 }), earth); globe.scale.setScalar(EARTH.R); scene.add(earth);
  const moon = new THREE.Group(), face = S.add(sphere(1, 56, 40), C.solid({ look: 2, map: chart('moon.webp'), lines: 16, size: MOON, dir: DIR, rim: 0.34 }), moon); moon.scale.setScalar(MOON); face.rotation.set(0.1, -0.15, 0.1); scene.add(moon);
  const signs = buildSigns(S, C); scene.add(signs.mesh);

  /* M, m and r stand beside what they mean; r is the dashed line between the two */
  const label = new THREE.Group(); scene.add(label); let marks;
  { const L = []; for (let i = 0; i < 5; i++) { const a = EARTH.R + 0.24 + i * 0.29; L.push({ p: [[a, 0.01 * (i % 2), 0], [a + 0.155, 0.005, 0]], w: 0.055, pr: 0.92, wob: 0.003 }); } L.push(...write('r', { at: [EARTH.R + 0.72, 0.20, 0], size: 0.44, w: 0.062, pr: 0.92 }).list, ...write('m', { at: [R0 - 0.21, -MOON - 0.50, 0], size: 0.42, w: 0.058, pr: 0.92 }).list); marks = C.line(L, { flat: 0.7, own: true, tooth: 0.34, parent: label }); marks.big = C.line(write('M', { at: [-0.20, -EARTH.R - 0.62, 0.2], size: 0.42, w: 0.062, pr: 0.92 }).list, { material: marks.material, parent: label }); }

  /* the wake of the Moon, one for every law */
  const PATH = {}, WAKE = {}, hold = [0, 0]; const path = (k) => (PATH[k] = PATH[k] || flight(k, TOUCH));
  const wake = (k, ink) => { const p = path(k).pts, every = Math.max(1, Math.floor(p.length / 260)), pts = p.filter((_, i) => i % every === 0 || i === p.length - 1).map(([x, y]) => new THREE.Vector3(x * R0, y * R0, 0)); const m = C.line([{ p: pts, raw: true, w: k === 'right' ? 0.092 : 0.066, pr: k === 'right' ? 0.96 : 0.80, wob: 0.006, loop: k === 'right', at: [0, 1], fade: [1, 1] }], { flat: 0.8, own: true, tooth: 0.34, sides: 6, ink, parent: earthPlace }); m.visible = false; return (WAKE[k] = m); };
  const earthPlace = new THREE.Group(); scene.add(earthPlace); wake('once'); wake('right', GREEN);

  let saturn; /* what was on the board before: half wiped, it is still there. The drawings of the game's poster */
  { const L = [], g = (t, x, y, s, o = {}) => L.push(...write(t, { at: [x, y, 0.004], size: s, w: 0.055, pr: 0.30, tilt: 0.13, seed: x * 3 | 0, ...o }).list), q = (p, w = 0.05, pr = 0.32) => L.push({ p: p.map(([x, y]) => [x, y, 0.004]), w, pr }), oval = (x, y, a, b, r, k = 40, s = 0, e = 1) => Array.from({ length: k + 1 }, (_, i) => { const t = (s + (e - s) * i / k) * PI * 2; return [x + Math.cos(t) * a * Math.cos(r) - Math.sin(t) * b * Math.sin(r), y + Math.cos(t) * a * Math.sin(r) + Math.sin(t) * b * Math.cos(r)]; });
    q(oval(1.0, 9.0, .62, .62, 0), .055, .34); q(oval(1.0, 9.0, 1.28, .30, .42, 44, .53, 1.0), .05, .32); q(oval(1.0, 9.0, 1.28, .30, .42, 44, 0, .47), .05, .32); saturn = C.line(L.splice(0), { flat: 0.12, cast: false, parent: B.group, press: 0.9 });      // Saturn: wiped off before the Moon draws its circle there
    q([[11.2, 7.0], [11.25, 10.6]], .05, .34); q([[9.9, 8.0], [13.0, 8.05]], .05, .34); q([[10.3, 10.2], [10.7, 8.6], [11.25, 7.92], [11.8, 8.6], [12.25, 10.3]], .055, .34);                                          // a parabola
    for (const r of [0.2, 0.2 + PI / 3, 0.2 - PI / 3]) q(oval(12.6, 4.6, 1.15, .42, r), .045, .30); q(oval(12.6, 4.6, .14, .14, 0, 14), .05, .34);                                                                     // an atom
g('E = mc²', 9.7, 2.9, .62); g('√x', 13.6, 7.4, .6);
    C.line(L, { flat: 0.12, cast: false, parent: B.group, press: 0.9 }); }

  /* ------------------------------------------------ dust in the lamp's beam */
  const motes = (() => { const n = phone ? 130 : 260, P = new Float32Array(n * 3), R = new Float32Array(n * 4); for (let i = 0; i < n; i++) { P.set([S.rnd(), S.rnd(), S.rnd()], i * 3); R.set([S.rnd(), S.rnd(), S.rnd(), S.rnd()], i * 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.BufferAttribute(R, 4));
    const m = S.glsl(`attribute vec4 aR; uniform float uPx,uClock; uniform vec3 uFrom,uTo; varying float vA; void main(){ vec3 b=vec3(20.,13.,12.); vec3 p=fract(position+vec3(.0051,-.0032,.0040)*uClock*(.4+aR.xyz)+.03*sin(uClock*.11*(1.+aR.yzx)+aR.zxy*6.))*b; p+=vec3(floor((uTo.x-10.)/20.)*20.,-.6,.4); p.x+=p.x<uTo.x-10.?20.:0.; vec3 d=normalize(uTo-uFrom); vec3 q=p-uFrom; float al=dot(q,d),off=length(q-d*al)/max(al,.1); vec4 v=viewMatrix*vec4(p,1.); float px=(.010+.020*aR.w)*uPx/max(.6,-v.z); gl_Position=projectionMatrix*v; gl_PointSize=clamp(px,1.2,26.); vA=(1.-smoothstep(.45,.95,off))*(.35+.65*sin(uClock*(.3+aR.x)+aR.y*6.)*.5+.3)*clamp(px*px*.5,0.,1.)*mix(1.,.25,smoothstep(3.,14.,px)); }`,
      'varying float vA; uniform float uK; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.95,.86)*(1.-smoothstep(.25,1.,r))*vA*uK,1.); }', { uPx: PX, uClock: { value: 0 }, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uK: { value: 0.55 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 20; scene.add(o); return o; })();
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), S.glsl('varying vec2 vQ; void main(){ vQ=position.xy; gl_Position=vec4(position.xy,.999,1.); }', `
    varying vec2 vQ; uniform mat4 uInv; uniform vec3 uEye,uFrom,uTo,uK; uniform sampler2D tGrain; uniform float uClock;
    void main(){ vec4 a=uInv*vec4(vQ,1.,1.); vec3 r=normalize(a.xyz/a.w-uEye),d=normalize(uTo-uFrom); float far=r.z<-.01?min((.02-uEye.z)/r.z,60.):60.; float s=0.; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int i=0;i<8;i++){ vec3 p=uEye+r*far*(float(i)+j)/8.; vec3 q=p-uFrom; float al=dot(q,d); if(al<.5) continue; float off=length(q-d*al)/al; float n=texture2D(tGrain,p.xy*.035+vec2(uClock*.0016,-uClock*.0011)+p.z*.02).b; s+=(1.-smoothstep(uK.y*.35,uK.y,off))/(al*al+18.)*(.55+.9*n); }
      gl_FragColor=vec4(vec3(1.,.95,.86)*s*uK.x*far/8.,1.); }`, { uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uFrom: motes.material.uniforms.uFrom, uTo: motes.material.uniforms.uTo, uK: { value: new THREE.Vector3(0.62, 0.62, 0) }, tGrain: C.tGrain, uClock: motes.material.uniforms.uClock }, { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  beam.frustumCulled = false; beam.renderOrder = 19; scene.add(beam);

  /* ------------------------------------------------ camera
     A shot says what has to fit (a point and a size around it), from where it is seen, and which part of the window is free for it.
     foot: so many pixels at the lower edge are kept free for the buttons (a phone on its side has them elsewhere).
     drop: how much lower the camera stands than the middle of the picture; the lens is shifted instead of tilted, so the board stays upright. */
  const SHOT = {
    title: { at: [5.30, 4.05, 0.6], size: [9.7, 8.9], drop: 1.45, beat: 'title', atP: [5.72, 2.52, 0.6], sizeP: [6.55, 5.7], dropP: 0 },
    tray: { at: [5.30, 3.95, 0.8], size: [7.9, 8.6], free: [0.44, 0.985, 0.085, 0.90], drop: 0.8, beat: 'level', atP: [5.62, 3.90, 0.8], sizeP: [7.0, 8.2] },
    write: { at: [5.20, 4.05, 0.9], size: [7.9, 8.6], free: [0.44, 0.985, 0.085, 0.90], drop: 0.8, beat: 'level', atP: [5.55, 3.95, 0.8], sizeP: [7.0, 8.2] },
    run: { at: [5.12, 4.35, 1.0], size: [7.9, 8.7], free: [0.44, 0.985, 0.085, 0.925], foot: 104, drop: 0.8, beat: 'square', atP: [5.40, 4.35, 1.0], sizeP: [7.3, 9.4] },
    way: { at: [3.95, 1.75, 5.6], size: [6.6, 7.2], pitch: 0.20, beat: 'purpose', atP: [3.75, 1.75, 5.6], sizeP: [4.9, 7.2], pitchP: 0.22 },
    man: { at: [3.70, 4.00, 13.2], size: [2.74, 2.70], free: [0.44, 0.985, 0.115, 0.985], beat: 'purpose', atP: [3.72, 3.92, 13.2], sizeP: [3.08, 3.2] },
    bed: { at: [13.40, 1.02, 0.9], size: [7.5, 3.6], side: -1, pitch: 0.15, yaw: 0.04, beat: 'asleep', atP: [13.10, 1.7, 0.9], sizeP: [7.3, 4.6], pitchP: 0.16 },
    orbit: { at: [4.55, 5.72, 1.2], size: [9.1, 11.0], foot: 44, drop: 0.9, beat: 'round', atP: [4.55, 5.55, 1.2], sizeP: [8.9, 11.6] },
    box: { at: [5.55, 1.50, 0.1], size: [9.2, 2.6], free: [0.13, 0.93, 0.52, 0.86], pitch: 0.05, yaw: -0.05, beat: 'boxes', atP: [5.62, 1.95, 0.1], sizeP: [6.5, 3.0] },
    tree: { at: [AT.tree, 4.95, 0.8], size: [8.9, 10.0], drop: 0.8, yaw: 0.10, beat: 'teachers', atP: [AT.tree, 4.9, 0.8], sizeP: [8.8, 10.4] },
    tower: { at: [AT.tower + 0.35, 5.0, 0.8], size: [9.7, 10.5], drop: 0.8, yaw: -0.14, beat: 'teachers', atP: [AT.tower + 0.45, 5.0, 0.8], sizeP: [9.7, 10.8] },
    field: { at: [AT.field, 5.25, 1.2], size: [10.2, 10.3], drop: 0.3, yaw: 0.36, beat: 'teachers', atP: [AT.field, 5.3, 1.0], sizeP: [9.4, 10.6] },
    table: { at: [AT.table, 5.60, 1.2], size: [9.8, 10.4], drop: 0.9, yaw: -0.34, beat: 'teachers', atP: [AT.table, 5.5, 1.0], sizeP: [9.2, 10.8] },
    stars: { at: [AT.stars, 5.40, 0.5], size: [5.95, 5.95], beat: 'workshop', atP: [AT.stars, 5.48, 0.5], sizeP: [5.8, 6.1] },
    end: { at: [AT.stars + 0.10, 1.38, 0.5], size: [2.95, 3.06], free: [0.47, 0.985, 0.115, 0.965], pitch: 0.055, yaw: -0.06, beat: 'end', atP: [AT.stars + 0.05, 1.42, 0.5], sizeP: [3.0, 3.2] },
  };
  /* an upright phone: the picture gets exactly the part of the window that the words of its chapter leave free */
  const upright = (q) => { const y = room ? room(q.beat) : q.beat === 'title' ? 0.50 : 0.64; return q.beat === 'title' ? [0, 1, clamp(y, 0.2, 0.62), 0.925 * (room ? room('foot') : 1)] : [0.02, 0.98, 0.085, Math.max(0.36, y - 0.025)]; };
  /* → [x, y, z, distance, yaw, pitch, slide x, slide y, drop] */
  function fit(q, asp, H) {
    const P = S.stacked, at = (P && q.atP) || q.at, [w, h] = (P && q.sizeP) || q.size, slim = asp < 1.5 ? 0.05 : 0, f = P ? upright(q) : q.free ? [...q.free] : q.side < 0 ? [0.015, 0.56 - slim, 0.085, 0.965] : [0.44 + slim, 0.985, 0.085, 0.965];
    if (q.foot && !P && H > 520) f[3] = Math.min(f[3], 1 - q.foot / H); const fw = f[1] - f[0], fh = f[3] - f[2];
    const d = Math.max(h / (fh * 2 * TAN), w / (fw * 2 * TAN * asp)), drop = (P && q.dropP !== undefined ? q.dropP : q.drop) || 0;
    return [at[0], at[1], at[2], d, (P && q.yawP !== undefined ? q.yawP : q.yaw) || 0, (P && q.pitchP !== undefined ? q.pitchP : q.pitch) || 0, 0.5 - (f[0] + f[1]) / 2, 0.5 - (f[2] + f[3]) / 2, drop];
  }
  const between = (a, b, k, kd = k) => a.map((v, i) => (i === 3 ? Math.exp(mix(Math.log(v), Math.log(b[3]), kd)) : mix(v, b[i], k)));
  const aim = new THREE.Vector3();
  function shoot(v, sx = 0, sy = 0) { const [x, y, z, d, yaw, pitch] = v, q = Math.cos(pitch), drop = v[8]; camera.position.set(x + Math.sin(yaw) * q * d, y - drop + Math.sin(pitch) * d, z + Math.cos(yaw) * q * d); camera.up.set(0, 1, 0); camera.lookAt(aim.set(x, y - drop, z)); view(v[6] + sx, v[7] - drop / (2 * d * TAN) + sy); }

  /* ------------------------------------------------ the stickman's way: from the board to the tray, over the gap, across the desk, back, and to bed */
  const steps = [], U = {}, X0 = 3.60; { let left = true; const y = D.DESK.y, put = (x, z, yy, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn), o = left ? -0.17 : 0.17; steps.push({ x: x + c * o, z: z - s * o, y: yy, turn, left, print: yy < -0.1 }); left = !left; };
    put(X0, 0.32, 0.02); put(X0, 0.32, 0.02); put(X0, 0.95, 0.02); for (let i = 0; i < 7; i++) put(X0, 3.15 + i * 1.62, y); put(X0, 13.15, y); U.there = steps.length - 0.5; put(X0, 13.15, y); put(X0, 13.15, y);
    put(X0, 13.0, y, 1.1); put(X0, 12.7, y, 2.3); for (let i = 0; i < 5; i++) put(X0 + 0.05 * i, 11.5 - i * 1.75, y, PI); put(X0 + 0.2, 3.85, y, PI + 0.9); put(X0 + 0.2, 3.75, y, PI + 2.2); put(X0 + 0.2, 3.75, y, 2 * PI); U.far = steps.length - 0.5; put(X0 + 0.2, 3.75, y, 2 * PI);
    const R = 2 * PI + 0.92; put(X0 + 0.7, 3.65, y, R - 0.4); for (let i = 0; i < 6; i++) put(X0 + 1.75 + i * 1.78, 3.55, y, R); put(15.80, 3.25, y, R); put(16.10, 0.98, 0.02, 2 * PI + 0.35); put(16.10, 0.98, 0.02, 2 * PI); U.bed = steps.length - 0.5; put(16.10, 0.98, 0.02, 2 * PI); put(16.10, 0.98, 0.02, 2 * PI); }

  /* ------------------------------------------------ two layers more than the kit has: what is close to the lens and out of focus,
     and (kit) what is far behind and goes soft while somebody walks up to us */
  const r = S.renderer, NEAR = 3, soft = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const nearQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), S.glsl('varying vec2 vQ; void main(){ vQ=uv; gl_Position=vec4(position.xy,0.,1.); }', `varying vec2 vQ; uniform sampler2D tNear; uniform vec3 uR; void main(){ vec4 s=vec4(0.); for(int i=0;i<26;i++){ float f=float(i)+.5,r=sqrt(f/26.),a=f*2.39996; s+=textureLod(tNear,vQ+vec2(cos(a),sin(a))*r*uR.xy,uR.z); } gl_FragColor=s/26.; }`, { tNear: { value: soft.texture }, uR: { value: new THREE.Vector3() } }, { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); nearQuad.frustumCulled = false; nearQuad.renderOrder = 15; scene.add(nearQuad);
  const layer = (o, l) => o.traverse((x) => { if (!x.isLight) x.layers.set(l); }); let depth = 0, close = false, live = false;
  const world = () => [man && man.prints, B.group, D.group, stubs, felt, earth, moon, signs.mesh, label, earthPlace, burst && burst.group, boxes].filter(Boolean);
  function layers(want, near) {                                  // want 0: one layer; 1: the world behind, he in front; 2: everything behind, only the glass in front
    if (want !== depth) { depth = want; world().forEach((o) => layer(o, want ? BG : FG)); if (man) { layer(man.group, want === 2 ? BG : FG); layer(man.prints, want ? BG : FG); man.shade.forEach((o) => { o.visible = want === 1; o.layers.set(BG); }); } layer(motes, want === 2 ? BG : FG); layer(beam, want === 2 ? BG : FG); C.HARD.value = phone && want ? 0.5 : 0.04; close = false; }
    if (!depth && near !== close) { close = near; layer(D.group, near ? NEAR : FG); }
  }
  function drawNear(k, W, H) {
    nearQuad.visible = k > 0 || !live; if (k <= 0 || !live) return; r.getDrawingBufferSize(px2); const w = px2.x >> 1, h = px2.y >> 1; if (soft.width !== w || soft.height !== h) soft.setSize(w, h);
    const R = k * 0.0105; nearQuad.material.uniforms.uR.value.set(R * H / W, R, clamp(Math.log2(Math.max(1, R * h * 0.36)), 0, 4)); r.shadowMap.needsUpdate = true; camera.layers.set(NEAR); r.setRenderTarget(soft); r.setClearColor(0x000000, 0); r.clear(); r.render(scene, camera); r.setRenderTarget(null); camera.layers.set(FG);
  }
  const px2 = new THREE.Vector2();

  /* ------------------------------------------------ the second half is made while the first is being looked at.
     Every part of it: from where to where in the film it is needed. What the reader needs next is made first, wherever he is */
  let man = null, glass = null, burst = null, burst2 = null, boxes = null, stars = null, fin = null; const lesson = {}, since = { tree: 0, tower: 0, field: 0, table: 0 };
  const NEED = {
    burst: [part('run', 0.94), part('bed', 0.1)], man: [part('hit', 0.9), A.orbit[0]], glass: [part('back', 0.95), part('bed', 0.7)], play: [part('sleep', 0.9), part('free', 0.1)],
    tree: [part('free', 0.9), part('toField', 0.5)], tower: [part('tree', 0.9), part('toTable', 0.5)], field: [part('tower', 0.9), part('toStars', 0.5)], table: [part('field', 0.9), A.stars[0]],
    stars: [part('table', 0.9), A.toEnd[0]], last: [A.clean[0], 2],
  };
  const todo = Object.keys(NEED), needed = (k, t, early = 0) => t > NEED[k][0] - early && t < NEED[k][1] + early, whole = (t) => !todo.some((k) => needed(k, t)), soon = () => todo.some((k) => needed(k, goal, 0.04));
  const parts = Promise.all([import('./man.js'), import('./glass.js'), import('./burst.js'), import('./lessons.js'), import('./stars.js'), import('./last.js')]); parts.catch(() => {});      // fetched at once. If one does not come, whoever waits for it finds out

  /* goal: where the reader is. place: where the camera is on its way to him. shown: the last picture that was complete */
  let goal = 0, place = 0, shown = 0, holding = false, dim = false, broken = false; const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), lost = () => r.getContext().isContextLost();
  /* until everything is there that the reader's place needs. If nothing new comes for 15 seconds, it never will */
  async function arrive() {
    for (let n = todo.length, idle = 0; !whole(goal) && !broken && !lost(); await wait(30)) { if (todo.length < n) { n = todo.length; idle = 0; } else if (!document.hidden) idle += 30; if (idle > 15000) broken = true; }
    return whole(goal);
  }
  /* The film cannot go on. The last complete picture stands still for a moment, then it goes dark, and then nothing is drawn any more until the missing
     part is there: the graphics card belongs to that alone. After it the film goes on where the reader is, without the way in between */
  async function halt() {
    if (holding || !live) return; holding = true; await wait(120); if (whole(place)) { holding = false; return; }
    dim = true; S.touch(); await wait(230);
    if (!whole(goal)) { ctl.stop(); if (!await arrive()) { if (!lost()) canvas.dispatchEvent(new Event('webglcontextlost')); return; } }      // the page answers this with its flat version
    holding = dim = false; ctl.frame(goal); ctl.start();
  }

  /* ------------------------------------------------ the game on the board: five formulas to try. Runs on the clock */
  const game = { law: 'right', from: 'right', age: 99, x: 1, y: 0, here: true, a: 0, d: 1, w: 0, met: true, ring: 1, part: 1, self: true };
  let onLaw = null, turned = 0, awake = -1, language = 'cn', blowAt = null;
  const tmp = new THREE.Vector3(), QQ = new THREE.Quaternion(), QS = new THREE.Quaternion(), QT = new THREE.Quaternion(), AX = new THREE.Vector3(0.9, 0.1, 0.42).normalize(), ST = new THREE.Vector3(-0.60, -0.56, 0.57).normalize();      // how the stick stands in the glass: its tip towards us
  const hud = { t: 0, x: 0, y: 0, k: 1 }, title = new THREE.Vector3(-2.4, 5.4, 0);
  /* the same formula twice: on a wide window, and narrower on an upright phone. hands: free, as a hand writes; boxed: in the first version */
  const layoutFor = (L) => {
    const k = L.size, BX = { x: L.x + 2.30 * k, y: L.y - 0.06 * k, w: 0.98 * k, h: 1.12 * k, gap: 0.15 * k }, mid = (i) => BX.x + i * (BX.w + BX.gap) + BX.w / 2, y = BX.y + BX.h / 2, laws = {}; for (const q in LAWS) laws[q] = signs.layout(LAWS[q].text, L); const hands = laws.right;
    return { k, BX, laws, hands, boxed: { F: { ...hands.F, x: L.x + 0.33 * k, turn: 0 }, '=': { ...hands['='], x: L.x + 1.43 * k, turn: 0 }, G: { x: mid(0), y, turn: 0, size: .68 * k }, M: { x: mid(1), y, turn: 0, size: .68 * k }, m: { x: mid(2), y: y - .02 * k, turn: 0, size: .68 * k }, '÷': { x: mid(3), y, turn: 0, size: .68 * k }, r: { x: mid(4) - .02 * k, y: y - .30 * k, turn: -.42, size: .80 * k }, '²': { x: mid(5) - .34 * k, y: y + .18 * k, turn: .38, size: .82 * k } } };
  };
  const WIDE = layoutFor(LINE), THIN = layoutFor(SLIM); let set = WIDE;
  const EU = new THREE.Euler(), ROUND = 4.4;
  const tapping = (c) => { const q = c % 2.1; return q < 0.62 ? Math.max(0, Math.sin(q / 0.62 * PI * 2)) : 0; };      // twice, then a pause
  const STILLS = [['toTray', 'title'], ['write', 'tray'], ['toRun', 'write'], ['toMan', 'hit'], ['back', 'face'], ['bed', 'crack'], ['rise', 'sleep'], ['toBox', 'play'], ['wipe', 'boxes'], ['toTree', 'free'], ['toTower', 'tree'], ['toField', 'tower'], ['toTable', 'field'], ['toStars', 'table'], ['clean', 'stars'], [null, 'end']];

  /* reduced motion: no travelling, only the places where the film rests */
  const rests = (t) => { const [, q] = STILLS.find(([k]) => !k || t < part(k, 0.5)); return q === 'title' ? 0 : part(q, 0.93); };

  function step(dt, now) {
    let { t } = now; const { W, H, aspect, clock } = now, w = (k) => within(t, k), F = (k) => fit(SHOT[k], aspect, H), g = glide, T = (k) => t >= A[k][0]; PX.value = H * r.getPixelRatio() / (2 * TAN);
    if (still) t = rests(t); place = t; if (!live || whole(t)) shown = t; else { t = shown; halt(); }
    set = S.stacked ? THIN : WIDE; signs.lay(S.stacked, T('orbit')); const HANDS = set.hands, BOXED = set.boxed, BX = set.BX;

    if (T('play') && !T('toBox')) game.open = true; else if (game.open) { game.open = false; if (game.law !== 'right') choose('right', true); }      // before anything is moved: it asks where the Moon is

    /* ---------------------------------------- where the camera is */
    let v, shake = 0;
    if (!T('tray')) v = between(F('title'), F('tray'), g(w('toTray'), 0, 1));
    else if (!T('toRun')) v = between(F('tray'), F('write'), g(w('write'), 0.05, 0.85));
    else if (!T('toMan')) v = between(F('write'), F('run'), g(w('toRun'), 0, 1));
    else if (!T('bed')) { v = between(F('run'), F('way'), g(span(t, A.toMan[0], part('walk', 0.16)), 0, 1)); if (t > part('walk', 0.46)) v = between(v, F('man'), g(span(t, part('walk', 0.46), part('walk', 0.985)), 0, 1)); }
    else if (!T('rise')) v = between(F('man'), F('bed'), g(w('bed'), 0.06, 1));
    else if (!T('toBox')) { v = between(F('bed'), F('orbit'), g(w('rise'), 0.02, 1)); v[3] *= 1 - 0.035 * ease(span(t, A.orbit[0], A.play[1]), 0, 1); }
    else if (!T('toTree')) { const a = F('orbit'); a[3] *= 0.965; v = between(a, F('box'), g(w('toBox'), 0, 1)); v[4] += 0.05 * span(t, A.boxes[0], A.free[1]); }
    else if (!T('toTower')) { const a = F('box'), k = w('toTree'); a[4] += 0.05; v = between(a, F('tree'), g(k, 0, 1)); v[4] += 0.10 * (1 - g(k, 0.35, 1)) * g(k, 0, 0.4) - 0.05 * w('tree'); }
    else if (!T('toField')) { const a = F('tree'); a[4] -= 0.05; v = between(a, F('tower'), g(w('toTower'), 0, 1)); v[4] += 0.10 * Math.sin(PI * w('toTower')) - 0.05 * w('tower'); }
    else if (!T('toTable')) { const a = F('tower'); a[4] -= 0.05; v = between(a, F('field'), g(w('toField'), 0, 1)); v[4] += 0.10 * Math.sin(PI * w('toField')) - 0.12 * w('field'); }
    else if (!T('toStars')) { const a = F('field'); a[4] -= 0.12; v = between(a, F('table'), g(w('toTable'), 0, 1)); v[4] += 0.10 * Math.sin(PI * w('toTable')) + 0.10 * w('table'); }
    else if (!T('toEnd')) { const a = F('table'), k = w('toStars'); a[4] += 0.10; v = between(a, F('stars'), g(k, 0, 1)); v[4] += 0.12 * Math.sin(PI * k) + (0.10 - 0.20 * w('stars')) * g(k, 0.5, 1) * (1 - g(w('clean'), 0, 0.12)); }
    else v = between(F('stars'), F('end'), g(w('toEnd'), 0, 1));
    v[7] += gone ? gone() : now.e;

    /* ---------------------------------------- the lamp goes with us; when he walks up, it leaves the board and stays on him */
    const follow = g(span(t, part('walk', 0.10), part('walk', 0.92)), 0, 1) * (1 - g(w('back'), 0.1, 1)), lx = mix(v[0], X0 + 0.1, follow), mz = follow * 12.6;
    /* early: up to the right formula the lamp stands more in front, so that the shadow of the Earth stays small and the signs are not in it. away: over the still life at the end it draws in, and its shadow gets finer */
    const early = 1 - g(w('rise'), 0, 1), away = g(w('toEnd'), 0.1, 0.9);
    key.position.set(mix(lx - mix(13.4, 9.0, early), lx - 7.4, follow), mix(mix(15.0, 14.0, early), 11.2, follow), mix(mix(13.6, 18.0, early), 23.4, follow)); key.target.position.set(mix(lx - 1.9 * (1 - 0.8 * w('toEnd')), X0 + 0.15, follow), mix(mix(4.9, 3.1, follow), 1.6, away), mz);
    key.intensity = mix(5000, 1750, follow); key.angle = mix(mix(0.70, 0.36, follow), 0.18, away); key.shadow.radius = mix(2, 5, away); key.shadow.bias = mix(-0.0009, -0.00012, away); key.shadow.normalBias = mix(0.02, 0.004, away);      // at the end the phone touches the slate: its shadow has to begin right there
    fill.intensity = mix(0.50, 0.16, follow); hemi.intensity = mix(mix(0.80, 1.25, early), 0.26, follow);
    const mu = motes.material.uniforms, bu = beam.material.uniforms, dusk = ease(w('toStars'), 0.2, 0.7) * (1 - ease(w('clean'), 0.08, 0.3)); mu.uFrom.value.copy(key.position); mu.uTo.value.copy(key.target.position); mu.uClock.value = clock + t * 60; bu.uK.value.set(0.80 * (1 - 0.85 * follow) * (1 - dusk), Math.tan(key.angle) * 0.82, 0);
    const lost = ease(w('write'), 0.88, 1) * (1 - ease(w('rise'), 0.45, 0.8)) * (1 - ease(w('hit'), 0, 0.3) * (1 - ease(w('bed'), 0.4, 0.9))); pin.intensity = 1150 * lost; { const x = S.stacked ? 7.50 : 8.64; pin.position.set(x - 2.1, 9, 7); pin.target.position.set(x, 0.12, 0.95); } pin.angle = 0.066;      // on the ² that nobody has taken

    /* ---------------------------------------- the formula */
    const order = ['G', 'M', 'm', '÷', 'r'], wr = w('write'), box = ease(w('toBox'), 0.35, 1) * (1 - ease(w('free'), 0.05, 0.75)), float = ease(w('wipe'), 0.0, 0.16) * (1 - ease(w('free'), 0.0, 0.55));
    signs.lift('F', 1, { swing: 0 }); signs.lift('=', 1, { swing: 0 }); order.forEach((c, i) => signs.lift(c, still ? +(wr > 0.5) : g(wr, 0.04 + i * 0.165, 0.30 + i * 0.165))); signs.lift('²', still ? +T('orbit') : g(w('rise'), 0.22, 0.98), { thread: 0.5, swing: 1.4 }); signs.lift('³', 0); signs.lift('×', 0);
    const spot = (c, p) => { const q = BOXED[c]; return q && (box > 0 || float > 0) ? { x: mix(p.x, q.x, box), y: mix(p.y, q.y, box), z: 0.02 + 1.05 * float, turn: mix(p.turn, q.turn, box) + 0.03 * float * Math.sin(clock * 1.1 + p.x), size: mix(p.size, q.size, box) } : p; };      // as a hand writes, or on its way into its box
    for (const c in HANDS) if (c !== 'end') signs.place(c, spot(c, HANDS[c]));

    /* ---------------------------------------- signs the visitor takes himself: in the hand, or let go above the tray (up: they find their place in the formula), or dropped (they fall back) */
    for (const c in mine) {
      const q = mine[c], p = HANDS[c], i = order.indexOf(c), loose = i < 0, film = loose ? 0 : g(wr, 0.04 + i * 0.165, 0.30 + i * 0.165), done = !loose && (film === 1 || T('toRun')), pace = still ? 1 : 1 - Math.exp(-dt * 9);      // loose: the small 2. It can be taken like the others, but it does not hold: that is the next chapter
      if (done || !T('tray') || T('toRun')) { if (inHand === c) inHand = null; q.up = done; q.hop = 0; } else if (film > 0 && inHand !== c) q.up = true;      // before and after the chapter the film has them
      if (inHand === c || q.up || (q.hop -= dt) > 0) q.k = still ? 1 : Math.min(1, q.k + dt * 7); else if ((q.k -= still ? 1 : dt * 2) <= 0) { delete mine[c]; continue; }
      if (inHand !== c && q.up) { q.x += (p.x - q.x) * pace; q.y += (p.y - q.y) * pace; q.z += (0.02 - q.z) * pace; if (done && Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < 0.01) { delete mine[c]; continue; } }
      signs.place(c, { x: q.x, y: q.y, z: q.z, turn: p.turn, size: p.size }); signs.lift(c, Math.max(ease(q.k, 0, 1), film), { thread: 0.5, swing: 0.4 });
    }

    /* ---------------------------------------- Earth and Moon */
    const calm = T('bed'), ey = mix(S.stacked ? mix(3.44, EARTH.low - 0.6, g(w('toTray'), 0, 1)) : EARTH.low, EARTH.y, g(w('toRun'), 0, 1)) + 6.5 * g(w('toBox'), 0.05, 1), run = calm ? 0 : clamp((w('run') - 0.10) / 0.86), blow = calm ? 0 : span(t, part('run', 0.96), A.toMan[1]) * 3.4, hit = blow > 0, once = path('once'), dl = Math.hypot(once.v[0], once.v[1]);
    /* the page has just opened: Earth and Moon are a drawing on the slate. Then they come off it */
    if (dt > 0 && !still) awake = awake < 0 ? 0 : t > part('toTray', 0.6) ? 9 : awake + dt; const up1 = awake < 0 ? 1 : glide(awake, 0.75, 3.1), up2 = awake < 0 ? 1 : glide(awake, 1.15, 3.4), squash = (k) => mix(0.022, 1, k), lift = (k, R) => mix(0.03 + R * 0.022, EARTH.z, k);
    let mx = R0, my = 0, rock = 0, push = 0, crack = 0; const bob = 0.03 * Math.sin(clock * 0.8) * up1;
    if (hit) { rock = Math.exp(-blow * 1.5) * Math.sin(blow * 7.5) * 0.34; push = Math.exp(-blow * 1.9) * Math.sin(Math.min(blow * 6, 9)) * 0.55; crack = ease(blow, 0, 0.55); shake = Math.exp(-blow * 5) * Math.sin(blow * 46) * 0.012; }
    if (T('run') && !calm) { along(once, run, hold); mx = hold[0] * R0; my = hold[1] * R0; }
    if (T('orbit')) { if (T('play') && !T('toTree')) turned = (turned + dt * PI * 2 / (LAWS.right.secs * 1.7)) % (PI * 2); else if (!T('play')) turned = turned < 0.002 ? 0 : turned * Math.exp(-dt * 5); const a = clamp((w('orbit') - 0.06) / 0.86) * PI * 2 + turned; mx = Math.cos(a) * R0; my = Math.sin(a) * R0; }
    earth.position.set(EARTH.x + push * once.v[0] / dl, ey + push * once.v[1] / dl + bob, lift(up1, EARTH.R)); earth.scale.z = globe.material.userData.U.uSquash.value = squash(up1); earth.rotation.z = rock; const day = 1.10 + 0.062 * clock; globe.rotation.set(0.30, day + 0.6 * Math.sin(day - 2.5), -0.30, 'ZXY');      // it goes quicker over the empty half with the Pacific
    globe.material.userData.U.uCrack.value = crack;
    earthPlace.position.set(EARTH.x, ey, EARTH.z); label.position.set(EARTH.x, ey + bob, lift(up2, 0)); label.scale.z = mix(0.1, 1, up2); moon.visible = !hit; moon.scale.set(MOON, MOON, MOON * squash(up2)); face.material.userData.U.uSquash.value = squash(up2); moon.position.set(EARTH.x + mx, ey + my + (T('run') ? 0 : 0.045 * Math.sin(clock * 0.9 + 1) * up2), lift(up2, MOON)); face.rotation.z = 0.1 + (T('orbit') ? Math.atan2(my, mx) * 0.15 : 0);
    marks.U.uPress.value = T('orbit') ? 0 : calm ? 1 : 1 - ease(w('run'), 0.0, 0.12); marks.visible = marks.U.uPress.value > 0.01; marks.big.visible = marks.visible && !(S.stacked && t < part('toTray', 0.6));
    WAKE.once.visible = T('run') && !calm; WAKE.once.U.uWrite.value = run; WAKE.right.visible = T('orbit'); WAKE.right.U.uWrite.value = T('orbit') ? clamp((w('orbit') - 0.06) / 0.86) : 0;
    { const e = once.pts[once.pts.length - 1]; globe.updateMatrixWorld(); if (!blowAt || crack < 0.01) blowAt = tmp.set(e[0], e[1], 0.10).normalize().applyQuaternion(globe.getWorldQuaternion(QQ).invert()).clone(); globe.material.userData.U.uHit.value.set(blowAt.x, blowAt.y, blowAt.z, 1.35); }
    if (burst) burst.set(hit ? blow : 0); saturn.U.uPress.value = 0.9 * (1 - ease(w('bed'), 0.1, 0.5)); saturn.visible = !T('sleep');

    /* ---------------------------------------- the stickman */
    let blur = 0, want = 0;
    if (man) {
      const o = { steps, clock, side: -1, show: still ? 1 : ease(w('toMan'), 0.05, 0.62), flat: 0, u: 0.5 }, wk = w('walk'), bk = w('back');
      if (!T('walk')) { o.u = mix(0.5, 1.2, ease(w('toMan'), 0.62, 1)); o.flat = still ? 0 : 1 - ease(w('toMan'), 0.60, 0.98); }
      else if (!T('back')) { o.u = wk < 1 ? mix(1.2, U.there, wk) : U.there; o.scold = ease(wk, 0.90, 1); o.tap = still ? 0 : tapping(clock) * o.scold; o.say = still ? 1 : ease(w('face'), 0.02, 0.30); o.angry = ease(wk, 0.35, 0.8); }
      else if (!T('throw')) { o.scold = 1 - ease(bk, 0, 0.16); o.angry = 1; o.say = 1 - ease(bk, 0, 0.10); o.u = mix(U.there, U.far, clamp((bk - 0.05) / 0.95)); }
      else if (!T('bed')) { const q = w('throw'), e = 1 - ease(w('crack'), 0.25, 0.7); o.u = U.far; o.angry = 1; o.back = ease(q, 0.02, 0.40) * e; o.cast = ease(q, 0.44, 0.60) * e; }
      else { const q = w('bed'), tip = clamp((q - 0.80) / 0.20); o.u = mix(U.far, U.bed, clamp((q - 0.04) / 0.72)); o.angry = 1 - ease(q, 0, 0.3); o.tip = tip * tip * (1.6 - 0.6 * tip); o.lie = ease(w('sleep'), 0.02, 0.24); o.sleep = ease(w('sleep'), 0.12, 0.40); o.blink = tip < 1 ? ease(q, 0.70, 0.78) : 1; }
      const k = 1 - 0.72 * ease(w('toMan'), 0.3, 1) * (1 - ease(w('bed'), 0.35, 0.8)); for (const { uInk } of [signs.U, WAKE.once.U]) uInk.value.setRGB(INK[0] * k, INK[1] * k, INK[2] * k);      // he stands in front of the formula: it steps back
      if (T('orbit') || !T('toMan')) o.show = 0; o.gone = ease(w('rise'), 0.35, 0.90);      // asleep he is wiped off, while the camera leaves him
      if (o.show > 0) man.pose(o); else man.group.visible = false; man.prints.U.uPress.value = 0.9 * (1 - ease(bk, 0.05, 0.5));
      if (t > part('walk', 0.52) && t < part('back', 0.62)) { want = 1; blur = ease(wk, 0.56, 0.94) * (1 - ease(bk, 0.12, 0.60)); } else if (T('back') && t < part('bed', 0.66)) want = 2;

      /* the eighth mistake */
      const go = glass && T('throw') && t < part('bed', 0.66); if (glass) { glass.chalk.visible = go; glass.group.visible = false; }
      if (go) {
        const cr = w('crack'), fl = clamp((w('throw') - 0.56) / 0.44), Dg = 2.0, half = Dg * TAN, k = S.stacked ? 0.62 : 1, turn = S.stacked ? -0.04 : 0.35, fall = clamp(w('bed') / 0.62) * 2.4, run_ = T('crack') ? (still ? 1 : 0.05 + 0.95 * (1 - Math.pow(1 - clamp(cr / 0.15), 3))) : 0;
        glass.set({ run: run_, fall, turn }); shoot(v); camera.updateMatrixWorld(); glass.group.position.set((S.stacked ? 0.27 : 0.52) * half, (S.stacked ? 0.47 : 0.36) * half, -Dg).applyMatrix4(camera.matrixWorld); glass.group.quaternion.copy(camera.quaternion).multiply(QT.setFromAxisAngle(tmp.set(0, 0, 1), turn)); glass.group.scale.setScalar(half * k); glass.group.updateMatrixWorld();
        const c = glass.chalk; c.scale.setScalar(S.stacked ? 0.66 : 1); QS.setFromUnitVectors(tmp.set(0, -1, 0), ST).premultiply(camera.quaternion); aim.copy(ST).multiplyScalar(-glass.length * 0.47 * c.scale.x).applyQuaternion(camera.quaternion).add(glass.group.position);
        if (fl < 1 && !T('crack')) { const h = man.Q.handL; if (fl <= 0) { c.position.copy(h); c.quaternion.setFromAxisAngle(tmp.set(1, 0, 0), 0.9); } else { c.position.copy(h).lerp(aim, fl); c.position.y += Math.sin(PI * fl) * 0.9; c.quaternion.copy(QS).multiply(QT.setFromAxisAngle(AX, (1 - fl) * 16)); } }
        else { c.position.copy(aim); c.quaternion.copy(QS); if (fall > 0) { c.position.y -= 0.5 * 5.2 * fall * fall * half; c.quaternion.multiply(QT.setFromAxisAngle(AX, fall * 2.4)); } }
        { pin.position.set(-1.5, 1.7, -0.6).applyMatrix4(camera.matrixWorld); pin.target.position.copy(c.position); const far = pin.position.distanceTo(c.position); pin.intensity = 7.4 * far * far * (T('crack') ? 1 : ease(fl, 0.10, 0.60)); pin.angle = clamp(1.5 / far, 0.05, 0.62); }      // the lamp in the corner of the eye: it follows the stick, from the moment it has left his hand (before that it would only make him glow)
        if (T('crack')) shake += Math.exp(-cr * 14) * Math.sin(cr * 95) * 0.016;
      }
    }

    /* ---------------------------------------- the boxes of the first version, and the eraser that takes them away */
    felt.visible = true; felt.scale.setScalar(1); felt.position.set(-1.0, 0, 0.76); felt.rotation.set(0, 0.12, 0, 'XYZ');
    if (boxes) { const wp = ease(w('wipe'), 0.10, 0.92), ex = mix(BX.x - 2.6 * set.k, BX.x + 4 * (BX.w + BX.gap) + 2.2 * set.k, wp); boxes.visible = T('toBox') && !T('free'); boxes.U.uWrite.value = still ? 1 : clamp((t - part('toBox', 0.62)) / (part('boxes', 0.35) - part('toBox', 0.62))); { const z = set.k; boxes.scale.setScalar(z); boxes.position.set(BX.x - WIDE.BX.x * z, BX.y - WIDE.BX.y * z, 0); boxes.U.uWipe.value.x = T('wipe') ? (ex - boxes.position.x) / z : -999; } if (T('wipe') && !T('free')) { felt.position.set(ex + 0.1, BX.y + BX.h / 2 + 0.10 * Math.sin(wp * 9), 0.02); felt.rotation.set(PI / 2, 0, PI / 2 + 0.10 * Math.sin(wp * 7), 'ZXY'); felt.scale.setScalar(1.25); felt.visible = wp > 0.001 && wp < 0.999; } }
    if (game.age < 90) play(dt, ey, spot);

    /* ---------------------------------------- four lessons */
    const wide = 2 * TAN * v[3] * aspect, left = phone && !S.stacked ? 10 : wide * (0.5 - v[6]) + 6.5, right = wide * (0.5 + v[6]) + 6.5;      // how far to the left and to the right of what stands in the middle the window reaches (a phone on its side: the last lesson would stand behind the words of the next)
    for (const k in lesson) { const o = lesson[k], s = v[0] - AT[k], ink = k === 'table' ? 1 : 1 - ease(s / (AT.field - AT.tower), 0.74, 0.96); o.group.visible = s < left && s > -right && ink > 0.01; if (o.group.visible) o.thin(ink); if (Math.abs(s) < 6) since[k] += dt; else if (!o.group.visible) since[k] = 0; if (o.group.visible) o.set(since[k] + 0.0001); }

    /* ---------------------------------------- the workshop, the last wipe, and the slate that is left */
    const night = T('toStars'), cl = T('clean') ? Math.max(1e-6, w('clean')) : 0;
    if (stars) { stars.group.visible = stars.veil.visible = night; if (night) stars.set(dt * (1 - ease(cl, 0, 0.12)), ease(w('toStars'), 0.10, 0.85)); }
    if (fin) { if (night) fin.set({ cl, en: T('toEnd') ? Math.max(1e-6, w('toEnd')) : 0, clock, still, stars, felt }); else for (const o of fin.all) o.visible = false; }
    if (!T('clean')) C.ERASE.box.value.z = 0;
    const aside = glide(w('toTray'), 0.30, 0.95); D.group.visible = !T('tree'); D.still.visible = aside < 1; D.still.scale.setScalar(S.stacked ? 1.10 : 1.42); D.still.position.set((S.stacked ? 7.30 : 7.02) + 5.5 * aside, D.DESK.y, 8.3);      // books and apple leave to the right while we come nearer

    /* ---------------------------------------- done: focus, camera */
    const kn = live && !want && !still ? 1 - ease(w('toTray'), 0.30, 0.80) : 0; layers(want, kn > 0.02); if (want) r.shadowMap.needsUpdate = true;      // the far layer is drawn first and needs its own shadows
    if (onHud && !T('tray')) { shoot(F('title')); camera.updateMatrixWorld(); tmp.copy(title).project(camera); hud.x = tmp.x; hud.y = tmp.y; hud.k = v[3] / F('title')[3]; }
    shoot(v, still ? 0 : shake, still ? 0 : shake * 0.7); camera.updateMatrixWorld(); bu.uEye.value.copy(camera.position); bu.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); beam.visible = bu.uK.value.x > 0.004;
    if (onHud) { hud.t = t; hud.held = holding; hud.dim = dim; if (!T('tray')) { tmp.copy(title).project(camera); hud.dx = (tmp.x - hud.x) * 0.5 * W; hud.dy = (hud.y - tmp.y) * 0.5 * H; hud.s = 1 / hud.k; } onHud(hud); }
    drawNear(kn > 0.02 ? kn : 0, W, H);
    return { back: want > 0, blur, glow: 0.14, every: 2 };
  }

  /* a formula somebody chose: the signs change places, the Moon starts, and after a wrong one the board is wiped and set up again */
  function play(dt, ey, spot) {
    if (!still) game.age += dt; const law = LAWS[game.law], to = set.laws[game.law], from = set.laws[game.from], age = game.age, k = ease(age, 0, 0.7);
    for (const c of ['G', 'M', 'm', '÷', 'r', '²', '³', '×']) { const a = from[c], b = to[c] && spot(c, to[c]); if (!a && !b) { signs.lift(c, 0); continue; } signs.place(c, a && b ? { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) + (a.x !== to[c].x ? 0.5 * Math.sin(PI * k) : 0), turn: mix(a.turn, b.turn, k), size: mix(a.size, b.size, k) } : b || a); signs.lift(c, a && b ? 1 : b ? ease(age, 0.15, 0.95) : 1 - ease(age, 0, 0.7), { thread: 0.5, swing: 1.2 }); }
    const start = 0.95, wrong = game.law !== 'right';
    if (!wrong) {                                                   // set up again: the Moon comes back to its circle; chosen by hand, it draws the whole of it once more
      const W = WAKE[game.from], old = game.from !== 'right', u = game.self ? 1 : clamp((age - start) / ROUND), q = ease(age, 0, game.self ? 1.1 : start); if (!game.self) { const an = u * PI * 2; moon.position.x = EARTH.x + Math.cos(an) * R0; moon.position.y = ey + Math.sin(an) * R0; turned = 0; }
      if (!game.met) moon.scale.setScalar(MOON * ease(age, 0.1, 0.9)); else if (q < 1) lead(q, ey);
      if (old) { W.visible = age < 0.5 && game.here; W.U.uPress.value = 1 - ease(age, 0, 0.5); if (!W.visible) W.position.z = 0; }
      if (game.self) WAKE.right.U.uPress.value = ease(age, 0.2, 1.1); else if (age < start) { WAKE.right.U.uPress.value = game.ring * (1 - ease(age, 0, 0.8)); WAKE.right.U.uWrite.value = game.part; WAKE.right.visible = game.ring > 0 && age < 0.8; } else { WAKE.right.U.uPress.value = 1; WAKE.right.U.uWrite.value = u; }
      if (age > (game.self ? 1.3 : start + ROUND)) { game.age = 99; game.here = true; if (old) W.U.uPress.value = 1; WAKE.right.U.uPress.value = 1; } return;
    }
    const u = clamp((age - start) / law.secs), W = WAKE[game.law], p = path(game.law), end = start + law.secs, w0 = end + (p.hit ? 2.1 : 1.1), q = clamp((age - w0) / 2.3); along(p, u, hold); game.x = hold[0]; game.y = hold[1];
    game.here = !(p.hit && u >= 1) && age < w0; moon.visible = game.here; if (game.here) moon.position.set(EARTH.x + game.x * R0, ey + game.y * R0, EARTH.z); if (age < start) { if (game.met) lead(ease(age, 0, start), ey); else moon.scale.setScalar(MOON * ease(age, 0.1, 0.9)); }
    WAKE.right.U.uPress.value = game.ring * (1 - ease(age, 0.1, 0.8)); WAKE.right.U.uWrite.value = game.part; WAKE.right.visible = game.ring > 0 && age < 0.8; W.visible = true; W.U.uPress.value = 1; W.U.uWrite.value = u; W.position.z = -1.90 * ease(q, 0, 0.16);
    if (p.hit && u >= 1) { const s = age - end; earth.position.x -= Math.exp(-s * 2.4) * Math.sin(s * 9) * 0.35; earth.rotation.z += Math.exp(-s * 2) * Math.sin(s * 9) * 0.22; if (burst2) { const e = p.pts[p.pts.length - 1]; burst2.group.position.set(EARTH.x + e[0] * R0, ey + e[1] * R0, EARTH.z); burst2.set(s * 1.25, 1 - ease(q, 0.25, 0.75)); } } else if (burst2) burst2.set(0);
    /* the eraser leaves its place on the tray, goes over the slate behind the globe in one swing, and lies down again */
    if (q > 0) { const up = ease(q, 0, 0.22) * (1 - ease(q, 0.80, 1)), s = clamp((q - 0.18) / 0.64), x = mix(-R0 * 1.28, R0 * 1.24, s), y = ey + 0.4 + 2.5 * Math.cos(s * PI * 3); tmp.set(EARTH.x + x, y, 0.02); felt.position.lerp(tmp, up); felt.position.z += 0.9 * Math.sin(PI * up) * (1 - up); QT.setFromEuler(EU.set(PI / 2, 0, PI / 2 + 0.22 * Math.sin(s * PI * 3), 'ZXY')); felt.quaternion.slerp(QT, up); felt.scale.setScalar(mix(1, 1.45, up)); W.U.uWipe.value.set(s > 0 ? x + 0.1 : -999, 0.35, 1, 0); } else W.U.uWipe.value.x = -999;
    if (age > w0 + 2.35) { W.visible = false; W.position.z = 0; choose('right', true); }
  }

  /* the Moon on its way from where it was when somebody chose to where it belongs now: round the Earth, never through it */
  function lead(k, ey) {
    const x = moon.position.x - EARTH.x, y = moon.position.y - ey; let w = Math.atan2(y, x) - game.a; w -= 2 * PI * Math.round((w - game.w) / (2 * PI)); game.w = w;
    const an = game.a + w * k, d = mix(game.d, Math.hypot(x, y), k); moon.position.set(EARTH.x + Math.cos(an) * d, ey + Math.sin(an) * d, EARTH.z);
  }

  /* level one can be played: the visitor takes a sign from the tray with the mouse, or taps it. Points on the window are given as -1 … 1, y up */
  const mine = {}, LOOSE = ['G', 'r', 'M', '÷', 'm', '²'], ZH = 0.6, eye = new THREE.Vector3(); let inHand = null;
  const over = (nx, ny) => { eye.set(nx, ny, 0.5).unproject(camera).sub(camera.position); const s = (ZH - camera.position.z) / eye.z; return [camera.position.x + eye.x * s, Math.max(0.52, camera.position.y + eye.y * s)]; };      // the point under the pointer, a hand's breadth in front of the slate, and never inside the wood of the tray
  const hand = {
    LOOSE,
    /* where a sign is on the window, and whether it can be taken: from the tray, or again out of the formula. to: [x, y] */
    find(c, to) { const q = mine[c], free = signs.lies(c, eye); if (q) eye.set(q.x, q.y, q.z); eye.project(camera); to[0] = eye.x; to[1] = eye.y; return free || !!q; },
    take(c, nx, ny) { const [x, y] = over(nx, ny); mine[c] = { x, y, z: ZH, k: mine[c] ? mine[c].k : 0, up: false, hop: 0 }; inHand = c; S.touch(); },
    move(nx, ny) { if (!inHand) return; const [x, y] = over(nx, ny); mine[inHand].x = x; mine[inHand].y = y; S.touch(); },
    drop(up = false) { const q = mine[inHand]; if (inHand === '²') { if (up && !still) { q.y += 0.8; q.hop = 0.45; } } else if (inHand) q.up = up || q.y > 1.0; inHand = null; S.touch(); },      // above the tray it stays, below it falls back; the small 2 always does (tapped, it hops)
  };
  function choose(law, self = false) {
    if (!LAWS[law]) return;
    { const { pts, hit } = path(law); if (burst2 && hit) burst2.under(pts[pts.length - 1]); }      // every law strikes the Earth at another height: what is left of the Moon has to come down on the tray, not in the air above it
    if (still) {                                                    // nothing may move by itself: show at once how it ends
      for (const q in WAKE) if (q !== 'right') { WAKE[q].visible = false; WAKE[q].position.z = 0; } WAKE.right.U.uPress.value = 1; if (burst2) burst2.set(0);
      game.from = game.law = law; game.here = true; game.age = law === 'right' ? 99 : 0.95 + LAWS[law].secs + (path(law).hit ? 0.35 : 0); if (self && onLaw) onLaw(law); S.touch(); return;
    }
    { const x = moon.position.x - EARTH.x, y = moon.position.y - EARTH.y; game.a = Math.atan2(y, x); game.d = Math.hypot(x, y); game.w = 0; game.met = moon.visible; }      // where the Moon is at this moment (after a crash there is none), and how much there is of the green circle: only the right formula may show it
    game.ring = WAKE.right.visible ? WAKE.right.U.uPress.value : 0; game.part = WAKE.right.U.uWrite.value; game.self = self; for (const q in WAKE) if (q !== 'right' && (q !== game.law || law !== 'right')) { WAKE[q].visible = false; WAKE[q].position.z = 0; }
    game.from = game.law; game.law = law; game.age = 0; if (law !== 'right') game.here = true; if (burst2) burst2.set(0); if (self && onLaw) onLaw(law); S.touch();
  }

  const ctl = S.run(step, { follow: 4.4, blurs: () => [B.group, D.group, stubs, felt, earth, moon, signs.mesh, label, earthPlace] }), { set: goTo, warm } = ctl;
  ctl.set = (t, e = 0) => { goal = still ? rests(t) : t; goTo(t, e); };
  ctl.warm = async () => {
    await warm(); live = true; ctl.ready = second(); ctl.ready.catch((e) => { broken = true; console.warn(e); });
    if (!await arrive()) throw new Error('a part of the film is missing');      // opened in the middle (a reload): what that place needs has to be there first
  };
  async function second() {
    const [{ buildMan }, { buildGlass, buildStick }, { buildBurst }, L, { buildStars }, { buildLast }] = await parts;
    /* everything is drawn once before anybody needs it, thing by thing: in moments in which nobody scrolls, or at once if the reader is waiting */
    const gently = async () => { if (!soon()) await S.calm(150); }, rehearse = (o, more) => S.rehearse(o, { pause: soon() ? null : gently, ...more });
    const add = async (o, x = 0) => { o.visible = false; o.position.x += x; scene.add(o); await S.prepare(o, { around: (run) => run() }); await rehearse(o); };
    const behind = async (...list) => { if (phone) for (const o of list) await rehearse(o, { samples: 0 }); };      // what goes out of focus behind the stickman is drawn in a picture of its own, on phones one without extra samples
    const K = D.DESK, floor = (x, z) => (z > -0.2 && z < 1.58 ? 0.05 : z > K.z0 && z < K.z1 && x > K.x0 && x < K.x1 ? K.y + 0.02 : -9), once = path('once'), e = once.pts[once.pts.length - 1], blow = { inward: [once.v[0], once.v[1], 0], radius: MOON, phone };
    const make = {
      async burst() { const b = buildBurst(S, C, { ...blow, floor, at: [EARTH.x + e[0] * R0, EARTH.y + e[1] * R0, EARTH.z] }); await add(b.group); await behind(b.group); burst = b; },
      async man() {
        const says = S.picture('says.webp'); says.colorSpace = THREE.NoColorSpace; const m = buildMan(S, C, { says }); m.printsFor(steps); m.pose({ steps, u: 0.5, show: 1, clock: 0 }); m.language(language === 'cn');
        await add(m.group); await behind(m.group, B.group, D.group, stubs, felt, earth, moon, signs.mesh, label, earthPlace); man = m;
      },
      async glass() { const o = buildGlass(S, C); await add(o.chalk); await add(o.group); glass = o; },
      async play() { const b = buildBurst(S, C, { ...blow, floor: () => -6.4, at: [0, 0, 0], phone: true }); await add(b.group); burst2 = b; b.under = ([x, y]) => b.onto((u, w) => floor(EARTH.x + x * R0 + u, EARTH.z + w) - EARTH.y - y * R0); for (const k of ['cube', 'none', 'times']) { const m = wake(k); await S.prepare(m, { around: (run) => run() }); await rehearse(m); } const x = buildBoxes(S, C, { ...WIDE.BX, n: 4 }); await add(x); boxes = x; },      // rehearsed like everything else that comes later: what was not, the kit leaves out of the picture until its first round is over, and the words stood there without their boxes
      async stars() { const o = buildStars(S, C, { phone }); o.group.position.set(AT.stars, 5.48, 0.3); o.group.scale.setScalar(0.52); await add(o.group); await add(o.veil, AT.stars); stars = o; },
      async last() { const o = buildLast(S, C, { X: AT.stars, from: AT.last + 0.05, wood: B.wood, map: B.map, stick: buildStick(C), phone }); for (const x of o.all) await add(x); fin = o; },
    };
    /* a lesson that lies behind us loses its chalk while we go on: in a wide window it would stand behind the words of the next one */
    const thin = (group) => { const all = new Map(); let last = 1; group.traverse((o) => { const U = o.material && o.material.userData.U; if (U) all.set(U, U.uPress ? U.uPress.value : [U.uTone.value.clone(), U.uHatch.value.z]); }); return (k) => { if (k === last) return; last = k; for (const [U, own] of all) if (U.uPress) U.uPress.value = own * k; else { U.uTone.value.copy(own[0]).multiplyScalar(k); U.uHatch.value.z = own[1] * k; } }; };
    for (const [k, build] of [['tree', L.buildTree], ['tower', L.buildTower], ['field', L.buildField], ['table', L.buildTable]]) make[k] = async () => { const o = build(S, C, { phone }); await add(o.group, AT[k]); o.thin = thin(o.group); lesson[k] = o; };
    while (todo.length) {                                          // first what is needed where the reader is, then what is close to him, what comes after it, and what lies behind him
      const k = todo.find((q) => needed(q, goal)) || todo.find((q) => needed(q, goal, 0.04)) || todo.find((q) => NEED[q][0] > goal) || todo[todo.length - 1]; await gently(); await make[k](); todo.splice(todo.indexOf(k), 1); S.touch();
    }
  }

  return Object.assign(ctl, {
    stage: S, acts: A, SHOT, game, choose, hand, todo, where: () => goal, onLaw(f) { onLaw = f; }, takes: (law) => (still ? 0 : 0.95 + (law === 'right' ? ROUND : LAWS[law].secs)) * 1000,
    say(l) { language = l; if (man) man.language(l === 'cn'); S.touch(); }, letters() { if (lesson.table) lesson.table.letters(); S.touch(); },
    later(sec) { for (const k in since) since[k] += sec; if (stars) for (let i = 0; i < sec * 30; i++) stars.set(1 / 30, 1); S.touch(); },      // for photographs: as if so much time had passed
  });
}
