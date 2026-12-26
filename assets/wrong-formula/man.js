/* The Wrong Formula · the stickman, as he is in the game (stickman_normal, stickman_scold): a ring, two brows,
   two eyes, a mouth, and lines. He is a drawing that has stood up: flat strokes of chalk, moving in a real room.

   Everything he does is a function of what the film tells him, so it runs backwards as well as forwards.
   Feet that carry weight do not slide: they are nailed to `steps`, the body goes from one to the next. */

import { THREE, PI, clamp, mix, ease } from '../lab/kit.js';
import { strokes } from './chalk.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HEAD = 0.78, HEAD_Y = 3.82, NECK = 3.04, CHEST = 2.95, HIP = 1.80, LEG = 0.99;

export function buildMan(S, C, { says }) {
  const group = new THREE.Group();
  const D = [
    { n: 46, w: 0.135, loop: true, pr: 1 }, { n: 9, w: 0.125 }, { n: 15, w: 0.125 }, { n: 15, w: 0.125 }, { n: 22, w: 0.105, loop: true }, { n: 22, w: 0.105, loop: true },      // head, trunk, legs, feet
    { n: 15, w: 0.12 }, { n: 15, w: 0.12 }, { n: 16, w: 0.095, loop: true }, { n: 16, w: 0.095, loop: true }, { n: 5, w: 0.085 }, { n: 5, w: 0.085 },                       // arms, hands, pointing fingers
    { n: 5, w: 0.10 }, { n: 5, w: 0.10 }, { n: 7, w: 0.155, pr: 1 }, { n: 7, w: 0.155, pr: 1 }, { n: 26, w: 0.085, loop: true }, { n: 3, w: 0.05 }, { n: 3, w: 0.05 }, { n: 3, w: 0.05 }, { n: 3, w: 0.05 },      // brows, eyes, mouth, cheeks
    { n: 7, w: 0.07 }, { n: 7, w: 0.07 }, { n: 7, w: 0.07 }, { n: 7, w: 0.07 },                                                                                                  // the mark of anger
  ].map((d) => ({ pr: 0.96, ...d }));
  const L = C.live(D, { flat: 0.80, parent: group }), P = D.map((d) => Array.from({ length: d.n }, () => V()));

  /* behind the ring the slate he was drawn on: so a face can be read in front of anything */
  const disc = new THREE.Mesh(new THREE.CircleGeometry(HEAD * 0.985, 48), new THREE.MeshLambertMaterial({ color: new THREE.Color(0.0165, 0.0215, 0.0235), side: THREE.DoubleSide })); disc.castShadow = disc.receiveShadow = true; group.add(disc);

  /* what he says */
  const bubble = new THREE.Group(); group.add(bubble); let outline, words;
  {
    const N = 13, A = 1.62, B = 1.06, spike = [], mid = []; for (let i = 0; i < N; i++) { const a = PI / 2 + (i + 0.35) / N * PI * 2, r = [1.12, 0.98, 1.10, 1.0, 1.16, 0.98, 1.08, 1.12, 1.0, 1.14, 1.02, 1.10, 0.99][i]; spike.push(V(Math.cos(a) * A * r, Math.sin(a) * B * r * 1.04)); const m = a + PI / N; mid.push(V(Math.cos(m) * A * 0.86, Math.sin(m) * B * 0.84)); }
    spike[4].set(-1.62, -1.18, 0); mid[3].set(-1.36, -0.36, 0); mid[4].set(-0.92, -0.86, 0);                     // the tail, towards his head
    const line = [], shape = []; for (let i = 0; i < N; i++) { const a = spike[i], b = spike[(i + 1) % N], m = mid[i]; line.push({ p: [a, m, b].map((q) => [q.x, q.y, 0]), w: 0.085, pr: 0.98 }); for (let k = 0; k < 6; k++) { const t = k / 6, u = 1 - t, c = V().copy(m).multiplyScalar(2).addScaledVector(a, -0.5).addScaledVector(b, -0.5); shape.push(new THREE.Vector2(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y)); } }
    const fill = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(shape)), new THREE.MeshLambertMaterial({ color: new THREE.Color(0.0165, 0.0215, 0.0235), side: THREE.DoubleSide })); fill.position.z = -0.04; fill.receiveShadow = true; bubble.add(fill);
    outline = C.line(line, { flat: 0.8, own: true, tooth: 0.34, parent: bubble });
    const g = new THREE.PlaneGeometry(2.78, 1.39); words = new THREE.Mesh(g, textMaterial(S, C, says)); words.position.set(0.02, 0.0, 0.0); bubble.add(words);
  }

  /* zzz: three signs of breath, one after the other */
  const zed = strokes([{ p: [[-.27, .30], [0, .315], [.27, .32], [.27, .32], [.02, .02], [-.27, -.29], [-.27, -.29], [.02, -.285], [.30, -.27]], w: 0.115, pr: 1 }]), zs = [0, 1, 2].map((i) => { const m = C.line(zed, { flat: 0.8, own: true, tooth: 0.34, parent: group }); m.visible = false; return m; });

  /* the prints his feet leave on the desk */
  let prints = null, printAt = [];
  function printsFor(steps) {
    const list = []; steps.forEach((s, i) => { if (!s.print) return; const p = [], a = s.turn + (s.left ? -0.5 : 0.5), c = Math.cos(a), q = Math.sin(a); for (let k = 0; k <= 18; k++) { const t = k / 18 * PI * 2, x = Math.cos(t) * 0.15, z = Math.sin(t) * 0.30; p.push(V(s.x + (s.left ? -0.06 : 0.06) + x * c + z * q, -(s.z - x * q + z * c), 0)); } printAt.push(i); list.push({ p: p.map((v) => [v.x, v.y, 0]), w: 0.075, pr: 0.52, loop: false, at: [i / steps.length, (i + 0.35) / steps.length], wob: 0.006 }); });
    prints = C.line(list, { flat: 0.10, tooth: 0.34, cast: false, parent: group }); prints.rotation.x = -PI / 2; prints.position.y = steps.find((s) => s.print).y + 0.004; prints.U.uPress.value = 0.9; return prints;
  }

  /* ------------------------------------------------------------ how he stands
     All points are written down in his own frame: x to his (and our) right when he faces us, y up, z towards what he looks at. */
  const K = { head: V(), neck: V(), chest: V(), hip: V(), kneeL: V(), kneeR: V(), footL: V(), footR: V(), elbowL: V(), elbowR: V(), handL: V(), handR: V(), tipL: V(), tipR: V() }, Q = {}; for (const k in K) Q[k] = V();
  const R = V(1, 0, 0), U = V(0, 1, 0), F = V(0, 0, 1), O = V(), face = V(0, 0, 1), t0 = V(), t1 = V(), t2 = V(), M = new THREE.Matrix4(), hx = V(), hy = V();
  const w3 = (out, v) => out.copy(O).addScaledVector(R, v.x).addScaledVector(U, v.y).addScaledVector(F, v.z);
  const local = (out, p) => { t0.subVectors(p, O); return out.set(t0.dot(R), t0.dot(U), t0.dot(F)); };
  /* a knee: two bones of the same length between hip and foot, bent forwards */
  function bend(out, a, b, len, side) { t0.subVectors(b, a); const d = Math.min(t0.length(), len * 1.995), h = Math.sqrt(Math.max(0, len * len - d * d / 4)); t1.copy(t0).normalize(); t2.set(side * 0.25, 0, 1).addScaledVector(t1, -(side * 0.25 * t1.x + t1.z)).normalize(); return out.copy(a).add(b).multiplyScalar(0.5).addScaledVector(t2, h); }
  function through(arr, a, m, b) { const n = arr.length; for (let i = 0; i < n; i++) { const t = i / (n - 1), u = 1 - t; arr[i].set(0, 0, 0).addScaledVector(a, u * u - u * t).addScaledVector(m, 4 * u * t).addScaledVector(b, t * t - u * t); } }      // a soft curve through the joint

  const state = {};
  /* o: steps, u (which step, with fraction), scold 0…1, tap −1…1, arm {back, throw}, tip 0…1 (falling over), lie 0…1 (lying), sleep 0…1, still, show 0…1 (being drawn), gone 0…1 (being wiped off), flat 0…1 */
  function pose(o) {
    const st = o.steps, u = clamp(o.u, 0, st.length - 2.001), k = Math.floor(u), w = u - k, a = st[Math.max(0, k - 1)], b = st[k], c = st[Math.min(st.length - 1, k + 1)], lift = clamp((w - 0.16) / 0.68), sw = lift * lift * (3 - 2 * lift), going = Math.hypot(c.x - a.x, c.z - a.z), calm = o.scold || 0;
    /* where the body is: half way between the feet, carried smoothly */
    const e = w; O.set(mix((a.x + b.x) / 2, (b.x + c.x) / 2, e), mix(mix(a.y, b.y, clamp(e * 2)), mix(b.y, c.y, clamp(e * 2 - 1)), 0.5), mix((a.z + b.z) / 2, (b.z + c.z) / 2, e)); const ground = mix(Math.min(a.y, b.y), Math.min(b.y, c.y), e);
    const turn = mix(mix(a.turn, b.turn, 0.5), mix(b.turn, c.turn, 0.5), e); O.y = 0; R.set(Math.cos(turn), 0, -Math.sin(turn)); U.set(0, 1, 0); F.set(Math.sin(turn), 0, Math.cos(turn));
    const moving = clamp(going / 0.9), swing = Math.cos(PI * w) * (b.left ? 1 : -1) * moving, side = (b.left ? -1 : 1) * Math.sin(PI * w) * 0.075 * moving;
    O.x += R.x * side; O.z += R.z * side;
    /* feet */
    const foot = (out, p, q, s, up) => out.set(mix(p.x, q.x, s), mix(p.y, q.y, s) + up, mix(p.z, q.z, s)), high = Math.sin(PI * lift) * (0.10 + 0.24 * moving) + Math.max(0, Math.sin(PI * lift)) * Math.abs(c.y - a.y) * 0.8;
    const stand = foot(V(), b, b, 0, 0), fly = foot(V(), a, c, sw, going > 0.02 ? high : 0); local(K[b.left ? 'footL' : 'footR'], stand); local(K[b.left ? 'footR' : 'footL'], fly);
    const spread = Math.max(Math.hypot(K.footL.x, K.footL.z), Math.hypot(K.footR.x, K.footR.z)), low = Math.max(stand.y, 0) * 0 + ground, hipY = low + Math.min(HIP, Math.sqrt(Math.max(0.6, (LEG * 1.985) ** 2 - spread * spread)) + Math.abs(stand.y - fly.y) * 0.3) + 0.055 * Math.sin(PI * w) * moving - 0.05 * moving;
    const lean = 0.10 * moving * (1 - calm), br = Math.sin((o.clock || 0) * 1.9) * 0.012;
    K.hip.set(0, hipY, 0); K.chest.set(0.0, hipY + (CHEST - HIP) + br, lean * 0.7); K.neck.set(0, hipY + (NECK - HIP) + br, lean * 0.8); K.head.set(0.03 * swing, hipY + (HEAD_Y - HIP) + br, lean);
    /* arms: hanging and swinging while he walks */
    const arm = (E, H, T, s, q) => { E.set(s * (0.52 + 0.06 * Math.abs(q)), K.chest.y - 0.78, 0.12 + 0.34 * q); H.set(s * 0.74, K.chest.y - 1.52 + 0.10 * Math.abs(q), 0.20 + 0.78 * q); T.copy(H); };
    arm(K.elbowL, K.handL, K.tipL, -1, swing); arm(K.elbowR, K.handR, K.tipR, 1, -swing);
    if (calm > 0) {      // stickman_scold: one hand at his head, the other arm straight out
      const tap = o.tap || 0, m = (v, x, y, z) => v.lerp(t0.set(x, y, z), calm), cy = K.chest.y;
      m(K.elbowL, -1.50, cy - 0.20, 0.10); m(K.handL, -1.17 - 0.05 * tap, cy + 0.70 + 0.03 * tap, 0.24); m(K.tipL, -0.83 - 0.10 * tap, cy + 0.98 + 0.02 * tap, 0.20); m(K.elbowR, 1.12, cy + 0.02, 0.12); m(K.handR, 1.92, cy - 0.10, 0.20); m(K.tipR, 2.30, cy + 0.08, 0.22);
      K.head.x += 0.035 * calm * tap; K.neck.x += 0.012 * calm * tap;
    }
    const wind = o.back || 0, cast = o.cast || 0; if (wind || cast) {      // the throw: far back over the shoulder, then through
      const cy = K.chest.y, m = (v, x, y, z, q) => v.lerp(t0.set(x, y, z), q); m(K.elbowL, -0.92, cy + 0.36, -0.42, wind); m(K.handL, -0.80, cy + 1.18, -0.88, wind); m(K.elbowL, -0.62, cy + 0.02, 0.78, cast); m(K.handL, -0.30, cy - 0.30, 1.52, cast); K.tipL.copy(K.handL); m(K.elbowR, 0.70, cy - 0.30, 0.45, wind * (1 - cast)); m(K.handR, 1.02, cy + 0.20, 0.95, wind * (1 - cast)); K.tipR.copy(K.handR);
      K.chest.z += 0.22 * cast - 0.20 * wind * (1 - cast); K.neck.z += 0.28 * cast - 0.26 * wind * (1 - cast); K.head.z += 0.34 * cast - 0.34 * wind * (1 - cast); K.head.y -= 0.10 * cast;
    }
    bend(K.kneeL, K.hip, K.footL, LEG, -1); bend(K.kneeR, K.hip, K.footR, LEG, 1);
    /* he has had enough: over he goes, like a plank, and then he makes himself comfortable */
    const tip = o.tip || 0, lie = o.lie || 0, sd = o.side || 1; if (tip > 0) {
      const an = -sd * tip * PI / 2, cs = Math.cos(an), sn = Math.sin(an), x0 = 0.26 * sd, y0 = ground; for (const n in K) { const v = K[n], x = v.x - x0, y = v.y - y0; v.x = x0 + x * cs - y * sn; v.y = y0 + x * sn + y * cs + Math.sin(PI * tip) * 0.08; }
      if (lie > 0) { const b2 = Math.sin((o.clock || 0) * 1.25) * 0.5 + 0.5, m = (v, x, y, z) => v.lerp(t0.set(x * sd, ground + y, z), lie), g2 = 0.09;
        m(K.head, 4.02, 0.86 + 0.018 * b2, 0.02); m(K.neck, 3.28, 0.58 + 0.03 * b2, 0.02); m(K.chest, 3.02, 0.47 + 0.04 * b2, 0.02); m(K.hip, 1.95, g2 + 0.03, 0.02); m(K.kneeR, 1.18, 0.98, -0.05); m(K.footR, 0.86, 0.10, 0.02); m(K.kneeL, 1.06, g2, 0.20); m(K.footL, 0.14, g2 + 0.03, 0.24); m(K.elbowL, 2.42, 0.36 + 0.03 * b2, 0.34); m(K.handL, 2.20, 0.30 + 0.05 * b2, 0.52); K.tipL.lerp(K.handL, lie); m(K.elbowR, 3.05, 0.02, 0.72); m(K.handR, 2.94, -0.62, 0.92); K.tipR.lerp(K.handR, lie); }
      for (const n of ['head', 'elbowL', 'handL', 'tipL']) K[n].y = Math.max(K[n].y, ground + (n === 'head' ? HEAD + 0.08 : 0.09));      // the wood holds him: his head comes to rest on the tray, and the arm he falls on lies there, neither sinks into it
    }
    for (const n in K) w3(Q[n], K[n]);

    /* the lines */
    const roll = -sd * tip * PI / 2 * mix(1, 0.86, lie) + (calm ? 0.02 * (o.tap || 0) * calm : 0) + 0.03 * swing * (1 - calm), nod = o.nod || 0; hx.copy(R).multiplyScalar(Math.cos(roll)).addScaledVector(U, Math.sin(roll)); hy.copy(R).multiplyScalar(-Math.sin(roll)).addScaledVector(U, Math.cos(roll)); face.copy(F); if (nod) { hy.addScaledVector(F, nod).normalize(); face.crossVectors(hx, hy); }
    const at = (out, x, y, z = 0) => out.copy(Q.head).addScaledVector(hx, x).addScaledVector(hy, y).addScaledVector(face, z);
    P[0].forEach((p, i) => { const s = i / 45 * PI * 2 + 1.2, r = HEAD * (1 + 0.012 * Math.sin(s * 2 + 0.6) + 0.008 * Math.sin(s * 5)); at(p, Math.cos(s) * r, Math.sin(s) * r); });
    P[1].forEach((p, i) => { const s = i / 8; p.copy(Q.neck).lerp(Q.hip, s).addScaledVector(R, 0.035 * Math.sin(s * PI)); }); t0.copy(Q.head).sub(Q.neck).normalize(); P[1][0].copy(Q.head).addScaledVector(t0, -HEAD * 0.99);
    through(P[2], Q.hip, Q.kneeL, Q.footL); through(P[3], Q.hip, Q.kneeR, Q.footR);
    const sole = (arr, Kf, s, kn) => { const up = clamp(kn), a2 = (s * 0.62), cx = Math.sin(a2), cz = Math.cos(a2), down = lie; arr.forEach((p, i) => { const q = i / 21 * PI * 2, l = 0.15 + Math.cos(q) * 0.315, m = Math.sin(q) * 0.135; t1.set(Kf.x + cx * l + cz * m * 1, Kf.y + 0.035 + up * l * 0.35, Kf.z + cz * l - cx * m); t2.set(Kf.x - 0.05 + m * 0.9, Kf.y + 0.10 + l * 0.9, Kf.z + 0.1 * m); t1.lerp(t2, down); w3(p, t1); }); };
    sole(P[4], K.footL, -1, b.left ? 0 : Math.sin(PI * lift) * moving); sole(P[5], K.footR, 1, b.left ? Math.sin(PI * lift) * moving : 0);
    through(P[6], Q.chest, Q.elbowL, Q.handL); through(P[7], Q.chest, Q.elbowR, Q.handR); { const hard = calm; if (hard) { for (const [arr, E, H] of [[P[6], Q.elbowL, Q.handL], [P[7], Q.elbowR, Q.handR]]) arr.forEach((p, i) => { const s = i / 14, q = s < 0.6 ? t1.copy(Q.chest).lerp(E, s / 0.6) : t1.copy(E).lerp(H, (s - 0.6) / 0.4); p.lerp(q, hard * 0.92); }); } }      // when he scolds, his elbows are sharp
    const hand = (arr, H, E, g) => { t1.subVectors(H, E).normalize(); arr.forEach((p, i) => { const q = i / 15 * PI * 2; p.copy(H).addScaledVector(t1, 0.13 + Math.cos(q) * mix(0.185, 0.15, g)).addScaledVector(R, Math.sin(q) * 0.125 * Math.abs(t1.dot(U)) + 0).addScaledVector(U, Math.sin(q) * 0.125 * Math.sqrt(Math.max(0, 1 - t1.dot(U) ** 2))); }); };
    hand(P[8], Q.handL, Q.elbowL, calm); hand(P[9], Q.handR, Q.elbowR, calm); if (calm > 0) { P[8].forEach((p) => p.addScaledVector(U, -0.10 * calm).addScaledVector(t1.subVectors(Q.elbowL, Q.handL).normalize(), 0.12 * calm)); P[9].forEach((p) => p.addScaledVector(U, -0.13 * calm).addScaledVector(R, -0.16 * calm)); }
    P[10].forEach((p, i) => p.copy(Q.handL).lerp(Q.tipL, i / 4)); P[11].forEach((p, i) => p.copy(Q.handR).lerp(Q.tipR, i / 4));

    const cross = Math.max(o.angry ?? calm, 0), zz = o.sleep || 0, f = 0.05, line = (arr, x0, y0, x1, y1, bow = 0) => arr.forEach((p, i) => { const s = i / (arr.length - 1); at(p, mix(x0, x1, s), mix(y0, y1, s) + bow * Math.sin(PI * s), f); });
    line(P[12], mix(-0.42, -0.50, cross), mix(0.40, 0.40, cross) - 0.10 * zz, mix(-0.16, -0.13, cross), mix(0.42, 0.20, cross) - 0.10 * zz, 0.03 * (1 - cross)); line(P[13], mix(0.16, 0.15, cross), mix(0.44, 0.25, cross) - 0.12 * zz, mix(0.42, 0.40, cross), mix(0.43, 0.50, cross) - 0.12 * zz, 0.03 * (1 - cross));
    const lid = clamp(1 - zz * 1.1) * (1 - (o.blink || 0)); const eye = (arr, x, y) => arr.forEach((p, i) => { const s = i / 6 - 0.5; at(p, x + (1 - lid) * s * 0.30, y + lid * s * 0.27 - (1 - lid) * (0.055 - 0.22 * s * s) - 0.03 * zz, f); }); eye(P[14], mix(-0.23, -0.20, cross), 0.05 - 0.12 * cross); eye(P[15], mix(0.25, 0.29, cross), 0.12 - 0.09 * cross);
    const open = Math.max(cross, zz * 0.32), MO = [[-0.15, -0.60], [-0.09, -0.42], [0.02, -0.28], [0.15, -0.24], [0.25, -0.34], [0.30, -0.53], [0.18, -0.52], [0.02, -0.55]]; P[16].forEach((p, i) => { const s = i / 25 * 8, j = Math.floor(s) % 8, q = s - Math.floor(s), A0 = MO[j], B0 = MO[(j + 1) % 8]; const x = mix(A0[0], B0[0], q), y = mix(A0[1], B0[1], q), fl = i / 25 < 0.5 ? i / 12.5 : 2 - i / 12.5; if (zz > 0) { const g = i / 25 * PI * 2; at(p, mix(x, 0.05 + Math.cos(g) * 0.085, zz), mix(y, -0.36 + Math.sin(g) * 0.075, zz), f); } else at(p, mix(mix(-0.13, 0.20, fl), x, open), mix(mix(-0.36, -0.33, fl), y, open), f); });
    const cheeks = [[-0.52, -0.22], [-0.42, -0.24], [0.44, -0.02], [0.54, 0.0]]; for (let i = 0; i < 4; i++) { const [x, y] = cheeks[i], h = 0.075 * ease(cross, 0.4, 0.9) + 1e-3; line(P[17 + i], x - h * 0.35, y - h, x + h * 0.35, y + h); }
    { const g = ease(calm, 0.25, 0.9) * (1 - zz), X = -0.96, Y = 0.92, pulse = 1 + 0.07 * Math.sin((o.clock || 0) * 9) * g, z = 0.30 * g * pulse + 1e-3; [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sy], i) => P[21 + i].forEach((p, j) => { const s = j / 6, e2 = s < 0.5 ? 1 - s * 2 : 0, r2 = s > 0.5 ? s * 2 - 1 : 0; at(p, X + sx * z * (0.24 + 0.66 * r2), Y + sy * z * (0.24 + 0.66 * e2), f); })); }
    for (let i = 0; i < P.length; i++) { const isFace = i === 0 || i >= 12, foot2 = i === 4 || i === 5; const small = i >= 21 ? ease(calm, 0.25, 0.6) * (1 - zz) : i >= 17 ? ease(cross, 0.4, 0.7) * (1 - zz) : (i === 10 || i === 11) ? calm : 1; L.set(i, P[i], foot2 ? (lie > 0.5 ? F : U) : isFace ? face : F, small); }
    L.done(); disc.position.copy(Q.head).addScaledVector(face, -0.055); M.makeBasis(hx, hy, face); disc.quaternion.setFromRotationMatrix(M); disc.updateMatrix(); shade[1].matrix.copy(disc.matrix);
    const gone = o.gone || 0; disc.visible = (o.show ?? 1) > 0.5 && (o.flat || 0) < 0.5 && gone < 0.6; L.mesh.U.uPress.value = 1 - gone; L.mesh.castShadow = disc.castShadow = gone < 0.4; L.mesh.U.uWrite.value = o.show ?? 1; group.visible = (o.show ?? 1) > 0.001; L.mesh.visible = true;
    if (o.flat) { const a = L.mesh.geometry.attributes.position.array; for (let i = 2; i < a.length; i += 3) a[i] = mix(a[i], 0.05, o.flat); }      // still part of the board

    /* the bubble hangs in the plane of his face */
    const say = o.say || 0; bubble.visible = say > 0.001; if (bubble.visible) { const pop = 1 + 0.10 * Math.sin(PI * clamp(say * 2.2)) * (1 - say); at(bubble.position, 0.40, 1.30, 0.12); bubble.quaternion.copy(disc.quaternion); bubble.scale.setScalar(0.69 * mix(0.55, 1, ease(say, 0, 0.35)) * pop); outline.U.uWrite.value = ease(say, 0.05, 0.5); words.material.userData.U.uSay.value = ease(say, 0.35, 1); bubble.children[0].visible = say > 0.12; }
    zs.forEach((m, i) => { m.visible = zz > 0.6; if (!m.visible) return; const q = ((o.clock || 0) * 0.17 + i / 3) % 1, g = ease(q, 0, 0.12) * (1 - ease(q, 0.80, 1)) * ease(zz, 0.6, 1) * (1 - ease(gone, 0, 0.6)); at(m.position, 0, 0, 0.2); m.position.x += 0.35 + q * 1.35 + 0.16 * Math.sin(q * 9 + i); m.position.y += 0.72 + q * 2.0; m.position.z += 0.25 * q; m.scale.setScalar(mix(0.42, 1.2, q)); m.rotation.z = -0.12 + 0.18 * Math.sin(q * 7 + i * 2); m.U.uPress.value = g; });
    if (prints) prints.U.uWrite.value = clamp((o.u - 0.9) / st.length);
    state.hand = Q.handL; state.head = Q.head; state.ground = ground; return state;
  }
  /* what throws his shadow into the far layer while he himself is drawn in the near one */
  const none = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), shade = [L.mesh, disc].map((o) => { const m = new THREE.Mesh(o.geometry, none); m.customDepthMaterial = o.customDepthMaterial; m.castShadow = true; m.frustumCulled = false; m.visible = false; m.matrixAutoUpdate = false; group.add(m); return m; });
  function language(cn) { words.material.userData.U.uWhich.value = cn ? 0 : 1; words.scale.setScalar(cn ? 1 : 0.88); }
  return { group, pose, language, printsFor, state, Q, shade, get prints() { return prints; } };
}

