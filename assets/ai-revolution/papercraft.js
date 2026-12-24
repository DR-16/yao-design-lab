/* The AI Revolution · things cut out of coloured paper, in the game's own colours. 1 unit = 10 cm.

   card(colour) is the paper: a little fibre, a lighter cut edge, and light that shines through when the lamp is behind it.
   Everything here is an object from the game; there are no people in it. */

import { THREE, PI, V2, V3, mix, clamp } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const GAME = { peach: 0xffe5b4, mint: 0xb5ead7, lavender: 0xc7ceea, coral: 0xe76f51, navy: 0x2d3047, yellow: 0xffe066, pink: 0xff9aa2, white: 0xfffaf0, blue: 0xdce6ff, rose: 0xffe5ec, green: 0xd4f4dd };
export const ENDS = [0xf4a261, 0x06a77d, 0x5a6377, 0xe63946, 0x212529];

export function makeCraft(S) {
  const { std, cv, tex, rnd, phone } = S, TAU = PI * 2, seg = (n) => (phone ? Math.max(6, Math.round(n * 0.6)) : n);
  const put = (geo, mat, parent, cast = true, recv = true) => S.add(geo, mat, parent, cast, recv);

  const pulp = { value: S.bake(512, 512, 'vec2 p=vUv*.62; c=vec3(fbm(p*46.+3.*vn(p*9.)),fbm(p*9.),vn(p*330.));', { colorSpace: THREE.NoColorSpace }) };
  /* thru: how much of the lamp comes out on the other side. slack: a card is thin, and its own back must not throw a shadow on
     its front; what only lies there gets 0, so that shadows stay close. own: the colour of the light that reaches it, if known */
  function card(hex, { thru = 0.42, map = null, rough = 0.92, env = 0.22, side = THREE.DoubleSide, glow = 0, many = false, slack = phone ? 0.0024 : 0.0017, own = null } = {}) {
    const m = std({ color: hex, map, roughness: rough, side, vertexColors: many }, env), u = { uThru: { value: thru }, uGlow: { value: glow } }; if (own) u.uOwn = own;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u); sh.uniforms.tPulp = pulp;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPp;' + (many ? 'attribute vec2 aThru; varying vec2 vThru;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvPp=position;' + (many ? 'vThru=aThru;' : ''));
      sh.fragmentShader = `#define SLACK ${slack.toFixed(4)}\n${own ? 'uniform vec3 uOwn;\n#define OWNGEL uOwn\n' : ''}` + sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tPulp; varying vec3 vPp; ${many ? 'varying vec2 vThru;\n#define uThru vThru.x\n#define uGlow vThru.y' : 'uniform float uThru,uGlow;'}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 fp=vPp.xy+vPp.z*vec2(.7,.6); vec3 pu=texture2D(tPulp,fp/.62).rgb; float fib=pu.r, mott=pu.g; diffuseColor.rgb*=.94+.05*pu.b+.05*fib;`)
        .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
          { vec3 deep=pow(max(material.diffuseColor,vec3(.0001)),vec3(1.35))*(.76+.44*mix(fib,mott,.4));       // the way through: a bit more colour, and you see how the pulp lies
            reflectedLight.directDiffuse+=saturate(-dot(geometryNormal,directLight.direction)*.9+.1)*step(dot(geometryNormal,directLight.direction),0.)*directLight.color*uThru*deep*RECIPROCAL_PI*1.9;
            reflectedLight.indirectDiffuse+=deep*uGlow; }`);
    };
    m.customProgramCacheKey = () => 'card' + many + slack + !!own; m.userData.u = u; return m;
  }
  const paper = {}; const col = (hex, o) => (paper[hex + JSON.stringify(o || '')] ||= card(hex, o)), once = (name, make) => (paper[name] ||= make());      // the stages are built again with every new size and language; what they are made of is not

  /* glue a finished thing together: all its plain card in one piece, everything else by material. Same look, far fewer pieces to draw */
  let blend = null;
  function fuse(g) {
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), bins = new Map(), M = new THREE.Matrix4(), c = new THREE.Color();
    g.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || Array.isArray(m.material) || !m.visible || m.userData.alone) return; const plain = m.material.userData.u && !m.material.map, key = (plain ? 'card' : m.material.uuid) + m.castShadow + m.receiveShadow; if (!bins.has(key)) bins.set(key, []); bins.get(key).push(m); });
    for (const list of bins.values()) {
      const plain = list[0].material.userData.u && !list[0].material.map; if (list.length < 2 && !plain) continue;
      const parts = list.map((m) => { const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), n = q.attributes.position.count; for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal' && !(a === 'uv' && !plain)) q.deleteAttribute(a); q.applyMatrix4(M.multiplyMatrices(inv, m.matrixWorld)); q.clearGroups();
        if (plain) { c.copy(m.material.color); const u = m.material.userData.u, k = new Float32Array(n * 3), t = new Float32Array(n * 2); for (let i = 0; i < n; i++) { k[i * 3] = c.r; k[i * 3 + 1] = c.g; k[i * 3 + 2] = c.b; t[i * 2] = u.uThru.value; t[i * 2 + 1] = u.uGlow.value; } q.setAttribute('color', new THREE.BufferAttribute(k, 3)); q.setAttribute('aThru', new THREE.BufferAttribute(t, 2)); } return q; });
      const one = put(mergeGeometries(parts), plain ? (blend ||= card(0xffffff, { many: true })) : list[0].material, g, list[0].castShadow, list[0].receiveShadow); one.layers.mask = list[0].layers.mask; list.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); }); parts.forEach((q) => q.dispose());
    }
    return g;
  }

  const shape = (pts) => { const s = new THREE.Shape(); pts.forEach((p, i) => { if (!i) s.moveTo(p[0], p[1]); else if (p.length === 2) s.lineTo(p[0], p[1]); else if (p.length === 4) s.quadraticCurveTo(...p); else s.bezierCurveTo(...p); }); s.closePath(); return s; };
  /* a shape cut from card of thickness t, centred on z = 0 */
  const cut = (s, t = 0.007, curve = 14) => { const g = new THREE.ExtrudeGeometry(s, { depth: t - 0.0016, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 1, curveSegments: seg(curve) }); g.translate(0, 0, -t / 2 + 0.0008); return g; };
  const box = (w, h, d, r = 0.0014) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
  const disc = (r, t = 0.007) => { const g = new THREE.CylinderGeometry(r, r, t, seg(36)); g.rotateX(PI / 2); return g; };
  const at = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
  const thread = (a, b, parent, r = 0.0011) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), m = put(new THREE.CylinderGeometry(r, r, d.length(), 5), col(GAME.white), parent, false, false); m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m; };

  /* ---------------------------------------------------------------- 2026 */
  function cap() {
    const g = new THREE.Group(), navy = col(0x414a78, { thru: 0.16 }), gold = col(GAME.yellow);
    const book = (w, h, d, hex, y, turn) => { const b = new THREE.Group(); b.position.y = y; b.rotation.y = turn; g.add(b); at(put(box(w, 0.006, d), col(hex), b), 0, 0.003, 0); at(put(box(w, 0.006, d), col(hex), b), 0, h - 0.003, 0); at(put(box(0.006, h, d), col(hex), b), -w / 2 + 0.003, h / 2, 0); at(put(box(w - 0.016, h - 0.014, d - 0.018), col(GAME.white), b), 0.004, h / 2, 0); };
    book(0.27, 0.050, 0.19, GAME.coral, 0, 0.12); book(0.25, 0.042, 0.21, GAME.mint, 0.050, -0.16);
    const hat = new THREE.Group(); at(hat, 0.0, 0.1035, -0.004, 0.10, 0.30, -0.05); g.add(hat);      // the band stands on the upper book, front edge down
    const band = new THREE.CylinderGeometry(0.088, 0.096, 0.072, seg(40), 1, true); at(put(band, navy, hat), 0, 0.036, 0);
    at(put(box(0.262, 0.008, 0.262, 0.002), navy, hat), 0, 0.077, 0, 0, PI / 4, 0);
    at(put(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 18), gold, hat), 0, 0.085, 0);
    const cord = new THREE.CatmullRomCurve3(V3([[0, 0.086, 0], [0.07, 0.085, 0.050], [0.130, 0.083, 0.092], [0.150, 0.066, 0.104], [0.153, 0.020, 0.107]])); put(new THREE.TubeGeometry(cord, seg(30), 0.0038, 6), gold, hat);
    at(put(new THREE.CylinderGeometry(0.008, 0.009, 0.014, 12), gold, hat), 0.153, 0.016, 0.107); at(put(new THREE.CylinderGeometry(0.0085, 0.0165, 0.052, 14, 1, true), gold, hat), 0.153, -0.016, 0.107);
    return g;
  }
  /* three ways to go, in the colours of the game's three answers: computers, writing, deliveries */
  function signpost() {
    const g = new THREE.Group(), white = col(GAME.white, { thru: 0.2 }), arrow = (l, h) => shape([[-l * 0.42, -h / 2], [l * 0.40, -h / 2], [l * 0.58, 0], [l * 0.40, h / 2], [-l * 0.42, h / 2]]);
    at(put(box(0.014, 0.40, 0.010), col(0xf3e3c6), g), 0, 0.20, 0); at(put(box(0.075, 0.008, 0.055), col(0xe8cfa6), g), 0, 0.004, 0);
    const bar = (l, x, y, turn, p, w = 0.0042) => at(put(box(l, w, 0.0024, 0.0008), white, p, false), x, y, 0.0045, 0, 0, turn), icon = [
      (p) => { bar(0.017, -0.026, 0.0058, 0.72, p); bar(0.017, -0.026, -0.0058, -0.72, p); bar(0.030, -0.001, 0, 1.25, p); bar(0.017, 0.024, 0.0058, -0.72, p); bar(0.017, 0.024, -0.0058, 0.72, p); },
      (p) => { bar(0.034, -0.004, 0.002, 0.62, p, 0.0085); bar(0.0065, -0.0215, -0.0105, 0.62, p, 0.0045); bar(0.036, 0.004, -0.0165, 0, p, 0.0030); },
      (p) => { bar(0.030, 0, 0.0125, 0, p); bar(0.030, 0, -0.0125, 0, p); bar(0.030, -0.0128, 0, PI / 2, p); bar(0.030, 0.0128, 0, PI / 2, p); bar(0.012, 0, 0.0075, PI / 2, p, 0.0070); }];
    [[0.345, 0x5877d6, 0.12, 1], [0.275, 0xe76f51, -0.14, -1], [0.205, 0x2f9e7a, 0.06, 1]].forEach(([y, hex, turn, dir], i) => {
      const a = new THREE.Group(); at(a, 0.030 * dir, y, 0.0095, 0, turn, 0); g.add(a); const m = put(cut(arrow(0.158, 0.058), 0.006), col(hex), a); if (dir < 0) m.rotation.y = PI; const k = new THREE.Group(); k.position.x = 0.008 * dir; a.add(k); icon[i](k); });
    return g;
  }

  /* ---------------------------------------------------------------- 2029: one thing for each of the three paths */
  function laptop() {
    const g = new THREE.Group(), body = col(GAME.white), navy = col(GAME.navy, { thru: 0.12 }), W = 0.27, D = 0.18;
    const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
    at(put(cut(rr(W, D, 0.016), 0.012), body, g), 0, 0.007, D / 2, -PI / 2, 0, 0);
    const keys = []; for (let r = 0; r < 4; r++) for (let k = 0; k < 11; k++) keys.push([(k - 5) * 0.0205, 0.0142, 0.030 + r * 0.0195]); S.instances(box(0.0165, 0.003, 0.0150, 0.001), navy, keys, g).receiveShadow = true;
    at(put(box(0.075, 0.0022, 0.045, 0.001), col(GAME.lavender), g), 0, 0.0138, 0.142);
    const lid = new THREE.Group(); at(lid, 0, 0.012, 0.002, -0.24, 0, 0); g.add(lid);
    at(put(cut(rr(W, 0.18, 0.016), 0.009), navy, lid), 0, 0.09, 0); at(put(cut(rr(W - 0.026, 0.150, 0.006), 0.004), col(0x23263c, { thru: 0, glow: 0.10 }), lid), 0, 0.092, 0.0062);
    [[0.06, GAME.coral, 0, 0.140], [0.10, GAME.white, 0.018, 0.120], [0.075, GAME.yellow, 0.018, 0.100], [0.045, GAME.coral, 0.036, 0.080], [0.11, GAME.white, 0.018, 0.060], [0.05, GAME.mint, 0, 0.040]].forEach(([l, hex, dx, y]) => at(put(box(l, 0.0085, 0.003, 0.001), col(hex, { glow: 0.35 }), lid, false), -0.105 + dx + l / 2, y, 0.0098));
    return g;
  }
  function draft() {
    const g = new THREE.Group(), w = 0.165, h = 0.220, t = once('draft', () => { const [c, x] = cv(256, 340); x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 256, 340); x.fillStyle = '#2d3047'; x.fillRect(26, 26, 118, 11);
    for (let i = 0; i < 13; i++) { x.globalAlpha = 0.72; x.fillRect(26, 58 + i * 19, i % 5 === 4 ? 110 + rnd() * 40 : 176 + rnd() * 26, 5.5); } x.globalAlpha = 1; x.strokeStyle = '#e76f51'; x.lineWidth = 6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(28, 80); x.lineTo(150, 78); x.moveTo(60, 176); x.bezierCurveTo(20, 170, 20, 206, 90, 204); x.bezierCurveTo(196, 208, 210, 168, 120, 168); x.lineTo(56, 180); x.moveTo(214, 236); x.lineTo(224, 254); x.lineTo(246, 218); x.stroke(); return card(0xffffff, { map: tex(c), thru: 0.3 }); });
    for (let i = 0; i < 7; i++) at(put(box(w, 0.0055, h, 0.0012), col(GAME.white), g), (rnd() - 0.5) * 0.010, 0.003 + i * 0.0054, (rnd() - 0.5) * 0.010, 0, (rnd() - 0.5) * 0.16, 0);
    const top = new THREE.PlaneGeometry(w - 0.003, h - 0.003, 1, 8); top.rotateX(-PI / 2); const p = top.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getZ(i) / h + 0.5; p.setY(i, 0.012 * Math.pow(clamp(1 - v * 2.2), 2)); } top.computeVertexNormals(); at(put(top, t, g), 0.002, 0.0398, 0, 0, 0.05, 0);
    return g;
  }
  function scooter() {
    const g = new THREE.Group(), coral = col(GAME.coral), navy = col(GAME.navy, { thru: 0.10 }), white = col(GAME.white), solid = (s, t, m, z = 0) => at(put(cut(s, t, 16), m, g), 0, 0, z);
    for (const x of [-0.105, 0.128]) { for (const z of [-0.012, 0.012]) at(put(disc(0.0415, 0.010), navy, g), x, 0.0415, z); at(put(disc(0.0185, 0.040), white, g), x, 0.0415, 0); at(put(disc(0.0060, 0.044), coral, g), x, 0.0415, 0); }
    const tail = shape([[-0.168, 0.082], [-0.176, 0.128, -0.142, 0.158], [-0.120, 0.170, -0.050, 0.166], [-0.028, 0.150, -0.022, 0.092], [-0.020, 0.074, -0.004, 0.070], [-0.004, 0.056], [-0.050, 0.056], [-0.062, 0.098, -0.105, 0.098], [-0.146, 0.098, -0.156, 0.070]]); for (const z of [-0.024, 0.024]) solid(tail, 0.006, coral, z); solid(tail, 0.034, coral);
    at(put(box(0.150, 0.014, 0.060), navy, g), 0.046, 0.060, 0);                       // the step between the wheels: dark, or it is lost on the white floor
    const shield = shape([[0.082, 0.060], [0.100, 0.066, 0.104, 0.110], [0.108, 0.160, 0.094, 0.214], [0.108, 0.216], [0.124, 0.160, 0.122, 0.110], [0.120, 0.074, 0.104, 0.054]]); solid(shield, 0.066, coral);
    const fender = new THREE.Shape(); fender.absarc(0.128, 0.0415, 0.056, 0.15, PI * 0.93, false); fender.absarc(0.128, 0.0415, 0.047, PI * 0.93, 0.15, true); solid(fender, 0.036, coral);
    solid(shape([[-0.140, 0.168], [-0.136, 0.186, -0.112, 0.186], [-0.042, 0.184], [-0.022, 0.182, -0.026, 0.166]]), 0.040, navy);
    at(put(new THREE.CylinderGeometry(0.0055, 0.0055, 0.052, 10), white, g), 0.095, 0.232, 0, 0, 0, 0.22); at(put(new THREE.CylinderGeometry(0.0055, 0.0055, 0.120, 10), navy, g), 0.088, 0.256, 0, PI / 2, 0, 0); at(put(disc(0.017, 0.020), col(GAME.yellow, { thru: 0.6 }), g), 0.112, 0.222, 0, 0, PI / 2, 0);
    at(put(box(0.120, 0.105, 0.104, 0.003), col(GAME.yellow), g), -0.108, 0.243, 0); at(put(box(0.128, 0.014, 0.112, 0.003), coral, g), -0.108, 0.300, 0); at(put(box(0.046, 0.046, 0.004), white, g), -0.108, 0.240, 0.054);
    return g;
  }

  /* ---------------------------------------------------------------- 2032 */
  function cloudShape(k) {
    const s = new THREE.Shape(), a = [[-0.17, 0.040, 0.050], [-0.105, 0.085, 0.062], [-0.010, 0.115, 0.076], [0.090, 0.085, 0.062], [0.160, 0.040, 0.046]].map(([x, y, r]) => [x * k, y * k, r * k]);
    s.moveTo(-0.17 * k, -0.010 * k); s.absarc(a[0][0], a[0][1], a[0][2], -PI / 2, PI * 0.60, true); s.absarc(a[1][0], a[1][1], a[1][2], PI * 1.02, PI * 0.46, true); s.absarc(a[2][0], a[2][1], a[2][2], PI * 0.92, PI * 0.10, true); s.absarc(a[3][0], a[3][1], a[3][2], PI * 0.55, 0.0, true); s.absarc(a[4][0], a[4][1], a[4][2], PI * 0.38, -PI / 2, true); s.closePath(); return s;
  }
  function storm(flash = false) {                          // flash: the lightning stays a piece of its own, so that it can light up
    const g = new THREE.Group(), layer = (k, hex, x, y, z, thru) => at(put(cut(cloudShape(k), 0.008, 22), col(hex, { thru }), g), x, y, z);
    layer(1.02, 0x4b5488, 0.030, 0.018, -0.060, 0.40); layer(0.94, 0x7c89c4, -0.050, -0.004, -0.024, 0.46); layer(0.78, 0xb6c2f2, 0.052, -0.022, 0.012, 0.55);
    const bolt = shape([[0.012, 0.0], [0.050, 0.0], [0.022, -0.070], [0.050, -0.070], [-0.022, -0.180], [0.002, -0.094], [-0.026, -0.094]]); const b = at(put(cut(bolt, 0.007), once('bolt', () => card(GAME.yellow, { thru: 0.7, glow: 0.5 })), g), -0.040, -0.010, -0.006); b.userData.alone = flash; if (flash) g.userData.bolt = b.material.userData.u.uGlow;
    g.userData.hang = [[-0.10, 0.10, -0.060], [0.14, 0.09, -0.060], [-0.12, 0.07, -0.024], [0.0, 0.09, -0.024], [0.03, 0.06, 0.012], [0.12, 0.03, 0.012]];      // where the threads are tied
    return g;
  }
  /* rain: thin strips of paper, falling. fall(clock) puts every one where it is at that second */
  function rain(n, w, h, d) {
    const g = new THREE.Group(), geo = box(0.0058, 1, 0.0024, 0.0008), sets = [0xffffff, 0x4f63b8, 0x7f95e6].map((hex) => ({ hex, list: [] })), o = new THREE.Object3D(), lean = 0.17;
    for (let i = 0; i < n; i++) sets[i % 3].list.push([(rnd() - 0.5) * w, (rnd() - 0.5) * d, 0.045 + rnd() * 0.075, rnd(), 0.30 + rnd() * 0.16]);
    for (const q of sets) { q.m = new THREE.InstancedMesh(geo, col(q.hex, { thru: 0.5, glow: 0.06 }), q.list.length); q.m.castShadow = true; q.m.frustumCulled = false; g.add(q.m); }
    g.userData.fall = (clock) => { for (const { m, list } of sets) { list.forEach(([x, z, l, p, v], i) => { const u = (p + clock * v) % 1, y = h * (1 - u); o.position.set(x + (y - h) * lean * 0.55, Math.max(y, l * 0.5 * clamp((1 - u) * 14)), z); o.rotation.set(0, 0, -lean); o.scale.set(1, l * clamp(u * 9) * clamp((1 - u) * 14) + 1e-4, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; } };
    g.userData.fall(0); return g;
  }

  /* ---------------------------------------------------------------- what stands behind the things: hills, a city, a tide.
     w = how wide the four walls are, h = how high. Gives back [{ on: which wall, shape, colour, out: how far in front of it }] */
  function scenery(w, h) {
    const list = [], poly = (p) => { const s = new THREE.Shape(); p.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); s.closePath(); return s; }, add = (on, shape, colour, out, o, more) => list.push({ on, shape, colour, out, o, ...more });
    /* 2026: morning behind the mountains */
    { const W = w[0], sun = new THREE.Shape(), at_ = ([a, b]) => [a * W, b * h]; sun.absarc(W * 0.33, h * 0.47, W * 0.155, 0, PI * 2); add(0, sun, 0xfff3c4, 0.010, { thru: 0.8, glow: 0.55 });
      add(0, poly([[0, 0], ...[[0, 0.30], [0.09, 0.41], [0.17, 0.34], [0.31, 0.53], [0.43, 0.38], [0.52, 0.44], [0.66, 0.31], [0.80, 0.46], [0.91, 0.35], [1, 0.40]].map(at_), [W, 0]]), 0xf4bd8e, 0.030);
      for (const q of [[[0.265, 0.468], [0.31, 0.53], [0.352, 0.4775], [0.333, 0.468], [0.316, 0.486], [0.292, 0.462]], [[0.752, 0.409], [0.80, 0.46], [0.842, 0.418], [0.822, 0.405], [0.802, 0.424], [0.776, 0.401]]]) add(0, poly(q.map(at_)), 0xfff6e2, 0.0335, { thru: 0.7, glow: 0.25 });      // snow on the two highest
      const hill = new THREE.Shape(); hill.moveTo(0, 0); hill.lineTo(0, 0.17 * h); hill.bezierCurveTo(W * 0.16, 0.30 * h, W * 0.30, 0.29 * h, W * 0.46, 0.19 * h); hill.bezierCurveTo(W * 0.62, 0.10 * h, W * 0.80, 0.27 * h, W, 0.21 * h); hill.lineTo(W, 0); hill.closePath(); add(0, hill, 0xe59c72, 0.052); }
    /* 2029: a city, a few windows still lit. A house = [from, to, height, roof] */
    { const W = w[1], street = (houses) => { const p = [[0, 0]]; for (const [a, b, t, roof] of houses) { if (roof === 1) p.push([a, t - 0.03], [b, t]); else if (roof === 2) p.push([a, t - 0.035], [a + (b - a) * 0.28, t - 0.035], [a + (b - a) * 0.28, t], [a + (b - a) * 0.72, t], [a + (b - a) * 0.72, t - 0.035], [b, t - 0.035]); else if (roof === 3) p.push([a, t], [(a + b) / 2 - 0.004, t], [(a + b) / 2 - 0.004, t + 0.10], [(a + b) / 2 + 0.004, t + 0.10], [(a + b) / 2 + 0.004, t], [b, t]); else p.push([a, t], [b, t]); } p.push([1, 0]); return poly(p.map(([a, b]) => [a * W, b * h])); };
      add(1, street([[0, 0.10, 0.40], [0.10, 0.19, 0.55, 2], [0.19, 0.30, 0.46], [0.30, 0.40, 0.60, 3], [0.40, 0.52, 0.48, 1], [0.52, 0.61, 0.57], [0.61, 0.73, 0.44, 2], [0.73, 0.82, 0.62, 1], [0.82, 0.92, 0.50], [0.92, 1, 0.42]]), 0x86d6b8, 0.022);
      const near = [[0, 0.13, 0.30, 1], [0.13, 0.24, 0.39], [0.24, 0.38, 0.27, 2], [0.38, 0.47, 0.42], [0.47, 0.60, 0.32, 1], [0.60, 0.70, 0.37, 2], [0.70, 0.84, 0.26], [0.84, 0.93, 0.40], [0.93, 1, 0.31]], lit = [];
      for (const [a, b, t] of near) { const n = Math.max(2, Math.floor((b - a) * W / 0.0165)), rows = Math.floor((t - 0.09) * h / 0.024); for (let r = 0; r < rows; r++) for (let q = 0; q < n; q++) if (rnd() < 0.42) lit.push([a * W + (q + 0.5) * (b - a) * W / n, t * h - 0.040 - r * 0.024]); }
      add(1, street(near), 0x5dba9b, 0.048, undefined, { lit }); }
    /* 2032: a tide. "Whatever you chose, it reaches you too." Three rows of waves */
    { const W = w[2], k = Math.min(1.35, h / 0.548), row = (n, base, high) => { const s = new THREE.Shape(), p = (W + 0.024) / n; s.moveTo(-0.012, 0); s.lineTo(-0.012, base); for (let i = 0; i < n; i++) { const a = -0.012 + i * p; s.bezierCurveTo(a + p * 0.30, base, a + p * 0.44, base + high * 0.96, a + p * 0.76, base + high); s.bezierCurveTo(a + p * 0.92, base + high * 0.98, a + p * 0.95, base + high * 0.62, a + p * 0.82, base + high * 0.60); s.bezierCurveTo(a + p * 0.84, base + high * 0.20, a + p * 0.94, base, a + p, base); } s.lineTo(W + 0.012, base); s.lineTo(W + 0.012, 0); s.closePath(); return s; };
      [[3, 0.072, 0.060, 0x98a5ea, 0.050], [4, 0.042, 0.052, 0x6d7cd2, 0.100], [3, 0.014, 0.050, 0x4754a6, 0.150]].forEach(([n, b, t, c, d], i) => add(2, row(n, b * k, t * k), c, d, { thru: 0.40, glow: 0.10 }, { tide: i })); }
    return list;
  }

  /* ---------------------------------------------------------------- the five endings, each on its own tab */
  function trophy() {                                      // two outlines slotted into each other, the way paper models are made
    const g = new THREE.Group(), m = col(ENDS[0], { thru: 0.5 }), dark = col(0xd9803a, { thru: 0.4 });
    const cup = shape([[-0.060, 0], [0.060, 0], [0.060, 0.018], [0.030, 0.026], [0.026, 0.040, 0.014, 0.052], [0.014, 0.090], [0.070, 0.106, 0.092, 0.175], [0.098, 0.230], [-0.098, 0.230], [-0.092, 0.175], [-0.070, 0.106, -0.014, 0.090], [-0.014, 0.052], [-0.026, 0.040, -0.030, 0.026], [-0.060, 0.018]]);
    for (let i = 0; i < 4; i++) at(put(cut(cup, 0.007, 18), i % 2 ? dark : m, g), 0, 0, 0, 0, i * PI / 4 + 0.35, 0);
    for (const s of [-1, 1]) { const h = new THREE.TorusGeometry(0.036, 0.0075, 6, seg(24), PI * 1.15); at(put(h, m, g), 0.092 * s, 0.180, 0, 0, s < 0 ? PI : 0, -PI * 0.55); }
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.0135 : 0.030, a = PI / 2 + i * PI / 5; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); } star.closePath(); at(put(cut(star, 0.006), col(GAME.white), g), 0, 0.172, 0.096, -0.10, 0, 0);
    return g;
  }
  function sprout() {
    const g = new THREE.Group(), pot = col(0xd98a5e, { thru: 0.3 }), leaf = col(ENDS[1], { thru: 0.65 }), young = col(0x3fc495, { thru: 0.7 });
    at(put(new THREE.CylinderGeometry(0.066, 0.050, 0.088, seg(28), 1, true), pot, g), 0, 0.044, 0); at(put(new THREE.CylinderGeometry(0.073, 0.071, 0.022, seg(28), 1, true), pot, g), 0, 0.092, 0); at(put(new THREE.CircleGeometry(0.066, seg(28)), col(0x4a3426, { thru: 0 }), g, false), 0, 0.090, 0, -PI / 2, 0, 0); at(put(new THREE.CircleGeometry(0.050, 20), pot, g, false), 0, 0.001, 0, -PI / 2, 0, 0);
    const stem = new THREE.CatmullRomCurve3(V3([[0, 0.088, 0], [0.004, 0.130, 0.002], [-0.003, 0.170, 0], [0.002, 0.204, 0]])); put(new THREE.TubeGeometry(stem, 16, 0.0052, 7), leaf, g);
    const blade = (l, w, mat, y, turn, up_) => { const geo = new THREE.PlaneGeometry(1, 1, 12, 6), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) * 2, ww = w * Math.pow(Math.sin(PI * Math.pow(u, 0.72)), 0.9); p.setXYZ(i, u * l, 0.62 * l * u - 0.55 * l * u * u + 0.22 * w * v * v - 0.012 * (1 - Math.abs(v)) * (Math.abs(v) < 0.2 ? 1 : 0), v * ww); } geo.computeVertexNormals(); const m = put(geo, mat, g); at(m, 0, y, 0, 0, turn, up_); return m; };
    blade(0.120, 0.036, young, 0.200, 0.35, 0.18); blade(0.112, 0.034, leaf, 0.198, PI + 0.30, 0.16); blade(0.062, 0.018, young, 0.150, 2.2, 0.1);
    return g;
  }
  function coffee() {
    const g = new THREE.Group(), white = col(GAME.white, { thru: 0.35 }), sleeve = col(ENDS[2], { thru: 0.22 }), lid = col(0x343b4c, { thru: 0.08 });
    at(put(new THREE.CylinderGeometry(0.068, 0.049, 0.172, seg(36), 1, true), white, g), 0, 0.088, 0); at(put(new THREE.CylinderGeometry(0.0670, 0.0590, 0.070, seg(36), 1, true), sleeve, g), 0, 0.092, 0);
    at(put(new THREE.LatheGeometry(V2([[0.073, 0], [0.0745, 0.004], [0.0745, 0.011], [0.068, 0.014], [0.064, 0.030], [0.060, 0.033], [0, 0.033]]), seg(36)), lid, g), 0, 0.172, 0);
    at(put(disc(0.019, 0.003), white, g, false), 0, 0.092, 0.0625, -0.10, 0, 0);
    return g;
  }
  function calendar() {                                    // eight squares crossed out: eight months on employment insurance
    const g = new THREE.Group(), W = 0.225, H = 0.205, [c, x] = cv(512, 466); x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 512, 466); x.fillStyle = '#e63946'; x.fillRect(0, 0, 512, 92); x.fillStyle = '#fffaf0'; x.fillRect(190, 36, 132, 20);
    x.lineWidth = 5; x.strokeStyle = '#c9c0ae'; for (let i = 0; i < 12; i++) { const X = 28 + (i % 4) * 117, Y = 116 + Math.floor(i / 4) * 112; x.strokeRect(X, Y, 105, 98); }
    x.strokeStyle = '#d62f3d'; x.lineWidth = 11; x.lineCap = 'round'; for (let i = 0; i < 8; i++) { const X = 28 + (i % 4) * 117 + 52, Y = 116 + Math.floor(i / 4) * 112 + 49, j = () => (rnd() - 0.5) * 12; x.beginPath(); x.moveTo(X - 28 + j(), Y - 26 + j()); x.lineTo(X + 28 + j(), Y + 26 + j()); x.moveTo(X + 27 + j(), Y - 27 + j()); x.lineTo(X - 28 + j(), Y + 27 + j()); x.stroke(); }
    const face = card(0xffffff, { map: tex(c), thru: 0.38 }), leg = col(ENDS[3], { thru: 0.4 }), tilt = 0.26, front = new THREE.Group(); at(front, 0, 0, 0.055, -tilt, 0, 0); g.add(front);
    at(put(new THREE.PlaneGeometry(W, H), face, front), 0, H / 2, 0.0045); at(put(box(W + 0.008, H + 0.004, 0.005), col(GAME.white), front), 0, H / 2, 0); const back = new THREE.Group(); at(back, 0, 0, -0.055, tilt, 0, 0); g.add(back); at(put(box(W + 0.008, H + 0.004, 0.005), leg, back), 0, H / 2, 0);
    for (let i = 0; i < 9; i++) at(put(new THREE.TorusGeometry(0.0095, 0.0016, 5, 14), col(GAME.navy, { thru: 0 }), g), (i - 4) * 0.023, H * Math.cos(tilt) + 0.002, 0, 0, PI / 2, 0);
    return g;
  }
  function darkWindow() {
    const g = new THREE.Group(), frame = col(0x737a8c, { thru: 0.10 }), glass = col(0x0e1016, { thru: 0.03, rough: 0.35, env: 1.1 }), W = 0.200, H = 0.250;
    at(put(box(W, H, 0.010), glass, g), 0, H / 2 + 0.022, -0.006); for (const [w, h, X, Y] of [[W + 0.022, 0.018, 0, 0.022], [W + 0.022, 0.018, 0, H + 0.022], [0.018, H, -W / 2, H / 2 + 0.022], [0.018, H, W / 2, H / 2 + 0.022], [0.011, H, 0, H / 2 + 0.022], [W, 0.011, 0, H * 0.56 + 0.022]]) at(put(box(w, h, 0.022, 0.002), frame, g), X, Y, 0);
    at(put(box(W + 0.050, 0.010, 0.060, 0.002), frame, g), 0, 0.010, 0.012);
    const blind = col(0x9aa0b0, { thru: 0.12 }); for (let i = 0; i < 5; i++) at(put(box(W * 0.47, 0.011, 0.0025, 0.0008), blind, g), -W / 4 + 0.002, H + 0.004 - i * 0.0165, 0.008, 0.5, 0, i === 4 ? -0.10 : 0.0);
    return g;
  }

  return { card, col, fuse, shape, cut, box, disc, at, thread, put, cap, signpost, laptop, draft, scooter, storm, rain, scenery, trophy, sprout, coffee, calendar, darkWindow };
}
