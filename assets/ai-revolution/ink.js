/* The AI Revolution · the red pen, alive.

   All red ink on the sheet is one ribbon. Every point of it knows the second at which the pen gets there; raising one
   number, uT, writes it. The pen itself follows the same clock: it flies in, writes, and lies down again.
   Ink that is written stays written: scrolling back does not un-mark a paper.
   The sheet curls at its corners, so ink and pen follow its height everywhere: flat ink would disappear under the curl. */

import { THREE, clamp, mix, ease } from '../lab/kit.js';
import { write, follow } from './strokes.js';
import { PW, YP, lift } from './sheet.js';

const RED = 0x92060f, FACE = YP + 0.0012, CW = 1536, CH = 512;      // CW, CH: the canvas that holds the red words

export function makeInk(S, pen) {
  const { phys, cv, tex, scene } = S, uT = { value: 0 }, group = new THREE.Group(); scene.add(group);
  const ink = (map) => {
    const m = phys({ color: map ? 0xffffff : RED, roughness: 0.9, specularIntensity: 0.06, map: map || null, transparent: true, depthWrite: false }, 0.1);
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = uT;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying float vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; varying float vT;').replace('#include <map_fragment>', 'if(vT>uT) discard;\n#include <map_fragment>');
    };
    m.customProgramCacheKey = () => 'ink' + !!map; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; return m;
  };
  const ribbon = new THREE.Mesh(new THREE.BufferGeometry(), ink()), [sc, sx] = cv(CW, CH), paper = tex(sc), words = new THREE.Mesh(new THREE.BufferGeometry(), ink(paper));
  for (const m of [ribbon, words]) { m.receiveShadow = true; m.frustumCulled = false; group.add(m); }

  let acts = [], ppu = 400, long = 10;
  const on = (x, z) => FACE + lift(x, z, long);             // the face of the paper, curl included
  /* marks and red words, top to bottom, in sheet pixels; the ones for the end come last. len = how long the sheet is */
  function build(marks, reds, scale, len) {
    ppu = scale; long = len; const X = (x) => x / ppu - PW / 2, Z = (y) => y / ppu, list = [], pos = [], nor = [], at = [], idx = [];
    for (const m of marks) list.push({ strokes: write(m), y: m.at, end: m.act === 'end', wide: m.act === 'end' ? Math.min(7.4, 1.6 + m.h * 0.088) : m.kind === 'number' ? 3.6 : 3.1 });
    const lines = []; for (const r of reds) { const l = lines[lines.length - 1]; if (l && l.id === r.id && Math.abs(l.y - r.y) < 3) { l.runs.push(r); l.w = r.x + r.w - l.x; } else lines.push({ id: r.id, runs: [r], x: r.x, y: r.y, w: r.w, up: r.up, tall: r.tall }); }
    sx.clearRect(0, 0, CW, CH); sx.textBaseline = 'alphabetic'; const K = Math.min(2, (CW - 36) / Math.max(1, ...lines.map((l) => l.w)), CH / Math.max(1, lines.reduce((a, l) => a + l.tall, 0) + lines.length * 8)); let row = 0; const wp = [], wn = [], wu = [], wt = [], wi = [];
    const strips = lines.map((l) => { const y0 = row; row += l.tall * K + 8; for (const r of l.runs) { sx.font = r.font.replace(/([\d.]+)px/, (_, n) => n * K + 'px'); sx.fillStyle = '#9a0813'; sx.strokeStyle = '#9a0813'; sx.lineWidth = parseFloat(r.font.match(/([\d.]+)px/)[1]) * 0.046 * K; sx.lineJoin = 'round'; for (const m of ['fillText', 'strokeText']) sx[m](r.text, (r.x - l.x) * K + 4, y0 + l.up * K + 2); } return [l, y0]; });
    paper.needsUpdate = true;
    for (const [l, y0] of strips) { const h = l.tall * 0.62; list.push({ word: [l, y0], strokes: follow({ x: l.x, y: l.y - h * 0.80, w: l.w, h }), y: l.y - h / 2, end: l.id === 'why' }); }
    list.sort((a, b) => (a.end - b.end) || (a.end ? 0 : a.y - b.y));
    let T = 1; acts = list.map((a) => {
      const pts = []; let last = 0;
      a.strokes.forEach((s, k) => s.forEach((q, i) => { pts.push({ x: X(q.x), z: Z(q.y), t: q.t, up: k > 0 && i === 0 }); last = q.t; }));
      if (!a.word) for (const s of a.strokes) {
        const n0 = pos.length / 3; s.forEach((q, i) => { const a0 = s[Math.max(0, i - 1)], a1 = s[Math.min(s.length - 1, i + 1)], dx = a1.x - a0.x, dy = a1.y - a0.y, l = Math.hypot(dx, dy) || 1, w = a.wide * q.p / 2; for (const sg of [-1, 1]) { const px = X(q.x - dy / l * w * sg), pz = Z(q.y + dx / l * w * sg); pos.push(px, on(px, pz), pz); nor.push(0, 1, 0); at.push(T + q.t); } if (i) { const b = n0 + (i - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } });
      } else {
        const [l, y0] = a.word, n0 = wp.length / 3, x0 = l.x - 4 / K, x1 = l.x + l.w + 6, yA = l.y - l.up - 2 / K, yB = yA + l.tall + 4, NX = 48, NY = 4;      // a line of words is a small net, laid over the paper
        for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, px = x0 + (x1 - x0) * u, py = yA + (yB - yA) * j / NY; wp.push(X(px), on(X(px), Z(py)), Z(py)); wn.push(0, 1, 0); wt.push(T + last * u); wu.push((px - x0) * K / CW, 1 - (y0 + (py - yA) * K) / CH); }
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = n0 + j * (NX + 1) + i; wi.push(q, q + NX + 1, q + 1, q + 1, q + NX + 1, q + NX + 2); }
      }
      const act = { y: a.y, end: a.end, t0: T, dur: last, pts }; T += last + 0.5; return act;
    });
    const fill = (mesh, p, n, t, i, u) => { mesh.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(i); mesh.geometry = g; };
    fill(ribbon, pos, nor, at, idx); fill(words, wp, wn, wt, wi, wu);
    done = Math.min(done, acts.length); if (mode !== 'rest') { mode = 'rest'; pose(bed); } stay();      // a new language or window size while the pen is busy: the marks are different ones now, so it starts afresh
  }
  const stay = () => { uT.value = done ? acts[done - 1].t0 + acts[done - 1].dur + 0.01 : 0; };

  /* ------------------------------------------------------------- the pen
     a pose is where the point is and where the barrel leans; `lie` puts it on its side */
  const UP = new THREE.Vector3(0, 1, 0), HOLD = new THREE.Vector3(0.50, 0.80, 0.33).normalize(), qHold = new THREE.Quaternion().setFromUnitVectors(UP, HOLD), R = 0.0528;
  const lie = (x, z, turn, y = YP) => ({ p: new THREE.Vector3(x, y + R, z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)).multiply(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(0, 0, 1))).multiply(new THREE.Quaternion().setFromAxisAngle(UP, 2.2)) });
  const cur = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, from = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, to = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  let done = 0, mode = 'rest', clock = 0, span = 1, bed = lie(0, 0, 0), arc = 0, moving = false;
  const pose = (o) => { cur.p.copy(o.p); cur.q.copy(o.q); }; pose(bed);
  const go = (o, next, high = 0.16) => { from.p.copy(cur.p); from.q.copy(cur.q); to.p.copy(o.p); to.q.copy(o.q); clock = 0; mode = next; arc = high; span = clamp(0.30 + from.p.distanceTo(to.p) * 0.17, 0.32, 0.85); };
  const start = new THREE.Vector3();
  function along(act, t) {                                 // where the point is, t seconds into an act
    const P = act.pts; let i = 1; while (i < P.length - 1 && P[i].t < t) i++; const a = P[i - 1], b = P[i], u = clamp((t - a.t) / Math.max(1e-4, b.t - a.t)); const k = b.up ? u * u * (3 - 2 * u) : u, x = mix(a.x, b.x, k), z = mix(a.z, b.z, k);
    return start.set(x, on(x, z) + (b.up ? 0.040 * Math.sin(Math.PI * u) : 0), z);
  }
  const need = { p: new THREE.Vector3(), q: qHold };

  /* view: due = how many marks may be done by now; gone = how many are already out of sight (do those at once);
     rest = where to lie when there is nothing to do; top = the far edge of what can be seen */
  function tick(dt, view) {
    if (view.gone > done) { done = view.gone; if (mode !== 'rest') { mode = 'rest'; pose(view.rest); } stay(); }
    const busy = done < Math.min(view.due, acts.length);
    if (mode === 'rest') {
      if (busy) { const a = acts[done]; if (cur.p.z < view.top - 0.2) cur.p.z = view.top - 0.2; if (cur.p.z > view.bottom + 0.4) cur.p.z = view.bottom + 0.4; need.p.copy(along(a, 0)); go(need, 'fly'); }
      else if (view.rest !== bed) { bed = view.rest; if (view.still || cur.p.distanceTo(bed.p) > 7) pose(bed); else go(bed, 'lay', 0.24); }
    }
    if (mode === 'fly' || mode === 'lay') {
      clock += dt; const u = clamp(clock / span), k = u * u * (3 - 2 * u); cur.p.lerpVectors(from.p, to.p, k); cur.p.y += arc * Math.sin(Math.PI * k) * (mode === 'fly' ? 1 - 0.3 * k : 1); cur.q.copy(from.q).slerp(to.q, mode === 'lay' ? ease(u, 0.15, 1) : ease(u, 0, 0.8));
      if (u >= 1) { if (mode === 'fly') { mode = 'write'; clock = 0; } else { mode = 'rest'; pose(bed); } }
    } else if (mode === 'write') {
      const a = acts[done]; clock += dt; uT.value = a.t0 + Math.min(clock, a.dur); cur.p.copy(along(a, Math.min(clock, a.dur)));
      const sway = 0.05 * Math.sin(clock * 21); cur.q.setFromUnitVectors(UP, start.copy(HOLD).add(need.p.set(sway, 0, sway * 0.6)).normalize());
      if (clock >= a.dur) { done++; stay(); if (done < Math.min(view.due, acts.length)) { need.p.copy(along(acts[done], 0)); go(need, 'fly', 0.10); } else { bed = view.rest; go(bed, 'lay', 0.20); } }
    }
    moving = mode !== 'rest'; pen.position.copy(cur.p); pen.quaternion.copy(cur.q); return moving;
  }
  const count = (yTop, yDue, end) => { let due = 0, gone = 0; for (const a of acts) { if (a.end) { if (end) due++; continue; } if (a.y < yDue || end) due++; if (a.y < yTop || end) gone++; } return { due, gone }; };

  return { build, tick, count, lie, group, uT, get moving() { return moving; }, get acts() { return acts; }, get done() { return done; }, all() { done = acts.length; stay(); }, reset(n = 0) { done = n; stay(); }, cur, HOLD };
}
