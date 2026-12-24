/* The turntable: walnut, copper, a record whose grooves are the chapters, and an arm that really swings.
   Used by the bar (scene.js) and, on its own, by the home page (object.js). 1 unit = 10 cm; it stands on y = 0,
   the centre of the record is x = 0, z = 0. */

import { THREE, PI, mix, V2 } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function buildTurntable(S, { walnut, tracks = 7 }) {
  const { add: put, std, phys, rnd, boxUV, cv, tex } = S;
  const add = (geo, mat, parent, cast, recv) => put(geo, mat, parent || deck, cast, recv);

  /* -------------------------------------------------------------- turntable */
  const deck = new THREE.Group();
  const steel = std({ color: 0xb9b3ac, metalness: 1, roughness: 0.32 }, 1.35);
  const gun = std({ color: 0x1b1820, metalness: 0.85, roughness: 0.36 }, 1.1);
  const copper = std({ color: 0xb87a4c, metalness: 1, roughness: 0.46 }, 1.05);
  const rubber = std({ color: 0x0b0a0d, roughness: 0.85 }, 0.4);
  const TOP = 0.62;
  {
    const wood = phys({ map: walnut, roughness: 0.62, clearcoat: 0.22, clearcoatRoughness: 0.55 }, 0.45);
    add(boxUV(new RoundedBoxGeometry(4.72, 0.5, 3.8, 6, 0.10), 0.20), wood, deck).position.set(0.47, 0.37, 0);
    for (const [x, z] of [[-1.5, -1.5], [-1.5, 1.5], [2.45, -1.5], [2.45, 1.5]])
      add(new THREE.CylinderGeometry(0.2, 0.24, 0.13, 32), rubber, deck).position.set(x, 0.065, z);
    const inlay = add(new THREE.TorusGeometry(1.60, 0.012, 8, 160), copper, deck, false); inlay.rotation.x = PI / 2; inlay.position.y = TOP + 0.002;

    // platter with the strobe dots every direct-drive deck has
    const [c, g] = cv(2048, 32); g.fillStyle = '#d6d2cc'; g.fillRect(0, 0, 2048, 32); g.fillStyle = '#1c1a1e';
    for (let i = 0; i < 128; i++) { g.fillRect(i * 16, 4, 8, 8); g.fillRect(i * 16 + 5, 19, 6, 7); }
    const rimT = tex(c); rimT.wrapS = THREE.RepeatWrapping;
    const rim = std({ map: rimT, metalness: 1, roughness: 0.3 }, 1.4);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.47, 1.50, 0.15, 160), [rim, steel, steel]);
    plate.castShadow = plate.receiveShadow = true; plate.position.set(0, TOP + 0.085, 0); deck.add(plate);

    // start button, speed buttons, the little lamp that says it is playing
    add(new THREE.CylinderGeometry(0.155, 0.165, 0.055, 48), copper, deck).position.set(-1.52, TOP + 0.028, 1.52);
    for (const x of [-1.17, -0.95]) add(new THREE.CylinderGeometry(0.052, 0.058, 0.045, 24), steel, deck).position.set(x, TOP + 0.022, 1.62);
  }
  const led = add(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.2, 0.7) }), deck, false, false); led.position.set(-1.26, TOP + 0.01, 1.42);

  /* the record: grooves stretch the highlight outward from the centre, which draws the
     bright "bow-tie" you see on real vinyl */
  const record = new THREE.Group(); record.position.y = TOP + 0.165; deck.add(record);
  const PLAY_Y = record.position.y + 0.022, RIM = 1.44, RUN = 0.63;
  {
    const seg = 240, r0 = 0.49, r1 = 1.494, pos = [], uv = [], nor = [], tan = [], idx = [];
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= 8; j++) {
      const a = i / seg * PI * 2, r = r0 + (r1 - r0) * j / 8, x = Math.cos(a), z = Math.sin(a);
      pos.push(x * r, 0.02, z * r); nor.push(0, 1, 0); tan.push(x, 0, z, 1); uv.push(i / seg, j / 8);
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < 8; j++) { const a = i * 9 + j, b = a + 9; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('tangent', new THREE.Float32BufferAttribute(tan, 4)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const [c, g] = cv(8, 1024), [rc, rg] = cv(8, 1024);
    const gaps = Array.from({ length: tracks + 1 }, (_, i) => (r1 - mix(RIM, RUN, i / tracks)) / (r1 - r0));   // one band per chapter
    for (let y = 0; y < 1024; y++) {                      // y = 0 is the rim
      const v = y / 1024, gap = gaps.some((q) => Math.abs(v - q) < 0.0042), run = v > gaps[tracks];
      const n = rnd() * 7, k = gap || run ? 26 : 9 + n;
      g.fillStyle = `rgb(${k + 1},${k},${k + 4})`; g.fillRect(0, y, 8, 1);
      const q = gap ? 66 : run ? 80 : 96 + n * 3; rg.fillStyle = `rgb(${q},${q},${q})`; rg.fillRect(0, y, 8, 1);
    }
    add(geo, phys({ map: tex(c), roughnessMap: tex(rc, false), roughness: 0.90, anisotropy: 0.80 }, 0.30), record, false);
    add(new THREE.CylinderGeometry(1.5, 1.5, 0.018, 160), std({ color: 0x08070a, roughness: 0.4 }, 0.8), record).position.y = 0.0095;
    add(new THREE.CylinderGeometry(0.030, 0.036, 0.11, 24), std({ color: 0xe6e0d8, metalness: 0.6, roughness: 0.42 }, 1.6), record).position.y = 0.07;
  }
  const [lc, lg] = cv(1024, 1024), labelTex = tex(lc);
  function drawLabel() {
    const g = lg, gr = g.createRadialGradient(420, 400, 60, 512, 512, 560);
    gr.addColorStop(0, '#dcb081'); gr.addColorStop(1, '#b07f4f'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(58,30,14,.55)'; g.lineWidth = 5; for (const r of [478, 456]) { g.beginPath(); g.arc(512, 512, r, 0, 7); g.stroke(); }
    g.fillStyle = '#2b1409'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '400 206px "Ma Shan Zheng","Kaiti SC","STKaiti","KaiTi",serif';
    g.fillText('黑胶上的', 512, 322); g.fillText('威士忌', 512, 710); labelTex.needsUpdate = true;
  }
  drawLabel();
  { const l = add(new THREE.CircleGeometry(0.5, 96), std({ map: labelTex, roughness: 0.74 }, 0.35), record, false); l.rotation.x = -PI / 2; l.position.y = 0.024; }

  /* tonearm: built along +z from its pivot, so it really swings and lifts */
  const PIVOT = new THREE.Vector3(2.0, 1.06, -0.97), ARM = 2.54, REACH = Math.hypot(PIVOT.x, PIVOT.z), PHI = Math.atan2(-PIVOT.z, -PIVOT.x);
  const needle = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.25, 0.35) });
  const arm = new THREE.Group(); arm.position.copy(PIVOT); arm.rotation.order = 'YXZ'; deck.add(arm);
  const armAngle = (r) => Math.acos((REACH * REACH + ARM * ARM - r * r) / (2 * REACH * ARM));
  {
    const col = (r1, r2, h, y, m) => add(new THREE.CylinderGeometry(r1, r2, h, 64), m, deck).position.set(PIVOT.x, y, PIVOT.z);
    col(0.40, 0.42, 0.07, TOP + 0.035, gun); col(0.33, 0.33, 0.012, TOP + 0.078, std({ color: 0x7c4b2c, metalness: 0.9, roughness: 0.7 }, 0.8)); col(0.27, 0.30, 0.12, TOP + 0.13, gun); col(0.105, 0.12, 0.24, TOP + 0.30, steel);
    add(new RoundedBoxGeometry(0.30, 0.17, 0.22, 3, 0.04), gun, arm);
    const curve = new THREE.CatmullRomCurve3([[0, 0, -0.62], [0, 0, 0], [0, 0, 0.5], [0.075, -0.012, 0.98], [0.105, -0.03, 1.36], [0.05, -0.05, 1.76], [-0.03, -0.072, 2.06]].map((p) => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(curve, 120, 0.033, 20), steel, arm);
    const cw = add(new THREE.CylinderGeometry(0.155, 0.155, 0.26, 48), gun, arm); cw.rotation.x = PI / 2; cw.position.z = -0.50;
    const ring = add(new THREE.CylinderGeometry(0.158, 0.158, 0.045, 48), copper, arm); ring.rotation.x = PI / 2; ring.position.z = -0.35;
    const head = new THREE.Group(); head.position.set(-0.03, -0.075, 2.06); head.rotation.y = -0.30; arm.add(head);
    const collar = add(new THREE.CylinderGeometry(0.052, 0.052, 0.1, 24), copper, head); collar.rotation.x = PI / 2; collar.position.z = 0.03;
    add(new RoundedBoxGeometry(0.17, 0.035, 0.36, 3, 0.012), steel, head).position.set(0, 0.012, 0.23);
    add(new RoundedBoxGeometry(0.125, 0.085, 0.22, 3, 0.012), copper, head).position.set(0, -0.05, 0.27);
    add(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, -0.070, 0.36), new THREE.Vector3(0, -0.128, 0.50)), 1, 0.012, 8), std({ color: 0xffc48a, metalness: 0.7, roughness: 0.35 }, 1.6), head);
    const tip = add(new THREE.ConeGeometry(0.022, 0.055, 14), needle, head, true, false); tip.rotation.x = PI; tip.position.set(0, -0.128, 0.50);      // it glows a little: this is where you are on the record
    for (const x of [-0.045, 0.045]) add(new THREE.CylinderGeometry(0.017, 0.017, 0.012, 16), copper, head).position.set(x, 0.033, 0.27);
    add(new RoundedBoxGeometry(0.034, 0.012, 0.15, 2, 0.005), gun, head).position.set(0, 0.027, 0.27);
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.08, .01, .34], [.15, .012, .37], [.20, .05, .40]].map((p) => new THREE.Vector3(...p))), 16, 0.011, 8), steel, head);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 16), steel, deck).position.set(2.02, TOP + 0.18, 0.18);
    add(new RoundedBoxGeometry(0.15, 0.04, 0.07, 2, 0.012), gun, deck).position.set(2.02, TOP + 0.36, 0.18);
  }

  return { deck, record, arm, armAngle, needle, led, drawLabel, copper, steel, gun, TOP, PLAY_Y, RIM, RUN, PHI };
}
