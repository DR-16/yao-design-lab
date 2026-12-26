/* Stock Agent, as it stands on the home page: the recorder, writing. Its paper runs over the edge of the stand. */

import { THREE, PI, clamp, mix, ease } from '../lab/kit.js';
import { buildRecorder, penX, INKS, HALF, SHEET } from './recorder.js';

const SIZE = 0.0555, BACK = -9, LOOP = 48;                                          // cm → the measures of the home page; how far back it stands; the lines repeat after so many cm of paper

/* the same five voices as on the page, simpler, and made to repeat */
const wave = (s, ...a) => a.reduce((r, [n, k, f]) => r + k * Math.sin(s / LOOP * PI * 2 * n + f), 0);
const LINES = [
  (s) => { const k = s / 0.48, i = Math.floor(k), h = (j) => { const q = Math.sin((((j % 100) + 100) % 100) * 91.7 + 3.1) * 43758.5; return (q - Math.floor(q) - 0.5) * 1.5; }; return clamp(wave(s, [1, 0.7, 0.4], [3, 0.35, 2]) + mix(h(i), h(i + 1), k - i), -1.9, 1.9); },
  (s) => { const u = ((s % LOOP) + LOOP) % LOOP; return u < 13 ? -0.6 : u < 24 ? -0.1 : u < 37 ? 0.7 : 0.1; },
  (s) => { const u = (((s % 8) + 8) % 8), n = Math.floor((((s % LOOP) + LOOP) % LOOP) / 8); return u < 5.6 ? -1.85 + 2.1 + n * 0.27 : -1.85; },
  (s) => 0.8 + wave(s, [2, 0.5, 1], [5, 0.28, 0.3]),
  (s) => { const u = ((s % LOOP) + LOOP) % LOOP; return u > 20 && u < 20.5 ? 1.5 : -0.7; },
];

