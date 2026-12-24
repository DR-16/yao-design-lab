/* DR Gesture Core · count your fingers.

   One take. A ball of light and, below it, a hand of light: 21 points and 21 lines, the way the product
   draws them. Scrolling changes the gesture, the gesture changes the particles. Lengths are those of the
   product: the shell has radius 1.3, and the hand is about as long as that.

     t   title    a hand reaches up, and the violet ball is awake
         quiet    the hand is gone, and it falls asleep
         fist     small, almost white · the sky goes out: back to the first version, with too many grains
                  (a white glare), then too few, then as many as today
         open     in bloom
         one      a flat disc: first a blade of light seen from the side, with a ring around it; the camera
                  climbs, the whole disc appears, and the ring opens into a whole shell
         two      seven rings breathing · circles inside circles are cut open and become the three arcs,
                  and the four clouds and the stars come on, one by one
         three    a cloud without an outline
         four     a star; where its points go through the shell, the shell lights up
         both     the left hand comes in, both open: everything holds still
         apart    the hands part, the star grows until the camera stands among its grains
         read     close to the right hand, which turns; a folded finger is taken for a raised one, then not
         seen     four corners close around the hand, its body fades: 21 points are left
         reset    both fists: back through every form, down to the small white ball
         gains, table, go    violet again, and it lies in the palm of a hand · in the table you can call up
                  every gesture

   The camera belongs to the scroll. Hand and particles belong to springs, as in the product, so
   wherever you stop, the gesture finishes by itself. */

import { createStage, THREE, PI, clamp, mix, ease, glide } from '../lab/kit.js';
import { createHand, holding } from './hand.js';
import { TIPS } from './rig.js';
import { createCore, createFilm, R } from './core.js';
import { createSky } from './sky.js';

export const CHAPTERS = ['title', 'quiet', 'fist', 'open', 'one', 'two', 'three', 'four', 'both', 'apart', 'read', 'seen', 'reset', 'gains', 'table', 'go'];
const I = Object.fromEntries(CHAPTERS.map((n, i) => [n, i])), N = CHAPTERS.length, D = PI / 180;

/* what a gesture asks for: [form 0…5, bloom, size, right hand, left hand] */
const FORM = {
  title: [0, 0, 1.00, 'reach', 'rest'], quiet: [0, 0, 1.00, 'rest', 'rest'], fist: [1, 0, 0.55, 'fist', 'rest'], open: [1, 1, 1.16, 'open', 'rest'],
  one: [2, 0.45, 1.00, 'one', 'rest'], two: [3, 0.55, 1.00, 'two', 'rest'], three: [4, 0.70, 1.05, 'three', 'rest'], four: [5, 0.85, 1.06, 'four', 'rest'],
  both: [5, 0.85, 1.06, 'open', 'open'], apart: [5, 0.85, 5.60, 'open', 'open'], read: [5, 0.85, 6.20, 'two', 'rest'], seen: [5, 0.85, 7.00, 'open', 'rest'], reset: [1, 0, 0.55, 'fist', 'fist'],
}; for (const n of ['gains', 'table', 'go']) FORM[n] = [0, 0, 1.00, 'hold', 'rest'];
/* where the right wrist is, seen from the camera: [x, y, z,  turn, tilt, lean]. BACK: you see the back of the hand, as if it were yours */
const BACK = PI, HAND = {
  title: [0.42, -2.12, 1.25, BACK + 0.22, 0.14, -0.10], quiet: [0.34, -4.60, 1.25, BACK + 0.18, 0.10, -0.06], fist: [0.52, -1.80, 1.25, BACK + 0.28, 0.12, -0.12], open: [0.52, -2.20, 1.30, BACK + 0.20, 0.10, -0.08],
  one: [0.66, -2.16, 1.30, BACK + 0.24, 0.10, -0.06], two: [0.66, -2.16, 1.30, BACK + 0.26, 0.10, -0.08], three: [0.66, -2.16, 1.30, BACK + 0.24, 0.10, -0.08], four: [0.66, -2.18, 1.30, BACK + 0.22, 0.10, -0.08],
  both: [1.16, -2.02, 1.20, BACK + 0.42, 0.10, -0.16], apart: [1.16, -2.02, 1.20, BACK + 0.42, 0.10, -0.16], read: [0.70, -1.25, 1.70, BACK + 0.10, 0.06, -0.06], seen: [0.70, -1.25, 1.70, BACK + 0.02, 0.02, -0.03],
  reset: [0.98, -1.74, 1.20, BACK + 0.36, 0.10, -0.14],
};
for (const n of ['gains', 'table', 'go']) HAND[n] = holding(0.80, -1.12, 0.10, [0.10, -0.94, -0.30]);      // at the end the palm is turned up and the ball lies in it
const AWAY = [-1.3, -3.9, 1.1, BACK - 0.3, 0.1, 0.2], ASIDE = [-3.1, -2.1, 1.2, BACK - 0.7, 0.1, 0.3];      // where the left hand waits: below the picture, or on upright screens, where the words are below, beside it
const mirror = (q) => [-q[0], q[1], q[2], 2 * BACK - q[3], q[4], -q[5]];

