/* The AI Revolution · an exam paper under a desk lamp, at night, while it rains.

   Units: 1 = 10 cm. The desk top is y = 0. The paper is 21.6 cm wide; its top edge is z = 0 and it runs towards you
   (+z), as long as the words on it need. The window is behind the desk (−z), the lamp stands at the back right.

   One take, driven by the page's scroll. The page hands over a plan (all lengths in pixels of scrolling):
     open    you stand in front of the desk
     rise    up and over, until the camera looks straight down and the paper is exactly as wide as the page's text column
     read    the camera slides down the paper; one pixel of scrolling is one pixel of paper, so the words can be real HTML
     cut     the scissors go along the dashed line; the camera leans back, and the strip stands up as four little stages:
             2026, 2029, 2032, 2035. The camera follows the route from one to the next, then looks at all four together
     read    the rest of the paper
     back    up, back over the whole paper, down to the empty score box
     close   the pen writes 99 and why not 100; the camera draws back, and five endings stand up along the edge of the paper
   After the plan: somebody switches off the lamp, and you look up at the rain. */

import { createStage, THREE, PI, clamp, mix, ease, glide, FG, BG } from '../lab/kit.js';
import { installLight, makeKey, GEL, POOL, SHADE } from './light.js';
import { makeSheet, PW, YP } from './sheet.js';
import { makeThings } from './things.js';
import { makeDesk, makeWindow, makeSteam, makeContacts } from './room.js';
import { makeExtras } from './extras.js';
import { makeInk } from './ink.js';
import { makeCraft } from './papercraft.js';
import { makeStage } from './stage.js';
import { makeTabs } from './tabs.js';
import { makeHands } from './hands.js';
import { collect, paint } from './words.js';

const RAD = PI / 180, TAN = Math.tan(14 * RAD);
/* the four stages, as shares of the part called cut: when each wall rises, how long the camera walks to it, and where everything rests */
const RISES = [[0.125, 0.225], [0.275, 0.375], [0.415, 0.515], [0.550, 0.650]], WALKS = [[0.285, 0.365], [0.425, 0.505], [0.560, 0.640]], RESTS = [0.262, 0.395, 0.533, 0.735, 0.850];

const breathe = () => new Promise((ok) => setTimeout(ok));      // let the page draw and scroll between two pieces of work

