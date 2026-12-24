/* Compare · in the car. One take, driven by the page's scroll.

   Units: metres. The car's middle is x = 0 and stays there; its tail is z = 0, its nose z = -4.6; the road is y = 0.
   The car is driving: the street comes towards us and `roll` counts the metres.

   t = 0…1, the pinned part of the page. `cuts` says which share of it belongs to which chapter:
     move     straight behind the car → through the back window → between the front seats → the mirror (his own shot list)
     mirror   the camera rests; the title stands on the glass
     product  down to the centre screen, which comes on;  why, table  stay there
     acc      over to the driver's place: the needle of `temperature` settles on 0;  free  the dollars a month fall from 5 to 0
     story    back up to the mirror;  rounds  five gantries go by behind us, are crossed out, and fall
     stack    the screen again: what it all costs
   e = 0…1, the rest of the page: back out the way we came, and the car drives on without us. */

import { createStage, THREE, PI, clamp, mix, ease, glide, FG, BG, MIRROR } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildCar } from './car.js';
import { buildCabin, SCREEN, MIRROR_AT, DIALS } from './cabin.js';
import { MIRROR_W, MIRROR_H } from './mirror.js';
import { buildGlass } from './glass.js';
import { buildRear } from './rear.js';
import { buildWorld, AIR } from './world.js';
import { merge } from './geo.js';
import { drawNames, drawReport, drawRoute, drawSum } from './screens.js';

const RAD = PI / 180, breathe = () => new Promise((ok) => setTimeout(ok, 0));       // building in pieces, so the page never freezes

/* a smooth curve through [x, a, b, …] rows that never overshoots, so a slow approach stays slow */
function track(rows) {
  const n = rows.length, m = rows[0].length - 1, X = rows.map((r) => r[0]), T = Array.from({ length: m }, (_, c) => {
    const y = rows.map((r) => r[c + 1]), d = [], s = []; for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (X[i + 1] - X[i]));
    for (let i = 0; i < n; i++) s.push(i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 3 * (X[i + 1] - X[i - 1]) / ((2 * X[i + 1] - X[i] - X[i - 1]) / d[i - 1] + (X[i + 1] + X[i] - 2 * X[i - 1]) / d[i])); return s; });
  return (x) => { x = clamp(x, X[0], X[n - 1]); let i = 0; while (i < n - 2 && x > X[i + 1]) i++; const h = X[i + 1] - X[i], u = (x - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return T.map((s, c) => (2 * u3 - 3 * u2 + 1) * rows[i][c + 1] + (u3 - 2 * u2 + u) * h * s[i] + (3 * u2 - 2 * u3) * rows[i + 1][c + 1] + (u3 - u2) * h * s[i + 1]); };
}