/* the camera: [turn°, height°, distance, what it looks at x y z]; u runs through the chapter, and a little beyond */
const CAMERA = {
  title: (u) => [-15 + 3 * u, 4.5, 7.7, 0, -0.62, 0],
  quiet: (u) => [-11 + 4 * u, 3.5, mix(7.6, 7.1, u), 0, -0.28, 0],
  fist: (u) => [-3 + 5 * u, 4.0, 6.9, 0.04, -0.66, 0.1],
  open: (u) => [5 + 5 * u, 5.0, 8.3, 0, -0.42, 0],
  one: (u) => [13 + 5 * u, 44 * glide(u, 0.32, 0.86), mix(7.4, 7.8, u), 0, mix(-0.30, -0.36, u), 0],
  two: (u) => [12 - 5 * u, 9.0, 7.5, 0, -0.52, 0],
  three: (u) => [3 - 5 * u, 5.0, 7.6, 0, -0.50, 0],
  four: (u) => [-6 - 6 * u, 7.0, 7.7, 0, -0.50, 0],
  both: (u) => [-9 + 5 * u, 4.0, 7.8, 0, -0.52, 0],
  apart: (u) => [-3 + 5 * u, 3.0, 7.4, 0, -0.42, 0],
  read: (u) => [5 + 9 * u, 6.0, 3.9, 0.62, -0.62, 1.55],
  seen: (u) => [10 - 8 * u, 3.0, 4.2, 0.57, -0.60, 1.60],
  reset: (u) => [0 + 4 * u, 4.0, 7.0, 0, -0.56, 0],
  gains: (u) => closing(u / 3), table: (u) => closing((1 + u) / 3), go: (u) => closing((2 + u) / 3),
};
const closing = (k) => [mix(4, -10, k), mix(4, 19, glide(k, 0, 0.9)), mix(7.0, 5.9, glide(k, 0, 0.9)), 0, mix(-0.56, -0.19, glide(k, 0, 0.9)), 0];
const breath = () => new Promise((go) => setTimeout(go, 0));                    // building in small steps keeps the page answering while it loads

