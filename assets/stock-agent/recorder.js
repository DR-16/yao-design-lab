/* Stock Agent · the recorder: five pens on one axis, one sheet of paper.

   1 unit = 1 cm. The tips of the pens write on the line z = 0; the paper comes out of the dark behind them, crosses the
   deck and leaves over the nose towards +z. The middle of the paper is x = 0. The housing is one outline, seen from the
   side, drawn along x: a head with a glass front, a flat deck, a round nose.
   Used by the page (scene.js) and, on its own, by the home page (object.js): M brings the materials. */

import { THREE, PI, mix, clamp } from '../lab/kit.js';
import { outline, sweep, turned, block, knurl, wire, fuse, tray } from './shapes.js';

export const DECK = 8, SHEET = 8.07, PITCH = 5, HALF = 14, ARM = 8;           // height of the deck, of the paper on it; from pen to pen; half the paper; from the axis of a pen to its tip
export const INKS = ['#1f4f8c', '#a4630f', '#0f6656', '#5a3d8f', '#a8321f'];      // the product's own colours: facts, assumptions, its green, the unknown, concerns
export const PLATES = { cn: ['技术面', '宏观', '基本面', '估值', '公告'], en: ['Technical', 'Macro', 'Fundamental', 'Valuation', 'Information'] };
export const penX = (i) => (i - 2) * PITCH;

const LEFT = -18.4, RIGHT = 27.4, IN = 15.6;                                         // the housing; IN: where the glass front ends
const LEAN = 0.3505, front = (y) => -8.5 - (y - 10.7) * LEAN, TILT = -Math.atan(LEAN);          // the front of the head leans back
const AXIS = { y: DECK + 1.55, z: -8.95 }, POST = -ARM;                              // the steel rod all pens hang on; the post a pen swings round