/* CSS matrix that lays a box of w × h pixels onto four points of the screen (top left, top right, bottom right, bottom left) */
export function lay(w, h, [a, b, c, d]) {
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], dx3 = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], dy3 = a[1] - b[1] + c[1] - d[1];
  let g = 0, k = 0; const det = dx1 * dy2 - dx2 * dy1; if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) { g = (dx3 * dy2 - dx2 * dy3) / det; k = (dx1 * dy3 - dx3 * dy1) / det; }
  const m = [(b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w, (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h, 0, 0, 1, 0, a[0], a[1], 0, 1];
  return `matrix3d(${m.map((v) => +v.toFixed(7)).join(',')})`;
}

export async function createDrive(canvas, { phone = false, still = false, cuts: CUT, signs = [], boardNeeds = null, screenWords = null, onFrame = null } = {}) {
  const S = createStage(canvas, { phone, still, fov: 26, near: 0.05, far: 420, exposure: 1.12, bloom: 0.30, vignette: 0.55, blacks: [0.0012, 0.0014, 0.0034], clear: 0x05060b, mirrorClear: 0x020205 });
  const { scene, camera, environment, onLayers, view, std, add } = S; await breathe();

  /* what paint, chrome and leather reflect: the glow of the two cars behind, the street lamps, both sides of the street */
  environment((panel) => {
    panel(0xaab8ea, 1.5, 22, 7, 0, 12, 12); panel(0x8f7be8, 3.2, 3.2, 3.0, -9, 2.6, 10); panel(0x7fc4ea, 3.2, 3.2, 3.0, 9, 2.6, 10);
    panel(0x5a48b0, 1.6, 1.2, 9, -13, 3.2, 1); panel(0x2f8fc0, 1.6, 1.2, 9, 13, 3.2, 1);
    for (const z of [-6, -13]) for (const x of [-5.6, 5.6]) panel(0xffa860, 9, 0.8, 0.8, x, 7.2, z);
    panel(0x4a5280, 1.3, 30, 1.6, 0, 1.2, 15); panel(0x4a5280, 1.5, 30, 1.8, 0, 1.3, -15); panel(0x3a3a68, 1.0, 26, 1.6, -15, 1.2, 0.01); panel(0x2c4a66, 1.0, 26, 1.6, 15, 1.2, 0.01);
  }, 0x05060c, 0.040);
  await breathe(); const world = buildWorld(S, { phone, still }); await breathe(); S.later(true);
  const car = buildCar(S, { phone, street: world.own }); scene.add(car.car); onLayers(car.shell, FG, MIRROR); await breathe();
  const cabin = buildCabin(S, car, { phone, street: world.own }); await breathe(); S.later(false); await S.baked(breathe);
  const glass = buildGlass(S, car, world, { phone }); onLayers(cabin.g, FG);
  const rear = buildRear(S, car, { phone, signs }); cabin.seen.tM.value = rear.rt.texture; cabin.seen.uLit.value = 1;

  /* ------------------------------------------------------------------ lights */
  // the two cars that follow are the light in this film: violet-white from the left, cyan-white from the right
  const A = S.spot(0xc9b4ff, 480, [-3.7, 1.55, 13], [-0.10, 0.80, -1.2], 0.125, { shadow: true, near: 9, far: 20, radius: 4.5, penumbra: 0.30 });
  const B = S.spot(0xb4e6ff, 480, [3.7, 1.55, 13], [0.10, 0.80, -1.2], 0.125, { penumbra: 0.30 });
  S.light(new THREE.HemisphereLight(0x3a4470, 0x120a10, 0.35));
  // inside: the two strips, and a small lamp in the roof that falls on the backs of the front seats
  const strips = [[new THREE.Color(0.50, 0.10, 1.0), -0.52], [new THREE.Color(0.0, 0.50, 0.95), 0.52]].map(([c, x]) => { const l = new THREE.PointLight(c, 0.40, 2.6, 2); l.position.set(x * 1.16, 0.76, -2.16); S.light(l); return l; });
  S.spot(0xffd9ae, 0.75, [0, 1.285, -1.30], [0, 0.74, -2.06], 0.95, { penumbra: 1 });

  /* ------------------------------------------------- the one sign that is still standing
     a gantry over the whole road, like the five we left behind; three lamps light its board. It comes out of the haze like everything else out there */
  const AWAY = 96, sign = (() => {
    const g = new THREE.Group(), U = { uS: { value: new THREE.Vector2(1, 1) } }, M4 = (x, y, z, q = 0) => new THREE.Matrix4().makeRotationZ(q).setPosition(x, y, z); g.visible = false; scene.add(g);
    const VS = 'varying vec2 vUv; varying vec3 vW,vN; void main(){ vUv=uv; vec4 w=vec4(position,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nw=modelMatrix*w; vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }', HAZE = 'vec3 v=vW-cameraPosition; float d=length(v); c=mix(c,air(v/d),1.-exp(-d*.0095)); gl_FragColor=vec4(c,1.);';
    const steel = S.glsl(VS, AIR + 'varying vec2 vUv; varying vec3 vW,vN; void main(){ vec3 n=normalize(vN), c=vec3(.0075,.0085,.0125)+vec3(1.,.56,.24)*.022*max(0.,n.y)+vec3(.05,.09,.22)*.20*max(0.,n.z)+vec3(.30,.36,.55)*.05*max(0.,-n.y); ' + HAZE + ' }');
    const post = new RoundedBoxGeometry(0.24, 1, 0.24, 2, 0.02), bar = new RoundedBoxGeometry(12.8, 0.15, 0.15, 2, 0.02), rung = new THREE.BoxGeometry(0.06, 0.70, 0.06), slant = new THREE.BoxGeometry(0.045, 1.70, 0.045), truss = [[bar, M4(0, 0, 0)], [bar, M4(0, -0.78, 0)]]; for (let i = 0; i <= 8; i++) { truss.push([rung, M4(-6.2 + i * 1.55, -0.39, 0)]); if (i < 8) truss.push([slant, M4(-5.425 + i * 1.55, -0.39, 0, (i % 2 ? 1 : -1) * 1.10)]); }
    const L = add(post, steel, g, false, false), R2 = add(post, steel, g, false, false), over = add(merge(truss), steel, g, false, false), back = add(new RoundedBoxGeometry(1, 1, 0.07, 2, 0.03), steel, g, false, false); back.position.z = -0.06;        // well behind the face: the depth of the picture is coarse out there, and two planes close together would flicker
    const hood = new THREE.InstancedMesh(merge([[new RoundedBoxGeometry(0.50, 0.06, 0.16, 2, 0.02), M4(0, 0, 0.42)], [new THREE.BoxGeometry(0.035, 0.035, 0.62), M4(0, 0.02, 0.10)]]), steel, 3), glare = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.44, 0.11).rotateX(PI / 2).translate(0, -0.032, 0.42), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.75, 3.1) }), 3); for (const m of [hood, glare]) { m.frustumCulled = false; g.add(m); }
    const face = add(new THREE.PlaneGeometry(1, 1), S.glsl(VS, AIR + `uniform vec2 uS; varying vec2 vUv; varying vec3 vW,vN; float rb(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
       void main(){ vec2 p=(vUv-.5)*uS; float e0=rb(p,uS*.5-.01,.16), e=rb(p,uS*.5-.075,.12), px=fwidth(p.x); if(e0>0.) discard; vec3 c=mix(vec3(.0042,.0150,.062),vec3(.0070,.0260,.098),vUv.y); c+=vec3(.016,.006,.036)*smoothstep(.75,0.,vUv.x)+vec3(.0,.012,.022)*smoothstep(.25,1.,vUv.x);
         float down=uS.y*.5-p.y, lamp=0.; for(int i=-1;i<=1;i++){ float x=p.x-float(i)*uS.x*.31; lamp+=exp(-x*x/(.10+down*down*.9))*exp(-down*.85); } c*=.86+lamp*1.35; float l=smoothstep(px,-px,abs(e)-.011); c=mix(c,vec3(.62,.68,.80),l); ` + HAZE + ' }', U), g, false, false); face.position.z = 0.041;
    onLayers(g, FG, MIRROR); const o = new THREE.Object3D();
    return { g, home: new THREE.Vector3(), w: 1, h: 1, lay(x, y, z, w, h) { this.home.set(x, y, z); this.w = w; this.h = h; U.uS.value.set(w, h); face.scale.set(w, h, 1); back.scale.set(w * .985, h * .985, 1); const top = h * .5 + .16; over.position.set(-x, top, -0.30); for (const [m, s2] of [[L, -1], [R2, 1]]) { m.scale.set(1, y + top + .1, 1); m.position.set(s2 * 6.25 - x, (top + .1 - y) / 2, -0.30); }
      for (let i = 0; i < 3; i++) { o.position.set((i - 1) * w * .31, h * .5 + .13, 0); o.updateMatrix(); hood.setMatrixAt(i, o.matrix); glare.setMatrixAt(i, o.matrix); } hood.instanceMatrix.needsUpdate = glare.instanceMatrix.needsUpdate = true; } };
  })();

  /* ------------------------------------------------------------------ camera
     every rest is a function of the window, so that mirror and screen always end up at a size you can read */
  const LOOK = { at: new THREE.Vector3(), pitch: 0, yaw: 0, fov: 26, sx: 0, sy: 0 }, P = {}; let size = '', turn = 0, path = null, bare = null;
  const fpx = (H, fov) => H / 2 / Math.tan(fov * RAD / 2);
  function plan(W, H, stacked) {
    const key = [W, H, stacked, turn].join(); if (key === size) return; size = key; const asp = W / H, wide = clamp((asp - 0.62) / 0.95), lying = stacked && asp > 1.15, up = stacked && !lying, left = (w) => (lying ? 0.5 - (w / 2 + 18) / W : 0);       // lying: a phone on its side, the car to the left, the cards to the right
    if (up !== bare) { bare = up; cabin.drawWords(document.documentElement.lang !== 'en', !up); strips.forEach((l, i) => { if (up) l.position.set(i ? 0.50 : -0.50, 0.98, -1.12); else l.position.set(i ? 0.603 : -0.603, 0.76, -2.16); l.intensity = up ? 0.55 : 0.40; }); }      // upright there are no doors in the picture: the two colours fall on the backs of the seats
    const f0 = mix(36, 26, wide), land = clamp((asp - 0.80) / 0.77), carPx = Math.min(0.90 * H, W * mix(0.94, 0.62, land)) * mix(1, lying && H < 520 ? 1.30 : .87, land), z0 = 1.93 * fpx(H, f0) / carPx - 0.28;
    const fm = mix(48, 35, wide), mw = up ? W * 0.95 : lying ? Math.min(W * 0.52, (H - 120) * 1.9) : Math.min(W * 0.80, 1720, (H - 250) * 2.62), md = MIRROR_W * fpx(H, fm) / mw;
    const fs = mix(66, 48, wide), slow = mix(0.10, 0, wide);
    path = track([[0, z0, 1.28, -4.4, f0, 0], [.13, z0 * .52, 1.255, -4.4, mix(f0, fs, .10), 0], [.30, .38, 1.215, -4.4, mix(f0, fs, .34), 0], [.40, -.72, 1.176, -7.4, mix(f0, fs, .76), 0], [.48, -.93 + slow, 1.170, -10.2, mix(f0, fs, .97), 0], [.63, -1.11 + slow, 1.168, -10.2, fs, 0], [.79, -1.80 + slow * .5, 1.163, -4.2, mix(fs, fm, .5), 0], [1, MIRROR_AT.z + md, MIRROR_AT.y, 0, fm, 0]]);
    path.phone = up; path.lying = lying; P.mirror = { at: [0, MIRROR_AT.y, MIRROR_AT.z + md], pitch: 0, yaw: 0, fov: fm, sx: left(mw), sy: up ? 0.5 - (66 + Math.max(0, (H - 428 - mw / 3) / 2) + mw / 6) / H : 0.012 };      // upright: mirror, words and buttons stand in the middle together
    const low = H < 760, sw = up ? W * 0.96 : lying ? W * 0.45 : Math.min(W * (W < 1240 ? .88 : low ? .84 : .80), 1600, (H - (low ? 138 : 190)) * 1.90), sd = SCREEN.w * fpx(H, fm) / sw, nrm = [0, Math.sin(-SCREEN.tilt), Math.cos(-SCREEN.tilt)];
    P.screen = { at: [0, SCREEN.at.y + nrm[1] * sd, SCREEN.at.z + nrm[2] * sd], pitch: SCREEN.tilt / RAD, yaw: 0, fov: fm, sx: left(sw), sy: up ? 0.22 : -0.005 };
    // both dials in the left half of the picture (on a phone: across the top), seen through the wheel from where the driver's eyes are, just in front of the headrest
    const eye = [DIALS.x * .94, 1.104, -2.075], mid = [DIALS.x, DIALS.y + 0.008, DIALS.z - 0.04], wideAs = 0.264 / Math.hypot(mid[1] - eye[1], mid[2] - eye[2]), fw = (up ? W * 0.95 : lying ? W * 0.41 : Math.min(W * 0.45, H * .82)) / wideAs, fd = 2 * Math.atan(H / 2 / fw) / RAD;
    const dial = (x) => { const ex = eye[0] + x * .8, dx = mid[0] + x - ex, dz = mid[2] - eye[2]; return { at: [ex, eye[1], eye[2]], pitch: Math.atan2(mid[1] - eye[1], Math.hypot(dx, dz)) / RAD, yaw: Math.atan2(-dx, -dz) / RAD, fov: fd, sx: up ? 0 : lying ? .275 : 0.255, sy: up ? 0.17 : 0.0 }; };
    P.acc = dial(-0.012); P.free = dial(0.012);
    // the five rounds: the mirror hangs in the middle of everything; what was given up stands to its left, what came instead to its right, the title above, the verdict below. Never larger than this, or the route on the screen would sink under the edge of a low window
    const rw = up ? W * 0.93 : lying ? W * 0.44 : Math.min(W * 0.455, H * 0.73), rd = MIRROR_W * fpx(H, fm) / rw;
    P.rounds = { at: [0, MIRROR_AT.y, MIRROR_AT.z + rd], pitch: 0, yaw: 0, fov: fm, sx: left(rw), sy: up ? 0.19 : lying ? 0.03 : 0.125 };
    P.far = { at: [0, 1.34, z0 * (up ? 1.62 : mix(1.95, 1.62, clamp((asp - 1.3) / .3)))], pitch: -3.3, yaw: 0, fov: f0, sx: lying ? .24 : 0, sy: up ? 0.10 : 0.02 }; P.end = { at: [0, 1.34, z0 * 1.62], pitch: 0, yaw: 0, fov: f0, sx: up ? 0 : lying ? .24 : 0.17, sy: up ? -0.13 : -0.155 };
    { // the board is laid out in pixels, then hung at the right place on the road
      const D = 15.5, f = fpx(H, f0), w = up ? W * 0.93 : lying ? W * 0.50 : Math.min(W * 0.46, 940), h = Math.max(up ? Math.min(H * 0.47, 400) : lying ? H * 0.56 : Math.min(w * 0.60, (0.5 - P.end.sy) * H - 46), boardNeeds ? boardNeeds(Math.round(w)) : 0), cx = up ? 0 : W / 2 - w / 2 - Math.max(28, W * .035), foot = up ? 1.34 + .052 * H * D / f : lying ? Math.max(.25, 1.34 - (.80 - .5 + P.end.sy) * H * D / f) : Math.max(.62, 1.34 - 60 * D / f), lift = (foot - 1.34) * f / D + h / 2;      // lift: middle of the board above the horizon
      sign.lay((cx + P.end.sx * W) / f * D, 1.34 + lift / f * D, P.end.at[2] - D, w / f * D, h / f * D); P.sign = [Math.round(w), Math.round(h)]; }
    P.box = { mirror: [Math.round(mw * .965), Math.round(mw / 3 * .955)], screen: [Math.round(sw), Math.round(sw / 2)], sign: P.sign, rounds: [Math.round(rw), Math.round((0.5 - P.rounds.sy) * H)], low: { screen: (.5 - P.screen.sy) * H + sw * .26, dials: (.5 - P.acc.sy) * H + W * .22, mirror: (.5 - P.rounds.sy) * H + rw * .18 }, W, H };      // low: how far down the picture each of them reaches, for a phone, where the cards come up from below
  }
  const put = (o, a, b, k = 0) => { const B2 = b || a; o.at.set(mix(a.at[0], B2.at[0], k), mix(a.at[1], B2.at[1], k), mix(a.at[2], B2.at[2], k)); for (const q of ['pitch', 'yaw', 'fov', 'sx', 'sy']) o[q] = mix(a[q], B2[q], k); };
  /* to the driver's place and back without touching a seat: forward first, then across; on the way back across first */
  const swing = (o, a, b, k, out) => { const x = out ? glide(k, 0, .72) : glide(k, .30, 1), z = out ? glide(k, .30, 1) : glide(k, 0, .72), m = glide(k, 0, 1); put(o, a, b, m); o.at.x = mix(a.at[0], b.at[0], x); o.at.z = mix(a.at[2], b.at[2], z); };
  const along = (p) => { const [z, y, pitch, fov] = path(p); return { at: [0, y, z], pitch, yaw: 0, fov, sx: P.mirror.sx * glide(p, .66, 1), sy: mix(mix(path.phone ? 0.022 : 0.115, 0.0, ease(p, .1, .4)), P.mirror.sy, ease(p, .72, 1)) + (path.lying ? .12 * ease(p, .34, .46) * (1 - ease(p, .60, .74)) : 0) }; };      // on its side a phone is low: lift the seats, so that all their words are in the picture

  /* ---------------------------------------------------------- words on things */
  const v3 = new THREE.Vector3(), corner = (obj, x, y, z, W, H) => { v3.set(x, y, z); if (obj) obj.localToWorld(v3); v3.project(camera); return [(v3.x * .5 + .5) * W, (.5 - v3.y * .5) * H]; };
  const quad = (obj, w, h, z, W, H) => [[-w / 2, h / 2], [w / 2, h / 2], [w / 2, -h / 2], [-w / 2, -h / 2]].map(([x, y]) => corner(obj, x, y, z, W, H));
  let pane = null;                                                                  // the four points on the back window that look square from where the film begins
  function windowQuad() {
    if (pane && pane.key === size) return pane.q; const a = car.at(0, 14.55), b = car.at(0, 16.62), hit = (x, y, eye) => { const n = new THREE.Vector3(0, b.z - a.z, a.y - b.y).normalize(), d = new THREE.Vector3(x, y, -2).sub(eye), t = n.dot(new THREE.Vector3().subVectors(a, eye)) / n.dot(d); return eye.clone().addScaledVector(d, t); };
    const [z, y] = path(0), eye = new THREE.Vector3(0, y, z), rise = (p) => (p.y - eye.y) / (eye.z - p.z), k = eye.z + 2, top = eye.y + rise(b) * k, low = eye.y + rise(a) * k, half = (path.phone ? .60 : .555) / (eye.z - (a.z + b.z) / 2) * k;
    pane = { key: size, q: [hit(-half, top, eye), hit(half, top, eye), hit(half, low, eye), hit(-half, low, eye)], ratio: 2 * half / (top - low) }; return pane.q;
  }

  /* from inside, the street is only drawn down to the lowest edge of glass in the picture; what is under it the car hides anyway */
  const sills = [], full = new THREE.Vector2(); for (const [a, b] of [[5.4, 10.9], [11.3, 15]]) for (let i = 0; i <= 14; i++) { const p = car.at(mix(a, b, i / 14), 14.2); sills.push(p, new THREE.Vector3(-p.x, p.y, p.z)); }
  const hidden = () => { let low = 1; for (const q of sills) { v3.copy(q).applyMatrix4(camera.matrixWorldInverse); if (v3.z > -0.05) continue; v3.applyMatrix4(camera.projectionMatrix); if (Math.abs(v3.x) < 1.2) low = Math.min(low, v3.y); } return Math.max(0, low * .5 + .5 - .04) * S.renderer.getDrawingBufferSize(full).y; };

  /* ------------------------------------------------------------------- frame */
  const out = {}, seg = (t, k) => clamp((t - CUT[k][0]) / (CUT[k][1] - CUT[k][0])), when = (k, a) => mix(...CUT[k], a); let roll = 6, dollars = 5, inside = null, arrive = 0, born = 0, drawn = 0, awake = false, words = null, worded = -1;                                    // drawn: from outside the mirror is a hand's width across, a third of the pictures will do
  const said = () => { if (worded !== turn && screenWords) { worded = turn; words = screenWords(); } return words || { a: ['', ''], b: ['', ''], sum: ['', ''] }; };      // the page's own words, for the screen
  /* people who asked for less motion get the resting places only: behind the car, between the seats, then every chapter where it comes to rest */
  const rest = (t, e, stacked) => {
    if (e > .02) return [1, e < .62 ? .52 : 1];
    for (const [k, a] of Object.entries({ product: .96, why: .5, table: .5, acc: .8, free: .85, story: .8, stack: .7 })) if (t >= CUT[k][0] && (t < CUT[k][1] || k === 'stack')) return [when(k, a), 0];
    if (t >= CUT.rounds[0]) return [when('rounds', (Math.min(4, Math.floor(seg(t, 'rounds') * 5)) + (stacked ? .19 : .38)) / 5), 0]; const p = seg(t, 'move'); return [p < .24 ? 0 : p < .76 ? when('move', .46) : when('mirror', .5), 0];
  };
  const comes = track([[0, 0], [.07, .13], [.44, .36], [.76, .68], [1, 1]]);                    // a gantry in the mirror: quickly into the picture, slowly while its name is crossed out, then away
  const R = S.run((dt, now) => {
    let { t, e, W, H, stacked } = now; if (still) [t, e] = rest(t, e, stacked); plan(W, H, stacked);
    const p = seg(t, 'move'), from = (k, a, j, b) => clamp((t - when(k, a)) / (when(j, b) - when(k, a)));
    /* where the camera is. On a phone the chapters are cards that slide over the picture: there the camera travels while a card still covers it,
       and whatever has to be seen (the report, a falling needle, a falling sign) happens in the gap, before the next card arrives */
    if (t <= CUT.move[1]) put(LOOK, along(p));
    else {
      const a = stacked ? from('table', .94, 'acc', .17) : from('acc', 0, 'acc', .44), f = seg(t, 'free'), r = stacked ? from('free', .95, 'story', .50) : from('story', 0, 'story', .56), q = stacked ? from('rounds', .988, 'stack', .16) : from('stack', 0, 'stack', .40);
      put(LOOK, P.mirror, P.screen, glide(seg(t, 'product'), 0, stacked ? .26 : .42)); if (a > 0) swing(LOOK, P.screen, P.acc, a, false); if (f > 0) put(LOOK, P.acc, P.free, glide(f, 0, .40)); if (r > 0) swing(LOOK, P.free, P.rounds, r, true); if (q > 0) put(LOOK, P.rounds, P.screen, glide(q, 0, 1));
    }
    /* the way out: back between the seats, out through the glass, and the car goes on without us */
    const leave = glide(e, .60, 1.0), gone = Math.pow(ease(e, .56, 1), 2.1);
    if (e > 0) { const from = { at: LOOK.at.toArray(), pitch: LOOK.pitch, yaw: LOOK.yaw, fov: LOOK.fov, sx: LOOK.sx, sy: LOOK.sy }; put(LOOK, from, along(mix(.88, 0, glide(e, .035, .34))), glide(e, 0, .10)); if (e > .24) { const f2 = { at: LOOK.at.toArray(), pitch: LOOK.pitch, yaw: LOOK.yaw, fov: LOOK.fov, sx: LOOK.sx, sy: LOOK.sy }; put(LOOK, f2, P.far, glide(e, .26, .46)); if (leave > 0) { const f3 = { ...P.far }; put(LOOK, f3, P.end, leave); } } }
    car.car.position.z = -62 * gone; world.tail.value.set(0, car.car.position.z, 1, 0); world.red.value = 1 + .8 * ease(e, .50, .60) * (1 - ease(e, .62, .72)); car.tail.value = world.red.value;      // a touch of the brake, then it pulls away
    camera.position.copy(LOOK.at); camera.rotation.set(LOOK.pitch * RAD, LOOK.yaw * RAD, 0, 'YXZ'); camera.fov = LOOK.fov; view(LOOK.sx, LOOK.sy);

    /* the street */
    const near = glide(e, .56, .90); roll += (still ? 0 : dt * 5.2 * (1 - ease(e, .50, .62))) + now.moved * 330 + (near - arrive) * AWAY; arrive = near; sign.g.visible = e > .57; sign.g.position.set(sign.home.x, sign.home.y, sign.home.z - AWAY * (1 - near)); cabin.setLamps(1 - .94 * ease(e, .005, .07)); world.roll.value = roll; world.box.copy(camera.position); car.wheels.roll((roll + 62 * gone) / 0.35); glass.tick(now.clock + 2.4);
    { const d = camera.position.z + 0.90, near = still ? 1 : ease(Math.abs(d), .10, .46); glass.rear.material.uniforms.uWet.value = near; glass.rear.material.uniforms.uFade.value = mix(.0, 1, ease(Math.abs(d), .02, .20)); }        // too close to be in focus
    const inn = camera.position.z < -0.62, cabinDeep = ease(-camera.position.z, .3, 1.2);
    if (inn !== inside) { inside = inn; world.rain.layers.set(inn ? BG : FG); car.lamp.visible = glass.burst.visible = !inn; car.wheels.parts.forEach((w) => { w.visible = !inn; }); }
    world.hide.value = camera.position.z < -1 && e < .2 ? hidden() : 0; world.looks(inn ? .34 : 1); world.coc.value = mix(0.020, 0.034, cabinDeep); world.traffic.value = 1 - ease(e, .52, .72); world.spray(Math.max(.26 * (1 - ease(p, .10, .24)) * (e > 0 ? 0 : 1), .26 * ease(e, .30, .42), ease(e, .585, .67) * (1 - .55 * ease(e, .80, 1))));

    if (!still) { A.position.x = -3.7 + .55 * Math.sin(now.clock * .21); B.position.x = 3.7 + .45 * Math.sin(now.clock * .17 + 2); }                 // the two behind us drift a little in their lanes, and so do the shadows in here

    /* the mirror. Its words come with it: they are on the glass before it has arrived */
    const onMirror = ease(t, when('move', .80), when('move', .94)) * (stacked ? 1 - ease(t, CUT.product[0] - .016, CUT.product[0] - .004) : 1 - ease(t, CUT.product[0] - .004, CUT.product[0] + .012));      // on a phone the words must be gone before the page moves on, or they would slide off the glass
    const five = seg(t, 'rounds') * 5, i = Math.min(4, Math.floor(five)), q = five - i, act = clamp(q / (stacked ? .43 : .92)), cross = ease(act, .16, .36);      // act: what happens to one sign, from passing overhead to lying on the road
    if (awake && (inn || drawn++ % 3 === 0)) rear.draw({ roll, near: mix(.25, .85, seg(t, 'mirror')), sign: t > CUT.rounds[0] && t < CUT.rounds[1] && signs.length ? { i, on: ease(q, 0, .05), go: comes(act)[0], cross, fall: ease(act, .46, .76) } : null, tilt: Math.max(stacked ? .66 * (1 - ease(t, CUT.product[0], CUT.product[1])) : 0, ease(t, CUT.story[0], CUT.story[1]) * .55 * (1 - ease(e, 0, .2))) });      // on a phone the title is as wide as the mirror: the headlights stay under it
    cabin.seen.uDim.value = onMirror;

    /* the screen in the dashboard is never dead: the two cars on the way in, the page's own pages while we look at it (on a phone: the report itself), then the route from v1 to v6, and at the end the sum */
    const lit = ease(t, when('product', stacked ? .02 : .08), when('product', stacked ? .16 : .42)) * (1 - ease(t, CUT.acc[0], when('acc', .30))) + ease(t, when('stack', .10), when('stack', .42)) * (1 - ease(t, when('stack', .89), when('stack', .945))), hides = stacked && !path.lying ? 1 : 0, last = hides ? ease(t, when('stack', .956), when('stack', .970)) * (1 - ease(t, when('stack', .985), when('stack', .998))) : ease(t, when('stack', .945), 1) * (1 - ease(e, .08, .17)); let ink = 0;                                  // upright, a card slides over the screen: what it shows steps back before, or its edges would look out behind the card
    if (t < CUT.product[0]) { ink = .9 * ease(p, .10, .28) * (1 - ease(p, stacked ? .78 : .84, stacked ? .92 : .96)); if (ink > .002) cabin.paint('names' + turn, (x) => drawNames(x, said())); }
    else if (t < CUT.acc[0]) { if (stacked) { const c = seg(t, 'product'), k = Math.round(64 * clamp((c - .03) / .33)); ink = lit * (1 - hides * .75 * ease(c, .40, .50) * (1 - ease(c, .94, 1)) - hides * .75 * ease(t, when('why', .30), when('why', .44))); cabin.paint('report' + k, (x) => { x.translate(44, 34); drawReport(x, 936, 444, k / 64, true); }); } }
    else if (t < CUT.stack[0]) { ink = ease(t, when('story', .10), when('story', .45)); const at = t < CUT.rounds[0] ? 0 : t >= CUT.rounds[1] ? 5 : i + ease(act, .50, .96); if (ink > .002) { const n = t < CUT.rounds[0] ? 0 : i, k = t < CUT.rounds[0] ? 0 : Math.round(cross * 10) / 10, g = Math.round(at * 40) / 40; cabin.paint(['way', turn, stacked, g, n, k].join(), (x) => { if (stacked) { x.translate(92, 130); x.scale(.82, .82); } drawRoute(x, g, n, k); }); } }
    else { const c = seg(t, 'stack'); ink = stacked ? Math.max(ease(c, .08, .22) * (1 - hides * ease(c, .34, .43)) * (1 - ease(e, .08, .17)), last) : last; if (ink > .002) cabin.paint('sum' + turn, (x) => drawSum(x, said().sum)); }
    cabin.on.value = Math.max(lit, .75 * ease(p, .08, .26) * (1 - ease(e, .08, .20)), last); cabin.ui.value = ink;

    /* the dials */
    const wob = still ? 0 : Math.sin(now.clock * 2.1) * .10 + Math.sin(now.clock * 5.3) * .05, calm = ease(seg(t, 'acc'), stacked ? .19 : .28, stacked ? .37 : .62); dollars = mix(5, 0, glide(seg(t, 'free'), stacked ? .08 : .34, stacked ? .36 : .74)); cabin.setDials(t < CUT.acc[0] - .02 ? 0 : Math.max(0, mix(.92 + wob * 2, 0, calm)), t < CUT.acc[0] - .02 ? 0 : dollars);

    /* hand the page what it needs to keep its words on the glass */
    if (onFrame) {
      const wq = windowQuad(); out.t = t; out.e = e; out.p = p; out.box = P.box; out.size = size;
      out.window = p < .30 && t < CUT.move[1] ? { a: 1 - ease(p, .13, .25), q: wq.map((c) => { v3.copy(c).project(camera); return [(v3.x * .5 + .5) * W, (.5 - v3.y * .5) * H]; }), ratio: pane.ratio } : null;
      out.mirror = onMirror > .001 ? { a: onMirror, q: quad(cabin.mirror, MIRROR_W * .965, MIRROR_H * .955, .001, W, H) } : null;
      out.screen = lit > .001 ? { a: lit, q: quad(cabin.screen, SCREEN.w, SCREEN.h, .001, W, H) } : null; const sg = ease(e, .575, .625); out.sign = sg > .001 ? { a: sg, q: quad(sign.g, sign.w, sign.h, .045, W, H) } : null; onFrame(out);
    }
    return { back: true, blur: 0.30 * cabinDeep * (inside ? 1 : 0), mirror: ease(camera.position.z, .35, 1.6), lod: 1, every: 2, shadow: born++ < 4 || ((camera.position.z < 1.6 || e > .5) && (still || born % 3 === 0)), dim: mix(1, .50, ease(e, .02, .14)) * mix(1, 2, ease(e, .56, .74)) };
  }, {
    follow: 5,
    fonts() { turn++; car.drawPlate(); cabin.drawDials(); cabin.drawWords(document.documentElement.lang !== 'en', !bare); rear.drawSigns(); },
  });
  /* the street behind us is a picture of its own. It is made ready right after the first picture; before it, if somebody opens the page in the middle of the drive */
  const { warm, start, set } = R; let far = 0; R.set = (t, e = 0) => { far = Math.max(t, e); set(t, e); };
  const street = async (pause = null) => { const jobs = []; let t0 = performance.now(); for (const m of rear.scene.children) { jobs.push(rear.prepare(m)); if (performance.now() - t0 > 8) { await breathe(); t0 = performance.now(); } } await Promise.all(jobs); await S.rehearse(rear.scene, { world: rear.scene, eye: rear.cam, samples: phone ? 0 : 4, pause }); awake = true; S.touch(); };
  R.warm = async () => { if (far > .04) await street(); await warm(); };
  R.start = () => { start(); if (!awake) street(S.calm).catch((err) => console.warn(err)); };
  return R;
}