/* letters from a map of distances: sharp at every size, and the chalk breaks on the same grain */
function textMaterial(S, C, map) {
  const U = { tGrain: C.tGrain, tSay: { value: map }, uWhich: { value: 0 }, uSay: { value: 1 } }, m = new THREE.MeshLambertMaterial({ color: 0xffffff }); m.alphaToCoverage = true;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; uniform sampler2D tGrain,tSay; uniform float uWhich,uSay;')
      .replace('#include <map_fragment>', `vec2 d2=texture2D(tSay,vQ).rg; float d=mix(d2.r,d2.g,uWhich); vec3 g1=texture2D(tGrain,vQ*vec2(2.,1.)*.62).rgb,g2=texture2D(tGrain,vec2(vQ.x*.5+vQ.y*.35,vQ.y*1.6-vQ.x*.4)*.9).rgb,g4=texture2D(tGrain,vQ.yx*vec2(1.,2.)*2.2).rgb;
        float p=smoothstep(.40,.60,d+.020+(g1.b-.5)*.016)*(.88+.18*g1.b),n=mix(mix(g1.r,g4.r,.45),g2.g,.36); p*=smoothstep(0.,.06,uSay*1.12-vQ.x-(1.-vQ.y)*.10); float cov=smoothstep(n-.10,n+.10,p*1.12); if(cov<.05) discard; diffuseColor.rgb=vec3(.888,.863,.791)*(.82+.22*g1.b)*mix(.82,1.04,cov);`)
      .replace('#include <opaque_fragment>', 'gl_FragColor=vec4(outgoingLight,cov);');
  };
  m.customProgramCacheKey = () => 'chalk-text'; m.userData.U = U; return m;
}
