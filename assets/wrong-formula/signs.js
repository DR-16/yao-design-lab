/* The Wrong Formula · the signs of a formula. They lie on the tray as pieces of chalk line; when they are needed,
   each of them runs up to the board as one thread and writes itself there, in the order a hand would write it. */

import { THREE } from '../lab/kit.js';
import { write } from './glyphs.js';

const SIGNS = ['F', '=', 'G', 'M', 'm', '÷', 'r', '²', '³', '×'], AT = {}; SIGNS.forEach((c, i) => { AT[c] = i; });
export const LINE = { x: 1.62, y: 1.02, size: 1.0 }, SLIM = { x: 2.86, y: 1.12, size: 0.70 };            // where the formula begins on the board; SLIM: on an upright phone
/* where they lie: x, z, height above the tray, turned, leaning back */
const TRAY = { G: [2.75, .86, .47, .10, -.62], r: [4.02, .92, .30, -.28, -.70], M: [5.15, .84, .47, -.07, -.60], '÷': [6.42, .98, .31, .20, -.78], m: [7.45, .90, .32, .09, -.66], '²': [8.66, 1.00, .17, -.20, -.95], '³': [8.9, 1.0, -2.2, .1, -.8], '×': [6.9, 1.0, -2.2, .1, -.8], F: [2, 1, -2.4, 0, -.6], '=': [3, 1, -2.4, 0, -.6] };
/* a hand is never quite straight: turned, up, bigger */
const HAND = { F: [.03, 0, 1.05], '=': [.05, .02, .96], G: [-.06, -.045, 1.07], M: [.07, .05, 1.0], m: [-.045, -.03, 1.03], '÷': [.08, .045, .96], r: [-.075, -.02, 1.09], '²': [.09, .03, 1.02], '³': [.07, .03, 1.02], '×': [.06, .02, .95] };
const WIDE = { F: .68, '=': .58, G: .92, M: .95, m: .88, '÷': .62, r: .54, '²': .44, '³': .44, '×': .56 };

export function buildSigns(S, C) {
  const list = []; SIGNS.forEach((c, i) => { const small = c === '²' || c === '³'; list.push(...write(c, { size: 1, w: small ? 0.105 : 0.148, pr: 0.94, id: i, own: true, seed: i + 3 }).list); });
  const mesh = C.line(list, { signs: SIGNS.length, tooth: 0.30, flat: 0.42 }), U = mesh.U, from = U.uFrom.value, to = U.uTo.value, go = U.uGo.value, o = new THREE.Object3D();
  const mat = (m, x, y, z, rz, rx, s) => { o.position.set(x, y, z); o.rotation.set(rx, 0, rz, 'XZY'); o.scale.setScalar(s); o.updateMatrix(); return m.copy(o.matrix); };
  /* on an upright phone (s) they lie closer together and are a little smaller. While the five formulas are being tried (late) the small 2 lies further to the left: the language buttons would cover it */
  let laid = -1; const lay = (s, late) => { const now = +s + 2 * late; if (now === laid) return; laid = now; SIGNS.forEach((c, i) => { const [x0, z, y, rz, rx] = TRAY[c], x = late && !s && c === '²' ? 7.25 : x0; mat(from[i], s ? 5.42 + (x - 5.75) * 0.72 : x, s ? y * 0.80 + 0.01 : y, z, rz, rx, s ? 0.68 : 0.86); }); }; lay(false, false);

  /* where every sign stands in a formula */
  function layout(text, { x = LINE.x, y = LINE.y, size = LINE.size, gap = 0.30 } = {}) {
    const out = {}; let at = x; for (const c of text.replace(/\s/g, '')) { const w = WIDE[c] * size, tight = c === '²' || c === '³'; if (tight) at -= gap * size * 0.95; const [t, up, k] = HAND[c]; out[c] = { x: at + w / 2, y: y + (0.5 + up) * size, z: 0.02, turn: t, size: size * k }; at += w + gap * size; } out.end = at; return out;
  }
  const place = (c, p, z = 0) => { const i = AT[c]; mat(to[i], p.x, p.y, (p.z || 0) + z, p.turn, 0, p.size); };
  /* k 0 = on the tray, 1 = on the board; swing = how far it comes towards us on its way */
  const lift = (c, k, { thread = 0.55, swing = 1.1, relief = 0.42 } = {}) => { go[AT[c]].set(k, thread, swing, relief); };
  SIGNS.forEach((c) => lift(c, 0));
  /* its place on the tray → v; true if it is still lying there */
  const lies = (c, v) => { v.setFromMatrixPosition(from[AT[c]]); return go[AT[c]].x < 0.02; };
  return { mesh, U, layout, place, lift, lay, lies };
}

/* the first version: a box for every sign, drawn along a ruler */
export function buildBoxes(S, C, { x, y, w, h, n, gap }) {
  const list = []; for (let i = 0; i < n; i++) { const a = x + i * (w + gap), b = a + w, o = 0.05; for (const [p, q] of [[[a - o, y], [b + o, y]], [[b, y - o], [b, y + h + o]], [[b + o, y + h], [a - o, y + h]], [[a, y + h + o], [a, y - o]]]) list.push({ p: [[...p, 0.012], [...q, 0.012]], w: 0.05, pr: 0.92, wob: 0.0025 }); }
  const m = C.line(list, { flat: 0.35 }); m.U.uWipe.value.set(-999, 0.35, 1, 0); return m;
}
