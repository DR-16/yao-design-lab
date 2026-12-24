/* Lessons in Chemistry · 78 degrees, in one take.

   Two rooms share one set of coordinates: the laboratory (lab.js) and the television kitchen
   (kitchen.js). One thing stands still in both of them, the thermometer on the axis x = z = 0.
   Scrolling is the heat. The mercury climbs to 78, the camera goes with it until the glass rod
   fills the picture, and behind that glass one room is changed for the other. At the end the
   kitchen turns out to be a picture on a television (tv.js) that stands on the bench where it began.
   The set changes channels: first the game itself (play.js), where its first choice can be made, then its title page.

   t = 0 … 1 runs through the acts below, e = how many screen heights the page has moved on after that
   (gone() says it at the moment of drawing, without the camera's inertia). */

import { createStage, THREE, PI, clamp, mix, ease, glide, FG, BG } from '../lab/kit.js';
import { buildLab } from './lab.js';
import { roomCamera, ROD } from './glass.js';
import { FLASK, LAMP, AIM, TOP, MAIL, FIVE, TUBE, BUTTON, PLAY, DOOR } from './plan.js';

/* the acts and how long each of them is, in hundredths of a screen height of scrolling */
const ACTS = [['title', 42], ['toFlask', 62], ['what', 84], ['toBook', 48], ['why', 84], ['storm', 92], ['choice', 84], ['toGlass', 100], ['glass', 52], ['toNote', 46], ['same', 76], ['toPan', 54], ['egg', 96], ['toMail', 56], ['mail', 92], ['toFive', 56], ['ask', 92], ['five', 88], ['wide', 74], ['tube', 84], ['play', 86], ['away', 70], ['end', 60]];