export function build(S, { phone = false } = {}) {
  const group = new THREE.Group(), stand = new THREE.Group(); stand.scale.setScalar(SIZE); stand.position.set(-4.5 * SIZE, 0, BACK * SIZE); group.add(stand);
  /* a dark room with a fire: the enamel keeps a warm edge and does not drown, the paper stays below white */
  const M = {
    enamel: S.phys({ color: 0x343a3d, roughness: 0.48, clearcoat: 0.8, clearcoatRoughness: 0.30 }, 1.25), steel: S.std({ color: 0xbfc4c8, metalness: 1, roughness: 0.38 }, 1.3), brass: S.std({ color: 0xd9b26a, metalness: 1, roughness: 0.28 }, 1.35),
    case: S.std({ color: 0x9a9c98, roughness: 0.7, emissive: 0x6b5a44, emissiveIntensity: 0.35 }, 0.8), rubber: S.std({ color: 0x0d0e0f, roughness: 0.85 }, 0.4), mark: S.std({ color: 0xb9bbb6, roughness: 0.6 }, 0.5), ink: S.std({ color: 0xffffff, roughness: 0.35 }, 0.9),
    plate: (map) => S.std({ map, metalness: 0.9, roughness: 0.34 }, 1.5),
    glass: S.std({ color: 0x9fb4b4, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.10, depthWrite: false }, 2.2), bottle: S.std({ color: 0xcfe0de, roughness: 0.22, transparent: true, opacity: 0.20, depthWrite: false }, 2), liquid: S.std({ color: 0xffffff, roughness: 0.25, emissive: 0x222222 }, 1),
  };
  const rec = buildRecorder(S, M, { fine: phone ? 0.42 : 0.52, plates: 512, compact: true }); stand.add(rec.group); rec.group.traverse((o) => { if (o.isMesh) { o.castShadow = !/pane|bottles|tubes/.test(o.name); o.receiveShadow = !/pane|bottles/.test(o.name); } });

  /* the paper: over the nose, down to the stand, over its edge and a little way down. One picture that repeats; its right edge is left blank for the piece that has not passed the pens yet */
  const W = 512, H = 1024, BLANK = 0.06, [c, g] = S.cv(W, H), wide = W * (1 - BLANK), X = (x) => (x + HALF) / (HALF * 2) * wide, Y = (s) => H - s / LOOP * H; g.fillStyle = '#efe9da'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(66,150,120,.34)'; for (let x = -12.5; x <= 12.6; x += 2.5) { g.lineWidth = 1; g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), H); g.stroke(); } for (let s = 0; s < LOOP; s += 2.4) { g.beginPath(); g.moveTo(X(-12.6), Y(s)); g.lineTo(X(12.6), Y(s)); g.stroke(); }
  g.fillStyle = '#23211d'; for (let s = 0.5; s < LOOP; s += 1) for (const x of [-13.2, 13.2]) { g.beginPath(); g.ellipse(X(x), Y(s), 3.4, 3.6, 0, 0, 7); g.fill(); }
  g.lineJoin = 'round'; g.lineWidth = 3.6; LINES.forEach((f, i) => { g.strokeStyle = INKS[i]; g.beginPath(); for (let s = -0.3; s <= LOOP + 0.3; s += 0.08) g.lineTo(X(penX(i) + f(s)), Y(s)); g.stroke(); });
  const map = S.tex(c); map.wrapT = THREE.RepeatWrapping; const sheet = S.std({ map, color: 0xc4c0b6, roughness: 0.92, side: THREE.DoubleSide }, 0.35);
  const way = [], push = (z, y) => way.push([z, y]), EDGE = 1.45 / SIZE - BACK; for (const z of [-12, -8, -4, 0, 0.01, 3]) push(z, SHEET); for (let i = 0; i <= 8; i++) { const a = 0.62 * i / 8; push(6.5 + 3.07 * Math.sin(a), 5 + 3.07 * Math.cos(a)); }
  const curve = (b, n) => { for (let i = 1; i <= n; i++) { const t = i / n, m = 1 - t, w = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t]; push(w.reduce((r, k, j) => r + k * b[j][0], 0), w.reduce((r, k, j) => r + k * b[j][1], 0)); } };
  { const [z, y] = way[way.length - 1]; curve([[z, y], [z + 4.6, y - 3.3], [z + 5.6, 0.14], [z + 10, 0.14]], 14); curve([[z + 10, 0.14], [EDGE - 4.4, 0.14], [EDGE - 2.8, 0.62], [EDGE - 0.6, 0.66]], 6); curve([[EDGE - 0.6, 0.66], [EDGE + 1.0, 0.68], [EDGE + 1.7, -0.6], [EDGE + 2.0, -2.6]], 9); if (!phone) curve([[EDGE + 2.0, -2.6], [EDGE + 2.2, -4.1], [EDGE + 2.4, -4.6], [EDGE + 3.3, -4.75]], 8); }      // over the glowing edge of the stand, down to the floor; on a phone the words begin right below it
  const m = 4, pos = [], uv = [], idx = []; let p = -12; way.forEach(([z, y], i) => { if (i) p += Math.hypot(z - way[i - 1][0], y - way[i - 1][1]); for (let j = 0; j <= m; j++) { const x = mix(-HALF, HALF, j / m); pos.push(x, y, z); if (p < 0.005) uv.push(1 - BLANK / 2, 0); else uv.push((x + HALF) / (HALF * 2) * (1 - BLANK), -p / LOOP); if (i && j) { const k = i * (m + 1) + j; idx.push(k - m - 2, k - 1, k - m - 1, k - m - 1, k - 1, k); } } });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); S.add(geo, sheet, stand);

  const letter = () => rec.letter(document.body.classList.contains('lang-en') ? 'en' : 'cn'); letter(); document.addEventListener('ydl-lang', letter);
  let feed = 9; const write = () => { map.offset.y = feed / LOOP; for (let i = 0; i < 5; i++) rec.pose(i, LINES[i](feed), 0); }; write();
  return { group, tick(dt, k) { feed += dt * mix(0.25, 1.5, ease(k, 0, 0.35)); write(); } };                       // it writes while you look at it
}
