/* Home · the lab: a lantern burning in a dark room, and the works standing around it.

   Scroll time u (the page hands it over as t = u / END):
     0        the poster: the three rings under the name; four beams of colour sleep in the dark until a light passes over them
     1 … 5    over the rim and down into the fire: four burns, four languages, four elements, one flame
     5 … 5+N  once around the fire, one work after another; each rises out of the floor and is lit by the colour of its element
     … +1     up and back: the whole circle, and the last words

   The same stage also holds the room inside the rings (about.js), which is only built when somebody goes in. */

import { createStage, THREE, PI, clamp, mix, ease, glide, NOISE } from '../lab/kit.js';
import { buildLantern, FLOOR, RING, FLAME } from './lantern.js';

export const FIRST = 5;
const ROUND = 7.4;                                        // the works stand this far from the fire
const ELEMENT = { emotion: 0, economy: 1, welfare: 2, creative: 3 };    // which of the four colours
const DEEP = 3.4;                                         // how far below the floor a work waits

export function createHome(canvas, { phone = false, still = false, assets = '', works = [], onElements = null, onTime = null } = {}) {
  const N = Math.max(1, works.length), END = FIRST + N + 1;
  const S = createStage(canvas, { phone, still, assets, fov: 32, far: 90, planeY: FLOOR, clear: 0x050308, mirrorClear: 0x040206, bloom: 0.30, exposure: 1.0, blacks: [0.0022, 0.0012, 0.0045] });
  const { scene, camera, add, phys, glsl, light, spot, environment, mirrored, view } = S;
  environment((panel) => {
    panel(0xa9b4ff, 5.0, 0.7, 12, -7, 3, 6); panel(0x8a63ff, 2.2, 3, 9, -9, 3, 1); panel(0xffb870, 4.0, 0.6, 10, 8, 2, 5); panel(0x4a7bff, 1.6, 2.4, 8, 9, 2, -2);
    panel(0xffa24a, 1.6, 8, 1.4, 0, 8, -5); panel(0xe8e0d8, 1.1, 7, 1.0, 0, 6, 9); panel(0x7a1c1c, 1.2, 12, 2.4, 0, -4, -9); panel(0x6a5cff, 0.8, 9, 2, 0, -5, 8);
  }, 0x040206);
  const home = new THREE.Group(); scene.add(home);         // everything outside the rings, so that it can be put away in one go

  /* ------------------------------------------------------- lantern and floor */
  const lamp = buildLantern(S), L = lamp.L; home.add(lamp.group);
  /* the light in the visitor's hand: where it is on screen (0…1, y up), and how bright (it dims two seconds after the hand stops) */
  const hand = { at: { value: new THREE.Vector2(0.4, 0.4) }, pool: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, sleep: { value: 1 }, shift: { value: 0 } };
  const HAND = /* glsl */`uniform vec2 uHand,uRes; uniform float uPool; float beam(){ vec2 d=(gl_FragCoord.xy/uRes-uHand)*vec2(1.,uRes.y/uRes.x); float q=length(d)/.17; return uPool*exp(-q*q*2.6); }`;
  const handU = { uHand: hand.at, uRes: hand.res, uPool: hand.pool };

  const ground = mirrored(phys({ color: 0x2a2528, roughness: 0.62, metalness: 0 }, 0.08), { base: 0.05, stretch: 1.6 }), prev = ground.onBeforeCompile;
  ground.onBeforeCompile = (sh, r) => {
    prev(sh, r); Object.assign(sh.uniforms, lamp.throwU, handU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vThrow;').replace('#include <project_vertex>', '#include <project_vertex>\nvThrow=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vThrow;' + NOISE + HAND + lamp.THROW)
      .replace('#include <opaque_fragment>', `{ float g=fbm(vThrow.xz*1.3)*.6+vn(vThrow.xz*14.)*.4; outgoingLight+=thrown(vThrow,vec3(0.,1.,0.))*(.75+.6*g)*(4.8+9.*beam()); }\n#include <opaque_fragment>`);
  };
  const disc = new THREE.CircleGeometry(60, 96); disc.rotateX(-PI / 2); const floor = add(disc, ground, home, false, true); floor.position.y = FLOOR; floor.renderOrder = -10;

  /* four beams of colour across the dark: violet and blue lean one way, yellow and red the other */
  const beams = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glsl('void main(){ gl_Position=vec4(position.xy,0.,1.); }', NOISE + HAND + /* glsl */`
    uniform float uSleep,uShift;
    float band(vec2 p,float top,float lean,float drift){ vec2 c=vec2(.5*uRes.x/uRes.y,1.-(top+.11)+drift*uShift); vec2 d=p-c; float s=sin(lean),k=cos(lean); float y=(d.y*k-d.x*s)/.22; return smoothstep(-.52,-.26,y)*smoothstep(.52,.26,y); }
    void main(){ vec2 p=gl_FragCoord.xy/uRes.y; vec3 c=vec3(0.);
      c=mix(c,vec3(.530,.020,.660),band(p,.06, .384, .35)); c=mix(c,vec3(.960,.520,.018),band(p,.30,-.384,-.35));
      c=mix(c,vec3(.020,.075,.560),band(p,.54, .384, .55)); c=mix(c,vec3(.340,.012,.014),band(p,.78,-.384,-.55));
      float dust=.72+.56*fbm(p*2.6+vec2(uShift*.6,0.));
      gl_FragColor=vec4(c*dust*(.020+.62*beam())*uSleep,1.); }`,
    { ...handU, uSleep: hand.sleep, uShift: hand.shift }, { depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  beams.frustumCulled = false; beams.renderOrder = -5; home.add(beams);

  /* ------------------------------------------------------------------ light */
  light(new THREE.HemisphereLight(0x6a5a9a, 0x1a0c10, 0.30));
  const fill = light(new THREE.DirectionalLight(0xcfd6ff, 0.50)); fill.position.set(-4, 5, 7);
  const torch = light(new THREE.PointLight(0xfff0dc, 0, 9, 1.7));                                                // the light in your hand, on the metal
  const hearth = light(new THREE.PointLight(0xff9a4a, 60, 26, 1.8)); hearth.position.set(0, 0.4, 0);           // what the fire does to the things around it
  const spare = light(new THREE.PointLight(0xffffff, 0, 7, 2));      // lent to the work in front if it brings a lamp: a light that comes and goes makes every material compile again
  const show = spot(0xfff2e2, 0, [0, 4, 12], [0, 0, 0], 0.42, { shadow: true, near: 2, far: 20, penumbra: 1 });   // one lamp follows you from work to work

  /* ------------------------------------------------------------- the works */
  const at = (phi, r, y = 0) => new THREE.Vector3(Math.sin(phi) * r, y, Math.cos(phi) * r);
  const stone = phys({ color: 0x151217, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.4 }, 0.5);
  const stands = works.map((w, i) => {
    const phi = (i + 0.5) / N * PI * 2, g = new THREE.Group(); g.position.copy(at(phi, ROUND, FLOOR)); g.rotation.y = phi; home.add(g);
    add(new THREE.CylinderGeometry(1.42, 1.50, 0.30, 72), stone, g).position.y = 0.15;
    const c = FLAME[ELEMENT[w.element]], glowing = new THREE.Color(c[0], c[1], c[2]).multiplyScalar(2.2), edge = add(new THREE.TorusGeometry(1.455, 0.012, 6, 96), new THREE.MeshBasicMaterial({ color: glowing.clone() }), g, false, false);
    edge.rotation.x = PI / 2; edge.position.y = 0.30;
    const thing = new THREE.Group(); thing.position.y = 0.30; g.add(thing); const pit = add(new THREE.CircleGeometry(1.52, 72), new THREE.MeshBasicMaterial({ color: 0x010002, transparent: true, opacity: 0 }), home, false, false); pit.rotation.x = -PI / 2; pit.position.copy(at(phi, ROUND, FLOOR + 0.006)); pit.visible = false;
    return { w, phi, g, thing, edge, glowing, pit, model: null };
  });
  /* the real things arrive one by one, after the first picture is on screen */
  function place(i, model) { const s = stands[i]; if (!s) return; s.model = model; s.thing.add(model.group); model.group.traverse((o) => { if (o.isLight) { model.lamp = o; o.visible = false; } }); }

  /* ----------------------------------------------------------------- camera
     a pose = [angle, distance, height, look angle, look distance, look height, slide x, slide y, lens] */
  const SIDE = -0.21;                                      // stand a little to one side, so the lantern burns behind the work, on the left
  let aspect = 1.6, tall = 900;
  /* where the words stand, in fractions of the picture's height; the page measures it, see home.js. seat: works (phone), row of names (computer), closing words (phone).
     keep(pose, …) lifts a picture that reaches from top to bottom until it ends above the words, and makes it smaller if it would then run into the top bar */
  let seat = [1, 1, 1], seatTo = seat;
  const keep = (p, top, bottom, floor, roof) => { const s = Math.min(1, Math.max(0.4, (floor - roof / tall) / (bottom - top))), c = Math.min(0.5 - p[7], floor - (bottom - 0.5 + p[7]) * s); p[7] = 0.5 - c; p[8] = Math.atan(Math.tan(p[8] * PI / 360) / s) * 360 / PI; return p; };
  /* the rings sit exactly under YAO / DESIGN and as wide as those words, on every screen */
  const wide = () => Math.max(1, 1.6 / aspect);            // squarer screens: stand further back, so that the words keep their place
  const poster = () => { if (S.stacked) { const d = 1.75 / (Math.min(0.60, 0.30 / aspect) * 0.2867 * aspect); return [0, d, d * 0.17, 0, 0, 0, 0, -0.085, 32]; } const d = 1.75 / (0.242 * 0.2867 * Math.min(aspect, 1.76)); return [0, d, d * 0.15, 0, 0, 0, 0.173, -0.178, 32]; };
  const rim = (k) => (S.stacked ? [mix(0.25, 1.15, k), mix(8.0, 8.8, k), mix(10.4, 9.4, k), 0, 0, -0.2, 0, 0.13, 32] : [mix(0.25, 1.15, k), mix(6.4, 7.4, k) * wide(), mix(9.2, 8.2, k) * wide(), 0, 0, -0.1, 0.19, 0, 32]);
  const beside = (i) => { const p = stands[clamp(i, 0, N - 1)].phi; return S.stacked ? keep([p + SIDE * 0.5, 16.8, 0.45, p, ROUND, FLOOR + 1.30, 0, 0.155, 40], 0.12, 0.602, seat[0], 66) : [p + SIDE, ROUND + 7.0 * wide() ** 1.25, FLOOR + 3.0 * wide(), p, ROUND, FLOOR + 1.62, 0.10, Math.max(0, 0.915 - seat[1]), 42]; };
  const TURN = 2 * PI / N, FINAL = (N - 0.5) * TURN + TURN;    // from there you see the whole circle at the end, with a gap, not a work, at its widest points
  const above = () => { const p = stands[N - 1].phi, k = clamp(0.62 / aspect, 1, 1.36); return S.stacked ? keep([p + TURN, 39.4 * k, 31.9 * k, 0, 0, -2.2, 0, 0.21, 32], 0.29 - 0.21 / k, 0.29 + 0.24 / k, seat[2], 62) : [p + TURN, 26 * wide(), 22.2 * wide(), 0, 0, -2.6, 0.22, 0, 32]; };
  const blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  function pose(u) {
    if (u < 1) return blend(poster(), rim(0), glide(u, 0.04, 1));
    if (u < FIRST - 0.35) return rim((u - 1) / (FIRST - 1.35));
    if (u < FIRST + 0.12) return blend(rim(1), beside(0), glide(u, FIRST - 0.35, FIRST + 0.12));
    const v = u - FIRST, i = Math.floor(v), f = v - i;
    if (v < N - 1) return blend(beside(i), beside(i + 1), glide(f, 0.68, 1.0)).map((x, k) => (k === 0 ? x + 0.05 * (f - 0.35) * (1 - glide(f, 0.6, 1)) * (1 - glide(1 - f, 0.88, 1)) : x));
    return blend(beside(N - 1), above(), glide(v, N - 0.35, N + 0.55));
  }

  /* ---------------------------------------------------------------- pointer */
  const wind = new THREE.Vector2(), aim = new THREE.Vector2(), push = { k: 0, ring: 0 }, dive = { k: 0, i: 0 }, C = new THREE.Vector3(0, 0.1, 0), look = new THREE.Vector3(), tmp = new THREE.Vector3(), grab = [0, 0, 0]; let holding = -1;
  const names = [0, 1, 2, 3].map(() => new THREE.Vector3()), size = new THREE.Vector2(), dir = new THREE.Vector3();
  let seenHand = 1e9, warmth = 0, room = null, inside = false, where = 0;

  const ctl = S.run((dt, now) => {
    if (inside && room) return room.step(dt, now);
    const u = where = now.t * END, v = u - FIRST, info = S.renderer.getDrawingBufferSize(size); aspect = now.aspect; tall = now.H; if (seat !== seatTo) { const q = still || !dt ? 1 : 1 - Math.exp(-dt * 6); seat = seat.every((x, i) => Math.abs(seatTo[i] - x) < 5e-4) ? seatTo : seat.map((x, i) => x + (seatTo[i] - x) * q); }
    wind.lerp(aim, 1 - Math.exp(-dt * 3));
    const p = pose(u), sway = (1 - push.k) * (S.stacked || still ? 0 : 1);
    tmp.copy(at(p[0] + wind.x * 0.035 * sway, p[1], p[2] - wind.y * 0.22 * sway)); look.copy(at(p[3], p[4], p[5]));
    if (push.k > 0) {                                      // into one of the rings
      const y = (1 - push.ring) * (RING.h + RING.gap), k = push.k * push.k; tmp.lerp(at(0, RING.r + 0.35, y), k); look.lerp(at(0, 0, y), Math.min(1, k * 1.6));
    }
    const near_ = glide(dive.k, 0, 1);
    if (near_ > 0) {                                       // walk up to a work before its page opens
      const s = stands[dive.i], c = at(s.phi, ROUND, FLOOR + 1.25); tmp.lerp(dir.copy(tmp).sub(c).setLength(2.1).add(c), near_); look.lerp(c, near_);
    }
    camera.position.copy(tmp); camera.up.set(0, 1, 0); camera.lookAt(look); camera.fov = mix(p[8], 46, push.k * push.k);
    view(p[6] * (1 - push.k) * (1 - near_), p[7] * (1 - push.k) * (1 - near_));

    /* the light in your hand: follows with a little weight, holds half a second, takes two seconds to go out */
    const first = 1 - ease(u, 0.10, 0.75);
    seenHand += dt; hand.res.value.copy(info); hand.sleep.value = first; hand.shift.value = u * 0.9;
    let hx = aim.x * 0.5 + 0.5, hy = aim.y * 0.5 + 0.5, own = 0;
    if (seenHand > 1e6 && !still) {                        // nobody has touched anything yet: the light walks across once by itself, so you see what it does (on a phone, now and then)
      const c = now.clock - 1.7, q = (S.stacked ? c % 12 : c) / 4.4; if (q > 0 && q < 1) { const k = q * q * (3 - 2 * q); hx = mix(0.10, 0.93, k); hy = 0.60 + 0.24 * Math.sin(k * 5.4); own = Math.sin(PI * q) * 0.92; if (k < 0.02) hand.at.value.set(hx, hy); }
    }
    hand.at.value.lerp(tmp.set(hx, hy, 0), 1 - Math.exp(-dt * 8)); const fade = clamp((seenHand - 0.5) / 2), lit = Math.max(own, 1 - fade * fade * fade) * first; hand.pool.value += (lit - hand.pool.value) * (lit > hand.pool.value ? 1 - Math.exp(-dt * 18) : 1);
    if (first > 0) { dir.set(hand.at.value.x * 2 - 1, hand.at.value.y * 2 - 1, 0.5).unproject(camera).sub(camera.position).normalize(); torch.position.copy(camera.position).addScaledVector(dir, p[1] - 4.0); }
    torch.intensity = 7 * hand.pool.value;
    const close = hand.pool.value * (1 - ease(Math.hypot(hand.at.value.x - 0.5 + p[6], (hand.at.value.y - 0.5 - p[7]) * 0.7), 0.05, 0.28)); warmth += (close - warmth) * (1 - Math.exp(-dt * 2.4));

    /* the fire: low under the name, four when you look in, one again for "one flame" and after */
    const four = ease(u, 0.55, 1.15) * (1 - ease(u, 3.95, 4.35)), flare = ease(u, 3.98, 4.22) * (1 - ease(u, 4.3, 4.9));
    L.split.value = four; L.fuel.value = mix(mix(0.70, 0.84, warmth), mix(1, 0.92, four), ease(u, 0.05, 0.6)) + 0.26 * flare - 0.25 * ease(u, FIRST + N, END);
    L.lean.value.set(wind.x * 0.35, 0).rotateAround({ x: 0, y: 0 }, -p[0]);
    const f = lamp.tick(dt, { spin: 1 + 0.6 * four }); if (!still) { const catching = ease(now.clock, 0.15, 1.7); L.flick.value *= mix(0.06, 1, catching * catching) * (1 + 0.35 * Math.sin(catching * PI)); }      // when the page opens, the fire catches
    for (let i = 0; i < 3; i++) { if (i === holding) grab[i] *= Math.exp(-dt * 10); else { lamp.rings[i].rotation.y += grab[i] * dt; grab[i] *= Math.exp(-dt * 2.2); } if (Math.abs(grab[i]) < 1e-3) grab[i] = 0; }
    lamp.rings.forEach((g, i) => { g.rotation.y += now.moved * END * [0.22, -0.16, 0.12][i]; });

    /* the works */
    const near = Math.floor(clamp(v + 0.16, 0, N - 1)), on = u > FIRST - 0.6, end = u - (FIRST + N);
    stands.forEach((s, i) => {
      const k = v - i, up = Math.max(ease(k, -0.20, 0.03) * (1 - ease(k, 0.62, 0.80)), ease(end, -0.55 + i * 0.05, -0.10 + i * 0.05));     // k: 0 when you arrive, 1 when you leave
      s.g.visible = on && up > 0.002; if (!s.g.visible) { s.pit.visible = false; return; }
      s.g.position.y = FLOOR - (1 - up) * DEEP;
      s.edge.material.color.copy(s.glowing).multiplyScalar(up * up); s.pit.visible = up < 0.999; s.pit.material.opacity = ease(up, 0, 0.3);
      s.thing.rotation.y = mix(SIDE * 0.9 + (still ? 0 : (clamp(k, -0.3, 1.1) - 0.42) * 0.5), Math.atan2(Math.sin(FINAL - s.phi), Math.cos(FINAL - s.phi)), ease(end, -0.55, -0.12));      // a slow turn while you stand there; at the end all of them look at you
      if (s.model && s.model.tick) s.model.tick(dt, mix(clamp(k, 0, 1), 0.35, ease(end, -0.6, -0.4)), now.clock);
    });
    { const m = stands[near].model, l = m && m.lamp; spare.intensity = 0; if (on && l) { l.getWorldPosition(spare.position); spare.color.copy(l.color); spare.distance = l.distance; spare.intensity = l.intensity * (stands[near].g.visible ? 1 : 0); } }
    if (on) {                                              // turn the colours so that each work is lit by its own element
      const a = stands[near], b = stands[Math.min(N - 1, near + 1)], h = glide(v - near, 0.70, 1.0), want = (s) => ELEMENT[s.w.element] * PI / 2 - s.phi;
      let d = want(b) - want(a); d = Math.atan2(Math.sin(d), Math.cos(d)); L.turn.value = want(a) + d * h;
      const spotAt = mix(a.phi, b.phi, h); show.position.copy(at(spotAt + 0.52, ROUND + 6.2, FLOOR + 6.4)); show.target.position.copy(at(spotAt, ROUND, FLOOR + 1.1)); show.target.updateMatrixWorld();
      show.intensity = 330 * ease(u, FIRST - 0.4, FIRST + 0.1) * (1 - ease(u, FIRST + N - 0.4, FIRST + N)); hearth.intensity = 95 * f * ease(u, FIRST - 0.5, FIRST) * L.fuel.value;
    } else { show.intensity = 0; hearth.intensity = 0; }
    fill.position.copy(at(p[0] - 0.55, 8, 5)); fill.intensity = mix(mix(0.5, 0.30, first), 1.5, ease(end, -0.35, 0.35));

    if (onElements) {                                      // where the four names go: over the tip of each flame
      const k = ease(u, 2.95, 3.12) * (1 - ease(u, 3.9, 4.02));
      if (k > 0) { camera.updateMatrixWorld(); names.forEach((n, i) => { const a = i * PI / 2 - L.turn.value, front = 0.5 + 0.5 * Math.cos(a - p[0]); n.copy(at(a, 1.02 + 0.06 * front, mix(1.42, 0.78, front * front))).project(camera); }); }
      onElements(k, names);
    }
    if (onTime) onTime(u);
    return { mirror: 0.9, lod: 2.2, shadow: on, rays: { at: C, k: 0.50 * (1 - ease(u, FIRST - 0.4, FIRST)), reach: 0.55 }, every: 2, dim: 1 - 0.86 * ease(dive.k, 0.45, 1) };
  }, { fonts() { lamp.drawWords(); if (room) room.fonts(); } });

  /* a model from a work's own folder: built, compiled in the background, drawn once where nobody sees it, and only then shown.
     Every step waits for a quiet moment, so that nothing stutters while you scroll. */
  const quiet = async (i = N) => { do await S.calm(where > FIRST + i - 2.4 ? 0 : 400); while (inside && await new Promise((ok) => setTimeout(ok, 400, true))); };      // the room inside the rings has other lights: wait until the visitor is back
  async function furnish(i, module) {
    const s = stands[i]; if (!s || s.model) return;
    S.later(true); let model; try { model = module.build(S, { phone }); } finally { S.later(false); }
    s.thing.visible = false; place(i, model); await S.baked(() => quiet(i)); await S.prepare(s.thing, { around: (run) => run() }); await S.rehearse(s.thing, { pause: () => quiet(i) });      // somebody who is nearly there does not want to wait
    s.thing.visible = true; S.touch();
  }
  /* rings you can grab and enter */
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  const ray = new THREE.Raycaster(), hull = lamp.rings.map((g, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(RING.r, RING.r, RING.h + RING.gap, 24), unseen); g.add(m); m.userData.ring = i; return m; });
  const boxes = stands.map((s) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 2.9, 12), unseen); m.position.y = 1.4; s.g.add(m); return m; });
  const swap = (yes) => { home.visible = !yes; [fill, torch, hearth, show, spare].forEach((l) => { l.visible = !yes; }); room.group.visible = yes; room.lights.forEach((l) => { l.visible = yes; }); };
  return Object.assign(ctl, {
    END, FIRST, place, furnish, count: N, stage: S,
    room(...at) { seatTo = at; ctl.touch(); },
    hit(x, y) { ray.setFromCamera({ x, y }, camera); for (let i = 0; i < N; i++) if (stands[i].g.visible && ray.intersectObject(boxes[i], false).length) return i; return -1; },
    point(x, y) { aim.set(x, y); seenHand = 0; ctl.touch(); if (room) room.point(x, y); },
    pick(x, y) { ray.setFromCamera({ x, y }, camera); const hit = ray.intersectObjects(hull, false)[0]; return hit ? hit.object.userData.ring : -1; },
    drag(i, dx, dt) { const a = dx * 2 * Math.tan(camera.fov * PI / 360) * camera.position.length() / (RING.r * window.innerHeight); lamp.rings[i].rotation.y += a; grab[i] = mix(grab[i], a / Math.max(0.008, dt), 0.4); holding = i; ctl.touch(); },
    drop() { holding = -1; ctl.touch(); },
    enter(ring, ms, done) {                                // fly into a ring, then call back
      push.ring = ring; const t0 = performance.now();
      (function go() { push.k = clamp((performance.now() - t0) / ms); ctl.touch(); if (push.k < 1) requestAnimationFrame(go); else if (done) done(); })();
    },
    leave(ms) { const t0 = performance.now(), k0 = push.k; (function go() { const k = clamp((performance.now() - t0) / ms); push.k = k0 * (1 - k) * (1 - k); ctl.touch(); if (k < 1) requestAnimationFrame(go); })(); },
    dive(i, ms, done) { dive.i = i; const t0 = performance.now(); (function go() { dive.k = clamp((performance.now() - t0) / ms); ctl.touch(); if (dive.k < 1) requestAnimationFrame(go); else if (done) done(); })(); },
    surface() { dive.k = 0; ctl.touch(); },
    /* the room inside the rings: built on the same stage, compiled in the background */
    async furnishRoom(module, options) {
      if (!room) {                                           // made ready under its own lights, without showing it
        const mine = module.buildRoom(S, options), around = (run) => { room = mine; swap(true); try { run(); } finally { swap(false); } };
        scene.add(mine.group); mine.group.visible = false; mine.lights.forEach((l) => { l.visible = false; }); await S.prepare(mine.group, { around }); await S.rehearse(mine.group, { around });
      }
      return room;
    },
    goInside(yes) { inside = yes; swap(yes); ctl.touch(); },
  });
}