export async function createGesture(canvas, { cuts = null, phone = false, still = false, assets = '', centred = false } = {}) {
  const S = createStage(canvas, { phone, still, assets, fov: 35, near: 0.05, far: 140, shadows: false, exposure: 1.06, bloom: 0.27, glowFrom: 0.85, vignette: 0.55, clear: 0x020308, blacks: [0.0010, 0.0014, 0.0038] });
  const { scene, camera, view, renderer } = S, at = cuts || Array.from({ length: N + 1 }, (_, i) => i / N);

  const sky = createSky(S, { phone, stars: phone ? 800 : 1200 }), painted = sky.paint(); scene.add(sky.group);
  const res = sky.U.uRes, calm = sky.U.uQuiet;
  await breath(); const core = createCore(S, phone ? { inside: 5600, shell: 3800, more: 1900 } : { inside: 9000, shell: 6500, more: 3000 }), U = core.U; U.uRes = res; U.uQuiet = calm;
  await breath(); const right = createHand(S, { ghost: true, grains: phone ? 5200 : 11000, round: phone ? 14 : 18, u: { uRes: res } });
  await breath(); const left = createHand(S, { left: true, grains: phone ? 3600 : 8000, round: phone ? 14 : 18, u: { uRes: res } }), hands = [right, left]; scene.add(right.group, left.group);
  const film = createFilm(S, { solids: hands.map((h) => h.solid) }); film.own.add(core.points); scene.add(film.haze, film.quad);
  const frame = corners(res); scene.add(frame.mesh);

  const mix6 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  function shot(i, u) { const p = CAMERA[CHAPTERS[i]](u); return i ? mix6(CAMERA[CHAPTERS[i - 1]](1 + u * 0.6), p, glide(u, 0, i === I.read ? 0.62 : 0.52)) : p; }

  /* ----------------------------------------------------------------- state */
  const s = { mode: 0, vel: 0, size: 1, sizeV: 0, open: 0, pace: 1, shell: 1, gain: 1, skin: 1, dark: 0, box: 0, flash: 0, x: 0, y: 0, idle: 0, yaw: 0, yawV: 0, side: 0, fit: 1.55, lift: 0.18, away: 7, ax: 0, ay: 0, az: 0, near: 0, focus: 7, lens: 7, early: 0, arcs: 1, show: 0, tip: 8, glare: 0, held: 0 };
  const hand = { x: 0, y: 0, grip: 0, held: false }, turn = new THREE.Matrix4(), m4 = new THREE.Matrix4(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), NOWHERE = new THREE.Vector3(99, 99, 99);
  let locked = false, ready = false, alone = 0, rooms = null, came = -1, since = 0, play = '', begun = false, opening = 0, seen = null, seenT = 0, from = null, way = 1;

  const ctl = S.run((dt, now) => {
    const { t, clock } = now, snap = (dt === 0 && way === 1) || still, stack = now.aspect < 1.25, room = clamp((now.aspect - 1.25) / 0.35), chase = (k, to, rate) => { s[k] = snap ? to : s[k] + (to - s[k]) * (1 - Math.exp(-dt * rate)); };
    let i = 0; while (i < N - 1 && t >= at[i + 1]) i++;
    const name = CHAPTERS[i], show = name === 'table' && play ? play : name, here = clamp((t - at[i]) / (at[i + 1] - at[i])), u = show === name ? here : 1, end = i > I.reset, close = name === 'read' || name === 'seen';      // show: in the table of gestures you can call up any of them
    if (i !== came) { came = i; since = clock; }

    /* ------------------------------------------------ what the gesture asks for */
    let [mode, open, size, poseR, poseL] = FORM[show], r = opening && clock < opening ? HAND.quiet : HAND[show], l = stack ? ASIDE : AWAY, apart = 0, wrong = 0, crowd = 1, glare = 0, wave = 0; const wasLocked = locked; locked = show === 'both' || show === 'apart';
    if (show === 'fist' && !still) { crowd = 1 + 0.334 * ease(u, 0, 0.12) - 0.667 * ease(u, 0.36, 0.52) + 0.333 * ease(u, 0.64, 0.82); glare = ease(u, 0.03, 0.18) * (1 - ease(u, 0.38, 0.60)); }      // 12000, then 6000, then 9000
    if (show === 'one') { const k = still ? 1 : glide(u, 0.32, 0.86); r = [...r]; r[4] += 0.62 * k; r[1] += 0.30 * k; r[2] -= 0.10 * k; }                       // seen from above, a finger has to lean back to stay a finger
    if (show === 'apart') { const far = show === name ? 4.6 : 0.75; apart = still ? 1 : glide(u, 0.10, 0.86); r = [...r]; r[0] += (stack ? 0.12 : mix(0.08, 0.46, room)) * apart; r[1] += 0.10 * apart; r[3] += 0.10 * apart; size = 1.06 + far * apart * apart; }
    if (show === 'read') { const q = ((clock - since) % 5.6) / 5.6; r = [...r]; r[3] += still ? 0.5 : 0.62 * Math.sin(q * 2 * PI); wrong = still ? 1 : ease(q, 0.13, 0.20) * (1 - ease(q, 0.47, 0.53)); }      // by the clock, so it happens wherever you stop
    if (show === 'reset' && show === name && !still) { const k = glide(u, 0.04, 0.70); mode = mix(5, 1, k); open = 0.85 * (1 - k); size = mix(1.06, 0.55, k); wave = 16.8 * k * (1 - k); }                       // the scroll takes it back through every form
    if (!snap && (i > I.quiet || hand.grip) && !close && right.at.y < r[1] - 0.8) { [mode, open, size] = FORM.quiet; glare = 0; }                   // no hand yet: it sleeps on until the hand is there
    const amid = show === name ? apart : 0;                                                                              // how far you are among the grains
    if (poseL !== 'rest') { if (!stack) { r = [...r]; r[0] -= 0.20 * (1 - room); } l = mirror(r); }
    const back = stack ? s.fit : Math.max(1, 1.45 / now.aspect); if (size > 2) size = 1.06 + (size - 1.06) * (1 + (back - 1) * (stack ? -0.10 : 1.24));      // the further back the camera stands, the bigger it has to grow to reach it
    if (hand.grip) { if (locked) size *= 0.55; else if (!close) { mode = 1; open = 0; size = 0.55; crowd = 1; glare = 0; } if (i < I.fist) r = HAND.fist; }

    alone = now.active ? 0 : alone + dt;                                                                               // nobody has touched anything for so long: come to rest, then stop drawing

    /* ------------------------------------------------ the form follows, on springs */
    if (snap) { s.mode = mode; s.vel = 0; s.size = size; s.sizeV = 0; }
    else for (let n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n, q = 0; q < n; q++) {
      s.vel += ((mode - s.mode) * 54 - s.vel * 13.6) * h; s.mode = clamp(s.mode + s.vel * h, -0.2, 5.2);
      const w = show === 'apart' ? 9 : s.size > 2 ? 4.6 : 7; s.sizeV += ((size - s.size) * w * w - s.sizeV * 2 * 0.86 * w) * h; s.size += s.sizeV * h;
    }
    chase('open', open, 9); chase('pace', locked ? 0 : 1 - ease(alone, 80, 86), alone > 1 ? 2 : 6); chase('shell', show === 'one' ? glide(u, 0.56, 0.95) : 1, show === 'one' && u > 0.5 ? 12 : 4.5); chase('glare', glare, 9); chase('near', +close, 3); chase('held', +(end && show === name), 3); chase('show', +(show !== name), 1.8);
    chase('gain', show === 'seen' ? 0.12 : show === 'apart' ? mix(1, stack ? 2.8 : 1.9, amid) : show === 'one' ? mix(0.30, 1, glide(u, 0.36, 0.72)) : 1, show === 'one' ? 9 : 4); chase('skin', show === 'seen' ? 0 : 1, 2.6); chase('dark', show === 'seen' ? 1 : 0, 3); chase('box', show === 'seen' ? 1 : 0, 3.4); chase('side', close || poseL !== 'rest' ? 1 : 0, 2.4);
    if (locked && !wasLocked && !snap) s.flash = 1; s.flash *= snap ? 0 : Math.exp(-dt * 3.2);

    /* ------------------------------------------------ camera */
    if (stack) {                                             // upright screens: ball and hand together fill the room between the top bar and the words, however tall those are
      const [tall, wideAt, middle, from] = close ? [1.95, 1.65, -0.55, 4.1] : end && show === name ? [2.95, 2.60, -0.07, 5.9] : show === 'quiet' ? [2.95, 2.85, -0.02, 7.4] : [3.75, 3.00, -0.39, 7.7], bar = 58 / now.H, air = Math.max(0.12, (rooms ? rooms[i] : 0.56) - bar - 0.014);
      const unit = Math.min(air / tall, 0.86 * now.aspect / wideAt); chase('fit', 1 / (0.6306 * unit) / from, 3.2); chase('lift', 0.5 - bar - air / 2 - (middle - CAMERA[show](0.6)[4]) * unit, 3.2);
      const own = CAMERA[show](u); ['away', 'ax', 'ay', 'az'].forEach((k, n) => chase(k, own[n + 2], 3.2));      // framing goes with the words, only the angle goes with the scroll: whoever stops anywhere sees a whole picture
    }
    const p = still ? CAMERA[end ? 'go' : close ? 'seen' : name === 'one' ? 'one' : name === 'quiet' ? 'quiet' : 'title'](close ? 0.5 : 0.95) : shot(i, here), sway = still ? 0 : 1;
    if (s.show > 0.001) { chase('tip', show === 'one' ? 30 : 8, 2); p[1] = mix(p[1], s.tip, s.show); p[2] = mix(p[2], 7.4, s.show); p[4] = mix(p[4], -0.50, s.show); } if (stack && !still) { p[2] = s.away; p[3] = s.ax; p[4] = s.ay; p[5] = s.az; }
    if (way < 1) { way = Math.min(1, way + dt / 1.3); const k = glide(way, 0, 1); for (let n = 0; n < 6; n++) p[n] = from[n] + (p[n] - from[n]) * k; } seen = p; seenT = t;                               // a jump over several chapters goes straight there
    const az = (p[0] + 2.4 * Math.sin(clock * 0.16) * sway) * D, el = (p[1] + 0.8 * Math.sin(clock * 0.11 + 1) * sway) * D, dist = p[2] * (stack ? s.fit : back);
    aim.set(p[3], p[4], p[5]).applyAxisAngle(Y, az); eye.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(aim);
    if (name === 'one' && !still) eye.y = mix(eye.y, 0, (1 - glide(u, 0.28, 0.60)) * glide(u, 0, 0.26));                // exactly level with the disc
    camera.position.copy(eye); camera.up.copy(Y); camera.lookAt(aim);
    if (centred) view(0, 0); else if (stack) view(0, s.lift); else view(-0.140 - 0.030 * s.side, 0);
    renderer.getDrawingBufferSize(res.value); if (stack) calm.value.set(-0.45, 0, 0.10, 1); else calm.value.set(-0.30, 0.10, 0.10, 0); if (centred) calm.value.z = 1;

    /* ------------------------------------------------ the hand is where your cursor is, a little */
    chase('x', hand.x, 6); chase('y', hand.y, 6);
    const reach = i === I.title ? 2.2 : end && show === name ? 0 : 1, place = (h, q, k) => { const a = az * 0.92; v.set(q[0] + s.x * 0.16 * k, q[1] + s.y * 0.10 * k, q[2]).applyAxisAngle(Y, a); h.go([v.x, v.y, v.z], [q[3] + a, q[4], q[5] - s.x * 0.05 * k], q[6]); };
    right.U.uWrong.value.set(3, wrong); right.grip(hand.grip, clock); right.pose(poseR, clock); left.pose(poseL, clock); place(right, r, reach); place(left, l, 0.6);
    if (ready && !begun && dt > 0) { begun = true; if (name === 'title' && !still) { right.drop(-2.4); opening = clock + 0.4; } }                                       // the first thing you see: a hand coming up, and the light answering
    right.step(dt, still ? 0 : clock, snap); left.step(dt, still ? 0 : clock + 7, snap);
    hands.forEach((h, n) => {
      const low = stack || h === left, k = ease(h.at.y, low ? -3.5 : -3.9, low ? -2.8 : -3.3) * (h === left ? 1 - ease(Math.hypot(h.at.x, h.at.z), 2.5, 3.2) : 1);
      h.solid.visible = h.group.visible = k > 0.002; h.U.uLight.value = k; h.U.uSkin.value = s.skin * k; TIPS.forEach((j, q) => U.uTip.value[n * 5 + q].copy(k > 0.5 ? h.P[j] : NOWHERE));
    });

    /* ------------------------------------------------ particles */
    if (!snap) { s.idle += dt * 0.08 * (locked ? 0.35 : 1); if (!hand.held) s.yaw += s.yawV * dt; s.yawV *= Math.exp(-dt * (hand.held ? 9 : 1)); }
    const flow = still ? (U.uFlow.value = 33) : (U.uFlow.value += dt * s.pace); U.uSpin.value = flow * 0.60; U.uBeat.value = flow * 2.8; U.uOrbit.value = flow * 0.16;
    U.uReach.value = i < I.fist ? (still ? +(name === 'title') : ease(right.at.y, -2.9, -2.2)) * (1 - clamp(s.mode * 2)) : 0;      // awake, the light comes to the fingers; when the hand has gone it is a ball again, asleep
    U.uMode.value = s.mode; U.uVel.value = wave || s.vel; U.uWave.value = +(name === 'reset'); U.uOpen.value = s.open; U.uScale.value = s.size; U.uShell.value = s.shell; U.uRing.value = stack ? 1.16 : 1.30; U.uSide.value = az; U.uGain.value = s.gain; U.uFlash.value = s.flash * 0.5; U.uStir.value = Math.min(0.05, Math.abs(s.sizeV) * 0.012);
    core.crowd(crowd); film.U.uGlare.value = s.glare; film.U.uHaze.value = 1 + 2.2 * s.glare;
    const level = show === 'one' ? glide(u, 0.44, 0.8) * 0.4 : 1;                                                        // the blade of light stays level until you have seen it
    turn.makeRotationY(az).multiply(m4.makeRotationX(s.y * 0.55 * level)).multiply(m4.makeRotationY(s.x * 0.95 + s.yaw + s.idle - az * 0.5)); U.uTurn.value.setFromMatrix4(turn);
    chase('focus', close ? dist : mix(dist - 0.75 * Math.min(1.2, s.size), 4.4 * back, amid), 5); chase('lens', close ? 15 : show === 'one' ? mix(3, 7, glide(u, 0.36, 0.72)) : mix(7, 11, amid), 5);
    U.uPx.value = camera.projectionMatrix.elements[5] * res.value.y * 0.5; U.uFocus.value = s.focus; U.uLens.value = s.lens;

    /* ------------------------------------------------ light */
    const g = core.glow(), told = i > I.two ? 1 : i === I.two ? here : 0, quick = way < 1 ? 3.5 : 14; chase('early', i > I.two ? 0 : ease(t, at[I.fist] - 0.010, at[I.fist] + 0.026) * (1 - ease(told, 0.28, 0.80)), quick);      // early: how far we are back in the first version, before there was a sky
    const cloud = (n) => mix(1, i === I.two ? mix(0.10, 1, ease(told, 0.34 + n * 0.11, 0.54 + n * 0.11)) : 0.10, i === I.two ? 1 : s.early); if (i === I.two) s.early = Math.min(s.early, 1 - ease(told, 0.34, 0.9));
    sky.U.uClouds.value.set(cloud(0), cloud(2), cloud(1), cloud(3)).multiplyScalar(mix(1, 0.34, s.dark)); sky.U.uStars.value = mix(1, 0.30, s.early) * mix(1, 0.4, s.dark);
    chase('arcs', i < I.two ? 1 - s.early : i === I.two ? ease(told, 0.03, 0.15) : 1, quick); sky.U.uFar.value = dist; sky.U.uArcs.value = s.arcs * (1 - s.near); sky.U.uGrid.value = mix(1, 0.45, s.early) * mix(1, 0.25, s.near); sky.bend(i === I.two ? ease(told, 0.34, 0.86) : 1, camera);
    sky.U.uPool.value.copy(g).multiplyScalar(0.85 * s.gain * (1 - 0.8 * amid) * mix(1, 0.35, s.near) * (1 + s.glare) / (0.6 + 0.4 * s.size));
    for (const h of hands) { h.U.uOrb.value.set(0, 1.2 * s.near, 0); h.U.uGlow.value.copy(g).multiplyScalar(mix(2.6, 1.8, s.near) * mix(1, 0.62, s.held) * (1 + 0.8 * s.glare)); h.U.uBall.value = R * Math.min(1.2, s.size) * mix(0.37, 0.72, clamp(s.mode)); }
    sky.tick(still ? 0 : dt);

    /* ------------------------------------------------ four corners, around the hand and nothing else */
    frame.mesh.visible = s.box > 0.004;
    if (frame.mesh.visible) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let n = 0; n < 21; n++) { v.copy(right.P[n]).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const pad = 0.11, far = 1 - s.box, w = (x1 - x0) / 2 + pad / now.aspect * 1.2, h = (y1 - y0) / 2 + pad; frame.set((x0 + x1) / 2, (y0 + y1) / 2, w * (1 + far * 1.4), h * (1 + far * 1.2), s.box);
    }

    if (ready) film.shoot(camera);
    if (!snap && (way < 1 || Math.abs(s.vel) > 0.02 || Math.abs(s.sizeV) > 0.02 || Math.abs(s.yawV) > 0.05 || Math.abs(hand.x - s.x) > 0.004 || Math.abs(hand.y - s.y) > 0.004 || right.speed > 0.05 || left.speed > 0.05)) S.touch();      // 60 frames a second while something answers you
    return { back: false, quiet: still || alone > 88 };
  }, { follow: 4.2, warmUp(on) { if (on) for (const h of hands) h.solid.visible = h.group.visible = true; frame.mesh.visible = on; } });

  /* The crowd lives in its own picture, so it has to be made ready separately. Every kind of thing is then drawn once, unseen, one after
     the other, and each time we wait for the graphics card without holding up the page: on a machine that has never seen these shaders
     that takes a moment, and it should not be felt. */
  const warm = ctl.warm; ctl.warm = async () => {
    const gl = renderer.getContext(), late = performance.now() + 6000, learn = () => { for (const p of renderer.info.programs) if (p.isReady()) { p.getUniforms(); p.getAttributes(); } };
    const drawn = async () => { if (document.hidden) return; const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); do await new Promise((go) => setTimeout(go, 3)); while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < late); gl.deleteSync(f); };
    const crowd = film.warm(camera).then(() => { learn(); const was = renderer.getRenderTarget(); right.solid.visible = true; film.shoot(camera); renderer.setRenderTarget(was); return drawn(); });
    await Promise.all([warm(), crowd, painted]); learn();
    const kinds = new Map(); left.group.visible = false; right.group.visible = true; scene.traverse((o) => { if (o.isMesh || o.isPoints) { if (!left.group.children.includes(o)) kinds.set(o.renderOrder, [...(kinds.get(o.renderOrder) || []), o]); } });
    const show = (list, on) => list.forEach((o) => { o.visible = on; }), all = [...kinds.values()]; all.forEach((list) => show(list, false));
    for (const list of all) { show(list, true); S.render({ back: false }); await drawn(); show(list, false); } all.forEach((list) => show(list, true)); frame.mesh.visible = false;
    ready = true;
  };
  /* the visitor's hand: position −1…1 around the ball; pressing makes a fist; dragging sideways turns */
  ctl.room = (list) => { rooms = list; S.touch(); };         // where the words of each chapter begin, 0…1 from the top
  ctl.point = (x, y) => { hand.x = clamp(x, -1.2, 1.2); hand.y = clamp(y, -1, 1); S.touch(); };
  ctl.grip = (on) => { if (hand.grip !== +on) { hand.grip = +on; S.touch(); } };
  ctl.drag = (dx, dt = 0.016) => { hand.held = true; s.yaw += dx; s.yawV = mix(s.yawV, clamp(dx / Math.max(dt, 0.004), -7, 7), 0.4); S.touch(); };
  ctl.drop = () => { hand.held = false; };
  ctl.play = (name) => { name = FORM[name] ? name : ''; if (name !== play) { play = name; S.touch(); } };                  // the table of gestures: show me this one
  /* far ahead of the picture (a click on a hand sign, the End key, a hard flick): the camera goes there directly, not through everything in between */
  const set = ctl.set; ctl.set = (t, e) => { if (begun && !still && Math.abs(t - seenT) > 0.13) { from = seen.slice(); way = 0; ctl.frame(t, e); } else set(t, e); };
  return ctl;
}

/* four L-shaped corners, drawn straight on the screen around a box */
function corners(res) {
  const U = { uBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uK: { value: 0 }, uRes: res }, p = [], c = [], idx = [];
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const arm of [0, 1]) { const o = p.length / 3; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(a, b, arm); c.push(x, y); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aCorner', new THREE.Float32BufferAttribute(c, 2)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: /* glsl */`attribute vec2 aCorner; uniform vec4 uBox; uniform vec2 uRes; void main(){ float w=max(2.,uRes.y*.0022),l=uRes.y*.034; vec2 s=position.z<.5?vec2(l,w):vec2(w,l); vec2 q=position.xy*s;
      gl_Position=vec4(uBox.xy+aCorner*uBox.zw-aCorner*q/uRes*2.,0.,1.); }`,
    fragmentShader: 'uniform float uK; void main(){ gl_FragColor=vec4(vec3(.10,.95,1.02)*uK*uK*1.1,1.); }' }));
  mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.visible = false;
  return { mesh, set(x, y, w, h, k) { U.uBox.value.set(x, y, w, h); U.uK.value = k; } };
}