/* fine: how many facets; compact: as few separate pieces as possible, for the home page */
export function buildRecorder(S, M, { fine = 1, plates = 768, compact = false } = {}) {
  const { cv, tex } = S, group = new THREE.Group(), T = tray(), n = (k) => Math.max(3, Math.round(k * fine));

  /* ------------------------------------------------------------- housing */
  const back = [[-21, 1, 2.2], [-21, 20.4, 4.6], [-11.9, 20.4, 2.5]], foot = [[-8.5, 10.7, 1.7], [-12.4, 10.2, 0.9], [-12.4, DECK, 0.7], [9.5, DECK, 3], [8.7, 1, 1.7]], seg = n(9);
  const whole = outline([...back, ...foot], { seg }), sill = 12.9, top = 18.6;
  T.put('enamel', sweep(whole, LEFT, -IN - 0.13, { r0: 1.6, r1: 0.05, seg: n(7) }));
  T.put('enamel', sweep(whole, IN + 0.13, RIGHT, { r0: 0.05, r1: 1.6, seg: n(7) }));
  T.put('brass', sweep(whole, -IN - 0.13, -IN, { grow: 0.028, caps: false })); T.put('brass', sweep(whole, IN, IN + 0.13, { grow: 0.028, caps: false }));      // two thin lines of brass, all the way round
  T.put('enamel', sweep(outline([[front(sill) - 1, sill], [front(sill), sill, 0.22], ...foot, ...back, [front(top), top, 0.22], [front(top) - 1, top]], { seg, closed: false }), -IN, IN, { closed: false }));
  T.put('case', sweep(outline([[front(sill) - 0.9, sill], [-18.3, sill, 0.9], [-18.3, top, 0.9], [front(top) - 0.9, top]], { seg, closed: false, side: -1 }), -IN, IN, { closed: false }));
  for (const x of [LEFT + 3.4, RIGHT - 3.4]) for (const z of [-17.8, 5.4]) T.put('rubber', turned([[0, 0], [1.25, 0, 0.15], [1.1, 1.3, 0.1], [0, 1.3]], n(28)), { at: [x, 0, z] });

  /* the glass front, held by four slim bars */
  const mid = (sill + top) / 2, tall = (top - sill) / Math.cos(TILT);
  for (const y of [sill, top]) T.put('steel', block(IN * 2 - 0.02, 0.26, 0.24, 0.07), { at: [0, y, front(y) + 0.05], turn: [TILT, 0, 0] });
  for (const x of [-IN + 0.12, IN - 0.12]) T.put('steel', block(0.24, tall, 0.24, 0.07), { at: [x, mid, front(mid) + 0.05], turn: [TILT, 0, 0] });
  let pane = null;
  if (M.glass) { const g = new THREE.PlaneGeometry(IN * 2 - 0.4, tall - 0.2); g.rotateX(TILT); g.translate(0, mid, front(mid) + 0.06); pane = new THREE.Mesh(g, M.glass); pane.renderOrder = 8; pane.name = 'pane'; }

  /* ----------------------------------------- behind the glass: five wells of ink */
  const wells = [], WELL = -14.2;
  T.put('brass', block(IN * 2 - 1.6, 0.34, 0.5, 0.08), { at: [0, sill + 1.05, WELL + 1.62] });                        // a rail they stand behind
  for (let i = 0; i < 5; i++) {
    const x = penX(i); wells.push([x, sill, WELL]);
    T.put('steel', turned([[0, 3.62], [0.98, 3.62, 0.06], [0.98, 4.35, 0.1], [0, 4.35]], n(30), 2), { at: [x, sill, WELL] }); T.put('brass', knurl(1.02, 0.34, n(40), 0.05), { at: [x, sill + 3.72, WELL] });
    T.put('brass', turned([[0, 0], [0.24, 0, 0.03], [0.24, 0.34, 0.05], [0, 0.34]], n(16), 2), { at: [x - 1.35, sill + 0.02, front(sill) - 0.62] });          // the capillary goes through the floor here
    T.put('brass', turned([[0, -0.4], [0.2, -0.4], [0.2, 0.1, 0.04], [0.13, 0.13, 0.02], [0.13, 0.26, 0.03], [0, 0.26]], n(16), 2), { at: [x - 0.9, 11.98, front(11.98) + 0.02], turn: [PI / 2 + 0.12, 0, 0] });      // and comes out under the glass
  }
  const well = turned([[0, 0.05], [1.24, 0.05, 0.22], [1.24, 3.3, 0.45], [0.8, 3.62, 0.1], [0.8, 3.7]], n(36), 4), liquid = turned([[0, 0.2], [1.12, 0.2, 0.16], [1.12, 2.5, 0.02], [0, 2.5]], n(32), 3);

  /* ------------------------------------------------------------------ deck */
  for (const x of [-14.62, 14.62]) T.put('steel', block(0.52, 0.42, 17.2, 0.12), { at: [x, DECK + 0.21, -2.9] });                  // guides for the paper
  const rod = turned([[0, -15], [0.25, -15, 0.05], [0.25, 15, 0.05], [0, 15]], n(18), 2); rod.rotateZ(PI / 2); T.put('steel', rod, { at: [0, AXIS.y, AXIS.z] });
  for (const x of [-14.62, 14.62]) { T.put('steel', block(0.86, 2.1, 1.5, 0.16), { at: [x, DECK + 1.05, AXIS.z] }); const cap = knurl(0.42, 0.34, n(22), 0.04); cap.rotateZ(x < 0 ? PI / 2 : -PI / 2); T.put('brass', cap, { at: [x + Math.sign(x) * 0.4, AXIS.y, AXIS.z] }); }

  /* the right hand side is for the hand: one big knob, two small ones, a lever for the paper */
  const KX = 21.6, face = (x, y, out = 0) => [x, y + out * Math.sin(-TILT), front(y) + out * Math.cos(TILT)], flat = [PI / 2 + TILT, 0, 0];
  const knob = new THREE.Group(); knob.position.set(...face(KX, 15.9, 0.1)); knob.rotation.set(...flat); if (!compact) group.add(knob);
  { const body = fuse([knurl(2.05, 1.3, n(84), 0.075, 0.09), turned([[1.98, 1.22], [1.98, 1.36, 0.1], [1.72, 1.42, 0.1], [1.6, 1.34, 0.12], [0, 1.31]], n(72), 3)]);
    const g = block(0.19, 0.14, 1.0, 0.05, 2); g.translate(0, 1.42, -1.0); g.rotateY(-0.62);      // its pointer
    if (compact) { const where = { at: face(KX, 15.9, 0.1), turn: flat }; T.put('steel', body, where); T.put('brass', g, where); } else { const m = new THREE.Mesh(body, M.knob || M.steel), q = new THREE.Mesh(g, M.brass); m.name = 'knob'; q.name = 'pointer'; knob.add(m, q); } }
  for (let i = 0; i <= 10; i++) { const a = mix(-2.3, 2.3, i / 10), c = Math.cos(a), s = Math.sin(a), r = 2.72, y = 15.9 + c * r * Math.cos(TILT); const g = block(i % 5 ? 0.05 : 0.08, i % 5 ? 0.24 : 0.4, 0.03, 0.01, 1); g.rotateZ(-a); T.put('mark', g, { at: face(KX + s * r, y, 0.012), turn: [TILT, 0, 0] }); }
  T.put('steel', turned([[0, 0], [2.32, 0, 0.02], [2.32, 0.1, 0.06], [0, 0.1]], n(56), 2), { at: face(KX, 15.9), turn: flat });

  /* a milled wheel in the deck turns with the paper */
  const thumb = new THREE.Group(); thumb.position.set(21.6, DECK - 1.02, -1.6); group.add(thumb);
  { const g = knurl(1.7, 0.9, n(64), 0.07, 0.07); g.translate(0, -0.45, 0); g.rotateZ(PI / 2); if (compact) T.put('brass', g, { at: [21.6, DECK - 1.02, -1.6] }); else { const m = new THREE.Mesh(g, M.brass); m.name = 'thumb'; thumb.add(m); } }
  T.put('rubber', block(1.16, 0.1, 3.1, 0.05), { at: [21.6, DECK - 0.03, -1.6] });

  /* ------------------------------------------------------------ name plates */
  const PW = 3.7, PH = 1.12, [pc, pg] = cv(plates, Math.round(plates * PH / PW * 5)), plateT = tex(pc), cells = [];
  function letter(lang = 'cn') {
    const w = pc.width, h = pc.height / 5, g = pg; g.fillStyle = '#e9cf93'; g.fillRect(0, 0, w, pc.height);
    for (let y = 0; y < pc.height; y++) { g.fillStyle = y * 7919 % 97 < 48 ? `rgba(255,226,160,${(y * 131 % 17) / 170})` : `rgba(96,58,12,${(y * 131 % 17) / 170})`; g.fillRect(0, y, w, 1); }      // drawn over a fine stone, along its length
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 5; i++) {
      const y = h * (i + 0.5), word = PLATES[lang][i], cn = lang === 'cn', dot = w * 0.074; g.fillStyle = INKS[i]; g.beginPath(); g.arc(dot, y, w * 0.022, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,22,6,.55)'; g.lineWidth = w * 0.004; g.stroke();
      g.font = cn ? `600 ${Math.round(h * 0.56)}px "PingFang SC","Hiragino Sans GB","Noto Sans SC",sans-serif` : `600 ${Math.round(h * 0.47)}px "Helvetica Neue",Helvetica,Arial,sans-serif`; if ('letterSpacing' in g) g.letterSpacing = cn ? `${Math.round(h * 0.13)}px` : `${Math.round(h * 0.015)}px`;
      for (let size = parseInt(/(\d+)px/.exec(g.font)[1], 10); g.measureText(word).width > w * 0.80 && size > 20;) { size -= 2; g.font = g.font.replace(/\d+px/, size + 'px'); }      // the longest name decides for itself
      const x = w * 0.545 + (cn ? h * 0.065 : 0); g.fillStyle = 'rgba(255,240,205,.8)'; g.fillText(word, x + h * 0.012, y + h * 0.032); g.fillStyle = '#1c1006'; g.fillText(word, x, y + h * 0.012);
    }
    plateT.needsUpdate = true;
  }
  letter();
  for (let i = 0; i < 5; i++) {
    const g = block(PW, PH, 0.13, 0.05, 2), p = g.attributes.position, u = g.attributes.uv; for (let k = 0; k < p.count; k++) u.setXY(k, clamp(p.getX(k) / PW + 0.5, 0.004, 0.996), 1 - (i + clamp(0.5 - p.getY(k) / PH, 0.02, 0.98)) / 5);
    if (compact) cells.push(g.rotateX(-0.42).translate(penX(i), DECK + 3.15, -7.67)); else { const m = new THREE.Mesh(g, M.plate(plateT, i)); m.position.set(penX(i), DECK + 3.15, -7.67); m.rotation.x = -0.42; m.name = 'plate'; group.add(m); cells.push(m); }
    for (const s of [-1, 1]) T.put('steel', wire([[penX(i) + s * 1.3, DECK + 3.03, -7.81], [penX(i) + s * 1.3, DECK + 2.4, -8.12], [penX(i) + s * 1.3, DECK + 1.55, -8.95]], 0.075, { smooth: false, round: 8 }));
  }

  if (compact) { const m = new THREE.Mesh(fuse(cells), M.plate(plateT, 0)); m.name = 'plate'; group.add(m); }
  const still = T.make(group, M); if (pane) group.add(pane);

  /* ---------------------------------------------------------------- the pens
     everything that moves with a pen is drawn five times from one shape; its place comes from pose() */
  const P = tray(), y0 = DECK + 1.55 - AXIS.y;                                     // measured from the axis: y up, z towards the tip
  const post = POST - AXIS.z, tip = -AXIS.z, low = SHEET - AXIS.y;
  P.put('brass', turned([[0, -0.62], [0.72, -0.62, 0.1], [0.72, 0.42, 0.12], [0.46, 0.5, 0.05], [0.46, 0.6]], n(36), 3), { at: [0, y0, post] });
  P.put('brass', knurl(0.6, 0.36, n(34), 0.055, 0.05), { at: [0, y0 + 0.52, post] }); P.put('brass', turned([[0, 0], [0.56, 0, 0.02], [0.52, 0.06, 0.03], [0.17, 0.07, 0.03], [0.15, 0.15, 0.03], [0, 0.15]], n(24), 2), { at: [0, y0 + 0.86, post] });
  P.put('steel', block(0.95, 0.9, 1.15, 0.14), { at: [0, y0, post - 0.72] });
  const yTip = 0.92, reach = (z) => mix(0.6, 0.085, clamp((z - post) / (tip - 0.35 - post)));                      // the two rods of the arm run together at the tip
  for (const s of [-1, 1]) P.put('steel', wire([[s * 0.6, y0 - 0.16, post + 0.1], [s * 0.085, low + yTip, tip - 0.35]], 0.058, { smooth: false, round: n(9) }));
  for (const z of [post + 2.1, post + 4.7]) { const w = reach(z) * 2 + 0.2; P.put('steel', block(w, 0.07, 0.3, 0.03, 2), { at: [0, mix(y0 - 0.16, low + yTip, (z - post - 0.1) / (tip - 0.45 - post)) + 0.02, z] }); }
  P.put('steel', block(0.34, 0.2, 0.5, 0.06), { at: [0, low + yTip, tip - 0.28] });
  P.put('steel', wire([[0, low + yTip + 0.02, tip - 0.3], [0, low + yTip + 0.015, tip - 0.16], [0, low + yTip - 0.05, tip - 0.035], [0, low + yTip - 0.2, tip], [0, low + 0.3, tip], [0, low + 0.012, tip]], (t) => (t < 0.72 ? 0.066 : mix(0.066, 0.03, (t - 0.72) / 0.28)), { seg: 30, round: n(12) }));
  P.put('brass', turned([[0, 0], [0.105, 0, 0.02], [0.105, 0.17, 0.03], [0, 0.17]], n(18), 2), { at: [0, low + 0.5, tip] });
  const tube = fuse([wire([[0, y0 + 0.2, post + 0.62], [0, y0 + 0.06, post + 0.95], [0, low + yTip + 0.13, tip - 1.1], [0, low + yTip + 0.05, tip - 0.36]], 0.072, { seg: 20, round: n(9) })]);
  const steel5 = new THREE.InstancedMesh(fuse(P.heap.steel), M.steel, 5), brass5 = new THREE.InstancedMesh(fuse(P.heap.brass), M.brass, 5), ink5 = new THREE.InstancedMesh(tube, M.ink, 5), pens = [steel5, brass5, ink5]; pens.forEach((m, k) => { m.frustumCulled = false; m.name = ['arms', 'posts', 'tubes'][k]; group.add(m); });
  /* the capillaries from the wells to the posts, in the colour of their ink; they go down behind the name plates */
  const drop = wire([[-0.9, 12.15, front(12.15) - 0.5], [-0.9, 12.06, front(12.06) + 0.24], [-0.88, 11.72, -8.42], [-0.7, 11.30, -8.40], [-0.3, 10.92, -8.26], [0, 10.46, -8.04]], 0.08, { seg: n(26), round: n(9) });
  const rise = wire([[0, sill + 4.3, WELL], [-0.1, sill + 4.72, WELL + 0.35], [-0.9, sill + 4.35, WELL + 1.6], [-1.32, sill + 2.6, WELL + 3.2], [-1.35, sill + 0.3, front(sill) - 0.62]], 0.075, { seg: n(30), round: n(8) }), hose = new THREE.InstancedMesh(fuse([drop, rise]), M.ink, 5); hose.name = 'hoses'; hose.frustumCulled = false; group.add(hose);
  const bottles = new THREE.InstancedMesh(well, M.bottle, 5), inks = new THREE.InstancedMesh(liquid, M.liquid, 5); bottles.renderOrder = 6; bottles.name = 'bottles'; inks.name = 'liquids'; group.add(inks, bottles); bottles.frustumCulled = inks.frustumCulled = false;
  const m4 = new THREE.Matrix4(), a4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < 5; i++) { col.set(INKS[i]); m4.makeTranslation(penX(i), 0, 0); hose.setMatrixAt(i, m4); m4.makeTranslation(...wells[i]); bottles.setMatrixAt(i, m4); inks.setMatrixAt(i, m4); for (const m of [ink5, hose, inks]) m.setColorAt(i, col); }

  /* pen i writes at x (cm from the middle of its strip), lifted by `up` radians */
  function pose(i, x, up) {
    const turn = Math.asin(clamp(x / ARM, -0.9, 0.9));
    m4.makeTranslation(penX(i), AXIS.y, AXIS.z + ARM * (1 - Math.cos(turn))); m4.multiply(a4.makeRotationX(-up)); m4.multiply(a4.makeTranslation(0, 0, post)); m4.multiply(a4.makeRotationY(turn)); m4.multiply(a4.makeTranslation(0, 0, -post));
    for (const m of pens) { m.setMatrixAt(i, m4); m.instanceMatrix.needsUpdate = true; }
    return m4;
  }
  for (let i = 0; i < 5; i++) pose(i, 0, 0);
  return { group, still, pane, thumb, knob, cells, pose, letter, pens, front, AXIS, tipLocal: new THREE.Vector3(0, low, tip), rootLocal: new THREE.Vector3(0, y0 - 0.16, post + 0.1), topLocal: new THREE.Vector3(0, low + yTip, tip) };
}
