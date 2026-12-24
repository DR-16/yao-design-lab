/* The AI Revolution · the strip between question 5 and 6: a coupon with a dashed coral edge, like the knowledge cards in
   the game. Its upper half is cut into four flaps that stand up as the walls of four little stages; the lower half stays on
   the paper and is the floor. The lamp is behind the walls, so they glow, and each throws its own colour forward.

   Across the floor runs one route, and it is how the game is built: one start, three paths, one storm that catches all
   three, five doors. Behind each door is as much light as that ending deserves; behind the last one there is none.

   up(state) is a pure function of the scroll: printed on the paper, or standing. Backwards works the same.
   Heights on a wall are measured from the fold; d = how far something stands in front of the fold. */

import { THREE, PI, clamp, mix, ease } from '../lab/kit.js';
import { GEL } from './light.js';
import { YP } from './sheet.js';
import { GAME, ENDS } from './papercraft.js';

const SHARE = [0.21, 0.28, 0.22, 0.29], WALL = [0xffdc9e, 0xa3e6ca, 0xb4bef4, 0x323960], THRU = [0.50, 0.50, 0.50, 0.10], FOLD = 0.535;      // widths; colours; how much light comes through; where the fold is
export const BEHIND = [1.45, 0.86, 0.36, 0.11, 0.0];                                                                                      // the light behind the five doors
const PATHS = [0x4a6bd0, 0xe2593a, 0x1f8f6b], NAVY = 0x2d3047;                                                                              // computers, writing, deliveries: the colours of the signpost
const spring = (x) => { const u = clamp(x); return 1 + 1.9 * Math.pow(u - 1, 3) + 0.9 * Math.pow(u - 1, 2); };                             // a little past the end, then back
const hex = (h) => '#' + h.toString(16).padStart(6, '0');

