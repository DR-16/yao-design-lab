/* STILL · the needle and its one thread. 1 unit = 1 mm.

   Needle: tip at z = 0, head at z = LONG, the eye opens towards ±y. The head is a signed distance field turned into
   triangles once, so the rim of the eye is really round; the shaft is a lathe with the same outline.
   Thread: a tube that follows a list of points kept in a small texture (the page moves the points, the graphics card
   does the rest). Three plies are twisted into it, in its outline as well as in its shading. */

import { THREE, PI, clamp, mix, ease, V2 } from '../lab/kit.js';

export const LONG = 38, EYE = 35.55, R0 = 0.56;                                          // eye = middle of the hole
export const radius = (z) => 0.012 + R0 * (1 - Math.pow(1 - clamp(z / LONG), 2.4));   // one long taper, as in the logo

/* surface nets: turns f(x, y, z) < 0 into a smooth mesh, normals from the field itself */
export function polygonise(f, [x0, y0, z0], [x1, y1, z1], c) {
  const nx = Math.ceil((x1 - x0) / c) + 1, ny = Math.ceil((y1 - y0) / c) + 1, nz = Math.ceil((z1 - z0) / c) + 1, v = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(x0 + i * c, y0 + j * c, z0 + k * c);
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], q = new Float32Array(8), h = c * 0.5;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let n = 0; n < 8; n++) { q[n] = v[at(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2))]; if (q[n] < 0) m |= 1 << n; }
    if (m === 0 || m === 255) continue;
    let a = 0, b = 0, d = 0, w = 0;
    for (const [s, t] of E) if (((m >> s) & 1) !== ((m >> t) & 1)) { const u = q[s] / (q[s] - q[t]); a += mix(s & 1, t & 1, u); b += mix((s >> 1) & 1, (t >> 1) & 1, u); d += mix(s >> 2, t >> 2, u); w++; }
    const X = x0 + (i + a / w) * c, Y = y0 + (j + b / w) * c, Z = z0 + (k + d / w) * c;
    const gx = f(X + h, Y, Z) - f(X - h, Y, Z), gy = f(X, Y + h, Z) - f(X, Y - h, Z), gz = f(X, Y, Z + h) - f(X, Y, Z - h), l = Math.hypot(gx, gy, gz) || 1;
    id[at(i, j, k)] = pos.length / 3; pos.push(X, Y, Z); nor.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (flip) idx.push(a, d, b, a, e, d); else idx.push(a, b, d, a, d, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

export function needleGeometry(fine = 0.05) {
  const Z0 = LONG - 7, smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
  const field = (x, y, z) => {
    const u = clamp((z - (LONG - 6.2)) / 3), s = u * u * (3 - 2 * u), top = LONG - 1.5;                       // the shaft swells sideways and flattens towards the head
    const rx = mix(radius(z), 0.74, s), ry = mix(radius(z), 0.45, s), r = Math.hypot(x / rx, y / ry); let d = (r - 1) * Math.min(rx, ry);
    if (z > top) d = (Math.hypot(x / rx, y / ry, (z - top) / 1.5) - 1) * 0.5;
    const zz = Math.max(Math.abs(z - EYE) - 1.38, 0), hole = 0.31 - Math.hypot(x, zz);
    const groove = 0.32 - Math.hypot(x, (Math.abs(y) - 0.50) * 1.2, Math.max(Math.abs(z - (EYE - 0.4)) - 2.4, 0));   // the shallow channel above and below the eye
    return smax(smax(d, hole, 0.13), groove - 0.12, 0.22);
  };
  const head = polygonise(field, [-0.9, -0.66, Z0], [0.9, 0.66, LONG + 0.12], fine);
  const pts = []; for (let i = 0; i <= 90; i++) { const u = i / 90, z = u * u * (Z0 + 0.04) + (1 - u) * u * 1.2; pts.push([i ? radius(z) : 0, i ? z : -0.02]); }
  const shaft = new THREE.LatheGeometry(V2(pts), 40); shaft.rotateX(PI / 2);
  { const p = shaft.attributes.position, n = shaft.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y) || 1, sl = (radius(z + 0.05) - radius(Math.max(0, z - 0.05))) / 0.1, k = Math.hypot(1, sl); n.setXYZ(i, x / l / k, y / l / k, -sl / k); } }
  return { head, shaft };
}

/* ------------------------------------------------------------------ thread */
export const THREAD = 0.205;                               // its radius
const FRAME = /* glsl */`
uniform sampler2D tPath; uniform float uCount;
vec4 pt(float i){ return texelFetch(tPath,ivec2(int(clamp(i,0.,uCount-1.)),0),0); }
void along(float u, out vec3 P, out vec3 T, out float s){ float f=u*(uCount-1.), i=floor(f); f-=i; vec4 a=pt(i-1.),b=pt(i),c=pt(i+1.),d=pt(i+2.); 
  P=.5*((2.*b.xyz)+(c.xyz-a.xyz)*f+(2.*a.xyz-5.*b.xyz+4.*c.xyz-d.xyz)*f*f+(3.*b.xyz-a.xyz-3.*c.xyz+d.xyz)*f*f*f);
  T=.5*((c.xyz-a.xyz)+2.*(2.*a.xyz-5.*b.xyz+4.*c.xyz-d.xyz)*f+3.*(3.*b.xyz-a.xyz-3.*c.xyz+d.xyz)*f*f); float l=length(T); T=l>1e-6?T/l:vec3(1.,0.,0.); s=mix(b.w,c.w,f); }
uniform vec3 uSide;                          // straight out of the plane the thread mostly lies in
void frame(vec3 T, out vec3 N, out vec3 B){ vec3 up=abs(dot(T,uSide))>.985?uSide.zxy:uSide; N=normalize(cross(up,T)); B=cross(T,N); }`;
export { FRAME };

