/* AIve, as it stands on the home page: an open laptop with her evening on it, its network cable unplugged,
   and three paper lanterns on their way out of the picture. Stands on y = 0, looks towards +z, fits on a round stand of radius 1.4. */

import { THREE, PI, mix, ease } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lantern } from './evening.js';

export function build(S) {
  const { add, std } = S, group = new THREE.Group(), set = new THREE.Group(); group.add(set); set.scale.setScalar(0.67); set.position.set(0.05, 0, 0.12);
  const shell = std({ color: 0x9c8caa, metalness: 0.40, roughness: 0.60 }, 0.9), dark = std({ color: 0x17111c, roughness: 0.55 }, 0.6), glass = std({ color: 0x060409, roughness: 0.18 }, 0.8), cord = std({ color: 0xcdb7d2, roughness: 0.55 }, 0.7), gold = std({ color: 0xe0b06a, metalness: 1, roughness: 0.35 }, 1.4);
  const box = (w, h, d, r, m, x, y, z, parent = set) => { const q = add(new RoundedBoxGeometry(w, h, d, 3, r), m, parent); q.position.set(x, y, z); return q; };

  box(3.12, 0.15, 2.16, 0.055, shell, 0, 0.11, 0); box(1.24, 0.004, 0.68, 0.001, std({ color: 0xa898b6, metalness: 0.35, roughness: 0.48 }, 0.9), 0, 0.186, 0.66);
  {                                                                                                                // keys: one shape, eighty times
    const rows = [[-0.735, 0.105, 14], [-0.585, 0.178, 14], [-0.405, 0.178, 14], [-0.225, 0.178, 13], [-0.045, 0.178, 12]], at = [];
    for (const [z, h, n] of rows) { const p = 2.68 / n; for (let i = 0; i < n; i++) at.push([-1.34 + p * (i + 0.5), 0.186, z, [(p - 0.024), 0.016, h - 0.022], 0]); }
    let x = -1.34; for (const w of [0.19, 0.19, 0.19, 0.24, 1.06, 0.24, 0.19, 0.19, 0.19]) { at.push([x + w / 2, 0.186, 0.135, [w - 0.024, 0.016, 0.156], 0]); x += w; }
    S.instances(new RoundedBoxGeometry(1, 1, 1, 1, 0.06), dark, at, set).castShadow = false;
  }
  const lid = new THREE.Group(); lid.position.set(0, 0.17, -1.06); lid.rotation.x = -15 * PI / 180; set.add(lid);
  box(3.12, 2.06, 0.05, 0.024, shell, 0, 1.03, -0.028, lid); const face = add(new THREE.PlaneGeometry(3.06, 2.0), glass, lid, false, false); face.position.set(0, 1.03, 0.0);
  const picture = new THREE.TextureLoader().load(new URL('./evening.jpg', import.meta.url).href, () => S.touch()); picture.colorSpace = THREE.SRGBColorSpace; picture.anisotropy = S.aniso;
  const shown = new THREE.MeshBasicMaterial({ map: picture, color: new THREE.Color(1.15, 1.1, 1.15) }), view = add(new THREE.PlaneGeometry(2.94, 1.8375), shown, lid, false, false); view.position.set(0, 1.075, 0.004);

  /* the cable, not plugged in: it comes round from behind and ends beside the keyboard */
  const plug = new THREE.Group(); plug.position.set(-1.78, 0.062, 0.70); plug.rotation.y = PI / 2 + 0.20; set.add(plug);
  box(0.236, 0.08, 0.116, 0.012, std({ color: 0xe9dfee, roughness: 0.22, transparent: true, opacity: 0.72 }, 1.2), -0.015, 0, 0, plug); box(0.20, 0.014, 0.05, 0.005, cord, -0.02, 0.066, 0, plug).rotation.z = 0.16; box(0.06, 0.018, 0.086, 0.004, gold, -0.098, 0.036, 0, plug);
  const boot = add(new THREE.CylinderGeometry(0.050, 0.031, 0.2, 16), cord, plug); boot.rotation.z = -PI / 2; boot.position.x = 0.19; plug.updateMatrix();
  const way = [[0.28, 0, 0], [0.50, 0, 0]].map((v) => new THREE.Vector3(...v).applyMatrix4(plug.matrix)).concat([[-1.74, 0.030, -0.05], [-1.84, 0.030, -0.50], [-1.72, 0.030, -1.02], [-1.30, 0.030, -1.42], [-0.40, 0.030, -1.52], [0.6, 0.030, -1.46]].map((v) => new THREE.Vector3(...v)));
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(way), 80, 0.029, 8), cord, set);

  /* her lanterns: they start in the lit window of the picture and drift up */
  const home = new THREE.Vector3(0.38, 1.02, -1.2), list = [[[1, 0.62, 0.40], 0.32, -0.74, 2.90, -0.62], [[1, 0.50, 0.54], 0.24, 0.36, 3.12, -0.45], [[0.94, 0.64, 0.90], 0.185, 1.02, 3.06, -0.42]].map(([tint, r, x, y, z]) => { const g = lantern(S, tint, true); g.userData.mid.visible = g.userData.tiny.visible = false; set.add(g); return { g, r, to: new THREE.Vector3(x, y, z) }; });
  const glow = new THREE.PointLight(0xffa98a, 5, 7, 2); glow.position.set(0.2, 2.2, 0.2); set.add(glow);

  return { group, tick(dt, k, clock) {
    list.forEach(({ g, r, to }, i) => { const s = ease(k, 0.02 + i * 0.07, 0.42 + i * 0.09); g.position.lerpVectors(home, to, s); g.position.z += Math.sin(s * PI) * 0.5; g.position.y += Math.sin(clock * 0.8 + i * 2.1) * 0.05 * s; g.rotation.y = clock * 0.12 + i; g.scale.setScalar(mix(0.02, r, s)); g.userData.u.uGlow.value = mix(0.7, 1, s); });
    glow.intensity = 5 * ease(k, 0.05, 0.5);
  } };
}
