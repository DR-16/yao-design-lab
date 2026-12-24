/* The AI Revolution, as it stands on the home page: the exam paper sweeps up from the floor like a backdrop, the four
   paper stages of the game stand on it, light falls through their five doors, and the red pen writes 99 while you look.
   Same builders as the page (papercraft.js, things.js, strokes.js), nothing here touches three.js itself. */

import { THREE, PI, clamp, mix, ease } from '../lab/kit.js';
import { makeCraft, GAME, ENDS } from './papercraft.js';
import { makeThings } from './things.js';
import { write } from './strokes.js';

export function build(S, { phone = false } = {}) {
  const P = makeCraft(S), T = makeThings(S), group = new THREE.Group(), whole = new THREE.Group(), W = 1.84; whole.add(group); group.scale.setScalar(1.16); group.position.set(-0.04, 0, -0.26);

  /* ---- the sheet: flat in front, a quarter turn, then up, leaning back a little and rolling at the very top */
  const FLAT = 0.86, R = 0.40, ARC = R * PI / 2 * 0.955, UP = 1.36, LONG = FLAT + ARC + UP, Z1 = 0.98, LEAN = 0.955 * PI / 2;
  const at = (s, out) => {                                  // s = way along the paper from its front edge; out = [y, z, ny, nz]
    if (s < FLAT) { out[0] = 0.012; out[1] = Z1 - s; out[2] = 1; out[3] = 0; } else {
      const a = Math.min(LEAN, (s - FLAT) / R), y = 0.012 + R * (1 - Math.cos(a)), z = Z1 - FLAT - R * Math.sin(a), v = Math.max(0, s - FLAT - ARC), roll = Math.max(0, v - UP + 0.34) / 0.34, b = a + 0.0;
      out[0] = y + v * Math.sin(b); out[1] = z - v * Math.cos(b) - 0.075 * roll * roll; out[2] = Math.cos(b) + 0.30 * roll; out[3] = Math.sin(b);
    } return out;
  };
  const nx = 24, ns = 72, pos = [], nor = [], uv = [], idx = [], q = [0, 0, 0, 0];
  for (let j = 0; j <= ns; j++) for (let i = 0; i <= nx; i++) {
    const s = j / ns * LONG, u = i / nx, x = (u - 0.5) * W, e = Math.pow(Math.abs(u - 0.5) * 2, 6), l = Math.hypot(...at(s, q).slice(2)) || 1; const h = 0.020 * e * (0.5 + 0.5 * Math.sin(s * 5 + u * 3)) + (s < 0.35 ? 0.10 * Math.pow(clamp((u - 0.72) / 0.28) * clamp(1 - s / 0.35), 1.6) : 0);
    pos.push(x, q[0] + q[2] / l * h, q[1] + q[3] / l * h); nor.push(0, q[2] / l, q[3] / l); uv.push(u, s / LONG);
  }
  for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();

  const [c, x] = S.cv(1024, 1024), kx = 1024 / W, ky = 1024 / LONG, map = S.tex(c);
  {
    x.fillStyle = '#f6ecd4'; x.fillRect(0, 0, 1024, 1024); x.save(); x.scale(kx, ky);                                                             // from here on in the paper's own units, top edge = 0
    x.fillStyle = '#a9bfd0'; for (let y = 0.60; y < LONG - 0.05; y += 0.108) x.fillRect(0, y, W, 0.0042); x.fillStyle = '#d99a92'; x.fillRect(0.20, 0, 0.0055, LONG);
    x.fillStyle = '#20243a'; x.textBaseline = 'alphabetic'; const say = (t, X, Y, h, w = 600) => { x.save(); x.translate(X, Y); x.scale(h / 100, h / 100); x.font = `${w} 100px "Fraunces","Georgia","Times New Roman",serif`; x.fillText(t, 0, 0); x.restore(); };
    say('ECON 12 final project', 0.28, 0.17, 0.052, 500); say('The AI Revolution', 0.275, 0.32, 0.150);
    { const cx = W / 2, z = (d) => LONG - (Z1 - 0.36 - d), line = (c_, pts, lw = 0.012) => { x.strokeStyle = c_; x.lineWidth = lw; x.beginPath(); pts.forEach((p, i) => (p.length === 2 ? (i ? x.lineTo(cx + p[0], z(p[1])) : x.moveTo(cx + p[0], z(p[1]))) : x.bezierCurveTo(cx + p[0], z(p[1]), cx + p[2], z(p[3]), cx + p[4], z(p[5])))); x.stroke(); }; x.lineCap = 'round';
      line('#2d3047', [[-0.80, 0.34], [-0.60, 0.34]], 0.015); [['#4a6bd0', 0.31], ['#e2593a', 0.34], ['#1f8f6b', 0.37]].forEach(([c_, d], i) => line(c_, [[-0.60, 0.34], [-0.56, 0.34, -0.56, d, -0.52, d], [-0.04, d], [0.04, d, 0.05, 0.14, 0.12 + i * 0.03, 0.14]]));
      line('#2d3047', [[0.22, 0.14], [0.28, 0.14, 0.28, 0.34, 0.34, 0.34]], 0.015); ['#f4a261', '#06a77d', '#6f7a92', '#e63946', '#212529'].forEach((c_, i) => { const X = 0.4285 + i * 0.0848, d = 0.34 + (i - 2) * 0.030; line(c_, [[0.34, 0.34], [0.37, 0.34, 0.37, d, 0.40, d], [Math.max(0.40, X - 0.03), d], [X, d, X, d, X, d - 0.03], [X, 0.01]]); }); }
    x.restore();
  }
  const face = S.std({ map, roughness: 0.94 }, 0.2), back = S.std({ color: 0xd8ccb0, roughness: 0.95, side: THREE.BackSide }, 0.15);
  S.add(geo, face, group); S.add(geo, back, group, false);

  /* ---- the four stages of the page. The walls are one printed sheet with five doors cut into it; hills, city, tide and the
     things in front of them are glued into one piece */
  const show = new THREE.Group(), TW = 1.70, HZ = 0.36, H = 0.485, share = [0.21, 0.28, 0.22, 0.29], w = share.map((k) => k * TW), x0 = [0, 1, 2, 3].map((i) => -TW / 2 + w.slice(0, i).reduce((a, b) => a + b, 0)), door = { x: w[3] * 0.085, step: w[3] * 0.172, w: w[3] * 0.122, h: H * 0.60 }, Y0 = 0.014;
  const [wc, wx] = S.cv(1024, 292), art = S.tex(wc), k = 1024 / TW, hex = (h) => '#' + h.toString(16).padStart(6, '0');
  { const year = 0.118 * k; wx.textAlign = 'center'; wx.lineWidth = 0.0085 * k; wx.strokeStyle = hex(GAME.coral); wx.setLineDash([0.030 * k, 0.020 * k]);
    [[0xffdc9e, '#d9532a'], [0xa3e6ca, '#0f7a5a'], [0xb4bef4, '#3f4ba6'], [0x343b66, '#ffe066']].forEach(([wall, ink_], i) => { const X = (x0[i] + TW / 2) * k; wx.fillStyle = hex(wall); wx.fillRect(X, 0, w[i] * k + 1, 292); wx.fillStyle = ink_; wx.font = `700 ${year}px "Comic Sans MS","Chalkboard SE","Comic Neue",cursive`; wx.fillText(2026 + i * 3, X + w[i] * k / 2, 0.125 * k); if (i) { wx.beginPath(); wx.moveTo(X, 0); wx.lineTo(X, 292); wx.stroke(); } });
    wx.strokeRect(0.005 * k, 0.005 * k, 1024 - 0.010 * k, 292); }
  { const o = new THREE.Shape(); o.moveTo(-TW / 2, 0); o.lineTo(TW / 2, 0); o.lineTo(TW / 2, H); o.lineTo(-TW / 2, H); o.closePath(); for (let d = 0; d < 5; d++) { const a = x0[3] + door.x + d * door.step, p = new THREE.Path(); p.moveTo(a, 0.003); p.lineTo(a, door.h); p.lineTo(a + door.w, door.h); p.lineTo(a + door.w, 0.003); p.closePath(); o.holes.push(p); }
    const geo = new THREE.ShapeGeometry(o), p = geo.attributes.position, uv = geo.attributes.uv; for (let n = 0; n < p.count; n++) uv.setXY(n, p.getX(n) / TW + 0.5, p.getY(n) / H); P.put(geo, P.card(0xffffff, { map: art, thru: 0.5, glow: 0.24 }), group).position.set(0, Y0, HZ); }
  const put = (geo, mat, X, Y, Z, parent = show) => { const m = P.put(geo, mat, parent); m.position.set(X, Y, Z); return m; };
  for (const { on: i, shape, colour, out: far, o, lit } of P.scenery(w, H)) { put(P.cut(shape, 0.006, 10), P.col(colour, { thru: 0.45, glow: 0.18, ...o }), x0[i], 0, HZ + far * 0.8 + 0.004); if (lit) lit.forEach(([a, b], n) => { if (n % 2) put(new THREE.PlaneGeometry(0.009, 0.013), P.col(0xffe9a0, { thru: 0.8, glow: 1.0 }), x0[i] + a, b, HZ + far * 0.8 + 0.0078); }); }
  put(P.box(TW, 0.005, 0.007), P.col(GAME.white, { glow: 0.2 }), 0, H, HZ);
  for (let d = 0; d < 5; d++) { const leaf = put(P.box(door.w - 0.002, door.h - 0.008, 0.005, 0.001).translate(door.w / 2, 0, 0), P.col(ENDS[d], { thru: 0.35, glow: 0.10 }), x0[3] + door.x + d * door.step, 0.004 + (door.h - 0.008) / 2, HZ + 0.006); leaf.rotation.y = -(1.05 + 0.09 * ((d * 2) % 5)); }
  const on = (make, i, u, Z, turn, size, Y = 0) => { const g = make(); g.position.set(x0[i] + w[i] * u, Y, HZ + Z); g.rotation.y += turn; g.scale.multiplyScalar(size); show.add(g); };
  on(P.signpost, 0, 0.80, 0.105, -0.10, 0.86); on(P.cap, 0, 0.36, 0.180, 0.16, 0.80); on(P.laptop, 1, 0.24, 0.085, 0.14, 0.74); on(P.scooter, 1, 0.70, 0.140, -0.24, 0.72); on(P.storm, 2, 0.50, 0.120, 0, 0.70, H * 0.735 - 0.137);
  for (let i = 0; i < 20; i++) { const l = 0.030 + S.rnd() * 0.05, m = put(P.box(0.005, l, 0.003, 0.0008), P.col([0xffffff, 0x4f63b8, 0x7f95e6][i % 3]), x0[2] + w[2] * (0.24 + 0.52 * S.rnd()), 0.04 + S.rnd() * 0.15, HZ + 0.08 + S.rnd() * 0.09); m.rotation.z = -0.17; }
  show.position.y = Y0; group.add(P.fuse(show));
  /* behind the five doors: a lot of light, less, hardly any, none */
  const beam = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); { const p = [], c = [], n = []; for (let d = 0; d < 5; d++) { const a = x0[3] + door.x + d * door.step - 0.006, q = [1.45, 0.92, 0.38, 0.11, 0.01][d], v = [[a, 0, 1], [a + door.w + 0.012, 0, 1], [a + door.w + 0.012, door.h, 0.42], [a, door.h, 0.42]], b = p.length / 3; for (const [X, Y, f] of v) { p.push(X, Y, 0); c.push(q * f, q * f * mix(0.42, 0.66, f), q * f * mix(0.10, 0.30, f)); } n.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(n); S.add(g, beam, group, false, false).position.set(0, Y0, HZ - 0.016); }

  /* ---- 99, and the pen that writes it. The strokes are drawn flat in pixels and then laid on the standing paper */
  const PX = 420, strokes = write({ kind: 'number', value: '99', x: 0, y: 0, w: 0, h: 0.62 * PX }), wide = Math.max(...strokes.flat().map((p) => p.x)), on_ = (p, lift, v) => { const s = LONG - (0.62 + p.y / PX); at(s, q); const l = Math.hypot(q[2], q[3]); return v.set((p.x - wide / 2) / PX + 0.05, q[0] + q[2] / l * lift, q[1] + q[3] / l * lift); };
  const uT = { value: 0 }, ink = S.std({ color: 0xa50d18, roughness: 0.55, side: THREE.DoubleSide }, 0.3), ip = [], it = [], ii = [], v = new THREE.Vector3(); let END = 0;
  ink.onBeforeCompile = (sh) => { sh.uniforms.uT = uT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying float vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; varying float vT;').replace('#include <map_fragment>', 'if(vT>uT) discard;'); }; ink.customProgramCacheKey = () => 'home-ink';
  for (const s of strokes) { const n0 = ip.length / 3; s.forEach((p, i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, w = 0.026 * PX * (0.45 + 0.55 * p.p); for (const g of [-1, 1]) { on_({ x: p.x - dy / l * w / 2 * g, y: p.y + dx / l * w / 2 * g }, 0.004, v); ip.push(v.x, v.y, v.z); it.push(p.t); } if (i) { const b0 = n0 + (i - 1) * 2; ii.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); } END = p.t; }); }
  const ig = new THREE.BufferGeometry(); ig.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3)); ig.setAttribute('aT', new THREE.Float32BufferAttribute(it, 1)); ig.setIndex(ii); ig.computeVertexNormals(); S.add(ig, ink, group, false);

  const pen = P.fuse(T.pen()), hold = new THREE.Vector3(0.72, 0.58, 0.38).normalize(), up = new THREE.Vector3(0, 1, 0), line = strokes.flat(), d = new THREE.Vector3(); pen.scale.setScalar(0.76); group.add(pen);
  let done_ = 1;                                            // how much of the number is written: 1 = all of it, the pen at rest beside it
  function place(clock) {
    const t = done_ * END; let i = 1; while (i < line.length - 1 && line[i].t < t) i++; const a = line[i - 1], b = line[i], u = clamp((t - a.t) / Math.max(1e-4, b.t - a.t)), gap = b.t - a.t > 0.1, done = ease(done_, 0.985, 1);
    on_({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u) }, 0.004 + (gap ? 0.08 * Math.sin(PI * u) : 0) + done * (0.10 + 0.012 * Math.sin(clock * 1.3)), pen.position); uT.value = t + 0.001;
    pen.quaternion.setFromUnitVectors(up, d.copy(hold).add(v.set(0.03 * Math.sin(t * 17) * (1 - done), 0.02 * Math.sin(t * 23) * (1 - done), 0)).normalize());
  }
  place(0); let was = 0;
  return { group: whole, tick(dt, k, clock) { if (k > 0.55 && was <= 0.55) done_ = 0; was = k; if (done_ < 1) done_ = Math.min(1, done_ + dt / 2.6); beam.color.setScalar(0.65 + 0.95 * k); place(clock || 0); } };
}