export function makeStage(S, P) {
  const { scene, cv, tex, std, glsl, rnd, phone } = S, group = new THREE.Group(); scene.add(group); group.visible = false;
  const flaps = [], props = [], layers = [], anchors = [], waves = []; let built = false, coupon = null, rain = null, storm = null, light = null, stars = null, bolt = null, wallH = 0.5;
  const uT = { value: 0 }, uCut = { value: 0 }, uBehind = { value: 0 }, own = WALL.map(() => ({ value: new THREE.Color(1, 1, 1) })), tint = WALL.map((h, i) => { const c = new THREE.Color(h); return c.setRGB(...[c.r, c.g, c.b].map((q) => Math.pow(q, 1.35) * THRU[i] * 1.25)); });
  const near = [0, 0, 0, 0, 0], shine = BEHIND.slice(); let touched = -1, was = 0;      // the door you point at opens a little wider
  let R = 26;                                              // corner radius of the printed edge, in page pixels
  /* made once: the coupon is built again with every new size and language, and must not leave materials behind */
  const skin = {}, printed = [0, 0.40, 0.14].map((thru) => P.card(0xffffff, { thru, glow: thru ? 0.07 : 0, slack: thru ? undefined : 0 })), starry = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.1, 1.4) }), behind = glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    `uniform float uOn,uK[5]; varying vec2 vUv; void main(){ int n=int(clamp(floor(vUv.x*5.),0.,4.)); float k=uK[n], x=fract(vUv.x*5.)-.36, y=vUv.y; vec3 c=mix(vec3(1.,.42,.13),vec3(1.,.80,.46),smoothstep(1.,.0,y+x*x*2.4)*min(1.,k+.25)); gl_FragColor=vec4(c*(.30+2.5*exp(-y*1.25-x*x*5.))*k*uOn+vec3(.0035,.0040,.0075),1.); }`, { uOn: uBehind, uK: { value: shine } });

  /* ------------------------------------------------------------------ the route, in desk units: [x, d] */
  const bend = (a, b, n = 18) => { const m = (a[0] + b[0]) / 2, out = []; for (let i = 1; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * s * a[0] + 3 * s * s * t * m + 3 * s * t * t * m + t * t * t * b[0], (s * s * s + 3 * s * s * t) * a[1] + (3 * s * t * t + t * t * t) * b[1]]); } return out; };
  const round = (cx, cd, r, n = 9) => { const out = []; for (let i = 1; i <= n; i++) { const a = i / n * PI / 2; out.push([cx + Math.sin(a) * r, cd + Math.cos(a) * r]); } return out; };                  // from going right to going up to the wall
  function route(X, W, D, doors) {
    const lane = [0.655, 0.730, 0.805].map((k) => k * D), mid = lane[1], split = X[0] + W[0] * 0.70, out = [], stop = [];
    const start = [X[0] + W[0] * 0.18, mid]; out.push({ c: NAVY, w: 1.25, p: [start, [split, mid]] }); stop.push([start, NAVY, 1.35], [[split, mid], NAVY, 1.2]);
    const at = [X[1] + W[1] * 0.24, X[1] + W[1] * 0.50, X[1] + W[1] * 0.765], dive = D * 0.24;
    lane.forEach((d, k) => { const a = [split + 0.10, d], b = [X[2] - 0.012, d]; out.push({ c: PATHS[k], w: 1, p: [[split, mid], ...bend([split, mid], a), b, ...bend(b, [X[2] + W[2] * (0.30 + 0.09 * k), dive])] }); stop.push([[at[k], d], PATHS[k], 1]); });
    const hub = [X[2] + W[2] * 0.95, mid], exit = [X[2] + W[2] * 0.58, dive]; out.push({ c: NAVY, w: 1.25, p: [exit, ...bend(exit, hub)] }); stop.push([hub, NAVY, 1.35]);
    doors.forEach((x, k) => { const d = mid + (k - 2) * D * 0.062, r = Math.min(0.045, D * 0.09), turn = x - r, q = [hub[0] + 0.052, d], p = [hub, ...bend(hub, [Math.min(q[0], turn), d], 12)]; if (turn > q[0]) p.push([turn, d]); p.push(...round(turn, d - r, r), [x, 0.002]); out.push({ c: k === 4 ? 0x15171c : k === 2 ? 0x6f7a92 : ENDS[k], w: 1, p }); });
    return { out, stop, start, end: X[3] + W[3] };
  }
  /* flat bands on the paper that know when the pen of the scroll gets there. Wider across than along the table, so that they look even from low down */
  const drawn = (u) => { const m = std({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }, 0.15); m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3;
    m.onBeforeCompile = (sh) => { sh.uniforms.uT = u; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying float vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; varying float vT;').replace('#include <map_fragment>', 'if(vT>uT) discard;'); }; m.customProgramCacheKey = () => 'route'; return m; };
  const lineMat = drawn(uT), slitMat = drawn(uCut);
  function bands(list, y, hz, wx, wz) {                    // list: { c, w, p: [[x, d]…] }; the time of a point is its x, plus the way it has gone towards the wall
    const pos = [], nor = [], col = [], at = [], idx = [], c = new THREE.Color();
    list.forEach(({ c: h, w, p, t }, order) => {
      c.set(h); let T = p[0][0], n0 = pos.length / 3, up = y + (list.length - order) * 0.00016;      // where lines meet, the first one drawn lies on top
      p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * wx * w, nz = dx / l * wz * w; if (i) T += Math.max(q[0] - p[i - 1][0], Math.abs(q[1] - p[i - 1][1]) * 0.8);
        for (const s of [-1, 1]) { pos.push(q[0] + nx * s, up, hz + q[1] + nz * s); nor.push(0, 1, 0); col.push(c.r, c.g, c.b); at.push(t ? t(q) : T); } if (i) { const k = n0 + (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
    });
    return { pos, nor, col, at, idx };
  }
  function dot(g, [x, d], h, k, y, hz) {                   // a stop on the route: a white dot with a coloured rim
    const c = new THREE.Color(); for (const [r, colour, up] of [[0.0165 * k, h, 0], [0.0092 * k, 0xfffaf0, 0.0004]]) { c.set(colour); const n0 = g.pos.length / 3, N = 26; g.pos.push(x, y + up, hz + d); g.nor.push(0, 1, 0); g.col.push(c.r, c.g, c.b); g.at.push(x); for (let i = 0; i <= N; i++) { const a = i / N * PI * 2; g.pos.push(x + Math.cos(a) * r, y + up, hz + d + Math.sin(a) * r); g.nor.push(0, 1, 0); g.col.push(c.r, c.g, c.b); g.at.push(x); if (i) g.idx.push(n0, n0 + i + 1, n0 + i); } }
  }
  const solid = (g) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(g.col, 3)); q.setAttribute('aT', new THREE.Float32BufferAttribute(g.at, 1)); q.setIndex(g.idx); return q; };

  /* ------------------------------------------------------------------ the coupon as it is printed */
  function print(px, way, ppu, box) {                      // px: { w, h, r }; way: the route, as a pale dotted line to be filled in later
    const k = (phone ? 1760 : 2400) / px.w, [c, x] = cv(Math.round(px.w * k), Math.round(px.h * k)), W = px.w, H = px.h, F = H * FOLD, small = px.w < 500; x.scale(k, k);
    x.fillStyle = '#fbf3df'; x.fillRect(0, 0, W, H);
    let X = 0; SHARE.forEach((s, i) => { x.fillStyle = hex(WALL[i]); x.fillRect(X, 0, s * W + 0.5, F); X += s * W; });
    /* the years, as large as the narrowest wall allows */
    const size = Math.min(F * 0.24, SHARE[0] * W * 0.36); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; X = 0;
    ['2026', '2029', '2032', '2035'].forEach((y, i) => { x.font = `700 ${size}px "Comic Sans MS","Chalkboard SE","Comic Neue",cursive`; x.fillStyle = ['#d9532a', '#0f7a5a', '#3f4ba6', '#ffe066'][i]; x.fillText(y, X + SHARE[i] * W / 2, F * 0.065 + size * 0.80); X += SHARE[i] * W; });
    /* the way, not yet walked */
    x.lineCap = 'round'; x.strokeStyle = 'rgba(45,48,71,.34)'; x.lineWidth = small ? 1.1 : 1.7; x.setLineDash(small ? [0.1, 3.4] : [0.1, 5.4]); x.beginPath(); for (const { p } of way.out) p.forEach(([a, d], i) => { const q = [(a - box.x + box.w) * ppu, F + d * ppu]; i ? x.lineTo(...q) : x.moveTo(...q); }); x.stroke();      // all in one go, so that nothing gets darker where the lines meet
    /* dashes all around, and between the walls */
    x.lineCap = 'butt'; x.strokeStyle = '#e76f51'; x.lineWidth = small ? 2.4 : 3.5; x.setLineDash(small ? [9, 6] : [14, 9]); x.beginPath(); x.roundRect(1.75, 1.75, W - 3.5, H - 3.5, R); x.stroke();
    X = 0; for (const s of SHARE.slice(0, 3)) { X += s * W; x.beginPath(); x.moveTo(X, 4); x.lineTo(X, F); x.stroke(); }
    x.strokeStyle = 'rgba(45,48,71,.35)'; x.lineWidth = 1.6; x.setLineDash([3, 5]); x.beginPath(); x.moveTo(6, F); x.lineTo(W - 6, F); x.stroke();
    if (coupon) coupon.dispose(); coupon = tex(c); return coupon;
  }

  /* ------------------------------------------------------------------ scenery: more paper in front of the walls. Lying flat it is a card with layers; standing, the layers move apart */
  function layer(i, shape, colour, out, o = {}) { const g = P.cut(shape, 0.006, 20); g.rotateX(-PI / 2); const m = P.put(g, (skin[i + JSON.stringify([colour, o])] ||= P.card(colour, { thru: 0.45, glow: 0.10, own: own[i], ...o })), flaps[i].hinge); g.computeBoundingBox(); const { min, max } = g.boundingBox, w = flaps[i].w, fit = Math.min(1, w / (max.x - min.x)); layers.push({ m, i, out, low: 0.0013 * (1 + layers.filter((q) => q.i === i).length), fit, x: fit < 1 ? -min.x * fit : 0 }); return m; }
  function scenery(w, h) {                                 // w: the four widths, h: how high the walls are
    for (const { on: i, shape, colour, out, o, lit, tide } of P.scenery(w, h)) {
      const m = layer(i, shape, colour, out, o); if (tide !== undefined) waves.push([m, tide]);
      if (lit) S.instances(P.box(0.0072, 0.0014, 0.0112, 0.0005), P.col(0xffe9a0, { thru: 0.8, glow: 1.15 }), lit.map(([x, y]) => [x, 0.0036, -y, 1, 0]), m).castShadow = false;
    }
  }

  function build(box, px, ppu) {                           // box = the coupon in desk units: x, z of its middle, half width, half depth
    R = px.r; group.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); group.clear(); flaps.length = props.length = anchors.length = layers.length = waves.length = 0;
    const W = box.w * 2, H = box.h * 2, hz = box.z - box.h + H * FOLD, wall = wallH = H * FOLD, r = R / px.w * W, D = H - wall, left = box.x - box.w, xs = [], ws = SHARE.map((s) => s * W); SHARE.reduce((a, s) => (xs.push(a), a + s * W), left);
    const door = { x: ws[3] * 0.085, pitch: ws[3] * 0.172, w: ws[3] * 0.122, h: wall * 0.60 }, way = route(xs, ws, D, [0, 1, 2, 3, 4].map((d) => xs[3] + door.x + d * door.pitch + door.w / 2)), map = print(px, way, ppu, box); printed.forEach((m) => { m.map = map; }); let x0 = left;
    GEL[0] = hz; GEL[1] = wall; GEL[3] = YP; GEL[7] = 0.16;
    /* floor */
    const fo = new THREE.Shape(); fo.moveTo(0, 0); fo.lineTo(W, 0); fo.lineTo(W, -D + r); fo.absarc(W - r, -D + r, r, 0, -PI / 2, true); fo.lineTo(r, -D); fo.absarc(r, -D + r, r, -PI / 2, -PI, true); fo.closePath();
    const fl = new THREE.ShapeGeometry(fo, 10); { const p = fl.attributes.position, uv = fl.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W, 1 - FOLD + p.getY(i) / H); } fl.rotateX(-PI / 2);
    const floor = P.put(fl, printed[0], group, false); floor.position.set(x0, YP + 0.0012, hz);
    SHARE.forEach((s, i) => {
      const w = s * W, hinge = new THREE.Group(); hinge.position.set(x0, YP + 0.0014, hz); group.add(hinge);
      /* a wall: built lying on the paper, its foot on the fold */
      const o = new THREE.Shape(), rl = i === 0 ? r : 0, rr = i === 3 ? r : 0; o.moveTo(0, 0); o.lineTo(w, 0); o.lineTo(w, wall - rr); if (rr) o.absarc(w - rr, wall - rr, rr, 0, PI / 2, false); o.lineTo(rl, wall); if (rl) o.absarc(rl, wall - rl, rl, PI / 2, PI, false); o.closePath();
      if (i === 3) for (let d = 0; d < 5; d++) { const h = new THREE.Path(), a = door.x + d * door.pitch; h.moveTo(a, 0.004); h.lineTo(a, door.h); h.lineTo(a + door.w, door.h); h.lineTo(a + door.w, 0.004); h.closePath(); o.holes.push(h); }
      const geo = new THREE.ShapeGeometry(o, 10), p = geo.attributes.position, uv = geo.attributes.uv; for (let q = 0; q < p.count; q++) uv.setXY(q, (x0 - box.x + box.w + p.getX(q)) / W, 1 - FOLD + p.getY(q) / H);
      const m = P.put(geo, printed[i === 3 ? 2 : 1], hinge, false, i === 3); m.rotation.x = -PI / 2;
      const el = w - rl - rr - 0.004, edge = P.put(new THREE.BoxGeometry(el, 0.0045, 0.004), P.col(GAME.white), hinge, false, false); edge.position.set(rl + el / 2 + 0.002, 0.0002, -wall + 0.002);
      const leaves = [];
      if (i === 3) {
        /* frames, then five doors with two panels each */
        const trim = new THREE.Group(); hinge.add(trim); for (let d = 0; d < 5; d++) { const a = door.x + d * door.pitch, t = 0.0048; for (const [bw, bh, X, Z] of [[t, door.h + t, a - t / 2, (door.h + t) / 2], [t, door.h + t, a + door.w + t / 2, (door.h + t) / 2], [door.w + t * 2, t, a + door.w / 2, door.h + t / 2]]) P.put(P.box(bw, 0.0052, bh, 0.0008), P.col(0x5a659c, { thru: 0 }), trim, false).position.set(X, 0.0026, -Z); } P.fuse(trim);
        for (let d = 0; d < 5; d++) { const leaf = new THREE.Group(), tone = new THREE.Color(ENDS[d]).multiplyScalar(d === 4 ? 1.9 : 0.72).getHex(), dh = door.h - 0.008; leaf.position.set(door.x + d * door.pitch, 0.001, -0.005); hinge.add(leaf);
          const g = P.box(door.w - 0.002, 0.0050, dh, 0.001); g.translate(door.w / 2, 0, -dh / 2); P.put(g, P.col(ENDS[d], { thru: 0.35 }), leaf);
          for (const [a, b] of [[0.075, 0.44], [0.52, 0.93]]) { const q = P.box(door.w * 0.62, 0.0018, dh * (b - a), 0.0006); q.translate(door.w / 2, 0.0030, -dh * (a + b) / 2); P.put(q, P.col(tone, { thru: 0.25 }), leaf, false); }
          const knob = P.put(new THREE.SphereGeometry(0.0056, 10, 8), P.col(GAME.yellow), leaf, false); knob.position.set(door.w * 0.86, 0.006, -dh * 0.47); P.fuse(leaf); leaves.push(leaf); }
        /* what is behind them */
        light = new THREE.Mesh(new THREE.PlaneGeometry(door.pitch * 5, door.h + 0.01).rotateX(-PI / 2), behind); light.position.set(door.x - (door.pitch - door.w) / 2 + door.pitch * 2.5, -0.012, -(door.h + 0.01) / 2); hinge.add(light);
        /* stars: holes pricked in the paper, the lamp behind it */
        const list = []; for (let q = 0; q < 90 && list.length < (phone ? 34 : 30); q++) { const X = (0.03 + 0.94 * rnd()) * w, Y = wall * (0.63 + 0.34 * rnd()), mid = Math.abs(X - w / 2) < w * 0.30 && Y > wall * 0.735 && Y < wall * 0.96; if (!mid && list.every((o_) => Math.hypot(o_[0] - X, o_[2] + Y) > 0.035)) list.push([X, 0.0016, -Y, 0.55 + rnd() * rnd() * 1.6, 0]); }
        stars = S.instances(new THREE.CircleGeometry(0.0021, 10).rotateX(-PI / 2), starry, list, hinge);
      }
      flaps.push({ hinge, leaves, x: x0, w, up: 0 }); GEL[8 + i] = x0; [tint[i].r, tint[i].g, tint[i].b].forEach((q, n) => { GEL[24 + i * 4 + n] = q; });
      if (i === 3) { GEL[12] = x0 + w; GEL[13] = x0 + door.x; GEL[14] = door.pitch; GEL[15] = door.w; GEL[16] = door.h; }
      anchors.push({ x: x0 + w / 2, z: box.z + box.h, w }); x0 += w;
    });
    scenery(ws, wall);
    /* the route and its stops; the line of the scissors */
    { const y = YP + 0.0022, g = bands(way.out, y, hz, 0.0048, 0.0082); way.stop.forEach(([p, h, k]) => dot(g, p, h, k, y + 0.0022, hz)); const m = P.put(solid(g), lineMat, group, false); m.frustumCulled = false; m.renderOrder = -8; group.userData.way = way;
      const top = -wall + 0.003, right = left + W, arc = (cx, a0, a1) => { const q = []; for (let i = 0; i <= 8; i++) { const a = mix(a0, a1, i / 8); q.push([cx + Math.cos(a) * r, top + r - Math.sin(a) * r]); } return q; }, slit = [[right + 0.05, top + r * 0.4], ...arc(right - r, 0.9, PI / 2), ...arc(left + r, PI / 2, PI), [left, -0.002]];
      const s = P.put(solid(bands([{ c: 0x20140c, w: 1, p: slit, t: (q) => right + 0.05 - q[0] }], YP + 0.0040, hz, 0.0030, 0.0030)), slitMat, group, false); s.frustumCulled = false; group.userData.cut = { x0: right + 0.05, x1: left, z: hz + top }; }
    /* the things on the stages: [wall, thing, x (0…1 of the wall), distance from the wall, turn, size, how it comes up, delay] */
    const on = (i, g, u, d, turn, size, way_, late) => { const n = new THREE.Group(); n.position.set(flaps[i].x + flaps[i].w * u, YP + 0.0016, hz + d); P.fuse(g); g.rotation.y += turn; g.scale.multiplyScalar(size); n.add(g); group.add(n); props.push({ n, g, i, way: way_, late }); return n; };
    on(0, P.signpost(), 0.80, 0.115, -0.10, 1.0, 'fold', 0.10); on(0, P.cap(), 0.37, 0.175, 0.16, 0.92, 'grow', 0.0);
    on(1, P.laptop(), 0.225, 0.090, 0.14, 0.86, 'grow', 0.0); on(1, P.draft(), 0.495, 0.200, -0.26, 0.70, 'grow', 0.10); on(1, P.scooter(), 0.755, 0.150, -0.24, 0.80, 'fold', 0.20);
    const cloud = P.storm(true), big = Math.min(1.12, 0.80 * wall / 0.552), up_ = wall * 0.735 - 0.196 * big;      // right under the year
     bolt = cloud.userData.bolt; storm = on(2, cloud, 0.50, 0.135, 0, big, 'hang', 0.0); storm.position.y += up_; storm.children[0].userData.hang.forEach(([a, b, c]) => P.thread([a * big, b * big, c * big], [a * big * 0.96, wall - up_ - 0.004, -0.131], storm));      // tied to the top of the wall
    rain = P.rain(phone ? 24 : 40, 0.34 * big, up_ - 0.014, 0.14); on(2, rain, 0.50, 0.135, 0, 1, 'drop', 0.18);
    built = true;
  }

  /* open: how far each wall is up; doors: how far the five doors are; walk: how far along the route we are (0…3); cut: how far the scissors have come */
  function up({ open, doors, front, cut }, clock = 0) {
    const any = open.some((k) => k > 0), way = group.userData.way, c = group.userData.cut, pull = 1 - Math.exp(-clamp(clock - was, 0, 0.1) * 9); was = clock;
    near.forEach((k, d) => { near[d] = k + ((d === touched ? 1 : 0) - k) * pull; shine[d] = BEHIND[d] * (1 + 0.55 * near[d]); }); group.visible = built; GEL[2] = any ? 1 : 0;
    uCut.value = cut > 0 ? cut * (c.x0 - c.x1 + 0.02) : -9; uT.value = front;
    flaps.forEach((f, i) => { const k = open[i], a = ease(k, 0, 0.72) * (PI / 2 - 0.05) + 0.05 * Math.sin(ease(k, 0.60, 1) * PI); f.up = a; f.hinge.rotation.x = a; GEL[20 + i] = a; own[i].value.setRGB(1, 1, 1).lerp(tint[i], ease(a, 0.03, 0.5)); f.leaves.forEach((l, d) => { const u = (doors - d * 0.10) / 0.60; l.rotation.z = spring(u) * (u > 0 ? 1.05 + 0.09 * ((d * 2) % 5) + 0.42 * near[d] : 0); }); });
    shine.forEach((k, d) => { const q = k * ease((doors - d * 0.10) / 0.55, 0, 1); if (d < 4) GEL[27 + d * 4] = q; else GEL[40] = q; }); uBehind.value = ease(doors, 0.02, 0.5); if (light) light.visible = stars.visible = open[3] > 0.15;
    for (const l of layers) { const k = open[l.i], e = ease(k, 0.04, 0.45); l.m.scale.y = mix(0.20, 1, e); l.m.scale.x = mix(l.fit, 1, e); l.m.position.x = l.x * (1 - e); l.m.position.y = mix(l.low, l.out, ease(k, 0.30, 0.95));      // as long as the wall lies there they are print: thin, and no wider than it
      l.m.castShadow = k < 0.35; l.m.receiveShadow = k < 0.5; }      // standing, they have the lamp behind them and nothing between
    for (const [m, i] of waves) m.position.x += ease(open[2], 0.45, 0.9) * 0.010 * Math.sin(clock * (0.75 + 0.16 * i) + i * 2.1);
    if (rain && open[2] > 0.4) rain.userData.fall(clock); if (storm) { const f = (clock * 0.155) % 1; storm.rotation.z = 0.012 * Math.sin(clock * 0.7); bolt.value = 0.45 + 2.6 * Math.exp(-Math.pow((f - 0.5) / 0.008, 2)) + 1.5 * Math.exp(-Math.pow((f - 0.535) / 0.010, 2)); }      // every six seconds or so it lightens, once and a half
    for (const p of props) { const u = (open[p.i] - 0.40 - p.late) / 0.40, k = spring(u); p.n.visible = u > 0.01; if (!p.n.visible) continue;
      if (p.way === 'fold') p.n.rotation.x = (1 - k) * 1.45; else if (p.way === 'grow') { const e = clamp(u * 1.6); p.n.scale.set(mix(0.86, 1, e), Math.max(0.02, k), mix(0.86, 1, e)); } else if (p.way === 'hang') { p.n.scale.setScalar(mix(0.6, 1, k)); p.g.position.y = (1 - k) * 0.12; } else p.n.scale.y = clamp(u); }
    return any;
  }
  /* where door d is: lower left and upper right corner, for the page, which lays a link over it */
  const door = (d, a, b) => { const x = GEL[13] + d * GEL[14]; a.set(x, YP, GEL[0]); b.set(x + GEL[15], YP + GEL[16], GEL[0]); };
  /* where the route begins, and how far it is drawn when the camera rests at each of the four stages */
  const goals = () => { const r = group.userData.way, e = (i) => flaps[i].x + flaps[i].w; return [r.start[0] - 0.05, e(0) + 0.03, e(1) + 0.02, flaps[3].x - 0.01, r.end + 0.4]; };
  return { group, build, up, anchors, door, goals, point(d) { touched = d; }, get cut() { return group.userData.cut; }, get hinge() { return GEL[0]; }, get wall() { return wallH; } };
}
