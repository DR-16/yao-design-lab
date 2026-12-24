/* The AI Revolution · the things on the desk are things: with a mouse you can pick one up and put it down somewhere else.

   Whether the pointer is over something is worked out on the desk itself: where the line of sight meets the wood, is that
   inside the outline of a thing? That costs next to nothing, so it can be asked on every move of the mouse. A thing stays on
   its side of the paper: the words are HTML and lie on top of the picture, nothing may slip underneath them. */

import { THREE, clamp } from '../lab/kit.js';

/* place = the element that gets the mouse; list = [{ g, pos, base, moved }]: the thing, the vector that says where it lies
   (its own position, if nobody else moves it), its height at rest, and what to do when it has moved. may() = is this a good moment? */
export function makeHands(S, place, list, { may, edge }) {
  const { camera } = S, ray = new THREE.Raycaster(), eye = new THREE.Vector2(9, 9), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p = new THREE.Vector3(), q = new THREE.Vector3(), off = new THREE.Vector3(), M = new THREE.Matrix4();
  for (const t of list) {
    t.g.updateMatrixWorld(true); const box = t.box = new THREE.Box3(), inv = M.copy(t.g.matrixWorld).invert().clone(), b = new THREE.Box3();
    t.g.traverse((m) => { if (!m.isMesh || m.isInstancedMesh) return; m.geometry.computeBoundingBox(); box.union(b.copy(m.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(inv, m.matrixWorld))); });
    t.pos ||= t.g.position; t.base ||= 0; t.up = 0;
  }
  let over = null, held = null, seen = false;
  const onDesk = (h) => { ray.setFromCamera(eye, camera); plane.constant = -h; return ray.ray.intersectPlane(plane, p); };
  function under() {                                       // the thing under the pointer; small things first, they are easy to miss
    let best = null, size = 1e9;
    for (const t of list) { if (!onDesk((t.box.max.y + t.box.min.y) / 2)) continue; q.copy(p); t.g.worldToLocal(q); const { min, max } = t.box, m = 0.03, s = (max.x - min.x) * (max.z - min.z); if (q.x > min.x - m && q.x < max.x + m && q.z > min.z - m && q.z < max.z + m && s < size) { best = t; size = s; } }
    return best;
  }
  const look = () => { const c = held ? 'grabbing' : over ? 'grab' : ''; if (place.style.cursor !== c) place.style.cursor = c; };
  const free = (e) => !e.target.closest('a, button, .sheet, .opening, .closing');
  const at = (e) => { eye.set(e.clientX / window.innerWidth * 2 - 1, 1 - e.clientY / window.innerHeight * 2); };
  place.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; at(e); seen = held !== null || free(e); if (!held) { const t = seen && may() ? under() : null; if (t !== over) { over = t; S.touch(); } } else S.touch(); look(); });
  place.addEventListener('pointerleave', () => { if (!held && over) { over = null; look(); S.touch(); } });
  place.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button || !free(e) || !may()) return; at(e); const t = under(); if (!t || !onDesk(0.05)) return;
    e.preventDefault(); held = over = t; off.set(t.pos.x - p.x, 0, t.pos.z - p.z); place.setPointerCapture(e.pointerId); document.body.style.userSelect = document.body.style.webkitUserSelect = 'none'; look(); S.touch();
  });
  const drop = () => { if (!held) return; held = null; document.body.style.userSelect = document.body.style.webkitUserSelect = ''; look(); S.touch(); };
  place.addEventListener('pointerup', drop); place.addEventListener('pointercancel', drop); window.addEventListener('blur', drop);

  return {
    /* once per picture. Returns true while something is on its way */
    tick(dt) {
      let busy = false; if ((held || over) && !may()) { drop(); over = null; look(); }
      if (held && onDesk(0.05)) {
        const t = held, a = t.g.rotation.y, w = Math.abs(Math.cos(a)) * Math.max(-t.box.min.x, t.box.max.x) + Math.abs(Math.sin(a)) * Math.max(-t.box.min.z, t.box.max.z), side = Math.sign(t.pos.x) || 1, k = 1 - Math.exp(-dt * 22);
        const x = side * clamp(Math.abs(p.x + off.x) * (Math.sign(p.x + off.x) === side ? 1 : 0), edge + (t.lap ? t.lap : w + 0.03), 4.2), dx = x - t.pos.x, dz = p.z + off.z - t.pos.z; t.pos.x += dx * k; t.pos.z += dz * k; busy = Math.abs(dx) + Math.abs(dz) > 1e-3; if (busy && t.moved) t.moved();
      }
      for (const t of list) { const want = t === held ? 0.075 : t === over ? 0.022 : 0, d = want - t.up; if (!d) continue; if (Math.abs(d) > 4e-4) { t.up += d * (dt ? 1 - Math.exp(-dt * 14) : 1); busy = true; } else t.up = want; t.g.position.y = t.base + t.up; }
      return busy;
    },
    get held() { return held; }, list,
  };
}