/* three plies: how far out the thread reaches at an angle from the middle of a ply, and how fast that changes.
   The mesh turns with the twist (TURN radians per mm), so the grooves between the plies are clean edges */
export const PLY = /* glsl */`
const float TURN=3.2;
vec2 ply(float a){ float q=mod(a+1.0471976,2.0943951)-1.0471976, e=.46, r=.54, k=sqrt(max(1e-4,r*r-e*e*sin(q)*sin(q))); return vec2(e*cos(q)+k, -e*sin(q)-e*e*sin(q)*cos(q)/k); }`;

export function threadGeometry(rings, around) {
  const g = new THREE.BufferGeometry(), p = new Float32Array((rings + 1) * (around + 1) * 3), idx = new Uint32Array(rings * around * 6); let n = 0, m = 0;
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= around; j++) { p[n++] = i / rings; p[n++] = j / around * PI * 2; p[n++] = 0; }
  for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) { const a = i * (around + 1) + j, b = a + around + 1; idx[m++] = a; idx[m++] = a + 1; idx[m++] = b; idx[m++] = b; idx[m++] = a + 1; idx[m++] = b + 1; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}

/* the logo's thread, traced: one open line that passes the eye twice (pixels of the 2000 px logo, y down) */
const LOGO = '1154,448 1166,475 1161,503 1143,525 1117,536 1087,542 1058,541 1027,538 996,531 966,519 942,501 925,476 924,447 948,428 979,430 1006,447 1024,474 1033,503 1035,533 1030,563 1010,589 981,601 951,594 935,566 933,534 944,504 965,479 995,464 1026,461 1056,467 1083,481 1100,509 1092,539 1066,554 1036,561 1008,561 978,556 951,547 922,537 895,527 867,517 838,509 809,503 779,499 749,499 718,503 690,513 664,527 641,546 623,569 610,596 605,626 607,656 616,685 631,710 653,732 678,748 706,758 737,765 767,766 796,764 826,758 854,748 882,737 910,726 937,715 963,702 1043,661 1071,646 1098,631 1125,618 1152,606 1179,596 1207,587 1236,580 1266,575 1295,573 1325,573 1358,578 1388,587 1415,600 1440,622 1455,651 1456,680 1444,708 1424,729 1401,744 1372,756 1344,762 1315,767 1284,768 1255,768 1225,765 1196,760 1167,754 1138,745 1108,734 1081,724 1054,711 941,662 913,650 884,640 855,630 826,621 798,614 768,608 737,603 707,601 677,602 646,606 616,614 589,626 563,643 541,663 523,687 509,717 502,748 502,778 507,808 517,837 532,862 553,886 578,904 605,917 633,925 664,929 694,929 723,926 752,921 780,914 808,904 836,893 863,881 889,866 914,851 938,836 963,818 988,801 1013,786 1039,769 1065,753 1091,738 1118,724 1145,711 1172,699 1200,689 1228,682 1258,676 1288,671 1318,669 1348,669 1381,671 1412,676 1440,685 1467,698 1492,718 1509,741 1520,770 1523,800 1519,830 1507,859 1487,884 1464,903 1436,919 1408,930 1379,937 1347,942 1315,943 1285,943 1255,941 1225,937 1196,931 1167,924 1137,917 1109,909 1081,900 1050,891 1021,882 993,873 965,864 937,855 909,847 879,840 848,836 817,835 785,837 754,844 728,856 705,880 694,910 697,942 714,968 740,983 769,986 799,976 819,954 815,932';
const PX = LONG / 828;                                      // the logo's needle is 828 px long

/* the butterfly in space, seen from the front exactly the logo: x right, z up, y away from you; the middle of the eye is 0.
   Returns { p: Float32Array(n*3), n, a, b }: a and b are where the line goes through the eye */
