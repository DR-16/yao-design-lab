/* The Wrong Formula · the end. The galaxy was only chalk: it sinks back onto the slate, the lamp comes up,
   and the felt eraser takes it away in three calm strokes. What it leaves is a clean board, "F =", a stub of chalk
   that waits, and the phone with the game on it, leaning beside the apple. */

import { THREE, PI, clamp, mix, ease } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildBoard, buildApple, buildStubs } from './board.js';
import { write } from './glyphs.js';

/* thin, no brand; stands on its lower edge */
function buildPhone(S, { screen, w = 0.86, h = 1.80 }) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); const T = 0.088, r = 0.135;
  const slab = (W, H, R) => { const s = new THREE.Shape(), x = -W / 2, y = -H / 2; s.moveTo(x + R, y); s.lineTo(x + W - R, y); s.absarc(x + W - R, y + R, R, -PI / 2, 0); s.lineTo(x + W, y + H - R); s.absarc(x + W - R, y + H - R, R, 0, PI / 2); s.lineTo(x + R, y + H); s.absarc(x + R, y + H - R, R, PI / 2, PI); s.lineTo(x, y + R); s.absarc(x + R, y + R, R, PI, PI * 1.5); return s; };
  const e = new THREE.ExtrudeGeometry(slab(w - 0.03, h - 0.03, r - 0.015), { depth: T - 0.03, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 4, curveSegments: 14 }); e.translate(0, 0, -(T - 0.03) / 2); S.add(e, S.std({ color: 0xaeb4b8, metalness: 0.9, roughness: 0.30 }, 2.4), body);
  const face = new THREE.Mesh(new THREE.ShapeGeometry(slab(w - 0.028, h - 0.028, r - 0.012), 14), S.phys({ color: 0x020303, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }, 0.75)); face.position.z = T / 2 + 0.0012; face.receiveShadow = true; body.add(face);
  const W = w - 0.075, H = h - 0.075, sg = new THREE.ShapeGeometry(slab(W, H, r - 0.035), 14), uv = sg.attributes.uv, p = sg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5);
  const glass = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: screen, color: new THREE.Color(1.75, 1.75, 1.75) })); glass.position.z = T / 2 + 0.0024; body.add(glass);
  const isle = new THREE.Mesh(new THREE.ShapeGeometry(slab(0.235, 0.066, 0.033), 10), new THREE.MeshBasicMaterial({ color: 0x000000 })); isle.position.set(0, H / 2 - 0.075, T / 2 + 0.0032); body.add(isle);
  body.position.y = h / 2; return g;
}

