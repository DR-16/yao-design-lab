/* YAO FLAME · drawn, made, given away. One racket, one take.

   Units: 1 = 10 cm, y is up. Everything happens in one dark hall round the same spot:
     the fire       a racket stands on a dark table, the fire burns behind it (his key picture)
     the sheet      just in front of it lies his sheet of drawings; the big racket on it gets up
     the tubes      the three cut shafts of the drawing, ten times as large as real ones
     the making     an ember runs along the paper racket and leaves black lacquer; flame lines, motto, grip, strings
     the wall       three rackets under one lamp, three swings
     the floor      ten rackets on dark oak; they are taken away, a shuttlecock is left; one racket comes back for it
     the hall       the camera goes up after the shuttlecock, and round the net; two of the ten play by themselves, his own pictures hang over the seats
   and behind the film (e = 0 … 1): high over the court the shuttle hangs at the top of its flight and its tail of fire becomes his mark.

   Film time is counted in screens of scrolling (MARKS, shared with the page). */

import { createStage, THREE, PI, clamp, mix, ease, glide, BG } from '../lab/kit.js';
import { racketGeometry, stringGeometry, stringMaterial, racketMaterial, lettering, lamps, tapeMesh, MAKING, PANELS } from './racket.js';
import { createFire } from './fire.js';
import { SHEET, AIR, shades, buildAir, buildTable, buildSheet, buildWall, buildFloor } from './places.js';
import { buildTubes } from './tubes.js';
import { buildRings, buildOutline, stroke } from './swing.js';
import { shuttleGeometry, shuttleMaterial, buildFireTail, TRAIL, LEAN, LOW } from './shuttle.js';
import { buildHall, rally, player, COURT, BEAT } from './hall.js';

export const MARKS = {
  back: [0.40, 1.40], crane: [1.30, 2.75], lamp: [1.95, 2.65], rise: [3.20, 4.60],
  tubes: [4.30, 5.30], hair: [5.55, 6.95], leave: [6.95, 7.85],
  cone: [7.60, 8.55], shaft: [8.65, 9.70], head: [9.85, 10.70], strings: [10.30, 11.55],
  wall: [11.80, 12.90], turns: [[13.0, 13.95], [13.95, 14.85], [14.85, 15.70]],
  floor: [15.80, 16.85], glide: [16.80, 18.10], away: [18.50, 19.95], shuttle: [19.80, 20.65], struck: [20.95, 22.50], walk: [22.10, 24.20], end: 24.2,
};
/* the colours of the strings (linear): raspberry, lime, ice, and what else lay on the floor that day */
const DYE = { rasp: [0.80, 0.022, 0.135], lime: [0.60, 0.80, 0.030], ice: [0.30, 0.58, 0.66], cream: [0.62, 0.52, 0.44], mint: [0.34, 0.60, 0.54], rose: [0.66, 0.42, 0.40], coral: [0.86, 0.070, 0.080], blue: [0.020, 0.26, 0.66], pink: [0.82, 0.030, 0.27] };
const TEN = ['cream', 'mint', 'rasp', 'rose', 'lime', 'coral', 'blue', 'pink', 'cream', 'ice'];
/* the three models: size of the head, thickness of the shaft against 7.0 mm */
const MODEL = { B25: [1, 1], A25: [0.975, 0.90], X25: [0.925, 0.943] };

const V = (a) => new THREE.Vector3(...a);
/* a journey with a soft start and a soft stop that never hurries in the middle */
const travel = (x, a, b, r = 0.32) => { const u = clamp((x - a) / (b - a)); return (u < r ? u * u / (2 * r) : u > 1 - r ? 1 - r - (1 - u) * (1 - u) / (2 * r) : u - r / 2) / (1 - r); };

