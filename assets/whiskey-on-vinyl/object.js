/* Whiskey on Vinyl, as it stands on the home page: the turntable, playing. */
import { THREE, SURFACE, PI, mix } from '../lab/kit.js';
import { buildTurntable } from './turntable.js';

export function build(S) {
  const t = buildTurntable(S, { walnut: S.bake(1024, 1024, SURFACE.walnut) }), group = new THREE.Group(), tilt = new THREE.Group();
  t.deck.position.set(-0.47, 0, 0); tilt.add(t.deck); tilt.scale.setScalar(0.52); tilt.rotation.x = 0.30; tilt.position.y = 0.36; group.add(tilt);      // leaning a little towards you, so the record shows
  S.add(new THREE.BoxGeometry(1.5, 0.62, 0.10), S.std({ color: 0x17120f, roughness: 0.6 }, 0.4), group).position.set(0, 0.28, -0.78);                 // what it leans on
  return { group, tick(dt, k) {
    t.record.rotation.y -= dt * 3.49;                                                                    // 33 1/3 rpm
    t.arm.rotation.y = PI / 2 - (t.PHI - t.armAngle(mix(t.RIM, t.RUN, k * 0.35))); t.arm.rotation.x = 0.0075;
  } };
}
