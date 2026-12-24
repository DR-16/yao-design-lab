/* The AI Revolution · ordinary things on a school desk, at real size. 1 unit = 10 cm.
   Every function returns a group that lies or stands on y = 0. Used by the desk (scene.js) and by the
   object on the home page (object.js), so nothing in here may change three.js itself. */

import { THREE, PI, V2, V3, mix, clamp } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAU = PI * 2;

export function makeThings(S) {
  const { std, phys, cv, tex, rnd, phone } = S;
  const put = (geo, mat, parent, cast = true, recv = true) => S.add(geo, mat, parent, cast, recv);
  const seg = (n) => (phone ? Math.max(8, Math.round(n * 0.6)) : n);
  const lathe = (pts, n = 48) => new THREE.LatheGeometry(V2(pts), seg(n));
  const tube = (pts, r, n = 60, k = 10, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(V3(pts), closed, 'centripetal'), seg(n), r, k, closed);
  const stand = () => new THREE.Group();

  /* materials several things share */
  const steel = std({ color: 0xc2bfbb, metalness: 1, roughness: 0.33 }, 1.2);
  const dull = std({ color: 0x8f8c88, metalness: 1, roughness: 0.46 }, 0.85);                // for points and blades: no blinding glints when out of focus
  const brass = std({ color: 0xb98c4f, metalness: 1, roughness: 0.34 }, 1.15);
  const dark = std({ color: 0x16141a, roughness: 0.62 }, 0.5);

  /* ------------------------------------------------------------- the red pen
     built standing on its point: the point is the origin, the barrel goes up +y */
  function pen() {
    const g = stand();
    const red = phys({ color: 0xb00c18, roughness: 0.55, specularIntensity: 0.25, clearcoat: 0.30, clearcoatRoughness: 0.24 }, 0.6);
    const grip = std({ color: 0x23090d, roughness: 0.78 }, 0.45);
    const L = 1.46;
    put(lathe([[0, 0], [0.0045, 0.002], [0.006, 0.007], [0.0075, 0.012], [0.009, 0.040], [0.016, 0.062], [0.0175, 0.070], [0.0295, 0.128], [0.0395, 0.186], [0.0405, 0.196], [0.0385, 0.204]], 40), dull, g);
    const ribs = [[0.0385, 0.204], [0.0455, 0.212]];
    for (let i = 0; i < 11; i++) { const y = 0.222 + i * 0.027; ribs.push([0.0485, y], [0.0485, y + 0.0155], [0.0455, y + 0.0185], [0.0455, y + 0.0235]); }
    ribs.push([0.0475, 0.522], [0.0475, 0.534], [0.046, 0.536]);
    put(lathe(ribs, 40), grip, g);
    put(lathe([[0.046, 0.536], [0.0512, 0.538], [0.0520, 0.543], [0.0520, 0.558], [0.0512, 0.563], [0.048, 0.565]], 48), steel, g);
    put(lathe([[0.048, 0.565], [0.0505, 0.568], [0.0515, 0.60], [0.0525, 0.95], [0.0515, 1.205], [0.0505, 1.211], [0.048, 1.213]], 56), red, g);
    put(lathe([[0.048, 1.213], [0.0522, 1.216], [0.0528, 1.221], [0.0528, 1.235], [0.0522, 1.240], [0.049, 1.242]], 48), steel, g);
    put(lathe([[0.049, 1.242], [0.0505, 1.246], [0.0498, 1.34], [0.0465, 1.372], [0.040, 1.386], [0.026, 1.391]], 48), red, g);
    put(lathe([[0.026, 1.391], [0.0268, 1.398], [0.0262, L - 0.010], [0.0225, L - 0.002], [0, L]], 32), steel, g);
    const s = new THREE.Shape(); s.moveTo(-0.0165, 0); s.lineTo(0.0165, 0); s.lineTo(0.0165, 0.345); s.absarc(0, 0.345, 0.0165, 0, PI); s.closePath();
    const clip = new THREE.ExtrudeGeometry(s, { depth: 0.007, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 2, curveSegments: 10 });
    const p = clip.attributes.position;                                                  // it springs away from the barrel, touches it again at the end
    for (let i = 0; i < p.count; i++) { const v = clamp(p.getY(i) / 0.36); p.setZ(i, p.getZ(i) + 0.052 + 0.014 * Math.sin(Math.min(1, v * 1.25) * PI * 0.92) - 0.004 * v); }
    clip.computeVertexNormals(); clip.rotateZ(PI); clip.translate(0, 1.335, 0); put(clip, steel, g);
    put(new RoundedBoxGeometry(0.036, 0.040, 0.030, 2, 0.006), steel, g).position.set(0, 1.322, 0.048);
    g.userData = { length: L, radius: 0.0528, red };
    return g;
  }

  /* ------------------------------------------------------- the yellow pencil
     lies along +x, point at the right. One surface: a hexagon and a cone, whichever is thinner. */
  function pencil(L = 1.74, paint = '#edb51f') {
    const g = stand(), A = 0.0355, SLOPE = 0.182, HEX = 72, sect = PI / 3, flat = (a) => A / Math.cos(((a % sect) + sect) % sect - sect / 2) * 0.965 + 0.0012;
    const ys = [0, 0.004, 0.010, 0.018, 0.030]; for (let i = 1; i <= 26; i++) ys.push(0.030 + i * 0.0083); ys.push(0.30, L * 0.6, L - 0.26, L - 0.252);
    const pos = [], uv = [], idx = [];
    ys.forEach((y, j) => { for (let i = 0; i <= HEX; i++) {
      const a = i / HEX * TAU, r = j === ys.length - 1 ? 0.0325 : Math.min(flat(a), 0.0034 + y * SLOPE);
      pos.push(y, Math.sin(a) * r, Math.cos(a) * r); uv.push(i / HEX, y / 0.32);
    } });
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < HEX; i++) { const a = j * (HEX + 1) + i, b = a + HEX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const [c, x] = cv(1024, 512), [rc, rx] = cv(256, 128);
    x.fillStyle = paint; x.fillRect(0, 0, 1024, 512); rx.fillStyle = '#5a5a5a'; rx.fillRect(0, 0, 256, 128);
    const cut = (u) => (flat(u * TAU) - 0.0034) / SLOPE / 0.32 * 512;                      // where the knife left the paint: the six scallops
    for (let i = 0; i < 1024; i++) {
      const y = 512 - cut(i / 1024) - rnd() * 1.6, w = 0.90 + 0.14 * Math.sin(i * 0.9) * rnd();
      x.fillStyle = `rgb(${214 * w | 0},${166 * w | 0},${112 * w | 0})`; x.fillRect(i, y, 1, 512); x.fillStyle = 'rgba(120,70,20,.55)'; x.fillRect(i, y, 1, 2.2);
      rx.fillStyle = '#d0d0d0'; rx.fillRect(i >> 2, y / 4, 1, 128);
    }
    x.fillStyle = '#2b2a2e'; x.fillRect(0, 512 - 44, 1024, 44); rx.fillStyle = '#6e6e6e'; rx.fillRect(0, 128 - 11, 256, 11);
    const map = tex(c), rough = tex(rc, false); map.wrapS = map.wrapT = rough.wrapS = rough.wrapT = THREE.ClampToEdgeWrapping;
    put(geo, phys({ map, roughnessMap: rough, roughness: 1, specularIntensity: 0.35, clearcoat: 0.10, clearcoatRoughness: 0.35 }, 0.5), g).position.y = A;
    const along = (geo2, mat) => { geo2.rotateZ(-PI / 2); const m = put(geo2, mat, g); m.position.y = A; return m; };
    const fer = [[0.0325, L - 0.256], [0.0365, L - 0.250]]; for (let i = 0; i < 6; i++) { const y = L - 0.240 + i * 0.022; fer.push([0.0372, y], [0.0372, y + 0.012], [0.0348, y + 0.0145], [0.0348, y + 0.0195]); }
    fer.push([0.0368, L - 0.106], [0.0368, L - 0.088], [0.034, L - 0.085]);
    along(lathe(fer, 40), std({ color: 0xc7a765, metalness: 1, roughness: 0.36 }, 1.1));
    along(lathe([[0.034, L - 0.088], [0.0345, L - 0.03], [0.0325, L - 0.010], [0.024, L - 0.001], [0, L]], 32), std({ color: 0xc9727b, roughness: 0.88 }, 0.35));
    g.userData = { length: L };
    return g;
  }

  /* ----------------------------------------------------- eraser and its crumbs */
  function eraser() {
    const g = stand(), body = new RoundedBoxGeometry(0.46, 0.125, 0.225, 6, 0.022), p = body.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) {                                                    // the corner that has been used: rounder, and grey
      const d = Math.hypot(p.getX(i) + 0.23, (p.getY(i) + 0.0625) * 1.2, p.getZ(i) - 0.1125), k = clamp(1 - d / 0.13);
      p.setXYZ(i, p.getX(i) + 0.05 * k * k, p.getY(i) + 0.035 * k * k, p.getZ(i) - 0.045 * k * k);
      const s = 1 - 0.62 * Math.pow(clamp(1 - d / 0.20), 1.3); col.push(s, s, s);
    }
    body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); body.computeVertexNormals();
    put(body, std({ color: 0xe9e5da, roughness: 0.72, vertexColors: true }, 0.4), g).position.y = 0.0625;
    const [c, x] = cv(512, 128); x.fillStyle = '#2d3047'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#efe9da'; x.fillRect(0, 44, 512, 40); x.fillStyle = '#e76f51'; x.fillRect(0, 54, 512, 20);
    const sleeve = new RoundedBoxGeometry(0.29, 0.132, 0.232, 3, 0.010), q = sleeve.attributes.position, uv = sleeve.attributes.uv;
    for (let i = 0; i < q.count; i++) uv.setXY(i, q.getX(i) / 0.29 + 0.5, (Math.abs(sleeve.attributes.normal.getZ(i)) > 0.6 ? q.getY(i) / 0.232 : q.getZ(i) / 0.232) + 0.5);
    put(sleeve, std({ map: tex(c), roughness: 0.66 }, 0.45), g).position.set(0.078, 0.0655, 0);
    return g;
  }
  /* list = [[x, z, spread, how many], …] */
  function crumbs(list, y = 0) {
    const geo = new THREE.CapsuleGeometry(0.0058, 0.020, 3, 6), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 + 0.3 * Math.sin(p.getY(i) * 260)) + 16 * p.getY(i) ** 2); geo.computeVertexNormals();
    const at = []; for (const [x, z, s, n] of list) for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = s * Math.pow(rnd(), 0.75); at.push([x + Math.cos(a) * r, z + Math.sin(a) * r * 0.7]); }
    const m = new THREE.InstancedMesh(geo, std({ color: 0xffffff, roughness: 0.95 }, 0.3), at.length), o = new THREE.Object3D(), c = new THREE.Color();
    at.forEach(([x, z], i) => { const s = 0.45 + rnd() * 0.75; o.position.set(x, y + 0.0045 * s, z); o.rotation.set(PI / 2 + (rnd() - 0.5) * 0.3, 0, rnd() * TAU); o.scale.set(s, s * (0.6 + rnd() * 0.9), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const v = 0.20 + rnd() * 0.45; m.setColorAt(i, c.setRGB(v, v * 0.97, v * 0.94)); });
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
  }

  /* --------------------------------------- wooden ruler with a brass edge, along +x */
  function ruler(cm = 20) {
    const g = stand(), L = cm / 10 + 0.14, W = 0.30, T = 0.034, [c, x] = cv(2048, 280);
    const gr = x.createLinearGradient(0, 0, 0, 280); gr.addColorStop(0, '#d9b27c'); gr.addColorStop(1, '#cda268'); x.fillStyle = gr; x.fillRect(0, 0, 2048, 280);
    for (let i = 0; i < 260; i++) { const y = rnd() * 280, w = 200 + rnd() * 1500, a = rnd() * 2048; x.fillStyle = `rgba(${rnd() < 0.5 ? '120,74,30' : '244,214,164'},${0.05 + rnd() * 0.10})`; x.fillRect(a - w / 2, y, w, 0.6 + rnd() * 1.6); }
    x.fillStyle = '#2a1a10'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 46px "Helvetica Neue",Arial,sans-serif';
    const px = 2048 / L; for (let mm = 0; mm <= cm * 10; mm++) { const X = (0.07 + mm / 100) * px, h = mm % 10 === 0 ? 74 : mm % 5 === 0 ? 56 : 38; x.fillRect(X - 1.4, 18, mm % 10 === 0 ? 3.4 : 2.4, h); if (mm % 10 === 0) x.fillText(String(mm / 10), X, 126); }
    x.beginPath(); x.arc(2048 - 58, 206, 19, 0, TAU); x.fillStyle = '#20130b'; x.fill();
    const side = std({ color: 0xc79a60, roughness: 0.7 }, 0.4), top = phys({ map: tex(c), roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.35 }, 0.7);
    const s = new THREE.Shape(); s.moveTo(W / 2, 0.012); s.lineTo(W / 2, 0); s.lineTo(-W / 2, 0); s.lineTo(-W / 2, T - 0.006); s.lineTo(-W / 2 + 0.006, T); s.lineTo(W / 2 - 0.085, T); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); geo.rotateY(PI / 2); geo.translate(-L / 2, 0, 0);      // profile across z, length along x
    const n = geo.attributes.normal, p = geo.attributes.position, uv = geo.attributes.uv; geo.clearGroups();
    for (let i = 0; i < p.count; i += 3) geo.addGroup(i, 3, n.getY(i) > 0.3 ? 0 : 1);
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / L + 0.5, 0.5 - p.getZ(i) / W);
    const flat = geo.groups.reduce((a, q) => { const l = a[a.length - 1]; if (l && l.materialIndex === q.materialIndex && l.start + l.count === q.start) l.count += 3; else a.push({ ...q }); return a; }, []); geo.groups = flat;
    put(geo, [top, side], g);
    put(new THREE.BoxGeometry(L - 0.004, 0.0105, 0.012), brass, g).position.set(0, 0.0075, -W / 2 - 0.004);
    g.userData = { length: L };
    return g;
  }

  /* ----------------------------------------------------------- paper clip, along +z */
  function clip() {
    const g = stand(), w = 0.036, P = [];                                                  // one wire, three round turns
    const arc = (cx, cz, r, a0, a1, y0, y1) => { for (let i = 0; i <= 10; i++) { const a = mix(a0, a1, i / 10); P.push([cx + Math.cos(a) * r, mix(y0, y1, i / 10), cz + Math.sin(a) * r]); } };
    P.push([-0.024, 0.0165, 0.10], [-0.024, 0.0160, 0.16]); arc(0.004, 0.232, 0.028, PI, 0, 0.0155, 0.0155); P.push([0.032, 0.016, 0.12]); arc(-0.004, 0.030, w, 0, -PI, 0.014, 0.004); P.push([-0.040, 0.000, 0.16]); arc(0.004, 0.268, 0.044, PI, 0, 0.000, 0.000); P.push([0.048, 0.000, 0.16], [0.048, 0.000, 0.075]);
    put(tube(P, 0.0056, 150, 8), steel, g); return g;
  }

  /* --------------------------------------- a sticky note: glued along its far edge, curling up in front */
  function sticky(draw, w = 0.76, curl = 0.13, hex = '#f7d84c') {
    const g = stand(), n = phone ? 14 : 28, geo = new THREE.PlaneGeometry(w, w, n, n); geo.rotateX(-PI / 2);
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getZ(i) / w + 0.5, u = p.getX(i) / w; p.setY(i, 0.006 + curl * Math.pow(clamp((v - 0.22) / 0.78), 2.4) * (1 + 0.5 * u)); p.setZ(i, p.getZ(i) - 0.35 * curl * Math.pow(clamp((v - 0.3) / 0.7), 3)); }
    geo.computeVertexNormals();
    const [c, x] = cv(512, 512), map = tex(c), paint = () => { const k = x.createLinearGradient(0, 0, 0, 512); k.addColorStop(0, '#eccb3d'); k.addColorStop(0.24, hex); k.addColorStop(1, hex); x.fillStyle = k; x.fillRect(0, 0, 512, 512); draw(x); map.needsUpdate = true; };
    paint(); put(geo, std({ map, roughness: 0.9, side: THREE.DoubleSide }, 0.3), g); g.userData = { paint };
    return g;
  }

  /* ----------------------------------------------------------- a mug of tea */
  function mug() {
    const g = stand(), [mc, mx] = cv(1024, 512), down = mx.createLinearGradient(0, 0, 0, 512);                         // celadon glaze, thinner at the rim, over sand-coloured clay
    down.addColorStop(0, '#b58f63'); down.addColorStop(0.035, '#a9b494'); down.addColorStop(0.13, '#8fb5a4'); down.addColorStop(0.60, '#7fae9f'); down.addColorStop(0.80, '#6f9d92'); down.addColorStop(0.835, '#8a7a5c'); down.addColorStop(0.86, '#c09a6c'); down.addColorStop(1, '#b88f60'); mx.fillStyle = down; mx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 700; i++) { const r = 0.5 + Math.pow(rnd(), 4) * 3.0; mx.fillStyle = `rgba(${rnd() < 0.7 ? '60,46,30' : '30,56,58'},${0.25 + rnd() * 0.45})`; mx.beginPath(); mx.ellipse(rnd() * 1024, rnd() * 512, r, r * (0.8 + rnd() * 0.5), 0, 0, TAU); mx.fill(); }
    const speck = tex(mc); speck.wrapS = speck.wrapT = THREE.RepeatWrapping;
    const glaze = phys({ map: speck, roughness: 0.38, clearcoat: 0.9, clearcoatRoughness: 0.12 }, 1.5), inside = phys({ color: 0xd9cdb8, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.2 }, 0.7);
    const wall = lathe([[0, 0.014], [0.24, 0.014], [0.262, 0.004], [0.300, 0], [0.330, 0.012], [0.372, 0.055], [0.402, 0.130], [0.412, 0.25], [0.414, 0.60], [0.416, 0.90], [0.4155, 0.925], [0.408, 0.943], [0.398, 0.949]], 72);
    { const p = wall.attributes.position, u = wall.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, u.getX(i) * 2, p.getY(i) / 0.95); } put(wall, glaze, g);
    put(lathe([[0.398, 0.949], [0.388, 0.944], [0.382, 0.930], [0.380, 0.88], [0.378, 0.60]], 72), inside, g);
    put(lathe([[0.383, 0.806], [0.374, 0.798], [0.352, 0.795], [0, 0.795]], 72), phys({ color: 0x5a2208, roughness: 0.20, specularIntensity: 0.7, clearcoat: 0.25, clearcoatRoughness: 0.06 }, 0.24), g, false);      // from the rim to the middle, or it faces down
    const h = new THREE.CatmullRomCurve3(V3([[0.402, 0.76, 0], [0.50, 0.785, 0], [0.605, 0.73, 0], [0.650, 0.585, 0], [0.632, 0.42, 0], [0.555, 0.285, 0], [0.470, 0.215, 0], [0.400, 0.205, 0]]), false, 'centripetal');
    const N = seg(56), K = 14, F = h.computeFrenetFrames(N, false), pos = [], nor = [], uv = [], idx = [], c = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), B = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= N; i++) { h.getPointAt(i / N, c); B.crossVectors(F.tangents[i], Z).normalize(); const u = i / N, fl = 1 + 0.35 * (Math.pow(1 - u, 10) + Math.pow(u, 10)), rw = 0.066 * fl, rt = 0.043 * fl;      // an oval strap, wider where it meets the wall
      for (let j = 0; j <= K; j++) { const a = j / K * TAU; v.copy(Z).multiplyScalar(Math.cos(a) * rw).addScaledVector(B, Math.sin(a) * rt); pos.push(c.x + v.x, c.y + v.y, c.z + v.z); v.copy(Z).multiplyScalar(Math.cos(a) / rw).addScaledVector(B, Math.sin(a) / rt).normalize(); nor.push(v.x, v.y, v.z); uv.push(i / N * 0.5, 0.45 + j / K * 0.15); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); glaze.side = THREE.DoubleSide; put(geo, glaze, g);
    return g;
  }

  /* -------------------------------------------------------------- highlighter, along +x */
  function highlighter(hex = 0xe76f51) {
    const g = stand(), col = phys({ color: hex, roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.25 }, 0.7), body = phys({ color: 0xe9e2d2, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 }, 0.7);
    const bar = (l, w, h, r, x, m) => { const q = put(new RoundedBoxGeometry(l, h, w, 5, r), m, g); q.position.set(x, 0.085, 0); return q; };
    bar(0.62, 0.150, 0.118, 0.045, 0.02, body); bar(0.52, 0.172, 0.140, 0.050, -0.36, col); bar(0.10, 0.156, 0.124, 0.040, 0.36, col);
    put(new RoundedBoxGeometry(0.30, 0.014, 0.05, 2, 0.006), col, g).position.set(-0.30, 0.170, 0);
    put(new RoundedBoxGeometry(0.05, 0.028, 0.05, 2, 0.006), col, g).position.set(-0.45, 0.160, 0);
    return g;
  }

  /* ------------------------------------------ pencil sharpener and the curls it makes */
  function sharpener() {
    const g = stand(), s = new THREE.Shape(); s.moveTo(-0.075, 0); s.lineTo(0.075, 0); s.lineTo(0.062, 0.105); s.lineTo(-0.062, 0.105); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 }); geo.rotateY(PI / 2); geo.translate(-0.125, 0.005, 0);
    put(geo, std({ color: 0x8f9298, metalness: 0.62, roughness: 0.56 }, 0.9), g);
    const b = put(new THREE.BoxGeometry(0.215, 0.006, 0.082), dull, g); b.position.set(0, 0.117, 0.010); b.rotation.set(0.10, 0.10, 0);
    put(new THREE.CylinderGeometry(0.020, 0.020, 0.012, 24), brass, g).position.set(0.01, 0.124, 0.012);
    const hole = put(new THREE.CircleGeometry(0.036, 28), dark, g, false, false); hole.rotation.y = PI / 2; hole.position.set(0.1312, 0.052, 0);
    return g;
  }
  function shaving(turns = 1.1, r = 0.11, paint = 0xe0a11c) {
    const g = stand(), N = 70, pos = [], uv = [], idx = [];                                // a cone of wood as thin as paper, with a scalloped painted rim
    for (let i = 0; i <= N; i++) { const a = i / N * turns * TAU, w = 0.085 + 0.012 * Math.abs(Math.sin(a * 3)), R = r * (1 - 0.18 * i / N); for (let j = 0; j <= 4; j++) { const v = j / 4, q = R * (0.30 + 0.70 * v); pos.push(Math.cos(a) * q, 0.012 + w * (1 - v) * 0.9 + 0.012 * Math.sin(a * 2.3), Math.sin(a) * q); uv.push(i / N, v); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const [c, x] = cv(256, 64), h = new THREE.Color(paint); x.fillStyle = '#d8aa76'; x.fillRect(0, 0, 256, 64); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(110,66,26,${0.05 + rnd() * 0.12})`; x.fillRect(rnd() * 256, 0, 1 + rnd() * 2, 64); } x.fillStyle = h.getStyle(); x.fillRect(0, 0, 256, 7);
    put(geo, std({ map: tex(c), roughness: 0.85, side: THREE.DoubleSide }, 0.3), g); return g;
  }

  /* ---------------------------------------------------------------- scissors, along +x, the screw at the origin.
     Two halves that cross at the screw: what is a blade on one side is a handle on the other. open(a): a = half the angle between
     them. When they cut, the lower blade is under the paper, so it is not drawn there (uUnder = half the paper's width) */
  function scissors() {
    const g = stand(), halves = [], uUnder = { value: 0 }, plastic = phys({ color: 0x2b3350, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 }, 0.8);
    /* the steel, painted in the blade's own measure (x -0.30…0.90, across -0.095…0.095): a dull back, a bright belly, grinding marks across it, and along the cutting edge a narrow ground face */
    const [c, x] = cv(1024, 176); x.scale(1024 / 1.2, -176 / 0.19); x.translate(0.30, -0.095);
    { const s = x.createLinearGradient(0, -0.03, 0, 0.078); s.addColorStop(0, '#c9c8c8'); s.addColorStop(0.28, '#a9a8ab'); s.addColorStop(0.50, '#dddbd8'); s.addColorStop(0.68, '#b3b1b3'); s.addColorStop(1, '#77767c'); x.fillStyle = s; x.fillRect(-0.3, -0.095, 1.2, 0.19); }
    for (let i = 0; i < 620; i++) { x.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '40,40,48'},${(0.02 + rnd() * 0.04).toFixed(3)})`; x.save(); x.translate(-0.3 + 1.2 * rnd(), 0); x.transform(1, 0, 0.35, 1, 0, 0); x.fillRect(0, -0.095, 0.0008 + rnd() * 0.0022, 0.19); x.restore(); }
    x.beginPath(); x.moveTo(0.03, -0.040); x.lineTo(0.07, -0.016); x.lineTo(0.86, 0.000); x.lineTo(0.60, 0.0125); x.lineTo(0.10, 0.0085); x.closePath(); x.fillStyle = '#f4f2ee'; x.fill(); x.lineWidth = 0.0020; x.strokeStyle = 'rgba(52,50,58,.55)'; x.beginPath(); x.moveTo(0.05, -0.012); x.lineTo(0.10, 0.0085); x.lineTo(0.60, 0.0125); x.lineTo(0.86, 0.000); x.stroke();
    const steel_ = tex(c);
    const blade = (sgn, y, low) => {
      const h = stand(), m = std({ color: 0xb4c0d6, map: steel_, metalness: 0.42, roughness: 0.40 }, 0.8), s = new THREE.Shape(); g.add(h); halves.push(h);
      if (low) { m.onBeforeCompile = (sh) => { sh.uniforms.uUnder = uUnder; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uUnder;').replace('#include <map_fragment>', 'if(abs(vWp.x)<uUnder) discard;\n#include <map_fragment>'); }; m.customProgramCacheKey = () => 'lower blade'; }
      const P = (x, q) => [x - 0.02, q * sgn]; s.moveTo(...P(0.88, 0.004)); s.quadraticCurveTo(...P(0.62, 0.058), ...P(0.07, 0.074)); s.quadraticCurveTo(...P(0.00, 0.072), ...P(-0.05, 0.045)); s.lineTo(...P(-0.24, -0.026)); s.lineTo(...P(-0.24, -0.070)); s.lineTo(...P(-0.08, -0.058)); s.quadraticCurveTo(...P(0.02, -0.050), ...P(0.09, -0.012)); s.closePath();
      const e = new THREE.ExtrudeGeometry(s, { depth: 0.010, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 20 }); { const uv = e.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 0.30) / 1.2, (uv.getY(i) * sgn + 0.095) / 0.19); } e.rotateX(-PI / 2); put(e, m, h).position.y = y;
      const C = (x, z) => [x - 0.02, 0.045, z * sgn], loop = tube([C(-0.26, 0.055), C(-0.40, 0.030), C(-0.58, 0.022), C(-0.72, 0.060), C(-0.76, 0.150), C(-0.68, 0.225), C(-0.52, 0.232), C(-0.38, 0.180), C(-0.29, 0.105)], 0.030, 70, 12, true); loop.scale(1, 0.85, 1); put(loop, plastic, h);
      put(tube([C(-0.17, 0.045), C(-0.23, 0.053), C(-0.278, 0.078)], 0.030, 10, 12), plastic, h); { const e_ = put(new THREE.SphereGeometry(0.030, 14, 10), plastic, h); e_.position.set(...C(-0.278, 0.078)); const r_ = put(new THREE.TorusGeometry(0.0285, 0.0055, 8, 20), plastic, h); r_.position.set(...C(-0.172, 0.0452)); r_.rotation.y = PI / 2 + 0.14 * sgn; }
    };
    blade(1, 0.030, false); blade(-1, 0.012, true);
    put(new THREE.CylinderGeometry(0.029, 0.035, 0.030, 28).translate(0, 0.038, 0), std({ color: 0xb9bcc6, metalness: 0.35, roughness: 0.38 }, 0.7), g); { const s = put(new THREE.BoxGeometry(0.048, 0.003, 0.007), std({ color: 0x2a2620, roughness: 0.8 }, 0.2), g, false); s.position.y = 0.0535; s.rotation.y = 0.7; }
    g.userData = { halves, uUnder, open(a) { halves[0].rotation.y = a; halves[1].rotation.y = -a; } }; g.userData.open(0.045); return g;
  }

  /* ------------------------------------------------------ a pocket calculator: 170 − 92 */
  function calculator() {
    const g = stand(), body = phys({ color: 0x23273a, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.35 }, 0.6), W = 0.74, D = 1.26;
    const b = put(new RoundedBoxGeometry(W, 0.10, D, 5, 0.045), body, g); b.position.y = 0.05;
    const [c, x] = cv(512, 176); x.fillStyle = '#aab89a'; x.fillRect(0, 0, 512, 176); x.strokeStyle = 'rgba(30,40,30,.08)'; for (let i = 0; i < 512; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 176); x.stroke(); }
    const seg7 = { 7: 'abc', 8: 'abcdefg' }, bar = { a: [10, 0, 60, 13], b: [68, 8, 13, 56], c: [68, 72, 13, 56], d: [10, 123, 60, 13], e: [0, 72, 13, 56], f: [0, 8, 13, 56], g: [10, 61, 60, 13] };
    x.fillStyle = '#20281f'; x.transform(1, 0, -0.09, 1, 14, 0); [...'78'].forEach((d, i) => { for (const k of seg7[d]) { const [a, q, w, h] = bar[k]; x.fillRect(290 + i * 104 + a, 20 + q, w, h); } });
    const glass = put(new THREE.PlaneGeometry(W * 0.80, 0.22), phys({ map: tex(c), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06 }, 0.8), g, false); glass.rotation.x = -PI / 2; glass.position.set(0, 0.1015, -D / 2 + 0.23);
    const frame = put(new RoundedBoxGeometry(W * 0.87, 0.012, 0.275, 2, 0.005), std({ color: 0x0d0f16, roughness: 0.4 }, 0.6), g); frame.position.set(0, 0.0945, -D / 2 + 0.23);
    const keys = [], hot = [], cap = new RoundedBoxGeometry(0.122, 0.045, 0.098, 3, 0.018); for (let r = 0; r < 5; r++) for (let k = 0; k < 4; k++) (r === 4 && k === 3 ? hot : keys).push([(k - 1.5) * 0.160, 0.108, -0.115 + r * 0.150, 1, 0]);
    for (const [list, hex] of [[keys, 0xd9d3c6], [hot, 0xe76f51]]) { const m = S.instances(cap, std({ color: hex, roughness: 0.6 }, 0.5), list, g); m.castShadow = m.receiveShadow = true; }
    const [kc, kx] = cv(512, 640); kx.fillStyle = '#2d3047'; kx.font = '600 58px "Helvetica Neue",Arial,sans-serif'; kx.textAlign = 'center'; kx.textBaseline = 'middle'; ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '%', '+', 'C', 'M', '√', '='].forEach((t, i) => { kx.fillStyle = i === 19 ? '#fff4e0' : '#2d3047'; kx.fillText(t, 64 + (i % 4) * 128, 64 + Math.floor(i / 4) * 128); });
    const print = put(new THREE.PlaneGeometry(0.640, 0.750), new THREE.MeshStandardMaterial({ map: tex(kc), transparent: true, roughness: 0.7, depthWrite: false }), g, false); print.rotation.x = -PI / 2; print.position.set(0, 0.1316, -0.115 + 2 * 0.150);
    return g;
  }

  /* -------------------------------------------------------------- the desk lamp
     base at the origin; head = where the shade is, aim = where it points */
  function lamp(head = [-0.85, 3.05, 0.35], aim = [-2.4, 0, 1.9]) {
    const g = stand(), enamel = phys({ color: 0x141a2c, roughness: 0.62, specularIntensity: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.3 }, 0.55), on = { value: 1 }, white = S.glsl('varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      'uniform float uOn; varying vec3 vP; void main(){ float d=length(vP-vec3(0.,.05,0.)), b=.40/(.10+d*d*2.5), rim=smoothstep(-.186,-.10,vP.y); vec3 c=mix(vec3(1.,.60,.28),vec3(1.,.84,.60),smoothstep(.4,2.2,b))*b*(.55+.45*rim); gl_FragColor=vec4(c*uOn+vec3(.012,.014,.022),1.); }', { uOn: on });      // white enamel, lit by the bulb: bright near it, amber at the rim
    put(lathe([[0.80, 0], [0.83, 0.008], [0.835, 0.036], [0.80, 0.066], [0.70, 0.085], [0.40, 0.098], [0, 0.10]], 80), enamel, g);
    { const m = new THREE.Mesh(new THREE.RingGeometry(0.78, 1.16, 96, 1).rotateX(-PI / 2), S.glsl('varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',      // the dark seam where the heavy foot meets the wood
      'varying vec2 vP; void main(){ float d=length(vP)-.826, away=.5+.5*dot(normalize(vP),normalize(vec2(-.55,.84))); gl_FragColor=vec4(0.,0.,0.,d<0.?.94:.94*exp(-d/mix(.022,.062,away))*smoothstep(.33,.20,d)); }', {}, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.y = 0.0016; m.renderOrder = -6; g.add(m); }
    put(lathe([[0.150, 0.095], [0.150, 0.125], [0.140, 0.135], [0.075, 0.140], [0.075, 0.30], [0.068, 0.31], [0, 0.31]], 40), brass, g);
    const H = new THREE.Vector3(...head), A = new THREE.Vector3(0, 0.30, 0), elbow = new THREE.Vector3(0.62, 1.95, -0.52), rod = (a, b, r, m) => { const d = b.clone().sub(a), q = put(new THREE.CylinderGeometry(r, r, d.length(), 16), m, g, false); q.position.copy(a).addScaledVector(d, 0.5); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return q; };
    const dir = new THREE.Vector3(...aim).sub(H).normalize(), neck = H.clone().addScaledVector(dir, -0.52);
    const off = new THREE.Vector3().crossVectors(elbow.clone().sub(A), new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(0.052);
    for (const s of [-1, 1]) { const o = off.clone().multiplyScalar(s); rod(A.clone().add(o), elbow.clone().add(o), 0.024, brass); rod(elbow.clone().add(o), neck.clone().add(o), 0.024, brass); }
    for (const q of [A, elbow, neck]) { const j = put(new THREE.CylinderGeometry(0.075, 0.075, 0.15, 28), enamel, g, false); j.position.copy(q); j.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), off.clone().normalize()); }
    const cone = new THREE.Group(); cone.position.copy(H); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); g.add(cone);
    const out = [[0.622, -0.186], [0.632, -0.182], [0.628, -0.17], [0.585, -0.08], [0.46, 0.10], [0.30, 0.255], [0.185, 0.34], [0.150, 0.40], [0.142, 0.50], [0.13, 0.54], [0.10, 0.555], [0, 0.56]], inn = [[0, 0.33], [0.14, 0.33], [0.28, 0.24], [0.44, 0.085], [0.565, -0.09], [0.612, -0.180], [0.622, -0.186]];
    put(lathe(out, 80), enamel, cone, false); put(lathe(inn, 80), white, cone, false, false);
    const bulb = put(new THREE.SphereGeometry(0.155, seg(28), seg(20)), new THREE.MeshBasicMaterial({ color: 0xffffff }), cone, false, false); bulb.position.y = 0.05; bulb.scale.y = 1.12;
    for (let i = 0; i < 5; i++) { const s = put(new RoundedBoxGeometry(0.10, 0.012, 0.012, 1, 0.004), dark, cone, false, false), a = i / 5 * TAU; s.position.set(Math.cos(a) * 0.150, 0.45, Math.sin(a) * 0.150); s.rotation.y = -a + PI / 2; }
    g.userData = { head: H, dir, bulb: bulb.material, on, cone };
    return g;
  }

  return { steel, brass, dark, pen, pencil, eraser, crumbs, ruler, clip, sticky, mug, highlighter, sharpener, shaving, scissors, calculator, lamp, lathe, tube };
}
