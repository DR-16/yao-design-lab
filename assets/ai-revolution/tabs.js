/* The AI Revolution · five tabs in the top edge of the marked paper: the five endings of the game, each as an object.
   A trophy, a seedling, a paper cup, a calendar with eight months crossed out, a dark window.
   up(k): 0 = tucked under the paper, 1 = out, with the thing standing on it. nudge(i): the one you point at. */

import { THREE, clamp, mix, ease } from '../lab/kit.js';
import { ENDS } from './papercraft.js';

const PI2 = Math.PI / 2, X = [-0.86, -0.43, 0, 0.43, 0.86], W = 0.355, OUT = 0.33, IN = 0.14;

export function makeTabs(S, P) {
  const group = new THREE.Group(); S.scene.add(group); group.visible = false;
  const s = new THREE.Shape(), r = 0.055; s.moveTo(-W / 2, -IN); s.lineTo(W / 2, -IN); s.lineTo(W / 2 - 0.012, OUT - r); s.quadraticCurveTo(W / 2 - 0.016, OUT, W / 2 - 0.016 - r, OUT); s.lineTo(-W / 2 + 0.016 + r, OUT); s.quadraticCurveTo(-W / 2 + 0.016, OUT, -W / 2 + 0.012, OUT - r); s.closePath();
  const geo = P.cut(s, 0.005, 10); geo.rotateX(-PI2); const makers = [P.trophy, P.sprout, P.coffee, P.calendar, P.darkWindow], size = [1.22, 1.06, 1.28, 1.16, 1.02], turn = [0.20, 0.35, 0.0, 0.16, 0.10];
  const tabs = makers.map((make, i) => {
    const g = new THREE.Group(), slide = new THREE.Group(), thing = new THREE.Group(); g.position.set(X[i], 0.0028, 0); g.rotation.y = [0.030, -0.018, 0.012, -0.026, 0.020][i]; group.add(g); g.add(slide);
    P.put(geo, P.card(i === 4 ? 0x30343d : ENDS[i], { thru: 0 }), slide); const m = P.fuse(make()); m.scale.setScalar(size[i]); m.rotation.y = turn[i] - 0.10; thing.add(m); thing.position.set(0, 0.003, -OUT * 0.50); slide.add(thing);
    return { g, slide, thing, m, lift: 0, want: 0, tall: [0.285, 0.32, 0.225, 0.225, 0.285][i] * size[i] };
  });
  const spring = (x) => { const u = clamp(x); return 1 + 1.9 * Math.pow(u - 1, 3) + 0.9 * Math.pow(u - 1, 2); };
  function up(k, dt = 0) {
    group.visible = k > 0.001; let moving = false;
    tabs.forEach((t, i) => {
      const u = clamp((k - i * 0.09) / 0.36), v = (k - 0.26 - i * 0.10) / 0.32; t.slide.position.z = (1 - ease(u, 0, 1)) * (OUT + 0.10); t.thing.visible = v > 0.01; const h = spring(v); t.thing.scale.set(mix(0.8, 1, clamp(v * 1.7)), Math.max(0.02, h), mix(0.8, 1, clamp(v * 1.7)));
      const d = t.want - t.lift; if (Math.abs(d) > 0.002) { t.lift += d * (dt ? 1 - Math.exp(-dt * 11) : 1); moving = true; } else t.lift = t.want;
      t.thing.position.y = 0.003 + 0.055 * t.lift; t.thing.rotation.y = 0.30 * t.lift; t.thing.rotation.x = -0.05 * t.lift;
    });
    return moving;
  }
  return { group, tabs, up, nudge(i) { tabs.forEach((t, k) => { t.want = k === i ? 1 : 0; }); }, at: (i, v) => v.set(X[i], tabs[i].tall + 0.055 * tabs[i].lift, -OUT * 0.5) };
}