export function buildLast(S, C, { X, from, wood, map, stick, phone }) {
  const B = buildBoard(S, C, { from, to: X + 26, fresh: true, wood, map });

  /* ---------------------------------------------------------------- the way of the eraser: to the right, back, to the right */
  const HALF = 1.10, UP = 1.28, way = new THREE.CatmullRomCurve3([[-10.4, 6.40], [-6, 6.26], [-1, 6.10], [3.4, 6.02], [5.0, 5.20], [3.7, 4.26], [-1.5, 4.16], [-6.2, 4.12], [-7.7, 3.24], [-6.2, 2.34], [-1, 2.22], [4, 2.16], [9.6, 2.04]].map(([x, y]) => new THREE.Vector3(X + x, y + UP, 0)), false, 'centripetal'), K = 360, pts = way.getSpacedPoints(K), cuts = [0, 0.372, 0.690, 1];
  /* each stroke starts and stops softly: q 0 … 1 of the wipe → how far along the way */
  const along = (q) => { const k = Math.min(2, Math.floor(clamp(q) * 3)), f = clamp(q) * 3 - k; return mix(cuts[k], cuts[k + 1], mix(f, ease(f, 0, 1), 0.72)); }, lean = pts.map((_, i) => { const a = pts[Math.max(0, i - 3)], b = pts[Math.min(K, i + 3)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return 0.16 * (b.y - a.y) / l - 0.05 * (b.x - a.x) / l; });      // the hand tilts a little with the direction
  const CW = 1280, CH = 560, w0 = 21, x0 = X - 11, h0 = w0 * CH / CW, y0 = 1.0, U = CW / w0, [cv, g] = S.cv(CW, CH), tex = S.tex(cv, false); tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, hairs = Array.from({ length: 30 }, (_, i) => { const b = (i + rnd()) / 30 * 2 - 1, rim = Math.abs(b) > 0.93; return { b: b * HALF * 0.99, a: rim ? 0.42 : 0.07 + 0.26 * Math.pow(rnd(), 2), w: (rim ? 0.05 : 0.07 + 0.30 * rnd()) * U, cut: Array.from({ length: 5 }, () => [rnd(), 0.05 + 0.22 * rnd()]) }; });
  let drawn = -1; function wipe(s) {
    if (Math.abs(s - drawn) < 1e-5) return; drawn = s; const end = s * K; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH); if (s <= 0) { tex.needsUpdate = true; return; }
    for (let k = 0; k < 3; k++) { const a = Math.floor(cuts[k] * K), b = Math.min(Math.floor(cuts[k + 1] * K), Math.ceil(end)); if (b <= a) break;
      const at = (i) => { const f = Math.min(i, end), j = Math.min(K - 1, Math.floor(f)), u = f - j; return [(mix(pts[j].x, pts[j + 1].x, u) - x0) * U, CH - (mix(pts[j].y, pts[j + 1].y, u) - y0) * U, mix(lean[j], lean[j + 1], u)]; };
      /* the felt itself, set down again and again: everything under it is gone, the older smear too */
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = 'rgb(255,0,0)'; const hand = (i) => HALF * U * (0.97 + 0.022 * Math.sin(i * 0.11 + k * 2) + 0.014 * Math.sin(i * 0.29));
      for (let i = a; i <= b; i++) { const [x, y, t] = at(i), h = hand(i); g.globalAlpha = k ? clamp((i - a) / 26 + 0.02) : 1; g.setTransform(Math.cos(t), -Math.sin(t), Math.sin(t), Math.cos(t), x, y); g.fillRect(-0.36 * U, -h, 0.72 * U, 2 * h); }
      /* along its edges it only half touches: the chalk stays in the pores there */
      g.globalAlpha = 1; g.globalCompositeOperation = 'lighten'; for (let i = a; i <= b; i += 2) { const [x, y, t] = at(i), h = hand(i), f = k ? clamp((i - a) / 26 + 0.02) : 1; g.setTransform(Math.cos(t), -Math.sin(t), Math.sin(t), Math.cos(t), x, y); for (const [e, v] of [[0.19, 60], [0.14, 95], [0.09, 130], [0.04, 175]]) { const q = h + e * U; g.fillStyle = `rgb(${Math.round(v * f)},0,0)`; g.fillRect(-0.34 * U, -q, 0.68 * U, 2 * q); } } g.setTransform(1, 0, 0, 1, 0, 0);
      /* and what every fold of it drags along: long, soft, uneven */
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round'; for (const h of hairs) { const line = () => { g.beginPath(); let on = false; for (let i = a; i <= b; i += 3) { const [x, y, t] = at(Math.min(i, b)), px = x + Math.sin(t) * -h.b * U, py = y - Math.cos(t) * h.b * U, f = i / K; if (h.cut.some(([c, l]) => f > c && f < c + l * 0.4)) { on = false; continue; } if (on) g.lineTo(px, py); else { g.moveTo(px, py); on = true; } } g.stroke(); }; g.strokeStyle = 'rgb(0,255,0)'; g.globalAlpha = h.a * 0.35; g.lineWidth = h.w * 1.9; line(); g.globalAlpha = h.a * 0.5; g.lineWidth = h.w * 0.8; line(); } g.globalAlpha = 1; }
    tex.needsUpdate = true;
  }
  /* what falls while he wipes: every grain comes loose where the felt has just been */
  const SECS = 6.2, grains = C.dust(phone ? 1300 : 2800, () => { const q = rnd(), s = along(q), v = way.getPointAt(clamp(s)), b = (rnd() * 2 - 1) * HALF, dir = q < 1 / 3 || q > 2 / 3 ? 1 : -1, p = [v.x, v.y + b, 0.12 + 0.25 * rnd()], h = Math.max(0.1, p[1] - 0.06), vy = -0.1 - 0.4 * rnd(), sz = 0.003 + 0.010 * Math.pow(rnd(), 3); return { p, v: [dir * (0.1 + 0.9 * rnd()), vy, 0.15 + 0.5 * rnd()], born: q * SECS + rnd() * 0.25, land: (vy + Math.sqrt(vy * vy + 2 * 2.4 * h)) / 2.4, size: sz }; }, { gravity: 2.4 });

  /* ---------------------------------------------------------------- what waits */
  const F = C.line(write('F=', { at: [X - 0.98, 2.10, 0], gap: 0.22, size: 0.78, w: 0.125, pr: 0.80, seed: 9 }).list, { tooth: 0.36, flat: 0.30, cut: false, grain: C.NEAR, self: 0.10 }), stub = stick.mesh; stub.castShadow = stub.receiveShadow = true; B.U.uLamp.value.set(0.55, 4, 50);
  const screen = S.picture('screen.webp'), ph = buildPhone(S, { screen }); ph.position.set(X - 0.44, 0.03, 0.66); ph.rotation.set(-0.315, 0.10, 0, 'YXZ');
  const apple = buildApple(S, C, { wood, fine: true }); apple.position.set(X + 0.76, 0.0, 0.84); apple.rotation.set(0.04, 0.9, -0.05);
  const crumbs = buildStubs(S, C, [[X - 5.6, 1.17, .5, .05], [X - 2.9, 1.17, .34, -.08], [X - 1.72, 1.12, .52, .22], [X + 2.4, 1.17, .42, .06]], { wood });
  const V = new THREE.Vector3(), N = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(0.50, 0.46, 0.73).normalize();
  const nib = (k) => { const a = F.geometry.attributes, s = a.aS.array, p = a.position.array; let lo = 0; for (let i = 0; i < s.length / 4; i += 7) { if (s[i * 4] <= k) lo = i; else break; } return N.set(p[lo * 3], p[lo * 3 + 1], 0); };
  const box = C.ERASE.box.value;

  return { all: [B.group, F, stub, ph, apple, crumbs, grains],
    /* cl: how far the last wipe has come, en: how far the camera is on its way to the still life */
    set({ cl, en, clock, still, stars, felt }) {
      const on = cl > 0, sunk = still ? +on : ease(cl, 0.0, 0.13), lit = still ? +on : ease(cl, 0.07, 0.24), q = still ? +on : clamp((cl - 0.20) / 0.77), s = along(q), flat = sunk > 0.985;
      if (stars) { stars.group.scale.set(0.52, 0.52, 0.52 * mix(1, 0.010, sunk)); stars.group.position.z = mix(0.3, 0.075, sunk); stars.night.visible = !flat; stars.group.visible = q < 0.9999; stars.veil.visible = lit < 1; stars.veil.material.uniforms.uK.value = 1 - lit; }
      B.group.visible = on && flat; B.U.uLit.value = lit; B.U.uSmear.value = 1 - 0.62 * en;
      C.ERASE.map.value = tex; if (on) { wipe(q > 0 ? s : 0); box.set(x0, y0, q > 0 ? 1 / w0 : 0, 1 / h0); } else box.z = 0;
      grains.visible = on && q > 0; grains.U.uT.value = q * SECS + (still ? 9 : en * 3.0);
      if (on && !still && q > 0.0005 && q < 0.9995) { const v = way.getPointAt(clamp(s)), j = Math.min(K, Math.round(s * K)); felt.visible = true; felt.position.set(v.x, v.y, 0.03); felt.rotation.set(PI / 2, 0, PI / 2 + lean[j], 'ZXY'); felt.scale.setScalar(2 * HALF / 1.62); }
      ph.visible = apple.visible = crumbs.visible = on && flat;
      F.visible = en > 0; const k = still ? 1 : ease(en, 0.30, 0.86); F.U.uWrite.value = k; stub.visible = en > 0.12; if (stub.visible) { const n = nib(k), rest = still ? 1 : ease(en, 0.84, 1), come = still ? 0 : 1 - ease(en, 0.12, 0.32); V.set(mix(n.x, X + 0.62, rest) + 1.6 * come, mix(n.y, 2.38, rest) + 1.2 * come, 0.05 + 2.4 * come + 0.09 * rest * (0.5 + 0.5 * Math.sin(clock * 1.3))); stub.quaternion.setFromUnitVectors(up, dir); stub.position.copy(V).addScaledVector(dir, stick.length * 0.5); }
    } };
}