export async function createDesk(canvas, { phone = false, still = false, assets = '', page = null } = {}) {
  installLight({ phone });
  const S = createStage(canvas, { phone, still, assets, fov: 28, near: 0.25, far: 60, exposure: 1.0, bloom: 0.24, glowFrom: 1.35, vignette: 0.55, blacks: [0.0016, 0.0016, 0.0034], clear: 0x05060a });
  const { scene, camera, light, spot, environment, view } = S;

  /* depth of field. The kit can blur what lies in the back layer; so while the camera is close to something, everything
     behind it is drawn there, and the desk and the paper in front are cut open along the fold to show that blurred picture.
     focus = [sharp up to this z, gone at this z, how much]. At first the opening is a hair wide and the picture behind it
     is not blurred at all, so nobody sees the change; then both grow. */
  const HERE = { value: new THREE.Vector3(0, -1, 0) }, soft = []; S.focus = { value: new THREE.Vector3(0, -1, 0) };
  const fading = []; let deep = false, haze = 0;
  S.fades = (mesh) => { fading.push(mesh); if (deep) mesh.layers.enable(BG); mesh.onBeforeRender = (_, __, cam) => { S.focus.value.copy(HERE.value); if (cam.layers.isEnabled(BG)) S.focus.value.z = 0; }; };
  const gate = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); gate.renderOrder = -900; gate.frustumCulled = false; scene.add(gate);
  gate.onBeforeRender = () => { for (const o of soft) if (o.away) o.away.forEach((m) => m.layers.disable(FG)); };      // by now they have cast their shadows; only their blurred picture is wanted
  scene.onBeforeRender = (_, __, cam) => { SHADE[2] = cam.layers.isEnabled(BG) && haze > 0.5 ? 1 : 0; };
  scene.onAfterRender = () => { for (const o of soft) if (o.away) o.away.forEach((m) => m.layers.enable(FG)); };
  const depth = (on) => { if (on !== deep) { deep = on; fading.forEach((m) => (on ? m.layers.enable(BG) : m.layers.disable(BG))); } };      // drawing desk and paper twice is only worth it while something is out of focus
  const behind = (z) => { for (const o of soft) { const far = o.position.z < z && !o.userData.near; if (far && !o.away) { o.away = []; o.traverse((m) => { if (m.isMesh) { m.layers.enable(BG); o.away.push(m); } }); } else if (!far && o.away) { o.away.forEach((m) => m.layers.disable(BG)); o.away = null; } } };

  environment((panel) => {
    panel(0xffc98a, 16, 1.6, 1.6, 5.2, 4.4, -4.2); panel(0x5f86c8, 1.0, 14, 5, 0, 3.2, -10); panel(0xffb46a, 0.35, 10, 6, 6, 8, 6); panel(0x46506a, 0.30, 16, 10, 0, 12, 0.01); panel(0x2a2430, 0.5, 16, 5, 0, 3, 10);
  }, 0x07080c);

  await breathe();
  /* ------------------------------------------------------------------ light */
  const LOW = new THREE.Vector3(0.46, 0.56, -0.70).normalize(), HIGH_SUN = new THREE.Vector3(0.44, 0.76, -0.54).normalize(), SUN = LOW.clone(), { key, fit } = makeKey(S, { phone });      // from straight above, a lamp a little higher: shorter shadows, that stay with their things
  const WARM = new THREE.Color(1, 0.76, 0.47), DAY = new THREE.Color(1, 0.86, 0.68), GLOW = new THREE.Color(0xffd9b0), CLEAR = new THREE.Color(0xf6efff); key.color.copy(WARM); key.intensity = 7.0;
  const sky = light(new THREE.HemisphereLight(0x7f97d8, 0x6a4a30, 0.36));
  spot(0x7fa2e6, 20, [-4.6, 4.2, -5.6], [-1, 0, 2.4], 0.9, { penumbra: 1 });
  const bounce = spot(0xffd9b0, 10, [-1, 5, 7], [0, 0, 0.5], 0.9, { penumbra: 1 });

  /* ------------------------------------------------------------------- room */
  const { edge, paper } = makeDesk(S), narrow = phone || canvas.clientWidth < canvas.clientHeight * 0.9, LAMP = narrow ? [3.31, 0, -2.92] : [3.45, 0, -2.0], HEAD = [-1.42, 1.90, 0.52], shade = [LAMP[0] + HEAD[0], HEAD[1], LAMP[2] + HEAD[2]];      // on a tall screen the lamp stands further back, or only a slice of its shade is in the picture
  const win = makeWindow(S, shade); edge.layers.set(BG);
  await breathe();
  const craft = makeCraft(S), T = makeThings(S), lay = (g, x, z, turn = 0, y = 0) => { g.position.set(x, y, z); g.rotation.y = turn; scene.add(g); soft.push(g); return g; }, put = (g, ...at) => lay(craft.fuse(g), ...at);
  const lamp = put(T.lamp(HEAD, [-3.6, 0, 2.9]), LAMP[0], LAMP[2]); lamp.userData.bulb.color.setRGB(9, 6.4, 3.4);
  const MUG = narrow ? [-2.75, -1.45] : [-3.38, -1.62]; const mug = put(T.mug(), MUG[0], MUG[1], 2.5); const steam = makeSteam(S, MUG); soft.push(steam.group);
  const note = put(T.sticky((x) => { const zh = document.body.classList.contains('lang-cn'); x.save(); x.translate(256, 236); x.rotate(-0.05); x.fillStyle = '#3a2a16'; x.textAlign = 'center'; x.font = '600 118px "Caveat","LXGW WenKai TC","Kaiti SC",cursive'; x.fillText(zh ? '不到' : 'under', 0, -10); x.fillText(zh ? '15 分钟' : '15 min', 0, 112); x.restore(); }, 0.72, 0.15), -1.27, 2.62, 0.07, YP + 0.004);
  const eraser = put(T.eraser(), -1.62, 1.55, 0.5); { const c = T.crumbs([[-1.42, 1.9, 0.3, 40], [-1.25, 2.4, 0.25, 14]]); scene.add(c); soft.push(c); }
  const pencil = put(T.pencil(), 1.62, 3.1, 1.35);
  const ruler = put(T.ruler(), -1.62, 4.05, 1.62), cutter = lay(T.scissors(), 2.0, 5.6, 2.0); cutter.userData.halves.forEach(craft.fuse);
  put(T.clip(), -1.16, 0.62, PI / 2 + 0.12);
  await breathe();
  /* the lower half of the desk: where these lie depends on how long the paper is */
  const marker = put(T.highlighter(), -1.62, 7, 1.18), calc = put(T.calculator(), -1.53, 8, 0.05), sharp = put(T.sharpener(), 1.66, 9, -0.5), curls = [[0.30, 0.10, 1.15, 0.12, 0], [0.12, 0.42, 0.85, 0.10, 2.1], [0.55, 0.34, 1.0, 0.085, 4]].map(([x, z, t, r, a]) => [put(T.shaving(t, r), x, z, a), x, z]), loose = [[1.52, 0, 0.5], [1.74, 0.22, 2.3], [1.44, 0.40, -0.7]].map(([x, z, a]) => { const c = put(T.clip(), x, z, a); c.position.y = 0.006; return [c, z, x]; });
  function arrange() {
    const heap = plan.heaps[0] ? (plan.heaps[0].y + plan.heaps[0].h / 2) / ppu : len - 2, low = strip.z + strip.h; marker.position.z = Math.min(low + 1.12, heap - 1.45); calc.position.z = heap + 0.05; sharp.position.z = len - 1.15; curls.forEach(([g, x, z]) => { g.position.set(1.50 + x * 0.6, 0, len - 0.95 + z); }); loose.forEach(([g, z]) => { g.position.z = low + 0.42 + z; });
    const under = plan.first / ppu; READY = ink.lie(1.30, under + 0.21, 2.86, 0); DONE = ink.lie(-0.38, under + (plan.phone ? 0.62 : 0.47), 1.69);
    ruler.position.z = Math.min(4.05, stage.hinge - 1.30); snipFrom.p.set(2.02, 0, strip.z - 0.66); snipTo.p.set(-2.62, 0, strip.z - 0.72);      // nothing lies across the fold: what is behind it goes out of focus, what is in front does not
    paper.value.set(len / 2, 0); eraser.position.set(-1.62, 0, 1.55); pencil.position.set(1.62, 0, 3.1); ruler.position.x = marker.position.x = -1.62; calc.position.x = -1.53; sharp.position.x = 1.66; loose.forEach(([g, , x]) => { g.position.x = x; }); note.position.set(plan.phone ? -1.66 : -1.27, YP + 0.004, 2.62); shades();
  }
  const shades = () => contacts.set([...extras.shade, [note.position.x, note.position.z, 0.35, 0.34, 0.07, 0.030, 0.30, 0.0098]]);

  await breathe();
  /* ------------------------------------------------------------- the paper */
  const sheet = makeSheet(S), pen = craft.fuse(T.pen()); scene.add(pen); soft.push(pen);
  const ink = makeInk(S, pen); soft.push(ink.group);
  const HERO = ink.lie(0.92, 2.02, 2.35); let READY = HERO, DONE = HERO;                 // where the pen lies when nobody is working: in the first picture; beside the empty score box; and when all is said, dropped on the paper under its last line
  const stage = makeStage(S, craft), tabs = makeTabs(S, craft), extras = makeExtras(S, craft), contacts = makeContacts(S), FOLD = 0.535;
  let plan = null, ppu = 400, len = 10, words = null, dirty = 0, way = null; const strip = { x: 0, z: 0, w: 1, h: 0.5 };
  const draw = (c, a, b) => paint(c, words, a, b);
  /* everything throws its shadow with the same plain material; left alone, three.js picks a variant by drawing order and compiles it in mid-scroll */
  const cast = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), castMany = cast.clone(), casts = () => scene.traverse((m) => { if (m.isMesh && !m.customDepthMaterial) m.customDepthMaterial = m.isInstancedMesh ? castMany : cast; });

  function layout(p) {
    plan = p; const s = sheet.layout({ w: p.sheet.w, h: p.sheet.h, pitch: p.L, first: p.first, margin: p.margin, hole: { ...p.hole, h: p.hole.h * FOLD, full: p.hole.h } }); ppu = s.ppu; len = s.len;
    strip.w = p.hole.w / 2 / ppu; strip.h = p.hole.h / 2 / ppu; strip.x = p.hole.x / ppu + strip.w - PW / 2; strip.z = p.hole.y / ppu + strip.h; stage.build(strip, p.hole, ppu); extras.build(p, ppu); note.userData.paint(); arrange(); way = stage.goals();
    words = collect(page.sheet); ink.build(p.marks, words.red, ppu, len); if (still) ink.all(); casts(); lane = null; dirty = 1; S.touch();
  }

  /* ---------------------------------------------------------- the scissors
     q = 0…1: they come from the right, go along the dashed line in four cuts, and leave on the left. While they close they
     stand still and the cut runs along the blades; while they open they move on. */
  const snipFrom = { p: new THREE.Vector3(), r: 2.0 }, snipTo = { p: new THREE.Vector3(), r: 3.50 }, SNIPS = 4;
  function snip(q) {
    const c = stage.cut, g = cutter; g.userData.near = q > 0 && q < 1; const u = clamp((q - 0.18) / 0.62), n = Math.min(SNIPS - 1, Math.floor(u * SNIPS)), f = u * SNIPS - n, open_ = f < 0.36 ? ease(f, 0, 0.36) : 1 - ease(f, 0.36, 1), step = (c.x0 - c.x1) / SNIPS, front = c.x0 - step * (n + (f < 0.36 ? 0 : ease(f, 0.36, 1)));
    const lead = 0.70 - step * open_, x = front + lead, y = -0.012; g.userData.open(q <= 0 || q >= 1 ? 0.045 : Math.atan(0.031 / lead)); g.userData.uUnder.value = q > 0.10 && q < 0.92 ? PW / 2 - 0.002 : 0;
    const a = q < 0.18 ? ease(q, 0, 0.18) : 1, b = ease(q, 0.80, 1);
    g.position.set(mix(mix(snipFrom.p.x, x, a), snipTo.p.x, b), mix(mix(0, y, ease(a, 0.6, 1)), 0, ease(b, 0, 0.4)) + 0.22 * Math.sin(PI * a) * (q < 0.18 ? 1 : 0) + 0.16 * Math.sin(PI * b), mix(mix(snipFrom.p.z, c.z, a), snipTo.p.z, b)); g.rotation.y = mix(mix(snipFrom.r, PI, a), snipTo.r, b);
    return clamp((c.x0 - front) / (c.x0 - c.x1));
  }

  /* ---------------------------------------------------------- what can be picked up, and when: while the desk lies still in front of you */
  let calm = false; const hands = still || phone || !page.stage ? null : makeHands(S, page.stage, [eraser, pencil, ruler, marker, calc, sharp, ...curls.map(([g]) => g), ...loose.map(([g]) => g)].map((g) => ({ g, base: g.position.y })).concat([{ g: note, base: YP + 0.004, lap: 0.16, moved: () => shades() }, { g: cutter, pos: snipFrom.p }]), { may: () => calm, edge: PW / 2 });

  await breathe();
  /* ----------------------------------------------------------------- camera
     a shot = [look at x, z, height angle, sideways angle, distance, lens, picture shift x, y, height of the point looked at] */
  const C = new THREE.Vector3(), up = new THREE.Vector3(), out = new Array(9), lerp = (a, b, k, o = out) => { for (let i = 0; i < 9; i++) o[i] = a[i] + (b[i] - a[i]) * k; return o; };
  const WIDE_ = {
    open: [-0.2, 0.2, 29, -10, 10.4, 32, -0.15, -0.055, 0], snip: [0, 0, 86, 0, 3.6, 28, 0, 0, 0], stage: [0, 0, 17, 0, 1.78, 33, 0, 0.018, 0.15], all: [0, 0, 19, 0, 2.80, 33, 0, -0.030, 0.13],
    score: [0.40, 0.33, 58, -7, 2.35, 30, 0, 0.0, 0], close: [0.12, 0.05, 26, -14, 3.45, 37, -0.205, -0.155, 0.05], up: [0.25, -2.0, 9.5, -7, 7.2, 32, -0.02, 0.035, 1.10] };
  /* the same shots for a tall screen: the words stand above, so the desk moves down */
  const TALL = {
    open: [-0.06, 0.34, 27, -8, 7.9, 41, 0, -0.125, 0], snip: [0, 0, 86, 0, 3.6, 28, 0, 0, 0], stage: [0, 0, 18, 0, 2.55, 42, 0, 0.01, 0.13], all: [0, 0, 24, 0, 6.5, 42, 0, 0.0, 0.10],
    score: [0.16, 0.66, 60, -6, 5.75, 40, 0, 0.085, 0], close: [0.06, 0.30, 28, -6, 7.6, 40, 0, -0.145, 0], up: [0.5, -2.6, 11, -8, 7.6, 46, 0, -0.16, 0.9] };
  const HIGH = [0, 0, 80, 0, 10, 28, 0, 0, 0], a1 = new Array(9), a2 = new Array(9), a3 = new Array(9), score = new Array(9);
  function aim(s) {
    const el = s[2] * RAD, az = s[3] * RAD, ce = Math.cos(el), se = Math.sin(el), d = s[4]; camera.fov = s[5]; C.set(s[0], YP + s[8], s[1]);
    camera.position.set(C.x + d * Math.sin(az) * ce, C.y + d * se, C.z + d * Math.cos(az) * ce); up.set(-Math.sin(az) * se, ce, -Math.cos(az) * se); camera.up.copy(up); camera.lookAt(C); view(s[6], s[7]);
  }

  /* the plan, turned into: how far each part has got, and where the sheet's top edge is on the screen */
  const w = { rise: 0, cut: 0, back: 0, end: 0, top: 0 };
  function where(t) {
    const p = plan, x = t * p.T; let a = p.open; w.rise = clamp((x - a) / p.rise); a += p.rise; const r1 = clamp(x - a, 0, p.read1); a += p.read1; w.cut = clamp((x - a) / p.cut); a += p.cut; const r2 = clamp(x - a, 0, p.read2); a += p.read2; w.back = clamp((x - a) / p.back); a += p.back; w.end = clamp((x - a) / p.close);
    if (still) { w.rise = w.rise > 0.35 ? 1 : 0; w.back = w.back > 0.4 ? 1 : 0; w.end = w.back; w.cut = w.cut <= 0 || w.cut >= 1 ? 0 : RESTS[Math.min(4, Math.floor(w.cut * 5))]; }      // reduced motion: no travel, one fixed picture for each part
    const dpr = Math.min(window.devicePixelRatio || 1, 3); w.top = Math.round((p.top0 - r1 - r2) * dpr) / dpr; return w;
  }

  /* ------------------------------------------------------------------ frame */
  const uInk = sheet.shared.uInk, say = { top: 0, html: 0, rise: 0, end: 0, cover: undefined, caps: null, ends: null, doors: null }, doors = [0, 1, 2, 3, 4].map(() => ({ x: 0, y: 0, w: 0, h: 0 })), v2 = new THREE.Vector3();
  let html = 0, walk = 0, away_ = false, lane = null, laneAt = -2, poly = '';
  let grownBy = 0; const open = [0, 0, 0, 0], caps = [0, 1, 2, 3, 4].map(() => ({ x: 0, y: 0, w: 200, a: 0 }));      // one line for every stage, and one for all of them together
  let said = true; const ends = [0, 1, 2, 3, 4].map(() => ({ x: 0, y: 0, h: 80, w: 90 }));
  const penView = { due: 0, gone: 0, rest: HERO, top: 0, bottom: 0, still }, stand = { open, doors: 0, front: -99, cut: 0 };
  const v = new THREE.Vector3();
  /* the outline of the pen as the reader sees it, cut out of the HTML so that the pen passes over the words */
  const RIB = [[0.006, 0.004], [0.05, 0.012], [0.128, 0.0295], [0.196, 0.0405], [0.222, 0.0485], [0.55, 0.0520], [1.24, 0.0530], [1.34, 0.0500], [1.386, 0.042], [1.392, 0.027], [1.458, 0.0265]];
  function cover() {
    const cx = plan.W / 2, cy = plan.H / 2, eye = camera.position, k = plan.H / 2 / TAN, L = [], R = [], at = (s) => { v.set(0, s, 0).applyQuaternion(pen.quaternion).add(pen.position); const d = eye.y - v.y; return [cx + (v.x - eye.x) * k / d - plan.sheet.left, cy + (v.z - eye.z) * k / d - w.top, k / d]; };
    const a = at(0), b = at(1.4); let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if (Math.min(a[0], b[0]) > plan.sheet.w) return '';
    for (const [s, r] of RIB) { const q = at(s), e = r * q[2] + 0.7; L.push(`${(q[0] + nx * e).toFixed(1)} ${(q[1] + ny * e).toFixed(1)}`); R.unshift(`${(q[0] - nx * e).toFixed(1)} ${(q[1] - ny * e).toFixed(1)}`); }
    return `path(evenodd,"M-60 -60H${plan.sheet.w + 60}V${plan.sheet.h + 60}H-60ZM${L.join('L')}L${R.join('L')}Z")`;
  }

  /* a line of words has to stay on the paper, also where the camera sees its edge running away to the side */
  const edgeAt = (x, y) => { v.set(x, YP, strip.z + strip.h).project(camera); const ax = v.x, ay = v.y; v.set(x, YP, strip.z + strip.h + 0.5).project(camera); const k = ((0.5 - y / plan.H) * 2 - ay) / (v.y - ay); return ((ax + (v.x - ax) * k) * 0.5 + 0.5) * plan.W; };
  const onPaper = (c) => { const h = c.w / 2 + 18, lo = Math.max(edgeAt(-PW / 2, c.y + 8), 0) + h, hi = Math.min(edgeAt(PW / 2, c.y + 8), plan.W) - h; c.x = lo < hi ? clamp(c.x, lo, hi) : (lo + hi) / 2; };

  const ctl = S.run((dt, now) => {
    if (!plan) layout(page.measure());
    if (dirty && sheet.paintNext(draw)) S.touch(); else dirty = 0;                      // one band of words per frame, so nothing stutters
    const { rise, cut, back, end, top } = where(now.t), H = plan.H, W = plan.W, cutting = cut > 0 && cut < 1;
    const read = [-(plan.sheet.left + plan.sheet.w / 2 - W / 2) / ppu, (H / 2 - top) / ppu, 90, 0, H / 2 / ppu / TAN, 28, 0, 0, 0];

    /* ---- where the camera is */
    const tall = now.aspect < 0.9, shot = tall ? TALL : WIDE_, slim = tall ? 1 : Math.max(1, 1.56 / now.aspect);      // slim: on a squarer window the camera steps back a little, so that nothing is cut off at the sides
    if (tall) { TALL.close[7] = -0.145 - 0.035 * clamp((760 - H) / 120); TALL.all[4] = 3.0 / now.aspect; TALL.close[4] = 7.6 * Math.pow(0.462 / now.aspect, 0.6); }              // a short phone: a little lower, the words need the room; a tablet: closer
    let s = read; const r = glide(rise, 0, 1), lean = still ? +cutting : glide(cut, 0.115, 0.240) * (1 - glide(cut, 0.885, 1)), f = glide(back, 0, 1), all = glide(cut, 0.745, 0.835);
    if (r < 1) s = lerp(shot.open, read, r);
    if (cutting) {                                         // grown: on a narrow page the paper is small and its lines are not, so the walls are higher there
      const near = still ? 0 : glide(cut, 0, 0.13) * (1 - glide(cut, 0.87, 0.98)), a = stage.anchors, grown = stage.wall / (tall ? 0.868 : 0.552), st = lerp(shot.stage, shot.stage, 0, a3), al = shot.all; walk = WALKS.reduce((q, [x, y]) => q + glide(cut, x, y), 0); if (still) walk = Math.round(walk);
      grownBy = clamp((stage.wall - 0.55) / 0.35); const i = Math.min(2, Math.floor(walk)); st[0] = mix(a[i].x, a[i + 1].x, walk - i); st[1] = al[1] = strip.z + 0.02; st[3] = tall ? mix(3, -3, walk / 3) : mix(6, -6, walk / 3); st[4] *= grown; st[8] *= grown;      // the camera walks a little more than it turns: the layers of paper slide past each other
      const flat_ = clamp((1.6 - H / plan.hole.h) / 0.6); shot.snip[1] = mix(read[1], strip.z - strip.h * mix(0.45, 1.05, flat_), 0.8); shot.snip[4] = read[4] * (tall ? 0.97 : mix(0.84, 1.04, flat_));      // on a very low screen: look at the edge that is being cut
      s = lerp(lerp(read, shot.snip, near, a1), lerp(st, al, all, a2), lean); s[4] *= mix(1, mix(Math.sqrt(slim), slim, all), lean); if (H < 460) { const k = lean * (1 - all), q = clamp((392 - H) / 32); s[4] *= mix(1, 1.18 + 0.10 * q, k); s[7] += (0.024 - 0.012 * q) * k; }      // a phone on its side
      if (tall) s[7] += 0.03 * clamp((760 - H) / 120) * lean * (1 - all);      // a short one: the words below need room
    }
    for (let i = 0; i < 4; i++) open[i] = still ? +cutting : clamp((cut - RISES[i][0]) / (RISES[i][1] - RISES[i][0])) * (1 - ease(cut, 0.865 + i * 0.008, 0.925 + i * 0.008));
    { let fr = mix(way[0], way[1], ease(cut, 0.185, 0.262)); for (let i = 0; i < 3; i++) fr = mix(fr, way[i + 2], ease(cut, WALKS[i][0] + 0.005, WALKS[i][1] + (i === 2 ? 0.055 : 0.020))); stand.front = still && cutting ? 99 : cut > 0.18 ? (cut >= 1 ? 99 : fr) : -99; }      // how far the route is drawn: always a little ahead of the camera
    stand.doors = still ? +cutting : ease(cut, 0.640, 0.735) * (1 - ease(cut, 0.862, 0.905)); stand.cut = cut > 0 ? snip(still ? 1 : clamp(cut / 0.145)) : (snip(0), 0);
    sheet.shared.uHoleOn.value = stage.up(stand, now.clock) ? 1 : 0; sheet.shared.uQuiet.value.set(strip.z + strip.h + 0.01, 1e3, 0, ease(lean, 0.05, 0.5));
    if (f > 0 || end > 0) { const q = plan.first / ppu / (tall ? 1.30 : 0.648); lerp(shot.score, shot.score, 0, score); score[1] *= q; score[4] = tall ? Math.max(score[4] * q, 2.76 / now.aspect) : score[4] * Math.max(1, q) * Math.sqrt(slim); }      // the score box, wherever this page's paper has it; and the line under it has to fit across the screen
    if (f > 0) { HIGH[1] = mix(read[1], 1.2, 0.55); HIGH[4] = read[4] * 1.9; lerp(read, HIGH, f, a1); lerp(HIGH, score, f, a2); s = lerp(a1, a2, f); }
    if (end > 0) { const k = still ? 1 : glide(end, 0.26, 0.80); s = lerp(score, shot.close, k, a3); s[4] *= mix(1, H < 460 ? 1.22 : Math.pow(slim, 1.45), k); s[6] -= (H < 460 ? 0.06 : 0.04 * (slim - 1)) * k; }
    const far = back > 0.5; if (far !== away_) { away_ = far; mug.position.x = steam.group.position.x = far ? -4.9 : MUG[0]; }      // while nobody looks, the tea moves out of the way: in the last picture this is where the words stand
    if (now.e > 0) s = lerp(s, shot.up, glide(now.e, 0.0, 0.85), a1);                  // and at the very end you look up, at the rain
    aim(s);

    /* ---- light goes with it */
    const over = clamp((s[2] - 45) / 40), cz = s[1]; SUN.copy(LOW).lerp(HIGH_SUN, over).normalize(); GEL[4] = SUN.x; GEL[5] = SUN.y; GEL[6] = SUN.z;
    POOL[0] = mix(0.35, 0, over); POOL[1] = cz + mix(0.5, 0, over); POOL[2] = mix(3.05, 2.7, over); POOL[3] = mix(2.6, 7, over); POOL[4] = 0.07;
    /* the shadow picture covers what the camera sees, no more: small things need fine shadows. a, b = half the width and depth of that part of the desk */
    const tan_ = s[4] * Math.tan(s[5] * RAD / 2) * 1.05, k_ = still ? 1 : glide(end, 0.26, 0.80);
    const a = mix(mix(mix(Math.min(4.6, tan_ * now.aspect * 1.3), mix(1.30, 1.70, k_), f), tan_ * now.aspect, over), 1.45, lean), b = mix(mix(mix(Math.min(3.4, s[4] * 0.42), tall ? 2.3 : mix(1.25, 1.55, k_), f), tan_, over), mix(1.0, 1.3, grownBy), lean);
    fit(mix(mix(0.3 - 0.2 * f, 0, over), s[0] * 0.62 - 0.12, lean), mix(cz + mix(0.1, 0, over), stage.hinge + 0.46, lean), a, b, SUN, mix(mix(0.20, 0.06, over), 0.16, lean)); SHADE[1] = mix(0.0019, 0.0010, over);

    /* ---- words: HTML while the camera looks straight down, paint on the paper otherwise */
    const flat = r >= 0.99999 && !cutting && f <= 0.00001, soft_ = r > 0.9995 && (!cutting || cut < 0.012 || cut > 0.997) && f < 0.0004;
    const now_ = still || dt === 0; html = now_ ? +flat : clamp(html + (flat ? dt / 0.14 : soft_ ? -dt / 0.10 : -1));
    uInk.value = html >= 1 ? (now_ ? 0 : Math.max(0, uInk.value - dt / 0.14)) : 1;
    const settling = (flat && (html < 1 || uInk.value > 0)) || (!flat && html > 0);

    const cleared = ease(lean, 0.04, 0.45); extras.fade(cleared); contacts.on.value = 1 - cleared;

    calm = (flat && html >= 1) || (rise <= 0 && now.t < 0.02) || (end >= 1 && now.e < 0.02); if (hands) { hands.list[hands.list.length - 1].pos = cut >= 1 ? snipTo.p : snipFrom.p; } const carried = hands ? hands.tick(dt) : false;

    /* ---- small blocks, one for every million jobs, fall into place when you get there */
    const falling = extras.tick(still ? 9 : dt, flat ? H * 0.72 - top : back > 0 ? 1e9 : -1e9);

    /* ---- the pen */
    const half_ = H / 2 / ppu, last = top <= plan.last + 2; penView.top = cz - half_; penView.bottom = cz + half_;
    const c = ink.count(flat || back > 0 ? -30 - top : -1e9, flat ? (last ? 1e9 : H * 0.70 - top) : -1e9, back > 0.97); penView.gone = back > 0.02 ? ink.acts.filter((q) => !q.end).length : c.gone; penView.due = Math.max(c.due, penView.gone);      // at the end of the sheet nothing is left to wait for
    if (laneAt !== ink.done || !lane) { laneAt = ink.done; const a = ink.acts[Math.max(0, ink.done - 1)]; const z = (ink.done && a && !a.end ? a.y / ppu : 1.0) + 0.55; lane = ink.lie(PW / 2 + 0.17, z < strip.z ? Math.min(z, strip.z - strip.h - 0.42) : z, 3.02, 0); }      // not where the scissors will pass
    penView.rest = back > 0.5 ? (ink.done >= ink.acts.length ? DONE : READY) : rise < 0.62 ? HERO : lane;
    const busy = ink.tick(dt, penView);
    if (lean > 0) stage.anchors.forEach((q, i) => { v.set(q.x, YP, q.z + 0.035).project(camera); const c = caps[i]; c.x = mix(W / 2, (v.x * 0.5 + 0.5) * W, tall ? 0.55 : 0.8); c.y = Math.min((0.5 - v.y * 0.5) * H, H - plan.lines[i].h - 14); c.w = plan.lines[i].w; onPaper(c); c.a = ease(open[i], 0.35, 0.65) * ease(lean, 0.7, 0.95) * (1 - ease(Math.abs(walk - i), 0.12, 0.45)) * (1 - ease(all, 0.02, 0.35)); }); else caps.forEach((c) => { c.a = 0; });
    if (lean > 0) { const c = caps[4]; v.set(0, YP, strip.z + strip.h + 0.06).project(camera); c.x = W / 2; c.y = (0.5 - v.y * 0.5) * H + H * 0.045; c.w = plan.lines[4].w; c.a = ease(all, 0.55, 0.95) * (1 - ease(cut, 0.862, 0.888)); }
    say.caps = lean > 0 || said ? caps : null; said = lean > 0;
    say.doors = stand.doors > 0.7 && open[3] > 0.99 ? doors : null; if (say.doors) doors.forEach((r, d) => { stage.door(d, v, v2); v.project(camera); v2.project(camera); r.x = (v.x * 0.5 + 0.5) * W; r.y = (0.5 - v2.y * 0.5) * H; r.w = (v2.x - v.x) * 0.5 * W; r.h = (v2.y - v.y) * 0.5 * H; });
    const cov = html > 0 && busy ? cover() : ''; say.cover = cov !== poly ? (poly = cov) : undefined;

    const out_ = clamp(still ? (end > 0 ? 1 : 0) : (end - 0.40) / 0.46), nudged = tabs.up(out_, dt);
    if (out_ > 0) for (let i = 0; i < 5; i++) { tabs.at(i, v).project(camera); const c = ends[i], k = H / 2 / Math.tan(camera.fov * RAD / 2) / camera.position.distanceTo(C); c.x = (v.x * 0.5 + 0.5) * W; c.y = (0.5 - v.y * 0.5) * H - 34; c.h = tabs.tabs[i].tall * k * 0.9; c.w = 0.40 * k; }
    if (out_ > 0 && ends.some((c, i) => i && c.x - ends[i - 1].x < (plan.names[i] + plan.names[i - 1]) / 2 + 14)) { const y = Math.min(...ends.map((c) => c.y)); ends.forEach((c, i) => { const up_ = i % 2 ? 19 : 0; c.h += c.y - y + up_; c.y = y - up_; }); }      // little room: the names stand in two rows, and every link still reaches down to its thing
    say.ends = out_ > 0 ? ends : null; say.after = now.e; say.marked = ink.done >= ink.acts.length;
    say.top = top; say.html = html; say.down = over > 0.9 && back < 0.02; say.rise = rise; say.end = end; page.frame(say);
    const hz = stage.hinge; haze = ease(lean, 0.02, 0.8); depth(lean > 0.001); behind(lean > 0.001 ? hz - 0.12 : -99); HERE.value.set(hz + 0.02, hz - mix(0.06, 1.0, haze), lean > 0.001 ? 1 : 0);
    key.color.copy(WARM).lerp(DAY, lean); bounce.color.copy(GLOW).lerp(CLEAR, lean); sky.intensity = mix(0.36, 0.50, lean); bounce.intensity = mix(mix(10, 19, ease(end, 0.3, 0.8)), 26, lean); key.intensity = mix(mix(7.4, 8.6, over) * LOW.y / SUN.y, 5.6, lean); bounce.position.set(-1.2, mix(5, 2.6, lean), s[1] + mix(6.8, 4.4, lean)); bounce.target.position.set(0, 0, s[1]);
    const night = ease(now.e, 0.10, 0.72), on = 1 - night; key.intensity *= mix(1, 0.05, night); bounce.intensity *= mix(1, 0.15, night); win.uWarmth.value = mix(1, 0.04, night); S.envLevel(mix(1, 0.30, night)); lamp.userData.bulb.color.setRGB(9, 6.4, 3.4).multiplyScalar(on * on + 0.002); lamp.userData.on.value = on * on; steam.warm.value = on;
    const seesWindow = over < 0.9 || lean > 0.001;          // glow: from straight above there is only paper and wood, and the halo of bright paper would lie over the ink like fog
    return { back: seesWindow, glow: 0.24 * (1 - 0.92 * over), blur: lean > 0.001 ? 0.8 * haze : 0.12, quiet: !seesWindow && !busy && !settling && !dirty && !nudged && !falling && !carried, every: 2, shadow: now.active || busy || nudged || falling || carried || lean > 0.5 || dt === 0 };
  }, { follow: 9, blurs: () => [...fading, ...soft], fonts() { if (plan) { layout(page.measure()); sheet.stale(); dirty = 1; } } });
  ctl.ready = () => extras.load();
  ctl.point = (i) => { tabs.nudge(i); S.touch(); };
  ctl.door = (i) => { stage.point(i); S.touch(); };
  ctl.layout = (p) => { layout(p); sheet.stale(); dirty = 1; };
  if (page.dev) ctl.dev = { S, stage, tabs, ink, sheet, hands, cutter, shots: { WIDE: WIDE_, TALL }, get plan() { return plan; } };
  return ctl;
}