export function butterfly(n = 520, deep = 1) {
  const q = LOGO.split(' ').map((s) => s.split(',').map(Number)).map(([x, y]) => [(x - 997) * PX, (696 - y) * PX]);
  // give it depth: each wing leans its own way, the two passes go through the eye from the back to the front and come out over the rim
  const ia = 67, ib = 99, m = q.length, d = new Float32Array(m);                       // between ia-1 → ia and ib-1 → ib lies the eye
  const bump = (i, c, w) => Math.exp(-(((i - c) / w) ** 2));
  for (let i = 0; i < m; i++) {
    let y = 0;
    y += 5.0 * bump(i, 13, 11) - 2.5 * bump(i, 30, 8);                                  // the small curls on top
    y += 6.5 * bump(i, 52, 8);                                                          // upper left wing: away from you
    y += -7.0 * bump(i, 83, 8);                                                         // upper right wing: towards you
    y += -8.0 * bump(i, 116, 9);                                                        // lower left: towards you
    y += 7.5 * bump(i, 158, 12);                                                        // lower right: away
    y += -3.5 * bump(i, 191, 7) + 1.7 * (bump(i, 138, 5) + bump(i, 178, 5));            // both long lines pass behind the shaft
    d[i] = y * deep;
  }
  const P = q.map(([x, z], i) => [x, d[i], z]);
  const first = [[-1.05, 0.62, 0.0], [-0.42, 0.42, 0.22], [0, 0, 0.40], [0.42, -0.42, 0.58], [1.05, -0.62, 0.95]], second = [[1.05, 0.60, 0.05], [0.42, 0.42, -0.12], [0, 0, -0.02], [-0.42, -0.42, 0.18], [-1.05, -0.60, 0.55]];
  const all = [...P.slice(0, ia), ...first, ...P.slice(ia, ib), ...second, ...P.slice(ib)], mids = [ia + 2, ia + 5 + (ib - ia) + 2];
  const c = new THREE.CatmullRomCurve3(all.map((v) => new THREE.Vector3(...v)), false, 'centripetal'); c.arcLengthDivisions = 1600;
  const L = c.getLengths(1600), len = L[1600], at = (k) => L[Math.round(k / (all.length - 1) * 1600)] / len;
  const out = new Float32Array(n * 3), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { c.getPointAt(i / (n - 1), v); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
  return { p: out, n, a: Math.round(at(mids[0]) * (n - 1)), b: Math.round(at(mids[1]) * (n - 1)), step: len / (n - 1) };
}

/* Pulling the needle down: every point of the thread follows the one before it (that is all friction does to a loose thread),
   so the loops shrink and slip away one after another. Recorded once as `frames` pictures, played back by scrolling.
   Side A = the start of the line, side B = its long end; the loop between the two passes is drawn through the eye first. */
export async function untie(b, frames, fall, pause) {                              // a long calculation: after every few milliseconds the page gets its turn
  const { p, n, a, b: e, step } = b, out = [new Float32Array(p)], cur = new Float32Array(p), SUB = 26, dz = fall / ((frames - 1) * SUB);
  const loop0 = new Float32Array(p.subarray(a * 3, (e + 1) * 3)), ln = e - a; let y = 0;
  const follow = (i, j) => { const x = cur[i * 3] - cur[j * 3], w = cur[i * 3 + 1] - cur[j * 3 + 1], z = cur[i * 3 + 2] - cur[j * 3 + 2], l = Math.hypot(x, w, z) || 1, k = step / l; cur[i * 3] = cur[j * 3] + x * k; cur[i * 3 + 1] = cur[j * 3 + 1] + w * k; cur[i * 3 + 2] = cur[j * 3 + 2] + z * k; };
  const round = (i, y, side) => { const o = i * 3, dz = cur[o + 2] - y; if (dz < 0.05 || dz > 7 || Math.abs(cur[o]) > 0.95) return; const lim = 0.70 * ease(dz, 0, 0.55) * (1 - 0.68 * ease(dz, 2.4, 7)) * (1 - ease(Math.abs(cur[o]), 0.6, 0.95)); if (cur[o + 1] * side < lim) cur[o + 1] = lim * side; };
  const soften = (i0, i1, k) => { for (let i = i0; i < i1; i++) for (let d = 0; d < 3; d++) { const o = i * 3 + d; cur[o] += (cur[o - 3] + cur[o + 3] - 2 * cur[o]) * k; } };
  let t = performance.now();
  for (let f = 1; f < frames; f++) {
    if (performance.now() - t > 5) { await pause(); t = performance.now(); }
    for (let s = 0; s < SUB; s++) {
      y -= dz; const k = 1 - ease(-y, 0, fall * 0.42);                                   // the wing between the two passes closes on the eye
      for (let i = 0; i <= ln; i++) { const o = (a + i) * 3, u = i / ln, w = k * mix(1, 0.75, Math.sin(u * PI)), h = u * PI * 2, g = (1 - k) * (1 - k); cur[o] = mix(loop0[i * 3] * w, 0.54 - 0.44 * Math.cos(h), g); cur[o + 1] = mix(loop0[i * 3 + 1] * w, -0.68 * Math.sin(h), g); cur[o + 2] = mix(loop0[i * 3 + 2] * w, mix(0.42, -0.04, u), g) + y; }
      for (let i = a - 1; i >= 0; i--) { follow(i, i + 1); round(i, y, 1); }
      for (let i = e + 1; i < n; i++) { follow(i, i - 1); round(i, y, -1); }
      if (s % 2) { soften(1, a - 2, 0.06); soften(e + 3, n - 1, 0.06); }
    }
    const g = new Float32Array(cur); for (let i = 0; i < n; i++) g[i * 3 + 2] -= y; out.push(g);          // stored relative to the eye
  }
  return out;
}
