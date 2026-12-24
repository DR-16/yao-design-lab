/* The AI Revolution · two things that lie on the paper: three prints of the real game (question 6), and one small block for
   every million jobs (question 7): 170 new ones, 92 gone, worldwide, by 2030, all trends together. */

import { THREE, clamp } from '../lab/kit.js';
import { PW, YP } from './sheet.js';

export function makeExtras(S, P) {
  const group = new THREE.Group(); S.scene.add(group); let prints = [], blocks = null, wanted = false, clock = 0, line = 1e9;
  /* a print under a warm, strong lamp would bleach. So it is printed darker first, by a curve that the lamp takes back: in the
     flights it then has the same colours as the HTML picture that lies there while you read */
  const photo = (map) => { const m = P.card(0xe8e8e8, { map, thru: 0, rough: 0.95, env: 0, slack: 0 }), was = m.onBeforeCompile; m.onBeforeCompile = (sh) => { was(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.62));\n#include <color_fragment>'); }; m.customProgramCacheKey = () => 'print'; return m; };
  const skin = [], shade = [], TURN = [0.042, -0.019, 0.014], cache = {}, blank = S.tex(S.cv(4, 4)[0]), o = new THREE.Object3D();
  function build(p, ppu) {
    group.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); group.clear(); prints = []; shade.length = 0; const X = (x) => x / ppu - PW / 2, Z = (y) => y / ppu;
    p.prints.forEach((q, i) => {                           // a print: white border, corners that do not quite lie flat
      if (!q.w) return; const w = q.w / ppu, n = 14, geo = new THREE.PlaneGeometry(w, w, n, n); geo.rotateX(-Math.PI / 2); const a = geo.attributes.position;
      for (let k = 0; k < a.count; k++) { const u = Math.abs(a.getX(k)) / w * 2, v = Math.abs(a.getZ(k)) / w * 2; a.setY(k, 0.004 + 0.010 * Math.pow(Math.max(0, u + v - 1.1) / 0.9, 2) * (a.getX(k) * a.getZ(k) > 0 ? 1 : 0.35)); } geo.computeVertexNormals();
      const { m, face } = skin[i] ||= { m: P.card(0xffffff, { thru: 0, rough: 0.7, env: 0.15, slack: 0 }), face: photo(blank) }, mesh = P.put(geo, m, group, false); mesh.position.set(X(q.x + q.w / 2), YP + 0.001, Z(q.y + q.h / 2) + (i === 1 ? 0.012 : 0)); mesh.rotation.y = TURN[i];
      const inner = geo.clone(), b = inner.attributes.position; for (let k = 0; k < b.count; k++) b.setXYZ(k, b.getX(k) * 0.925, b.getY(k) + 0.0012, b.getZ(k) * 0.925); inner.computeVertexNormals(); face.map = cache[q.src] || blank; const pic = P.put(inner, face, group, false); pic.position.copy(mesh.position); pic.rotation.copy(mesh.rotation); pic.visible = false; m.transparent = face.transparent = true; mesh.renderOrder = -4; pic.renderOrder = -3; prints.push({ src: q.src, face, pic, mesh }); shade.push([mesh.position.x - 0.012, mesh.position.z + 0.014, w / 2 - 0.004, w / 2 - 0.004, TURN[i], 0.022, 0.42]);
    });
    if (blocks) blocks.forEach((b) => b.m.dispose()); blocks = null;
    if (p.heaps.length === 2 && p.heaps[0].w) {
      const rows = p.phone ? 10 : 8, step = Math.min(p.heaps[0].w / Math.ceil(170 / rows), p.heaps[0].h / rows) / ppu, side = step * 0.80, geo = P.box(side, side, side, side * 0.09); line = p.heaps[0].y + p.heaps[0].h * 0.4;
      blocks = [[170, 0x2fb98f, p.heaps[0]], [92, 0xe76f51, p.heaps[1]]].map(([n, hex, r], h) => {
        const m = new THREE.InstancedMesh(geo, P.col(hex, { thru: 0 }), n), list = []; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m);
        for (let i = 0; i < n; i++) list.push([X(r.x) + (Math.floor(i / rows) + 0.5) * step, Z(r.y + r.h) - (i % rows + 0.5) * step, (S.rnd() - 0.5) * 0.16, 0.10 + (h ? 0.55 : 0) + i / n * (h ? 0.55 : 0.95) + S.rnd() * 0.05, 0.90 + S.rnd() * 0.18]);
        const c = new THREE.Color(); list.forEach((q, i) => m.setColorAt(i, c.setScalar(0.86 + S.rnd() * 0.22))); return { m, list, side };
      });
      place();
    }
    if (wanted) load();
  }
  /* the photographs are only fetched once the first screen stands, and unpacked in the background */
  const show = (src) => { for (const q of prints) if (q.src === src) { q.face.map = cache[src]; q.pic.visible = true; } S.touch(); };
  function load() {
    wanted = true;
    for (const { src } of prints) if (cache[src]) show(src); else { const im = new Image(); im.src = S.assets + 'game/' + src; im.decode().then(() => { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = S.aniso; t.needsUpdate = true; cache[src] = t; show(src); }, () => {}); }
  }
  function place() { for (const { m, list, side } of blocks) { list.forEach(([x, z, r, t, k], i) => { const u = clamp((clock - t) / 0.42), f = 1 - (1 - u) * (1 - u), b = u < 1 ? Math.abs(Math.sin(u * Math.PI * 1.5)) * (1 - u) : 0; o.position.set(x, YP + side / 2 + (1 - f) * 0.9 + b * 0.02, z); o.rotation.set((1 - f) * r * 9, r + (1 - f) * 1.4, (1 - f) * r * 7); o.scale.setScalar(u > 0 ? k : 0.0001); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; } }
  return {
    build,
    load,
    tick(dt, seen) { if (!blocks || clock >= 2 || seen < line) return false; clock = Math.min(2, clock + dt); place(); return clock < 2; },
    group, shade,
    /* out of the way while the four stages are open: this part of the paper is wanted for their captions */
    fade(k) { const on = k < 0.999; for (const q of prints) { q.mesh.visible = on; q.mesh.material.opacity = q.face.opacity = 1 - k; if (cache[q.src]) q.pic.visible = on; } },
  };
}
