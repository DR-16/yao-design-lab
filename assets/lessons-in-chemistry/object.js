/* Lessons in Chemistry, as it stands on the home page: the flask at work, and beside it the
   television with the game on. Both come from the page's own builders, only smaller. */

import { THREE, mix, clamp, ease } from '../lab/kit.js';
import { buildApparatus, apparatusMetals } from './apparatus.js';
import { flaskMaterial, flaskProfile, steamMaterial, paintedRoom, ROD, NECK } from './glass.js';
import { buildTV } from './tv.js';
import { FLASK, ROD_TOP } from './plan.js';

export function build(S, { phone = false } = {}) {
  const { add, std } = S, group = new THREE.Group(), K = 0.315;
  /* what the glass sees here: the fire behind it on the left, a soft lamp in front on the right, a cool window */
  const room = paintedRoom([[[-0.62, 0.05, -0.80], 0.30, 0.55, 0xff8a34, 5.0], [[-0.30, 0.10, -0.95], 0.10, 0.22, 0xffc070, 11], [[0.55, 0.62, 0.58], 0.13, 0.10, 0xfff0d8, 12], [[-0.72, 0.42, 0.55], 0.20, 0.06, 0xbfe6d4, 1.6], [[0.9, 0.1, -0.35], 0.12, 0.25, 0x9fd0a0, 0.9]]);

  /* the flask, its stand and its burner */
  const lab = new THREE.Group(); lab.scale.setScalar(K); lab.position.set(0.40, 0, 0.34); lab.rotation.y = -0.18; group.add(lab);
  const { flame } = buildApparatus(S, lab, apparatusMetals(S), { hose: false, small: true });
  const liquid = flaskMaterial(S, { at: [0, 0, 0], size: K, room, level: 0.16, rod: ROD.R, lamp: [-0.6, 0.25, -0.75], bubbles: phone ? 8 : 14, bounces: 2, glow: 1.5 }), body = add(new THREE.LatheGeometry(flaskProfile({ fine: 0.6 }), phone ? 48 : 72), liquid, lab, false, false); body.position.set(...FLASK); body.renderOrder = 4;
  liquid.uniforms.uLod.value = 0.5;
  const y0 = FLASK[1] - 0.44, h = ROD_TOP - y0; add(new THREE.CylinderGeometry(ROD.R, ROD.R, h, 20), std({ color: 0xe9e4cf, roughness: 0.25 }, 0.8), lab, true, false).position.set(0, y0 + h / 2, 0);
  const thread = add(new THREE.CylinderGeometry(0.020, 0.020, 1, 10), std({ color: 0x20241f, metalness: 0.9, roughness: 0.25 }, 1.1), lab, false, false), mark = add(new THREE.CylinderGeometry(ROD.R + 0.004, ROD.R + 0.004, 0.022, 20, 1, true), std({ color: 0xd8600a, roughness: 0.7 }, 0.2), lab, false, false); mark.position.y = 5.73;
  const steam = steamMaterial(S, 0xb8a888, 4.1), sg = new THREE.PlaneGeometry(2.1, 2.2, 1, 5); sg.translate(0, 1.1, 0); const sm = add(sg, steam, lab, false, false); sm.position.set(0, FLASK[1] + NECK.top - 0.12, -0.02); sm.renderOrder = 6; steam.uniforms.uNarrow.value = 0.12;

  /* the television, switched on */
  const tv = buildTV(S, { room, small: true }); tv.group.scale.setScalar(0.262); tv.group.position.set(-0.52, 0, -0.42); tv.group.rotation.y = 0.24; group.add(tv.group);
  tv.U.uTitle.value = 1; tv.U.uTube.value = 1; tv.U.uGlass.value = 0; tv.U.uOn.value = 1.15;
  /* the two typefaces of the game, only the letters on the screen (a few kilobytes) */
  if (document.fonts) {
    for (const f of ['VT323&text=%20ABCDEGHILMNORSTUVYaegilno%C2%B7', 'Press+Start+2P&text=%20ACEGHILMNORSTY']) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?display=swap&family=' + f; l.onload = letters; document.head.append(l); }
  }
  let known = '';
  function letters() { Promise.all(['40px VT323', '40px "Press Start 2P"'].map((f) => document.fonts.load(f, 'A'))).then((r) => { const k = r.map((q) => q.length).join(); if (k !== known) { known = k; tv.draw(); S.touch(); } }).catch(() => {}); }

  const p = new THREE.Vector3(), q = new THREE.Vector3(), z = new THREE.Vector3();
  return { group, tick(dt, k = 0) {
    const f = liquid.uniforms, heat = mix(0.45, 1, clamp(k * 1.6)); body.updateWorldMatrix(true, false); p.setFromMatrixPosition(body.matrixWorld); q.setFromMatrixScale(body.matrixWorld); f.uAt.value.set(p.x, p.y, p.z, q.x);
    z.setFromMatrixColumn(group.matrixWorld, 2); const a = Math.atan2(z.x, z.z), c = Math.cos(a), s = Math.sin(a); f.uTurn.value.set(c, s); f.uLamp.value.set(-0.6 * c - 0.75 * s, 0.25, 0.6 * s - 0.75 * c).normalize();      // the fire stays where it is while we walk around it
    f.uHeat.value = heat; f.uFog.value = heat * 0.8; f.uFlame.value = heat; flame.uniforms.uGas.value = heat; flame.uniforms.uAir.value = ease(heat, 0.5, 0.75); steam.uniforms.uK.value = 0.6 * ease(heat, 0.6, 1);
    const top = mix(4.9, 5.73, ease(heat, 0.45, 1)), low = FLASK[1] - 0.3; thread.scale.y = top - low; thread.position.set(0, (top + low) / 2, ROD.R - 0.008);
  } };
}