export async function createFlame(canvas, { phone = false, still = false, assets = '', marks = MARKS, begin = 10, onLabels = null, onWhole = null } = {}) {
  const S = createStage(canvas, { phone, still, assets, shadows: false, fov: 28, near: 0.12, far: 420, exposure: 1.06, bloom: 0.24, glowFrom: 1.05, vignette: 0.42, blacks: [0.0016, 0.0009, 0.0014], clear: 0x030203 });
  const { scene, camera, renderer, onLayers, view } = S, K = marks, LAST = K.end;
  const L = lamps(), text = lettering(S, !phone), add = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };

  const breathe = () => new Promise((go) => setTimeout(go, 0));      // the page stays alive while all this is made: a pause between the bigger pieces

  /* ---------------------------------------------------------------- things */
  const fine = racketGeometry(phone ? 'good' : 'fine'); await breathe(); const mid = racketGeometry('middle'); await breathe();
  const F = createFire(S, { phone }); await breathe(); const one = shades(1), ten = shades(10), tubeAt = { value: [0, 1, 2].map(() => new THREE.Vector4()) };
  const table = buildTable(S, L, F, one), sheet = buildSheet(S, L, one, tubeAt), wall = buildWall(S, L, ten, 2.0), floor = buildFloor(S, L, ten), tubes = buildTubes(S, L, { phone });
  const air = buildAir(S); for (const o of [air, table.mesh, sheet.mesh, wall.mesh, floor.mesh]) onLayers(o, BG);

  /* the hero: the one you can touch. The same shape twice, finished, and still in the making */
  const done = racketMaterial(L.U, { text }), raw = racketMaterial(L.U, { text, body: MAKING, uniforms: { tMarks: sheet.U.tMarks, uLine: { value: 0 }, uSmoke: { value: 0 } } });
  const hero = add(fine, done), heroRaw = add(fine, raw); hero.matrixAutoUpdate = heroRaw.matrixAutoUpdate = false;
  const heroNet = stringMaterial(L.U, 1, { tidy: true }), net = add(stringGeometry([0], phone ? 44 : 88), heroNet, 2), leadNet = stringMaterial(L.U, 1), lead = add(net.geometry, leadNet, 1); leadNet.uniforms.uLead.value = 1; heroNet.uniforms.uShot.value = 99;
  const tape = tapeMesh(S, L.U);
  /* the other nine */
  const others = new THREE.InstancedMesh(mid, racketMaterial(L.U, { text, many: true }), 9), sizes = new THREE.InstancedBufferAttribute(new Float32Array(18).fill(1), 2); mid.setAttribute('aSize', sizes); others.frustumCulled = false; scene.add(others);
  const otherNet = stringMaterial(L.U, 9), nets = add(stringGeometry([0, 1, 2, 3, 4, 5, 6, 7, 8], phone ? 22 : 44), otherNet, 2);

  await breathe(); const rings = buildRings(S, [DYE.rasp, DYE.lime, DYE.ice], [MODEL.B25[0], MODEL.A25[0], MODEL.X25[0]], [4, 6, 9]), bigger = buildOutline(S, DYE.rasp);
  const birdMat = shuttleMaterial(L.U), bird = add(shuttleGeometry(!phone), birdMat, 1), tail = buildFireTail(S, { phone }), hall = buildHall(S, { phone }); onLayers(hall.group, BG);

  /* ------------------------------------------------------------- the lights
     a state: [lamp, its colour, fire, its colour, from above, from below, then the panels the lacquer mirrors: middle, looks at, width, height, colour, softness] */
  const DARK = [[0, 9, 4], [0, 4, 0], 1, 1, [0, 0, 0], 0.4], sx = SHEET.x, sz = SHEET.z;
  const LIGHT = {
    fire: [[0, 14, 10], [0, 0, 0], [0.2, 4.4, -2.0], [9, 2.4, 0.36], [0.0022, 0.0016, 0.0020], [0.016, 0.0044, 0.0010],
      [[-1.9, 4.8, -2.3], [0, 4.8, 0], 2.6, 9.5, [9.5, 2.5, 0.30], 0.45], [[2.4, 4.6, -2.1], [0, 4.6, 0], 2.4, 8.5, [9.0, 2.2, 0.25], 0.5], [[0.2, 10.0, -2.2], [0, 5.5, 0], 5, 3.2, [4.4, 1.2, 0.13], 0.5], [[-9, 9.5, 8.5], [0, 5.2, 0], 5.0, 8, [8.5, 6.4, 5.4], 0.5], [[0.6, 2, -1.5], [0, 2, 0], 1.4, 1.6, [16, 6.5, 1.3], 0.6], [[8.5, 3, 7], [0, 5, 0], 4.0, 8, [6.5, 2.6, 0.9], 0.5]],
    sheet: [[sx - 2.6, 13.5, sz - 3.2], [225, 200, 160], [0, 4, 0], [0, 0, 0], [0.050, 0.046, 0.042], [0.060, 0.054, 0.045],
      [[sx - 2.6, 13.5, sz - 3.2], [sx, 0, sz], 3.4, 2.4, [22, 19.5, 15.5], 0.3], [[sx, 0.0, sz], [sx, 9, sz], 10, 7, [0.62, 0.58, 0.50], 0.12], [[-9, 6, sz + 2], [sx, 2, sz], 1.8, 9, [1.2, 1.25, 1.35], 0.4], [[9, 5, sz], [sx, 2, sz], 1.4, 8, [0.9, 0.8, 0.65], 0.4], DARK, DARK],
    tubes: [[3.6, 5.4, sz + 1.5], [128, 117, 99], [0, 4, 0], [0, 0, 0], [0.006, 0.006, 0.007], [0.012, 0.011, 0.010],
      [[3.6, 5.4, sz + 1.0], [0.3, 1.6, sz], 2.0, 1.1, [40, 37, 31], 0.3], [[sx, 0.0, sz], [sx, 9, sz], 10, 7, [0.055, 0.052, 0.046], 0.15], [[-5, 5.0, sz - 3], [0.3, 1.8, sz - 1], 1.4, 7, [15, 16, 18], 0.4], [[5.5, 4.6, sz - 4.5], [0.3, 1.8, sz - 1], 1.6, 6, [13, 11, 8.5], 0.4], [[0.35, 6.0, sz - 11], [0.35, 1.7, sz], 9, 3.4, [6.0, 5.7, 5.2], 0.6], DARK],
    make: [[sx + 1.0, 8.6, sz + 3.6], [56, 51, 43], [0, 4, 0], [0, 0, 0], [0.022, 0.021, 0.022], [0.052, 0.047, 0.040],
      [[sx + 0.6, 7.2, sz - 0.2], [sx + 0.6, 2.6, sz + 1.2], 9.5, 1.3, [23, 21.5, 19], [0.12, 0.5]], [[sx, 0.0, sz], [sx, 9, sz], 10, 7, [0.36, 0.33, 0.28], 0.15], [[sx - 7, 5.6, sz + 7], [sx, 2.6, sz], 1.8, 6, [11, 11.6, 12.8], 0.45], [[sx + 8, 5, sz + 6], [sx, 2.6, sz], 1.6, 6, [6.0, 5.2, 4.2], 0.45], [[sx - 1, 3.9, sz - 7], [sx - 0.6, 2.6, sz + 1.2], 13, 1.0, [11, 10, 8.6], 0.45], [[sx - 1.2, 1.5, sz + 12], [sx - 0.5, 2.6, sz + 1], 9, 2.0, [5.6, 5.3, 4.9], 0.95]],
    makeUp: [[3.4, 10.5, sz + 4.6], [64, 58, 49], [0, 4, 0], [0, 0, 0], [0.020, 0.019, 0.020], [0.040, 0.036, 0.031],
      [[-2.6, 5.6, sz + 3.4], [1.25, 5.0, sz + 0.2], 0.8, 8.0, [10.5, 10.1, 9.2], [0.5, 0.7]], [[sx, 0.0, sz], [sx, 9, sz], 10, 7, [0.32, 0.30, 0.25], 0.15], [[5.6, 6.0, sz + 1.6], [1.25, 5.4, sz + 0.2], 0.7, 7.0, [7.5, 7.0, 6.2], 0.6], [[3.5, 6.4, sz + 12], [1.25, 6.0, sz + 0.2], 3.6, 4.6, [4.4, 4.2, 3.9], 0.95], [[-1.6, 5.4, sz - 5.0], [1.25, 5.2, sz + 0.2], 0.8, 7, [3.6, 3.7, 4.0], 0.6], DARK],
    wall: [[0.9, 12.3, 5.1], [128, 117, 97], [0, 4, 0], [0, 0, 0], [0.020, 0.020, 0.022], [0.012, 0.011, 0.010],
      [[0.9, 12.3, 5.1], [0, 5, 2.6], 4.2, 2.0, [34, 31, 26], 0.4], [[-9, 9, 10], [0, 5, 2.5], 2.6, 9, [8.0, 8.4, 9.4], 0.45], [[8, 7, 11], [0, 5, 2.5], 2.0, 9, [5.0, 4.7, 4.1], 0.45], [[0, 5, 2.02], [0, 5, 9], 12, 11, [0.22, 0.205, 0.175], 0.3], [[-4.5, 7.5, 17], [0, 5, 2.5], 4, 5, [4.4, 4.3, 4.2], 0.95], DARK],
    floor: [[-5.5, 17, 4.5], [330, 308, 274], [0, 4, 0], [0, 0, 0], [0.034, 0.036, 0.042], [0.012, 0.010, 0.009],
      [[-5.5, 17, 4.5], [0, 0, 10], 6.5, 4.5, [9, 8.5, 7.7], 0.5], [[1.2, 13, -10], [1.5, 0, 9], 11, 6.5, [5.5, 6.0, 6.7], 0.55], [[12, 9, 13], [0, 0, 10], 2.5, 9, [5.0, 4.7, 4.3], 0.45], [[-10, 10, 19], [0, 0, 10], 3, 6, [5.0, 5.3, 6.0], 0.45], DARK, DARK],
    hall: [[4, 46, COURT.z + 34], [4300, 4500, 4800], [0, 4, 0], [0, 0, 0], [0.12, 0.13, 0.15], [0.030, 0.050, 0.095],
      [[-30, 46, COURT.z - 47], [0, 17, COURT.z], 24, 14, [26, 28, 31], 0.3], [[30, 46, COURT.z - 47], [0, 17, COURT.z], 24, 14, [26, 28, 31], 0.3], [[-30, 46, COURT.z + 47], [0, 17, COURT.z], 24, 14, [26, 28, 31], 0.3], [[30, 46, COURT.z + 47], [0, 17, COURT.z], 24, 14, [26, 28, 31], 0.3], [[0, 0, COURT.z], [0, 60, COURT.z], 88, 160, [0.02, 0.09, 0.24], 0.3], DARK],
    night: [[62, 112, COURT.z + 60], [900, 1050, 1300], [0, 0, 0], [0, 0, 0], [0.050, 0.060, 0.080], [0.020, 0.040, 0.085],
      [[70, 90, COURT.z + 118], [42, 60, COURT.z + 76], 40, 30, [3.0, 3.6, 4.6], 0.5], [[0, 0, COURT.z], [42, 60, COURT.z + 76], 88, 160, [0.02, 0.07, 0.17], 0.3], [[42, 66.5, COURT.z + 76], [42, 64, COURT.z + 76], 1.8, 2.6, [5.0, 1.5, 0.22], 0.7], DARK, DARK, DARK],
  };
  const flat = (s) => s.flat(3), lit = Object.fromEntries(Object.entries(LIGHT).map(([k, s]) => [k, flat(s.map((x, i) => (i < 6 ? x : [x[0], x[1], x[2], x[3], x[4], Array.isArray(x[5]) ? x[5] : [x[5], x[5]]])))])), now_ = new Float32Array(18 + PANELS * 13);
  function light(a, b, k, fire = 1) {                    // from one state to the other; what gives light in both moves, the rest fades
    const A = lit[a], B = lit[b]; for (let i = 0; i < now_.length; i++) now_[i] = mix(A[i], B[i], k); const v = (n) => [now_[n], now_[n + 1], now_[n + 2]], U = L.U;
    U.uKey.value.fromArray(now_, 0); U.uKeyC.value.fromArray(now_, 3); U.uGlow.value.fromArray(now_, 6); U.uGlowC.value.fromArray(now_, 9).multiplyScalar(fire); U.uSky.value.fromArray(now_, 12); U.uGnd.value.fromArray(now_, 15);
    for (let i = 0; i < PANELS; i++) { const n = 18 + i * 13; L.panel(i, v(n), v(n + 3), now_[n + 6], now_[n + 7], v(n + 8), [now_[n + 11], now_[n + 12]]); }
  }

  F.U.uT.value = begin;

  /* ------------------------------------------------------------ the poses
     of a racket: a point on its axis (3.4 up from the butt) and how it is turned */
  const MIDDLE = 3.4, rot = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order)), Pose = (p, q) => ({ p: V(p), q });
  const lay = (matrix, pose) => { matrix.makeRotationFromQuaternion(pose.q); tmp.set(0, -MIDDLE, 0).applyQuaternion(pose.q).add(pose.p); matrix.setPosition(tmp); return matrix; };
  const tmp = new THREE.Vector3(), tq = new THREE.Quaternion(), cur = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, blendPose = (a, b, k) => { cur.p.lerpVectors(a.p, b.p, k); cur.q.slerpQuaternions(a.q, b.q, k); return cur; };
  const AXIS = new THREE.Vector3(0, 1, 0), rest = { p: new THREE.Vector3(0, MIDDLE, 0).applyMatrix4(sheet.rest), q: new THREE.Quaternion().setFromRotationMatrix(sheet.rest) };
  const STAND = Pose([0, MIDDLE, 0], rot(0, -0.10, 0)), RISEN = { p: rest.p.clone().add(V([-0.9, 3.3, 0.3])), q: rot(-0.95, -0.22, 0).multiply(new THREE.Quaternion().setFromAxisAngle(AXIS, 0)) };
  const MAKE = { p: V([1.25, 2.55, sz + 1.2]), q: rot(0, 0.10, PI / 2, 'YXZ') };                       // lying in the air, head to the left: so the motto reads from left to right
  const MAKE_UP = { p: V([1.25, 0.55 + MIDDLE, sz + 0.2]), q: rot(0, 0.12, 0) };                     // on an upright screen it stands, and the ember climbs up it
  const HANG = [-2.12, 0.10, 2.30], hang = (i) => Pose([HANG[i], 0.95 + MIDDLE, 2.50], rot(-0.012, 0, 0));
  const NOWHERE = V([0, -900, 0]), ROW = 1.08, onFloor = (i) => { const roll = 0.103, x = (i - 4.5) * ROW + 0.3, q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V([Math.cos(roll), -Math.sin(roll), 0]), V([0, 0, -1]), V([Math.sin(roll), Math.cos(roll), 0]))); return { p: V([x, 0.154, 13.4 - MIDDLE]), q }; };      // each lies with its left edge on the one before

  /* somebody picks one up: it leaves by the grip, on upright screens also away from the words above */
  const taken = (a, go, tall) => ({ p: go > 0.99 ? NOWHERE : a.p.clone().add(V([(tall ? 5.0 : 1.0) * go, 2.4 * go + 9 * go * go, 4 * go + 16 * go * go])), q: tq.setFromAxisAngle(tmp.set(1, 0, 0), 0.75 * go).multiply(a.q) });

  /* ------------------------------------------------------------ the camera
     a pose = [x, y, z of what it looks at, distance, turn, height angle, slide x, slide y, lens] */
  const blend = (a, b, k) => a.map((v, i) => (i === 3 ? Math.exp(mix(Math.log(v), Math.log(b[i]), k)) : mix(v, b[i], k)));
  const eye = new THREE.Vector3(), aim = new THREE.Vector3();
  function stand(p) { const c = Math.cos(p[5]), s = Math.sin(p[5]), a = p[4]; aim.set(p[0], p[1], p[2]); eye.set(p[0] + Math.sin(a) * c * p[3], p[1] + s * p[3], p[2] + Math.cos(a) * c * p[3]); camera.position.copy(eye); camera.up.set(-Math.sin(a) * s, c, -Math.cos(a) * s); camera.lookAt(aim); camera.fov = p[8]; }

  /* the three strokes: calm, quick, fastest. from / to in radians, when = the share of the chapter the stroke itself takes, wait = how long it hangs still before.
     They swing towards us: so each stays in its own place, whole, and covers neither its neighbours nor the words */
  const HIT = [{ from: -0.22, to: 0.42, when: 0.27, wait: 0, x: -1.92, turn: 0.12 }, { from: -0.34, to: 0.48, when: 0.16, wait: 0, x: 0.0, turn: 0.10 }, { from: -0.48, to: 0.52, when: 0.075, wait: 0.42, x: 1.85, turn: -0.12 }].map((h) => ({ ...h, hand: V([h.x, 1.02, 4.05]) })), sw = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  HIT.forEach((h, i) => { const U = rings[i].U; U.uHand.value.copy(h.hand); U.uTurn.value = h.turn; U.uFrom.value = h.from; U.uEnd.value = h.to; });
  function swinging(s, i) {
    const [a, b] = K.turns[i], h = HIT[i], k = Math.max(0, ((s - a) / (b - a) - h.wait) / (1 - h.wait)), hit = clamp((k - 0.36) / h.when), q = hit * hit * (3 - 2 * hit);
    const out = ease(k, 0.0, 0.26) * (1 - ease(k, 0.86, 1.08)), angle = mix(mix(0, h.from, ease(k, 0.10, 0.35)), h.to, q) * (1 - ease(k, 0.84, 1.0)), glow = ease(q, 0.02, 0.5) * (1 - ease(k, 0.72, 0.94));
    rings[i].show(glow > 0.002); rings[i].U.uTo.value = mix(h.from, h.to, q); rings[i].U.uGlow.value = glow; return { out, angle, glow, h };
  }
  function atWall(s, i, put) { const w = swinging(s, i); put.p.copy(hang(i).p); put.q.copy(hang(i).q); if (w.out > 0) { stroke(w.angle, w.h.turn, w.h.hand, MIDDLE, sw); put.p.lerp(sw.p, w.out); put.q.slerp(sw.q, w.out); } const f = wall.U.uFlash.value[i], c = wall.U.uFlashC.value[i]; f.set(put.p.x, 5.4, 4.2, w.glow * 0.10); c.set(...[DYE.rasp, DYE.lime, DYE.ice][i]); return put; }

  /* when play is over the two lie down on the court; on an upright screen the far one lies further left, or only the end of its grip looks out from behind the flame */
  const OVER = [[-9, 17, 2.45], [8, -15, 0.55], [-4, -31, 0.55]].map(([x, z, a]) => ({ p: V([x, 0.18, COURT.z + z]), q: new THREE.Quaternion().setFromAxisAngle(V([0, 1, 0]), a).multiply(new THREE.Quaternion().setFromAxisAngle(V([1, 0, 0]), -PI / 2)) }));
  /* the shuttlecock: on the floor, struck, in the rally, and at last at the top of its flight */
  const LIES = V([2.75, LOW, 5.55]), LIEQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.7, PI / 2 - LEAN, 'YXZ')), TOPMOST = V([42, 64, COURT.z + 76]), b0 = new THREE.Vector3(), b1 = new THREE.Vector3(), b2 = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), bq = new THREE.Quaternion(), CORKDOWN = new THREE.Quaternion();
  /* which way the last stroke sends it at first, and where the hand would be */
  const SENT = V([-0.60, 0, 0.80]), LIFTER = V([LIES.x + 0.03, 6.09, LIES.z - 0.04]);
  const upAt = (s, out) => { const k = clamp((s - K.struck[0]) / (K.struck[1] - K.struck[0])), h = 1 - (1 - k) ** 1.55; const off = 1.5 * (1 - Math.exp(-k * 40)) * (1 - ease(k, 0.08, 0.6)); return out.set(mix(LIES.x, 0, h * h) + SENT.x * off, mix(LOW, 29, h) + 19 * Math.sin(PI * h), mix(LIES.z, COURT.z, h * h * (3 - 2 * h)) + SENT.z * off); };
  function birdAt(s, c, e, out) { const w = ease(s, K.struck[1] - 0.45, K.struck[1] + 0.05); if (w < 1) upAt(s, b0); if (w > 0) rally(c, b1); if (w <= 0) out.copy(b0); else if (w >= 1) out.copy(b1); else out.lerpVectors(b0, b1, w); if (e > 0) out.lerp(TOPMOST, glide(e, 0.0, 0.50)); return out; }

  const size = new THREE.Vector2(), dyeOf = (n) => DYE[n];
  const poses = Array.from({ length: 10 }, () => new THREE.Matrix4()), tint = (v, d, w) => v.set(0.05 + d[0] * 0.60, 0.05 + d[1] * 0.60, 0.05 + d[2] * 0.60, w);
  /* who is who: the hero is number 2 of the ten on the floor, the lime one number 4, the ice one number 9; places 0 … 8 of the others */
  const SEAT = [4, 9, 0, 1, 3, 5, 6, 7, 8];
  { const a = [MODEL.A25, MODEL.X25]; for (let i = 0; i < 9; i++) { const m = a[i] || MODEL[['B25', 'A25', 'X25'][SEAT[i] % 3]]; sizes.setXY(i, ...m); otherNet.size[i].set(...m); otherNet.dye[i].set(...dyeOf(TEN[SEAT[i]]), 1); } sizes.needsUpdate = true; }

  /* the shots. A lying screen has the words beside the things; an upright one has them above, and its own pictures: his sheet in one slow pan,
     the tubes one after the other, the racket standing, the ten first running away into the depth and then seen from above, the court along its length */
  const HX = MAKE.p.x + MIDDLE, UX = MAKE_UP.p.x, UZ = MAKE_UP.p.z, UY = MAKE_UP.p.y - MIDDLE;
  const WIDE = (k) => ({
    PA: [0.0, 5.24, 0, 5.75 * k ** 0.6, 0.17, 0.035, -0.205, 0, 34], P0: [0.10, 2.72, 0, 13.6 * k, 0.13, 0.115, -0.185, 0, 39], P1: [sx, 0, sz + 0.1, 18.3 * k, 0, 1.46, -0.205, 0.0, 28], P2: [sx + 0.9, 1.9, sz + 0.1, 13.6 * k, 0.16, 0.92, -0.17, 0, 28],
    P3: [0.35, 1.72, sz, 5.4 * k, 0.0, 0.20, -0.085, -0.13, 28], P3b: [0.57, 1.88, sz, 2.75 * k, -0.10, 0.12, -0.06, -0.12, 28],
    P4: [HX - 1.7, 2.62, sz + 1.2, 4.6 * k, 0.10, 0.26, -0.13, -0.10, 28], P5: [HX - 3.45, 2.60, sz + 1.2, 3.7 * k, 0.0, 0.22, -0.06, -0.10, 28], P6: [HX - 5.35, 2.55, sz + 1.2, 6.9 * k, 0.05, 0.16, 0.10, -0.03, 28], P6b: [HX - 3.55, 2.55, sz + 1.2, 9.5 * k, 0.05, 0.16, 0.0, -0.05, 28],
    P7: [0.10, 4.95, 2.4, 13.6 * k, 0, 0.035, -0.185, 0, 28], P8: [2.6, 0.2, 7.6, 11.5 * k, 0.32, 0.72, -0.10, 0, 28], P9: [0.80, 0, 9.9, 23.0 * k, 0, 1.13, -0.195, 0.0, 28],
    PS: [LIES.x, 0.40, LIES.z, 5.6 * k, 0.62, 0.40, -0.13, -0.05, 28], PU: [0, -0.6, 0, 13 * k, 0.34, -0.36, -0.12, -0.04, 32], PH: [0, 19.5, COURT.z, 54 * k, 0.22, 0.045, -0.120, -0.03, 38], PW: [0, 19.0, COURT.z, 50 * k, 0.80, 0.06, -0.245, -0.03, 38],
    PC: [TOPMOST.x, TOPMOST.y + 1.42, TOPMOST.z, 9.6 * k, 0.21, 0.62, -0.185, 0, 28] });
  const TALL = (k) => ({
    PA: [0.0, 5.60, 0, 8.2 * k, 0.17, 0.035, 0, 0.185, 34], P0: [0.05, 2.95, 0, 14.6 * k, 0.13, 0.13, 0, 0, 39], P1: [sx - 1.95, 0, sz + 0.1, 23.4 * k, 0, 1.46, 0, -0.165, 28], P1b: [sx + 1.90, 0, sz + 0.1, 23.4 * k, 0, 1.46, 0, -0.165, 28], P2: [sx + 1.5, 1.9, sz + 0.1, 21.5 * k, 0.10, 0.95, 0, -0.15, 28],
    P3: [0.33, 1.70, sz, 11.6 * k, 0.0, 0.18, 0, -0.14, 28], P3a: [-0.43, 1.78, sz, 5.4 * k, 0.05, 0.12, 0, -0.12, 28], P3b: [1.13, 1.78, sz, 4.9 * k, -0.05, 0.12, 0, -0.12, 28],
    P4: [UX, UY + 2.25, UZ, 8.8 * k, 0.12, 0.10, -0.29, 0, 28], P5: [UX, UY + 3.05, UZ, 6.0 * k, 0.0, 0.07, -0.29, 0, 28], P6: [UX, UY + 5.50, UZ, 10.6 * k, 0.05, 0.05, 0, 0.03, 28], P6b: [UX, UY + 3.40, UZ, 17.0 * k, 0.05, 0.05, 0, 0.01, 28],
    P7: [0.06, 4.35, 2.4, 20.6 * k, 0, 0.035, 0, -0.205, 40], P8: [2.4, 0.2, 8.2, 11.0 * k, 1.05, 0.70, 0, -0.10, 40], P9: [0.45, 0, 9.55, 29.0 * k, 1.571, 1.40, 0, -0.145, 40],
    PS: [LIES.x - 0.30, 0.40, LIES.z + 0.21, 7.4 * k, 0.62, 0.40, 0, -0.04, 28], PU: [0, -0.6, 0, 13 * k, 0.34, -0.36, 0, 0, 36], PH: [0, 14.0, COURT.z, 78 * k, -0.05, 0.15, 0, 0.055, 44], PW: [0, 14.0, COURT.z, 75 * k, 0.15, 0.15, 0, 0.055, 44],
    PC: [TOPMOST.x, TOPMOST.y + 1.30, TOPMOST.z, 14.8 * k, 0.30, 0.62, 0, 0.140, 28] });
  let shots = null, shotsFor = 0;
  /* reduced motion: no travelling at all, one still picture for each chapter (from this moment on, that picture) */
  const STILLS = { wide: [[-1, 0], [1.6, 3.15], [4.6, 6.85], [7.5, 11.7], [12.3, 12.95], [16.7, 18.3], [21.2, 22.62]], tall: [[-1, 0], [1.6, 3.42], [4.6, 5.32], [7.5, 9.62], [9.9, 11.7], [12.3, 12.95], [16.7, 18.3], [19.0, 19.97], [21.2, 22.62]] };

  for (const o of [sheet.mesh, heroRaw, lead, ...tubes.list.map((t) => t.m), air, tubes.hair, tape, net, wall.mesh, others, nets, ...rings.map((a) => a.mesh), bigger, floor.mesh, bird, tail.mesh, hall.group]) scene.add(o);      // in the order of the film: what comes first is made ready first
  /* On the first visit the kit leaves out what the graphics card has not seen yet. The words of a chapter wait for its picture:
     the page is told when one of the large things that belong into the picture is missing, and when it has been drawn */
  const watch = [sheet.mesh, tubes.list[0].m, heroRaw, net, wall.mesh, others, nets, floor.mesh, hall.court], met = new Set(); let whole = true;
  const complete = () => { const all = watch.every((o) => !o.visible || !o.parent.visible || met.has(o)); if (all !== whole) { whole = all; if (onWhole) onWhole(whole); } };
  watch.forEach((o) => { o.onBeforeRender = (r) => { const t = r.getRenderTarget(); if (met.has(o) || (t && t.width < 9)) return; met.add(o); complete(); }; });      // 8 x 8: the kit is only practising

  const ctl = S.run((dt, now) => {
    const { aspect } = now, tall = aspect < 1.02; let s = now.t * LAST, e = now.e, clock = now.clock + ahead;
    if (still) { dt = 0; clock = 1.62; s = STILLS[tall ? 'tall' : 'wide'].filter(([a]) => s >= a).pop()[1]; e = e > 0.45 ? 1 : 0; }
    if (shotsFor !== aspect) { shotsFor = aspect; shots = tall ? TALL(Math.max(1, 0.462 / aspect)) : WIDE(Math.max(1, 1.5 / aspect)); }

    /* ---- where the camera is ---- */
    const P = shots; let p = blend(blend(P.PA, P.P0, glide(s, ...K.back)), P.P1, glide(s, ...K.crane));
    if (tall) p = blend(p, P.P1b, travel(s, K.crane[1] - 0.25, K.rise[0] + 0.35)); p = blend(p, P.P2, glide(s, K.rise[0] + 0.50, K.rise[1] + 0.15)); p = blend(p, P.P3, glide(s, ...K.tubes));
    if (tall) { p = blend(p, P.P3a, glide(s, K.tubes[1] - 0.02, K.hair[0] + 0.28)); p = blend(p, P.P3b, travel(s, K.hair[0] + 0.25, K.hair[1] - 0.12)); } else p = blend(p, P.P3b, travel(s, ...K.hair)); p = blend(p, P.P4, glide(s, ...K.leave));
    p = blend(p, P.P5, travel(s, K.cone[0] + 0.35, K.shaft[0] + 0.25)); p = blend(p, P.P6, glide(s, K.shaft[1] - 0.05, K.head[1])); p = blend(p, P.P6b, glide(s, K.head[1] - 0.15, K.strings[1] - 0.25)); p = blend(p, P.P7, glide(s, ...K.wall)); p = blend(p, P.P8, glide(s, ...K.floor)); p = blend(p, P.P9, glide(s, ...K.glide));
    { const x = p[0], z = p[2], look = glide(s, K.shuttle[0] - 0.10, K.shuttle[0] + 0.50); p = blend(p, P.PS, glide(s, ...K.shuttle)); p[0] = mix(x, P.PS[0], look); p[2] = mix(z, P.PS[2], look); }      // first it looks at the one that is left, then it goes there
    if (s > K.struck[0]) { birdAt(s, clock, 0, b2); const PU = P.PU.slice(), hold = ease(s, K.struck[0], K.struck[0] + 0.10); PU[0] += b2.x; PU[1] += b2.y; PU[2] += b2.z; p = blend(p, PU, glide(s, K.struck[0], K.struck[0] + 0.55)); for (const i of [0, 1, 2]) p[i] = mix(p[i], PU[i], hold); p = blend(p, P.PH, glide(s, K.struck[0] + 0.62, K.struck[1])); p[7] -= 0.15 * Math.sin(PI * clamp((s - K.struck[0] - 0.62) / (K.struck[1] - K.struck[0] - 0.62)));      // so that it stays in the picture on its way down
      p = blend(p, P.PW, travel(s, ...K.walk)); }
    if (e > 0) { const C = P.PC, to = glide(e, 0.02, 0.56), round = glide(e, 0.02, 0.84), near = glide(e, 0.16, 0.86); p = [mix(p[0], C[0], to), mix(p[1], C[1], to), mix(p[2], C[2], to), Math.exp(mix(Math.log(p[3]), Math.log(C[3]), near)), mix(p[4], C[4], round), mix(p[5], C[5], round), mix(p[6], C[6], round), mix(p[7], C[7], round), mix(p[8], C[8], near)]; }
    stand(p); view(p[6], p[7]);

    /* ---- the fire ---- */
    const fuel = 1 - ease(s, K.crane[0] + 0.05, K.lamp[0] + 0.35), burning = fuel > 0.003, f = F.tick(dt, Math.max(0.0, fuel)); F.show(burning); F.gain.value = 1.65 * (0.92 + 0.08 * f) * mix(0.55, 1, fuel);
    renderer.getDrawingBufferSize(size); if (burning && ready) F.draw(camera, size.x, size.y);
    { const U = table.U, t = F.U.uT.value; U.uSee.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); U.uBlaze.value = burning ? ease(fuel, 0, 0.6) : 0;
      U.uFlame.value[0].set(0.10 + 0.05 * Math.sin(t * 3.1) + 0.03 * Math.sin(t * 7.7 + 1), 8.9 + 0.12 * Math.sin(t * 4.3) + 0.08 * Math.sin(t * 9.1), -2.05 + 0.04 * Math.sin(t * 5.2), 1000 * f * fuel); U.uFlame.value[1].set(-0.5 + 0.3 * Math.sin(t * 1.3), 2.6, -1.7, 46 * f * fuel); }

    /* ---- the lights ---- */
    if (s < K.lamp[1]) light('fire', 'sheet', ease(s, ...K.lamp), f * fuel); else if (s < K.cone[0] + 0.25) { const k = ease(s, K.tubes[0] + 0.2, K.tubes[1]); if (s < K.leave[0]) light('sheet', 'tubes', k); else light('tubes', tall ? 'makeUp' : 'make', ease(s, ...K.leave)); } else if (s < K.turns[1][0]) light(tall ? 'makeUp' : 'make', 'wall', ease(s, ...K.wall)); else if (s < K.struck[0] + 0.4) light('wall', 'floor', ease(s, ...K.floor)); else if (e <= 0) light('floor', 'hall', ease(s, K.struck[0] + 0.45, K.struck[0] + 0.95)); else light('hall', 'night', ease(e, 0.28, 0.66)); if (e > 0) { const g = ease(e, 0.35, 0.8); L.U.uGlow.value.set(TOPMOST.x, TOPMOST.y + 1.7, TOPMOST.z); L.U.uGlowC.value.set(1.5, 0.46, 0.07).multiplyScalar(g * (0.92 + 0.08 * Math.sin(clock * 7.1) * Math.sin(clock * 3.3))); }
    if (burning) { const t = F.U.uT.value, run = (t * 0.42) % 1; for (const i of [0, 1, 2]) L.U.uBoxL.value[i].multiplyScalar(fuel * f * (0.8 + 0.35 * Math.sin(t * 2.3 + i * 2.1))); L.U.uBoxC.value[4].y = mix(-0.5, 9, run); L.U.uBoxL.value[4].multiplyScalar(fuel * Math.sin(run * PI) * f); }

    { const tube = ease(s, K.tubes[0] + 0.3, K.tubes[1]) * (1 - ease(s, K.wall[0] - 0.25, K.wall[0] + 0.25)) * (1 + 2.5 * ease(s, K.cone[0], K.shaft[0])), up = ease(s, K.struck[0] + 0.25, K.struck[0] + 0.7) * (1 - ease(s, K.struck[1] - 0.6, K.struck[1] - 0.1)); AIR.uHaze.value.set(0.021 * tube + 0.012 * up, 0.0165 * tube + 0.0045 * up, 0.0135 * tube + 0.0022 * up); AIR.uHazeAt.value.set(0.5 - p[6], tall ? 0.62 : 0.52, 1.9); AIR.uRes.value.copy(size); air.visible = tube + up > 0.001; }

    /* ---- the hero ---- */
    const atSheet = s > (K.crane[0] + K.crane[1]) / 2 + 0.25, rise = glide(s, ...K.rise), up = ease(s, K.rise[0], K.rise[0] + 0.5), made = s > K.strings[1] + 0.05;
    let q = STAND; if (atSheet) { blendPose(rest, RISEN, rise); tq.setFromAxisAngle(AXIS, PI * 2 * travel(s, K.rise[0] + 0.15, K.leave[0], 0.2) * 1.0 + 0.35 * Math.sin((s - K.rise[0]) * 1.1) * rise); cur.q.multiply(tq); { const out = glide(s, K.tubes[0] - 0.15, K.tubes[1]); cur.p.x += 3.4 * out; cur.p.y += 4.2 * out; cur.p.z -= 1.0 * out; } q = cur;
      if (s > K.leave[0] - 0.6) { const a = { p: cur.p.clone(), q: cur.q.clone() }; q = blendPose(a, tall ? MAKE_UP : MAKE, glide(s, K.leave[0] - 0.55, K.leave[1] - 0.35)); } if (s > K.wall[0]) q = blendPose(tall ? MAKE_UP : MAKE, hang(0), glide(s, K.wall[0], K.wall[1])); if (s > K.turns[0][0]) q = atWall(s, 0, cur); if (s > K.floor[0]) q = blendPose(hang(0), onFloor(2), glide(s, K.floor[0] + 0.05, K.floor[1] - 0.12)); }
    lay(poses[2], q); hero.matrix.copy(poses[2]); hero.matrixWorldNeedsUpdate = true; heroRaw.matrix.copy(poses[2]); heroRaw.matrixWorldNeedsUpdate = true; heroNet.at[0].copy(poses[2]); leadNet.at[0].copy(poses[2]);
    const making = atSheet && !made; hero.visible = !making; heroRaw.visible = making && s > K.rise[0] - 0.02; const drawn = 1 - ease(s, K.rise[0] + 0.05, K.rise[1] - 0.1); raw.uniforms.uDrawn.value = drawn; leadNet.uniforms.uDrawn.value = drawn;
    const ink = ease(s, K.rise[0] + 0.15, K.rise[0] + 1.0), front = mix(1.98, 4.55, travel(s, K.cone[0] + 0.35, K.shaft[1] - 0.25, 0.2)) + 2.6 * ease(s, K.head[0] - 0.1, K.head[1]), wound = mix(-0.2, 9.3, travel(s, K.cone[0] - 0.05, K.cone[1] + 0.05, 0.25));
    raw.uniforms.uLine.value = ink; raw.uniforms.uMade.value.set(front, wound, 0, ease(s, K.shaft[0] + 0.30, K.shaft[1] - 0.12)); raw.uniforms.uHeat.value = 1.2 * (1 - ease(s, K.shaft[1] - 0.15, K.shaft[1] + 0.1)); raw.uniforms.uSmoke.value = ease(s, K.cone[0] + 0.3, K.cone[0] + 0.45) * (1 - ease(s, K.head[1] - 0.1, K.head[1] + 0.05));
    tape.visible = making && wound > 0.02 && wound < 8.7; if (tape.visible) { tape.matrix.copy(poses[2]); tape.matrixWorldNeedsUpdate = true; tape.material.uniforms.uWind.value = wound; tape.material.uniforms.uLong.value = 0.62 - 0.56 * ease(wound, 6.6, 8.7); }
    { const w = 0.13 + 0.12 * ink; leadNet.dye[0].set(w, w, w * 1.02, 0.9 * up); lead.visible = making && up > 0.01 && front < 6.8; leadNet.uniforms.uAsh.value = front; }
    const shot = atSheet ? 44.02 * travel(s, K.strings[0], K.strings[1], 0.15) : 99; heroNet.uniforms.uShot.value = made ? 99 : shot; heroNet.uniforms.uNow.value = clock; if (shot < 99) for (let i = 0; i < 44; i++) { if (shot >= i + 1) { if (tight[i] < 0) tight[i] = clock; } else tight[i] = -9; } heroNet.uniforms.uTight.value.set(tight.map((x) => (x < 0 ? -99 : x)));
    net.visible = atSheet ? shot > 0.001 : hero.visible; { const d = atSheet ? DYE.rasp : [0.004, 0.0015, 0.0015]; heroNet.dye[0].set(...d, 1); heroNet.uniforms.uShine.value = atSheet ? 1 : 0.12; tint(one.tint[0], atSheet && shot > 1 ? DYE.rasp : [0.02, 0.02, 0.02], s < K.rise[0] - 0.02 && atSheet ? 0 : atSheet ? up : 1); }
    sheet.U.uInk.value = 1 - 0.90 * ease(s, K.rise[0] - 0.02, K.rise[0] + 0.35); one.inv[0].copy(poses[2]).invert();

    if (s >= K.floor[0] || s <= K.turns[0][0]) { rings.forEach((a) => a.show(false)); wall.U.uFlash.value.forEach((f) => { f.w = 0; }); }      // whoever leaves this chapter in one jump takes no light of it along
    /* "a small head": while the X25 still hangs there, the outline of the B25's head stands round it */
    { const [a, b] = K.turns[2], k = (s - a) / (b - a), o = ease(k, 0.0, 0.12) * (1 - ease(k, 0.42, 0.52)); bigger.visible = o > 0.002; bigger.material.uniforms.uK.value = 0.95 * o; bigger.position.set(HANG[2], 1.036, 2.57); }

    /* ---- the other nine ---- */
    const crowd = s > K.wall[0] + 0.22; others.visible = nets.visible = crowd; others.material.uniforms.uLight.value = otherNet.uniforms.uLight.value = ease(s, K.wall[0] + 0.22, K.wall[1] - 0.25);
    if (crowd) for (let i = 0; i < 9; i++) { const seat = SEAT[i], on = onFloor(seat); let a;
      if (i < 2) a = s < K.floor[0] ? atWall(s, i + 1, cur) : blendPose(hang(i + 1), on, glide(s, K.floor[0] + 0.05, K.floor[1] - 0.12)); else { const k = glide(s, K.floor[0] + 0.18 + seat * 0.04, K.floor[1] - 0.16 + seat * 0.04), up_ = 1.35 * (1 - k); a = { p: s < K.floor[0] ? NOWHERE : on.p.clone().add(V([0, MIDDLE * Math.sin(up_) + (tall ? 17 : 9) * (1 - k) ** 2, -2.4 * (1 - k)])), q: tq.setFromAxisAngle(tmp.set(1, 0, 0), up_).multiply(on.q) }; }      /* they come down upright and are laid on their backs, far from the camera */
      const go = leaving(s, seat); if (go > 0) a = taken(a, go, tall);
      lay(poses[seat], a); others.setMatrixAt(i, poses[seat]); otherNet.at[i].copy(poses[seat]); }
    others.instanceMatrix.needsUpdate = true;
    if (s > K.away[0]) { const go = leaving(s, 2); if (go > 0) { lay(poses[2], taken(onFloor(2), go, tall)); hero.matrix.copy(poses[2]); hero.matrixWorldNeedsUpdate = true; heroNet.at[0].copy(poses[2]); } }
    /* Somebody comes back for the last one: a racket swings low over the floor, meets the cork and sends it up */
    const swing = s - K.struck[0], lifting = swing > -0.75 && swing < 0.45;
    if (lifting) { stroke(PI - 1.75 * swing - (swing > 0 ? 5 * swing * swing : 0), Math.atan2(SENT.x, SENT.z), LIFTER, MIDDLE, cur); cur.p.y -= 260 * Math.max(0, swing - 0.05) ** 2; lay(poses[2], cur); hero.matrix.copy(poses[2]); hero.matrixWorldNeedsUpdate = true; heroNet.at[0].copy(poses[2]); }
    const dyed = ease(s, K.floor[0] + 0.10, K.floor[1] - 0.25); for (let i = 0; i < 10; i++) { ten.inv[i].copy(poses[i]).invert(); const onWall = i === 2 || i === 4 || i === 9; tint(ten.tint[i], dyeOf(TEN[i]), s < K.floor[0] ? (onWall ? 1 : 0) : lifting && i === 2 ? 1 : 1 - ease(leaving(s, i), 0.5, 0.9)); if (dyed < 1) { const v = ten.tint[i]; v.x = mix(0.218, v.x, dyed); v.y = mix(0.206, v.y, dyed); v.z = mix(0.188, v.z, dyed); } ten.U.uHead.value[i] = i === 2 ? 1 : sizes.getX(SEAT.indexOf(i)); }

    /* ---- the shuttlecock, its fire, the hall ---- */
    const inHall = s > K.struck[0] + 0.72, flies = s > K.struck[0]; hall.show(s > K.struck[0] + 0.28 && e < 0.34, inHall); hall.U.uTubes.value = clamp((s - K.struck[0] - 0.66) / 0.55); hall.U.uOn.value = ease(s, K.struck[0] + 0.32, K.struck[0] + 0.95); hall.U.uGone.value = ease(e, 0.05, 0.30); hall.U.uNight.value = ease(e, 0.28, 0.66); bird.visible = s > K.floor[0] + 0.3; tail.mesh.visible = flies;
    let spark = 0; if (inHall) { [[1, 2], [-1, 4]].forEach(([side, seat]) => { player(clock, side, hit); stroke(hit.angle, side > 0 ? PI : 0, hit.hand, MIDDLE, cur); if (e > 0) blendPose({ p: cur.p.clone(), q: cur.q.clone() }, OVER[side > 0 ? 0 : tall ? 2 : 1], ease(e, 0.03, 0.30)); spark = Math.max(spark, Math.exp(-hit.since * 7) * (1 - ease(e, 0, 0.05))); lay(poses[seat], cur); if (seat === 2) { hero.matrix.copy(poses[2]); hero.matrixWorldNeedsUpdate = true; heroNet.at[0].copy(poses[2]); } else { const n = SEAT.indexOf(seat); others.setMatrixAt(n, poses[seat]); otherNet.at[n].copy(poses[seat]); } }); others.instanceMatrix.needsUpdate = true; }
    if (bird.visible) {
      if (!flies) { bird.position.copy(LIES); bird.quaternion.copy(LIEQ); } else { birdAt(s, clock, e, bird.position); birdAt(s - 0.004, clock - 0.016, e, b2); b2.sub(bird.position).negate(); if (b2.lengthSq() < 1e-9) b2.set(0, 1, 0); bq.setFromUnitVectors(DOWN, b2.normalize()); bird.quaternion.copy(LIEQ).slerp(bq, ease(s, K.struck[0], K.struck[0] + 0.06)); if (e > 0) bird.quaternion.slerp(CORKDOWN.setFromAxisAngle(AXIS, clock * 0.35), ease(e, 0.18, 0.42)); }
      const near_ = 1 - ease(s, K.struck[0] + 0.3, K.struck[0] + 0.9), power = flies ? ease(s, K.struck[0], K.struck[0] + 0.08) : 0; birdMat.uniforms.uEmber.value = power * mix(0.34, 0.5, ease(e, 0.4, 0.9)); bird.scale.setScalar(1);
      if (flies) { const w = tail.way, U = tail.U, since = clock - Math.floor(clock / BEAT) * BEAT, inRally = ease(s, K.struck[1] - 0.2, K.struck[1] + 0.1) * (1 - ease(e, 0, 0.2));      /* a new stroke, a new tail: what was behind it before the racket met it goes out */
        for (let i = 0; i < TRAIL; i++) { const a = i / (TRAIL - 1), g = a * mix(0.62, 0.95, 1 - near_); birdAt(Math.max(K.struck[0], s - g * 0.62), clock - g, e, b2); const o = i * 4, d = since - g; w[o] = b2.x; w[o + 1] = b2.y; w[o + 2] = b2.z; w[o + 3] = mix(1, (d < 0 ? Math.exp(-since * 8) : 1) * (1 - Math.exp(-((d / 0.055) ** 2)) * ease(since, 0, 0.09)), inRally); } tail.tex.needsUpdate = true; U.uT.value = clock; { const far_ = camera.position.distanceTo(bird.position); U.uWide.value = clamp(far_ * 0.0125, 0.10, 0.62); U.uPower.value = mix(0.42, 0.95, ease(far_, 8, 45)); } U.uFade.value = power * (0.25 + 0.75 * ease(s, K.struck[0] + 0.30, K.struck[0] + 0.66)); U.uOpen.value = ease(e, 0.10, 0.50); U.uBig.value = 2.75 * (1 + 0.85 * (1 - ease(e, 0.42, 0.84))); U.uAt.value.copy(bird.position).add(b2.set(0, 0.66, 0)); /* it flares up first, then burns quietly */ U.uFaceX.value.setFromMatrixColumn(camera.matrixWorld, 0); U.uFaceY.value.set(0, 1, 0).addScaledVector(b2.setFromMatrixColumn(camera.matrixWorld, 1), 0.6).normalize(); }
      hall.U.uBall.value.set(bird.position.x, bird.position.y, bird.position.z, inHall ? 190 * (1 + 1.6 * spark) * (1 + 2.2 * ease(e, 0.3, 0.8)) : 0); const to = floor.U.uBirdTo.value.set(0, 1, 0).applyQuaternion(bird.quaternion); floor.U.uBird.value.set(bird.position.x + to.x * 0.44, bird.position.y + to.y * 0.44, bird.position.z + to.z * 0.44, flies ? 1 - ease(s, K.struck[0], K.struck[0] + 0.3) : 1); floor.U.uSpark.value.set(bird.position.x, Math.max(0.5, bird.position.y * 0.35), bird.position.z, flies ? 9 * (1 - ease(s, K.struck[0] + 0.05, K.struck[0] + 0.5)) : 0); floor.U.uFlag.value.set(...(tall ? [-6.9, -5.3] : [-6.9, -4.6]), (tall ? 0.80 : 0.62) * ease(s, K.glide[0], K.glide[1] - 0.2) * (1 - ease(s, ...K.shuttle))); floor.U.uPool.value.set(LIES.x - 0.1, LIES.z + 0.1, 9.5, ease(s, K.away[1] - 0.45, K.shuttle[1]));
    }

    if (s > 14 || e > 0) hall.hang(() => ['hung-ten.webp', 'hung-sheet.webp', 'hung-three.webp'].map((file) => S.picture(file))); hall.frames.forEach((m, i) => { m.position.x = (tall ? 0 : -14) + (i - 1) * 34; });

    /* ---- the places ---- */
    table.mesh.visible = s < K.floor[0]; table.U.uLit.value = 1 - ease(s, K.wall[0], K.wall[0] + 0.5); sheet.mesh.visible = s > K.lamp[0] && s < K.wall[1]; sheet.U.uLit.value = ease(s, K.lamp[0], K.lamp[0] + 0.25) * (1 - ease(s, K.wall[0], K.wall[0] + 0.55)) * (1 - 0.70 * ease(s, K.tubes[0] + 0.3, K.tubes[1]) * (1 - ease(s, ...K.leave)));
    wall.U.uPool.value.set(...(tall ? [0.1, 4.0, 0.20, 0.20] : [1.3, 5.3, 0.205, 0.150])); wall.U.uShade.value.set(...(tall ? (now.H < 600 ? [6.3, 7.8] : now.H < 700 ? [6.4, 8.3] : [6.9, 9.0]) : [6.75, 8.35])); wall.mesh.visible = s > K.wall[0] + 0.25 && s < K.glide[0] + 0.9; wall.U.uLit.value = ease(s, K.wall[0] + 0.25, K.wall[1]) * (1 - 0.72 * ease(s, K.floor[0] + 0.1, K.floor[1])) * (1 - ease(s, K.glide[0] + 0.3, K.glide[0] + 0.9)); floor.mesh.visible = s >= K.floor[0] && !inHall; floor.U.uLit.value = ease(s, K.floor[0] + 0.1, K.floor[0] + 0.7) * (1 - ease(s, K.struck[0] + 0.12, K.struck[0] + 0.7));
    tubes.tick(s, K, tubeAt.value, clock); sheet.U.uTubes.value = tubes.shadow;
    if (onLabels) { const k = ease(s, K.tubes[1] - 0.05, K.tubes[1] + (still ? 0 : 0.3)) * (1 - ease(s, K.hair[1] - 0.05, K.hair[1] + 0.12)); if (k > 0 || labelled) { labelled = k > 0; if (k > 0) tubes.feet.forEach((f, i) => spots[i].copy(f).setY(f.y - 0.07).project(camera)); onLabels(k, spots); } }      // where the page writes 7.0, 6.6, 6.3

    { const far_ = ease(s, K.wall[0] + 0.3, K.wall[1]) * (1 - ease(s, K.struck[0], K.struck[1])); otherNet.uniforms.uBold.value = 1 + 0.7 * far_; heroNet.uniforms.uBold.value = lifting ? 1.1 : 1 + 0.7 * far_; }      // seen from further away the strings are drawn a little stronger, or their colours fade
    heroNet.uniforms.uPix.value.copy(size); leadNet.uniforms.uPix.value.copy(size); otherNet.uniforms.uPix.value.copy(size);
    const near = Math.max(ease(s, ...K.tubes) * (1 - ease(s, K.head[0], K.wall[0])), 0);
    complete();
    const trembling = shot > 0 && !made && clock - Math.max(...tight) < 1.4;
    return { back: true, blur: 0.85 * near, glow: 0.24, every: 2, quiet: !burning && !trembling && s < K.struck[0] };
  }, { follow: 4, fonts() {} });

  let labelled = true; const spots = [0, 1, 2].map(() => new THREE.Vector3());
  const tight = new Array(44).fill(-9), hit = { angle: 0, hand: new THREE.Vector3(), since: 9 }; function leaving(s, seat) { const a = K.away[0] + (9 - seat) * (K.away[1] - K.away[0] - 0.42) / 9; return travel(s, a, a + 0.42, 0.45); }
  let ready = false, ahead = 0; const { warm } = ctl;
  return Object.assign(ctl, { stage: S, setClock(c) { ahead = c; }, parts: { F, L, table, sheet, wall, floor, tubes, hall, tail, rings, bird, hero, heroRaw, net, others, nets, raw, done, heroNet, otherNet }, async warm() { const fs = F.room, was = renderer.getRenderTarget(); renderer.setRenderTarget(F.rt); const c = renderer.compileAsync(fs, F.cam); renderer.setRenderTarget(was); await c; ready = true; await warm(); } });
}