export function createLab(canvas, { phone = false, still = false, assets = '', acts = ACTS, onHud = null, gone = null } = {}) {
  const S = createStage(canvas, { phone, still, assets, fov: 35, near: 0.05, far: 90, exposure: 1.06, bloom: 0.27, clear: 0x020403, mirrorClear: 0x010302, blacks: [0.0010, 0.0030, 0.0018] });
  const { scene, camera, light, spot, environment, view, U } = S;

  /* ------------------------------------------------ the acts, as pieces of 0 … 1 */
  const total = acts.reduce((s, a) => s + a[1], 0), A = {}; { let x = 0; for (const [k, n] of acts) { A[k] = [x / total, (x += n) / total]; } }
  const within = (t, k) => clamp((t - A[k][0]) / (A[k][1] - A[k][0])), part = (k, f) => mix(A[k][0], A[k][1], f);

  /* ------------------------------------------------ what metal and enamel reflect, room by room */
  environment((panel) => {
    panel(0xffb050, 14, 2.0, 1.6, 4.2, 6.0, -2.2); panel(0xbfe8d2, 3.2, 0.9, 7, -7, 3.5, 6.5); panel(0xffd9a0, 2.4, 0.7, 7, 8, 3.5, 5); panel(0x9fe08a, 1.4, 3, 3, -1, -2, -5); panel(0x5fb79a, 1.2, 4, 6, -9, 4, -4); panel(0xffc27a, 0.6, 10, 1.2, 4, 2, -9); panel(0x9ab8a8, 0.35, 12, 5, 0, 5, 9); panel(0x6a7a70, 0.3, 9, 9, 0, 11, 0.01);
  }, 0x030504);
  const envA = scene.environment; let envB = envA;
  const kitchenAir = (panel) => {
    panel(0xfff0d2, 13, 2.2, 2.2, -6, 8, 6); panel(0xffe2b4, 9, 1.6, 1.6, 5, 9, 4); panel(0xffb765, 8, 2.4, 1.2, 6, 7, -6); panel(0xdfe9c8, 1.1, 8, 5, -4, 3, -9); panel(0xb9d2b0, 0.55, 14, 6, 0, 3, 9); panel(0x8fb39c, 0.5, 6, 8, 9, 2, 0); panel(0x31523f, 0.6, 12, 12, 0, -6, 0.01); panel(0xfff4dc, 2.0, 0.8, 7, -9, 3, 3);
  };

  /* ------------------------------------------------ rooms */
  const roomA = roomCamera(S, 512), roomB = roomCamera(S, 512), room2 = roomCamera(S, 256);
  const lab = buildLab(S, { room: roomA.texture, roomB: roomB.texture });
  let kit = null, tv = null;

  /* ------------------------------------------------ lights: always the same five, moved from room to room */
  const key = spot(0xffffff, 0, LAMP, AIM, 0.86, { shadow: true, near: 0.8, far: 40, penumbra: 0.55, radius: 3 });
  const rim = spot(0xffffff, 0, [-7, 7.5, -4.5], [0, 2, 0], 0.7, { penumbra: 1 });
  const glow = new THREE.PointLight(0xffffff, 0, 9, 2); light(glow);
  const wash = light(new THREE.DirectionalLight(0xffffff, 0)), hemi = light(new THREE.HemisphereLight(0xffffff, 0x000000, 0));
  const aim = (l, color, k, at, to, angle, pen) => { l.color.set(color); l.intensity = k; l.position.set(...at); l.target.position.set(...to); if (angle) { l.angle = angle; l.penumbra = pen; } };
  let inKitchen = null;
  function enter(k) {                                            // which room are we in
    if (inKitchen === k) return; inKitchen = k; lab.rod.U.uCut.value = k ? 2.02 : -9; lab.group.visible = !k; if (kit) kit.group.visible = k; scene.environment = k ? envB : envA;
  }
  function lightLab(heat = 0, set = 0) {
    aim(key, 0xffb765, 150, LAMP, AIM, 0.86, 0.55); key.shadow.camera.far = 16; if (set) aim(rim, 0xffc890, 120 * set, [-0.6, 7.2, 7.4], [TVX, 2.4, 0], 0.40, 1); else aim(rim, 0x7fc8a8, 26, [-7, 7.5, -4.5], [0, 2, 0], 0.7, 1); glow.color.set(0x9be070); glow.intensity = 5 + 4 * heat; glow.distance = 9; glow.position.set(0, FLASK[1] - 0.2, 0); aim(wash, 0x9ec2ae, 0, [-4, 6, 8], [0, 0, 0]);
    hemi.color.set(0x9ec2ae); hemi.groundColor.set(0x0c120e); hemi.intensity = 0.10; U.warm.value.setRGB(1, 0.58, 0.22);
  }
  const COOL = new THREE.Color(0x9fd0b4), ST = [[0.2, 1.7, 0.1], MAIL, FIVE];                         // stations along the counter
  function lightKitchen(s, all, up = 1, door = 0) {                // s = 0 … 2 along the counter, all = 1: every lamp of the studio is on, up = how far the lights have come up, door = 1: turned to the refrigerator, whose door carries the words
    const i = Math.min(1, Math.floor(s)), f = s - i, x = mix(ST[i][0], ST[i + 1][0], f), cx = mix(x, 8.4, all), m = (a, b, c) => mix(mix(a, b, all), c, door);
    aim(key, 0xffe6bf, m(520, 1700, 1900) * up, [m(x - 5.5, 2, -4.5), m(11.5, 18, 13), m(7.5, 6.5, 11)], [m(cx, cx, 5.4), m(1.6, 0.4, 4.4), m(0, -2.2, -9)], m(0.42, 0.75, 0.50), m(0.7, 1, 1)); key.shadow.camera.far = 45;
    aim(rim, 0xffbf74, mix(210, 520, all) * up, [mix(x - 3, 24, all), mix(12, 13.5, all), -7.4], [mix(x, 12, all), 1.5, 0], mix(0.5, 0.95, all), 1);
    glow.color.set(0x4fa0d8); glow.intensity = 0.30; glow.distance = 9; glow.position.set(0.12, TOP + 0.16, 0.1); aim(wash, 0xffe9c6, m(0.16, 0.09, 0.20) * up, [mix(-6, 12, all), mix(9, 5, all), mix(12, 9, all)], [0, 0, 0]); wash.color.lerp(COOL, all);
    hemi.color.set(0xe6efd4); hemi.groundColor.set(0x3a4a34); hemi.intensity = mix(0.14, 0.07, all) * mix(0.35, 1, up); U.warm.value.setRGB(1, 0.80, 0.55);
  }

  /* ------------------------------------------------ camera
     A shot says what has to fit (a point and a size around it), from which side it is seen, and in
     which part of the window it belongs: side 1 right, -1 left (the words stand on the other side), 0 middle.
     …P: for an upright phone, …L: for a phone on its side. */
  const FOV = 35, TAN = Math.tan(FOV * PI / 360), TVX = -4.75, TVZ = -1.35, TVR = 0.085;                                                    // the last three: where the television stands and how far it is turned
  const SHOT = {
    title: { at: [1.55, 2.05, 0.8], size: [8.8, 8.4], yaw: 0.02, pitch: 0.17, side: 1, atP: [0.35, 2.7, 0], sizeP: [5.2, 7.6] },
    what: { at: [0.10, 2.55, 0], size: [3.9, 4.7], yaw: -0.12, pitch: 0.10, side: 1, sizeP: [3.6, 4.6] },
    why: { at: [2.95, 0.35, 2.2], size: [4.7, 3.7], yaw: -0.10, pitch: 0.66, side: 1, atP: [3.0, 0.3, 2.35], sizeP: [4.6, 3.6] },
    choice: { at: [0.42, 2.1, 0.8], size: [8.9, 6.7], yaw: 0.05, pitch: 0.17, side: 1, atP: [0.75, 2.2, 0.8], sizeP: [7.0, 7.0] },
    note: { at: [0, 5.73, 0], d: 1.54, dP: 1.95, yaw: -0.17, yawP: -0.20, pitch: 0, slide: [0.195, -0.155], slideP: [0.29, 0.06] },
    egg: { at: [0.28, 1.92, 0.12], size: [3.5, 3.0], yaw: 0.10, pitch: 0.50, side: -1, sizeP: [2.9, 3.0] },
    mail: { at: [6.45, 2.0, 0], size: [7.4, 4.3], yaw: 0.0, pitch: 0.30, side: -1, sizeP: [6.6, 4.4] },
    five: { at: [19.0, 4.35, -0.5], size: [7.3, 7.2], yaw: 0.0, pitch: 0.07, side: -1, sizeP: [7.2, 7.4] },
    wide: { at: [7.0, 1.6, -3], size: [40, 26], yaw: 0.60, pitch: 0.20, atP: [9.0, 2.0, -3], sizeP: [33, 33], yawP: 1.02, side: 0, full: true },
    play: { at: [TVX, 2.92, 0.7], size: [6.1, 5.72], yaw: -0.03, pitch: 0.035, side: 1, atP: [TVX + 0.05, 2.98, 0.7], sizeP: [3.95, 4.3], yawP: 0.03, atL: [TVX, 2.98, 0.7], sizeL: [4.9, 3.55] },
    end: { at: [-0.75, 2.85, 0], size: [13.4, 7.4], yaw: 0.03, pitch: 0.075, side: 0, low: true, atP: [-3.70, 4.15, 0], sizeP: [7.0, 7.4] },
  };
  /* → [x, y, z, distance, yaw, pitch, slide x, slide y] */
  function fit(q, asp) {
    const P = S.stacked, L = !P && win[1] < 480 && q.sizeL, at = (P && q.atP) || (L && q.atL) || q.at, yaw = P && q.yawP !== undefined ? q.yawP : q.yaw; if (q.d) { const s = (P && q.slideP) || q.slide; return [...at, P ? q.dP : q.d * Math.max(1, 1.45 / asp), yaw, q.pitch, s[0], s[1]]; }
    const [w, h] = (P && q.sizeP) || L || q.size, tight = (asp < 1.5 || win[0] < 760) && !P ? 0.49 : 0.54, fw = q.full ? 1 : P ? 0.94 : q.side ? tight : 0.94, low = P && asp > 0.52 && asp < 0.62, fh = q.full ? 1 : P ? (low ? 0.43 : 0.50) : q.low ? 0.66 : 0.82, cx = P || !q.side ? 0.5 : q.side > 0 ? 0.985 - fw / 2 : 0.015 + fw / 2, cy = q.full ? 0.5 : P ? (low ? 0.31 : 0.35) : q.low ? 0.43 : 0.53;                    // low: a short phone, whose words need more room
    const d = q.full ? Math.min(h / (2 * TAN), w / (2 * TAN * asp)) : Math.max(h / (fh * 2 * TAN), w / (fw * 2 * TAN * asp)); return [...at, d, yaw, q.pitch, 0.5 - cx, 0.5 - cy];
  }
  const between = (a, b, k, kd = k) => a.map((v, i) => (i === 3 ? Math.exp(mix(Math.log(v), Math.log(b[3]), kd)) : mix(v, b[i], k)));
  const leave = (k) => (k * k * k - 2 * k * k + k) * 0.22 + (3 - 2 * k) * k * k;                                                // starts with the speed the camera already has
  const at = new THREE.Vector3(), tmp = new THREE.Vector3();
  function put(c, [x, y, z, d, yaw, pitch]) { const q = Math.cos(pitch); c.position.set(x + Math.sin(yaw) * q * d, y + Math.sin(pitch) * d, z + Math.cos(yaw) * q * d); c.up.set(0, 1, 0); c.lookAt(at.set(x, y, z)); }
  function shoot(v) { put(camera, v); camera.near = clamp((v[3] - 0.07) * 0.5, 0.008, 0.4); view(v[6], v[7]); }
  const full = (asp) => ROD.R / Math.sin(Math.min(1.25, Math.atan(TAN * asp) * 1.12));                                        // so close that the glass rod is all there is
  const drop = (asp) => (asp > 1 ? -clamp(0.09 + 0.33 * (asp - 1.6), 0.05, asp > 2 ? 0.28 : 0.22) : 0);                       // and there the picture moves down a little, so that the 78 written on the glass stands clear of the names on top

  /* ------------------------------------------------ the kitchen as a television picture */
  const pic = new THREE.WebGLRenderTarget(8, 6, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), tvCam = new THREE.PerspectiveCamera(FOV, 4 / 3, 0.4, 90); tvCam.layers.enable(BG);
  /* how far the camera stands from the tube when it leaves the kitchen: as far as possible while the round corners are still outside the window */
  function leaving(asp) { const { a, b, n } = TUBE, wide = asp > a / b, X = wide ? a : b * asp, Y = wide ? a / asp : b, q = Math.pow(Math.pow(X / a, n) + Math.pow(Y / b, n), -1 / n) * 0.985; return (wide ? a * q / (TAN * asp) : b * q / TAN) - TUBE.bulge * 0.60; }      // the corners lie a little further back than the middle
  function televise(v, D, W, H) {
    const w = Math.min(phone ? 1360 : 1700, Math.round(Math.max(W, H * 4 / 3) * 1.1 * S.renderer.getPixelRatio())) & ~1, h = Math.round(w * 0.75); if (pic.width !== w) pic.setSize(w, h);
    put(tvCam, v); tvCam.fov = Math.atan(TUBE.b / D) * 360 / PI; tvCam.updateProjectionMatrix(); tvCam.updateMatrixWorld(); const r = S.renderer; r.shadowMap.needsUpdate = true; r.setRenderTarget(pic); r.setClearColor(0x020403, 1); r.clear(); r.render(scene, tvCam); r.setRenderTarget(null);
  }

  /* ------------------------------------------------ one frame */
  const win = [1440, 900], game = { page: 0, hot: 0, age: 9 }; let side = 0, pick = 0, hover = 0, hoverTo = 0, stamp = '', pictured = ''; const hud = { T: 20, t: 0, tip: [0, 0, 0], button: [0, 0, 0, 0, 0], boxes: [[0, 0, 0, 0], [0, 0, 0, 0]], card: [[0, 0, 0, 0], [0, 0, 0, 0]], asking: 0, open: 0, page: 0, door: [0, 0, 0] };
  const px = (x, y, z, W, H) => { tmp.set(x, y, z).project(camera); return [(tmp.x * 0.5 + 0.5) * W, (0.5 - tmp.y * 0.5) * H]; };
  const STILLS = [['toFlask', 'title'], ['toBook', 'what'], ['storm', 'why'], ['toGlass', 'choice'], ['toPan', 'same'], ['toMail', 'egg'], ['toFive', 'mail'], ['five', 'ask'], ['wide', 'five'], ['away', 'play'], [null, 'end']];

  function step(dt, now) {
    let { t } = now; const { W, H, aspect } = now; win[0] = W; win[1] = H;
    if (still) { const s = STILLS.find(([k]) => !k || t < part(k, 0.5)); t = s[1] === 'title' ? 0 : part(s[1], 0.92); }              // reduced motion: no travelling, only the places where the film rests
    if (!tv && t > A.glass[0]) t = A.glass[0];                       // the other room is still being built: wait behind the glass
    const w = (k) => within(t, k), heat0 = t >= A.glass[0] ? 78 : t < A.why[0] ? mix(20, 46, ease(t, part('title', 0.5), A.why[0])) : t < A.toGlass[0] ? mix(46, 66, (t - A.why[0]) / (A.toGlass[0] - A.why[0])) : mix(66, 78, ease(w('toGlass'), 0, 0.94));
    const T = heat0, heat = clamp((T - 20) / 58), g = glide, F = (k) => fit(SHOT[k], aspect), tube = t >= A.tube[0], K = t >= part('glass', 0.5) && !tube;
    hover += (hoverTo - hover) * Math.min(1, dt * 10); if (side) pick = Math.min(1, pick + dt / 1.9);

    /* where the camera is */
    let v, blur = 0, mirror = 1.1; const lod = 1.6;
    if (t < A.toBook[0]) { const k = g(w('toFlask'), 0, 1); v = between(F('title'), F('what'), k); v[4] += 0.10 * (w('what') - 0.5) * k; blur = mix(0.24, 0.55, k); }
    else if (t < A.storm[0]) { const k = g(w('toBook'), 0, 1), a = F('what'); a[4] += 0.05; v = between(a, F('why'), k); v[4] += 0.06 * w('why'); blur = mix(0.55, 0.8, k); }
    else if (t < A.toGlass[0]) { const k = g(w('storm'), 0, 0.62), a = F('why'); a[4] += 0.06; v = between(a, F('choice'), k); v[4] -= 0.05 * w('choice'); blur = mix(0.8, 0.42, k); if (S.stacked) v[7] -= 0.15 * ease(w('storm'), 0.12, 0.45) * (1 - ease(w('storm'), 0.68, 1)); }                  // on a phone nothing is written below during the storm: the picture takes the whole screen
    else if (t < A.toNote[0]) { const k = w('toGlass'), a = F('choice'), y = lab.rod.yOf(T) - 0.004; a[4] -= 0.05; v = between(a, [0, y, 0, full(aspect), 0, 0, 0, drop(aspect)], g(k, 0, 0.62), g(k, 0.02, 0.98)); v[1] = mix(v[1], y, ease(k, 0.3, 0.62)); blur = mix(0.42, 1, ease(k, 0.2, 0.7)); }
    else if (t < A.toMail[0]) { const n = w('toNote'), k = g(n, 0, 1), r = g(w('toPan'), 0, 1); v = between([0, lab.rod.yOf(78) - 0.004, 0, full(aspect), 0, 0, 0, drop(aspect)], F('note'), g(n, 0.25, 1), k); if (r > 0) v = between(v, F('egg'), r); v[4] += 0.07 * w('egg') + 0.02 * w('same'); blur = r > 0 ? mix(0, 0.62, ease(r, 0.2, 0.9)) : 0.9 * (1 - ease(k, 0.75, 1)); }
    else if (t < A.toFive[0]) { const a = F('egg'); a[4] += 0.07; v = between(a, F('mail'), g(w('toMail'), 0, 1)); v[4] += 0.05 * w('mail'); blur = 0.62; }
    else if (t < A.wide[0]) { const a = F('mail'); a[4] += 0.05; v = between(a, F('five'), g(w('toFive'), 0, 1)); v[4] -= 0.06 * clamp((t - A.ask[0]) / (A.five[1] - A.ask[0])); blur = 0.58; }
    const wideAt = (k) => { const a = F('five'); a[4] -= 0.06; const q = between(a, F('wide'), g(k, 0, 1.12)), z = 1 - g(k, 0, 0.98); q[6] = a[6] * z; q[7] = a[7] * z; return q; };
    if (t >= A.wide[0] && !tube) { v = wideAt(w('wide')); blur = 0.58 * (1 - ease(w('wide'), 0.2, 0.85)); }
    const pull = tube ? w('tube') : 0;

    /* the kitchen: directly, or as a picture on the tube */
    const late = S.stacked ? 0.20 : 0, back = tube ? w('away') : 0, title = still ? (tube ? 1 : 0) : ease(pull, 0.34 + late, 0.44 + late), look = tube && title < 1 ? aspect.toFixed(3) + W : '', showing = look !== '' && look !== pictured; if (!tube) pictured = '';
    if (K || showing) {
      const s = K ? (t < A.toMail[0] ? 0 : t < A.toFive[0] ? g(w('toMail'), 0, 1) : 1 + g(w('toFive'), 0, 1)) : 2, all = ease(w('wide'), 0.05, 0.75), door = 1 - ease(w('toPan'), 0.1, 0.9), up = t < A.toNote[0] ? ease(w('glass'), 0.5, 1) : 1;
      enter(true); lightKitchen(Math.min(s, 1.9999), all, up, door); kit.letters.material.color.setScalar(mix(1, 0.62, all)); if (tv) tv.group.visible = false;
      kit.cook.value = mix(0.05, 1, ease(t, part('toPan', 0.6), part('egg', 0.80))); kit.air.uniforms.uOn.value = ease(t, part('glass', 0.72), part('toNote', 0.30)); kit.steam.uniforms.uK.value = 0.7 * ease(t, A.toPan[0], A.egg[0]); kit.letters.U.uP.value = still ? (t >= A.mail[0] ? 1 : 0) : clamp((t - part('toMail', 0.35)) / (part('mail', 0.72) - part('toMail', 0.35)));
      kit.studio.visible = !K || t > A.wide[0]; { const q = S.stacked && K && t < A.wide[0]; kit.sign.scale.setScalar(q ? 0.5 : 1); kit.sign.position.set(q ? 2.92 : K && t < A.wide[0] ? 4.7 : S.stacked ? 7.4 : 6.0, q ? 7.62 : 8.75, -8.2); } kit.five.set(still ? +(t >= A.ask[0]) : ease(t, part('toFive', 0.6), part('ask', 0.45)), still ? +(t >= A.ask[0]) : ease(t, part('ask', 0.92), part('five', 0.42)), t < part('five', 0.15) ? side : 0, still ? 1 : pick, side);
      lab.rod.U.uLvl.value = lab.rod.yOf(78);
    }
    /* the rod is all there is to see while the rooms change: the light of the first walks out of it on the left, the light of the second comes in from the right */
    { const R = lab.rod.U, q = w('glass'), room_ = (k) => { R.uRoom.value = k; R.uOpal.value = mix(mix(2.2, 1.8, ease(w('toGlass'), 0.5, 0.95)), mix(mix(1.35, 0.80, ease(w('toNote'), 0.1, 0.8)), 1.7, ease(w('toPan'), 0.2, 0.9)), k); }; room_(tube && !showing ? 0 : K || showing ? (t < A.toNote[0] ? ease(q, 0.14, 0.86) : 1) : t < A.glass[0] ? 0 : ease(q, 0.14, 0.86)); R.uDim.value = t < A.glass[0] || t >= A.toNote[0] ? 1 : 1 - 0.18 * ease(q, 0.08, 0.46) * (1 - ease(q, 0.54, 1)); }
    if (showing) { const D = leaving(aspect); televise(wideAt(1), D, W, H); tv.U.uD.value = D; pictured = look; }
    if (!K) {
      if (tube) { lab.rod.U.uRoom.value = 0; lab.rod.U.uOpal.value = 2.2; }
      enter(false); lightLab(heat, tube ? 1 : 0); const f = lab.flask.uniforms, gas = lab.flame.uniforms, R = lab.rod.U;
      f.uHeat.value = ease(T, 30, 78); f.uFog.value = ease(T, 42, 78); f.uFlame.value = ease(T, 20, 45); f.uGlow.value = mix(1.12, 1.35, heat); gas.uGas.value = mix(0.22, 1, ease(T, 21, 50)); gas.uAir.value = ease(T, 26, 50); lab.caustic.uniforms.uHeat.value = heat; lab.steam.uniforms.uK.value = 0.62 * ease(T, 57, 77) * (t < A.toGlass[0] || tube ? 1 : 1 - ease(w('toGlass'), 0.35, 0.7));
      R.uLvl.value = lab.rod.yOf(T); R.uMarkS.value = clamp(1 - 2.1 * (aspect - 1.95), 0.5, 1) * (H < 560 && aspect > 1 ? 0.85 : 1);                   // in a very wide, low window the number has to be smaller to be seen whole
      const p = tube ? 0 : still ? +(t >= A.choice[0]) : clamp((t - part('storm', 0.12)) / (part('choice', 0.18) - part('storm', 0.12))); lab.storm.U.uP.value = p; lab.storm.mesh.visible = p > 0; lab.storm.U.uLampC.value.setRGB(150, 88, 34); lab.signed.visible = tube; if (tube) { lab.pencil.position.set(2.75, -0.16 + 0.205, 0.55); lab.pencil.rotation.y = 1.05; } else { lab.pencil.position.set(1.42, 0.205, 1.225); lab.pencil.rotation.y = 0.045; }
      if (tv) tv.group.visible = tube;
      if (tube) {
        const D = leaving(aspect), a = [TVX + Math.sin(TVR) * TUBE.z, TUBE.y, TVZ + Math.cos(TVR) * TUBE.z, D, TVR, 0, 0, 0], b = F('play'); b[4] += 0.05 * (w('play') - 0.5);
        if (back > 0) v = between(b, F('end'), g(back, 0, 1)); else { v = between(a, b, g(pull, 0.06, 1), leave(pull)); v[4] = mix(TVR, b[4], g(pull, 0.2, 1)); }
        v[7] += gone ? gone() : now.e; blur = mix(0.24, 0.52, ease(pull, 0.3, 1) * (1 - ease(back, 0.2, 0.9)));
        /* the channels: the kitchen in phosphor green, snow, the game, snow, its title page */
        const X = tv.U, from = part('tube', 0.52 + late), flicker = (x, a0, a1, b0, b1) => ease(x, a0, a1) * (1 - ease(x, b0, b1)); game.age += dt;
        X.uTube.value = still ? 1 : ease(pull, 0.02, 0.30); X.uTitle.value = title; X.uGlass.value = still ? 1 : ease(pull, 0.05, 0.45); X.uPlay.value = still ? +(t < A.away[0]) : 1 - ease(back, 0.30, 0.38);
        X.uSnow.value = still ? 0 : flicker(pull, 0.28 + late, 0.38 + late, 0.42 + late, 0.54 + late) + flicker(back, 0.16, 0.30, 0.38, 0.52) + 0.8 * Math.max(0, 1 - game.age / 0.35);
        X.uTold.value = still ? 1 : Math.min(clamp((t - from) / (part('play', 0.08) - from)), game.age / 1.3); X.uHover.value = hover; mirror = 1.1 * ease(pull, 0.02, 0.25);
      }
      f.uLod.value = clamp(Math.log2(Math.max(0.5, v[3] / 4)), 0, 3);
    } else mirror = 0;
    lab.rod.mesh.visible = still || !tube || pull > 0.02; lab.rod.U.uSoft.value = 0.05 * ease(v[3], 3, 0.8);
    shoot(v);

    /* what the page wants to know: temperature, where the mercury stands, where START GAME is */
    if (onHud) {
      camera.updateMatrixWorld(); hud.T = T; hud.t = t; const q = px(0, lab.rod.yOf(T), 0, W, H); hud.tip[0] = q[0]; hud.tip[1] = q[1]; hud.tip[2] = 0.124 / (2 * v[3] * TAN) * H; hud.button[4] = tube ? (still ? +(t >= A.away[0]) : ease(back, 0.66, 0.9)) : 0; hud.open = tube && tv && (still ? t < A.away[0] : pull > 0.97 && back < 0.12) ? 1 : 0; hud.page = game.page;
      if (t > A.toNote[0] && t < A.toPan[1]) { const a = px(DOOR.x0, DOOR.y, DOOR.z, W, H), b = px(DOOR.x1, DOOR.y, DOOR.z, W, H); hud.door[0] = a[0]; hud.door[1] = b[0]; hud.door[2] = a[1]; }
      hud.asking = K && t > part('toFive', 0.9) && t < part('five', 0.1) ? 1 : 0;      // the two boxes to tick on the card
      if (hud.asking) hud.card.forEach((o, i) => { const X = FIVE[0] + 0.17 + (i ? 0.43 : -0.43), Y = FIVE[1] + 3.22 - 0.30, a = px(X - 0.40, Y + 0.26, FIVE[2], W, H), b = px(X + 0.40, Y - 0.26, FIVE[2], W, H); o[0] = a[0]; o[1] = a[1]; o[2] = b[0] - a[0]; o[3] = b[1] - a[1]; });
      if (tube && tv) {                                              // from the 1024 × 768 of the tube to the window
        const c = Math.cos(TVR), q = Math.sin(TVR), p3 = (x, y) => { const X = (x / 1024 - 0.5) * 2 * TUBE.a, Y = (0.5 - y / 768) * 2 * TUBE.b, Z = TUBE.z + TUBE.bulge * (0.38 - (X * X + Y * Y) / (TUBE.a * TUBE.a + TUBE.b * TUBE.b)); return px(TVX + X * c + Z * q, TUBE.y + Y, TVZ - X * q + Z * c, W, H); };
        const lay = (o, x, y, wide, high) => { const a = p3(x, y), b = p3(x + wide, y + high); o[0] = a[0]; o[1] = a[1]; o[2] = b[0] - a[0]; o[3] = b[1] - a[1]; }; lay(hud.button, BUTTON.x - BUTTON.w / 2, BUTTON.y - BUTTON.h / 2, BUTTON.w, BUTTON.h); PLAY.y.forEach((y, i) => lay(hud.boxes[i], PLAY.x, y, PLAY.w, PLAY.h)); }
      onHud(hud);
    }

    /* shadows only have to be drawn again when something that throws one has moved */
    const st = K ? `k${(t < A.toMail[1] || t > A.ask[0] ? 0 : t).toFixed(5)}${key.position.x.toFixed(3)}${key.angle.toFixed(3)}` : `l${tube ? 1 : lab.storm.U.uP.value.toFixed(5)}`, shadow = st !== stamp || showing; stamp = showing ? '' : st;
    return { back: true, blur, mirror, lod, shadow, quiet: K && t > part('mail', 0.75) && t < A.toFive[0], every: 2 };
  }
  const ctl = S.run(step, { follow: 4.2, whole: true }), goTo = ctl.set; let beyond = false; ctl.set = (t, e = 0) => { beyond = t > A.glass[0]; goTo(t, e); };
  /* the typefaces painted on things: handwriting, print, and the two of the game. Redrawn once, when they have arrived. */
  const FACES = ['400 60px "Cedarville Cursive"', '500 60px Jost', '40px VT323', '40px "Press Start 2P"'], faces = document.fonts ? Promise.all(FACES.map((f) => document.fonts.load(f, 'A7°'))).catch(() => {}) : Promise.resolve();

  /* what stands behind the camera and only shows in glass: a tall window with its blind half down, a strip of lamp light */
  function softboxes(kitchen) {
    const [c, g] = S.cv(256, 384); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 384); g.fillStyle = '#fff'; for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) g.fillRect(10 + i * 124, 10 + k * 124, 112, 112); g.fillStyle = 'rgba(0,0,0,.72)'; for (let y = 0; y < 200; y += 14) g.fillRect(0, y, 256, 8);
    const m = (col, k, map = null) => new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), map, side: THREE.DoubleSide, toneMapped: false }), out = [];
    const put2 = (w, h, x, y, z, mat, geo) => { const o = new THREE.Mesh(geo || new THREE.PlaneGeometry(w, h), mat); o.position.set(x, y, z); o.lookAt(...FLASK); o.layers.enableAll(); out.push(o); };
    if (kitchen) { const disc = new THREE.CircleGeometry(1, 40); disc.scale(1.9, 1.9, 1); put2(0, 0, -8, 11, 9, m(0xfff0d4, 9), disc); put2(0, 0, 7, 12, 8, m(0xffe3b0, 6), disc); put2(16, 7, 0, 3, 16, m(0x4a5a48, 0.35)); put2(3, 9, -13, 5, 6, m(0xf4ecd2, 0.8)); put2(24, 10, 3, 15, 4, m(0x8f9a80, 0.25)); return out; }
    put2(6.4, 9.0, -6.4, 5.8, 7.2, m(0xbfe6d4, 2.6, S.tex(c))); put2(0.8, 8, 8.5, 4.0, 4.6, m(0xffc98a, 2.2)); put2(14, 2.4, 0, 12, 3, m(0x9fc4b2, 0.30)); put2(3.4, 2.6, 3.1, 4.9, -3.6, m(0xff9d38, 7)); return out;
  }
  const pause = (ms = 0) => new Promise((ok) => setTimeout(ok, ms));
  function inRoom(k, all, run) { const now_ = inKitchen; inKitchen = null; enter(k); if (k) { lightKitchen(0, all); kit.air.uniforms.uOn.value = 1; } else lightLab(); run(); inKitchen = null; enter(!!now_); stamp = ''; }
  const warm = ctl.warm;
  ctl.warm = async () => {
    await warm(); lightLab(); await pause();
    await roomA.shoot(FLASK, { near: 0.2, far: 60, hide: [lab.flaskMesh, lab.inner, lab.rod.mesh, lab.gauze, lab.flameMesh, lab.storm.mesh, lab.steamMesh, ...lab.air], extra: softboxes(false), pause: S.drawn });
    ctl.ready = second(); if (beyond) await ctl.ready;               // somebody came back in the middle of the second room: show that one, not the first
  };
  async function second() {                                      // the second room is built once the first one is on screen
    /* between two pieces of work: wait for a quiet moment, unless somebody stands in front of the glass already and waits for this room */
    const slow = async () => { await S.drawn(); if (!beyond) await S.calm(); }; await slow(); const [{ buildKitchen }, { buildTV }, { drawPlay }] = await Promise.all([import('./kitchen.js'), import('./tv.js'), import('./play.js')]);
    const here = await Promise.race([faces.then(() => true), pause(2500)]), ink = async (list) => { for (const d of list) { d(); S.touch(); await slow(); } }; await ink([lab.drawBook, lab.rod.draw, lab.notes.draw]);
    { const was = scene.environment; environment(kitchenAir, 0x10170f); envB = scene.environment; scene.environment = was; } await slow();
    const k = await buildKitchen(S, { room2: room2.texture, pause: slow }); await slow(); const v = buildTV(S, { room: roomA.texture, pic: pic.texture, play: (c) => drawPlay(c, game.page, game.hot) }); v.group.position.set(TVX, 0, TVZ); v.group.rotation.y = TVR; v.group.visible = false; scene.add(v.group); S.onLayers(v.group, FG, 2);
    kit = k; kit.group.visible = false; kit.letters.U.uP.value = 1; kit.five.set(1, 1); const there = (run) => inRoom(true, 1, run);
    await S.prepare(k.group, { around: there }); await S.prepare(v.group, { around: (run) => run() }); await S.rehearse(k.group, { around: there, pause: slow }); await S.rehearse(v.group, { pause: slow });      // everything is drawn once before anybody needs it, thing by thing
    const lit = { before() { this.was = inKitchen; inKitchen = null; enter(true); lightKitchen(0, 1); kit.air.uniforms.uOn.value = 1; kit.letters.U.uP.value = 1; }, after() { inKitchen = null; enter(!!this.was); stamp = ''; } }, extra = softboxes(true);
    await roomB.shoot([0, 4.6, 0.6], { near: 0.3, far: 80, hide: [lab.rod.mesh, kit.five.group, kit.studio], extra, before: () => lit.before(), after: () => lit.after(), pause: slow });
    await room2.shoot([FIVE[0], 3.4, 0], { near: 0.4, far: 80, hide: [lab.rod.mesh, kit.five.group, kit.studio], extra, before: () => lit.before(), after: () => lit.after(), pause: slow });
    inRoom(true, 1, () => { lightKitchen(1.9999, 1); televise(fit(SHOT.wide, win[0] / win[1]), leaving(win[0] / win[1]), win[0], win[1]); }); await slow();      // and the television picture once, in its real size
    tv = v; S.touch(); if (!here) faces.then(() => ink([lab.drawBook, lab.rod.draw, lab.notes.draw, kit.drawText, tv.draw]));      // the typefaces came late: paint the words again
  }
  const said = () => { if (tv) tv.show(); };
  return Object.assign(ctl, { stage: S, acts: A, choose(s) { side = s; pick = 0; S.touch(); }, hover(on) { hoverTo = on ? 1 : 0; },
    /* the first choice on the television: which box is pointed at (0 none, 1, 2), and which page is up (0 the choice, 1 and 2 what follows it) */
    point(i) { if (game.hot !== i) { game.hot = i; said(); } }, turn(p) { if (game.page !== p) { game.page = p; game.hot = 0; game.age = 0; said(); } } });
}
