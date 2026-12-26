/* YAO FLAME · the racket, measured from his own photographs.

   1 unit = 10 cm. Racket space: the middle of the butt is (0, 0, 0), y runs up the handle to the top of the head (6.75),
   x runs across, the strings lie in z = 0. Everything that is printed, wound or lacquered is worked out from the place on
   the racket, so the model carries no texture coordinates; only the lettering is a small painted mask.
     grip 0 … 2.05 · cone … 2.42 · shaft … 4.45 · head … 6.75, 1.89 wide · 22 strings down, 22 across, as on the real ones */

import { THREE, PI, clamp, mix, ease, NOISE } from '../lab/kit.js';

export const TOP = 6.75, HEAD = 5.60, HALF = 1.15, FACE = 0.094, DEEP = 0.110, GRIP = 2.05, CONE = 2.42, NECK = 4.45, SHAFT = 0.035;
export const LINES = 22, DX = 0.079, DY = 0.0826, Y0 = 6.533, THICK = 0.0036;      // strings: how many, how far apart down and across, the first one across, their radius

/* the outline of the head in polar form round its middle: a slightly squared egg, flat on top. c = cosine of the angle from the top */
const Q = [0.8230, 0.0424, 0.2114, -0.0424, -0.0344];
const far = (c) => Q[0] + c * (Q[1] + c * (Q[2] + c * (Q[3] + c * Q[4]))), slope = (c) => Q[1] + c * (2 * Q[2] + c * (3 * Q[3] + c * 4 * Q[4]));
/* how far a point is outside the head (negative: inside) */
export function rim(x, y) { y -= HEAD; const r = Math.max(Math.hypot(x, y), 1e-4), c = y / r, q = far(c), g = slope(c); return (r - HALF * q) / Math.sqrt(1 + (1 - c * c) * g * g / (q * q)); }
/* the half width of everything below the head */
const WIDE = [[-0.02, 0.10], [0, 0.150], [0.04, 0.165], [0.10, 0.163], [0.22, 0.146], [0.36, 0.134], [0.60, 0.131], [1.70, 0.131], [1.88, 0.126], [2.0, 0.108], [2.05, 0.099], [2.42, 0.040], [2.43, SHAFT], [4.28, SHAFT], [4.36, 0.040], [4.44, 0.052], [4.50, 0.052]];
export const wide = (y) => { let i = 0; while (i < WIDE.length - 2 && y > WIDE[i + 1][0]) i++; const [a, p] = WIDE[i], [b, q] = WIDE[i + 1]; return mix(p, q, clamp((y - a) / (b - a))); };

/* the same in shader code, and what a racket does to light that passes through it */
export const RIM = /* glsl */`
const float HEAD=${HEAD.toFixed(3)}, HALF=${HALF.toFixed(3)}, FACE=${FACE.toFixed(3)}, DX=${DX.toFixed(5)}, DY=${DY.toFixed(5)}, Y0=${Y0.toFixed(4)}, THICK=${THICK.toFixed(5)};
float rim(vec2 p){ p.y-=HEAD; float r=max(length(p),1e-4), c=p.y/r, q=${Q[0]}+c*(${Q[1]}+c*(${Q[2]}+c*(${Q[3]}+c*${Q[4]}))), g=${Q[1]}+c*(${(2 * Q[2]).toFixed(4)}+c*(${(3 * Q[3]).toFixed(4)}+c*${(4 * Q[4]).toFixed(4)})); return (r-HALF*q)/sqrt(1.+(1.-c*c)*g*g/(q*q)); }
`;
export const VEIL = RIM + /* glsl */`
float cov(float d, float b){ return smoothstep(-b,b,d); }
float ramp(float y, float a, float b, float p, float q){ return mix(p,q,clamp((y-a)/(b-a),0.,1.)); }
float handle(float y){ return y<.22?ramp(y,.0,.22,.165,.146):y<.45?ramp(y,.22,.45,.146,.131):y<1.8?.131:y<2.05?ramp(y,1.8,2.05,.131,.099):y<2.42?ramp(y,2.05,2.42,.099,.038):y<4.30?.035:ramp(y,4.30,4.46,.035,.058); }
/* a row of threads, each 2w wide, one every p, seen through a filter of width 2b: right at any distance */
float comb_(float x, float p, float w){ float i=floor(x/p); return i*2.*w+clamp(x-i*p-(p*.5-w),0.,2.*w); }
float comb(float x, float p, float w, float b){ b=max(b,1e-4); return (comb_(x+b,p,w)-comb_(x-b,p,w))/(2.*b); }
/* A ray of light meets the plane of the racket at p, coming in at the slant k (how far x and y move for one step of z). b = how soft the edge is there, size = how big the head is.
   The strings go over and under one another, so in slanting light their shadows wave. */
#ifndef BOLD
#define BOLD 1.15
#endif
vec3 veil(vec2 p, vec2 k, float b, vec3 dye, float size){
  if(p.y<-.8||p.y>7.6||abs(p.x)>1.8) return vec3(1.); b=min(b,.42); float open_=smoothstep(1.8,1.25,abs(p.x))*smoothstep(7.6,7.0,p.y)*smoothstep(-.8,-.2,p.y);
  if(p.y>${TOP.toFixed(2)}-2.30*size) p=vec2(p.x/size,${TOP.toFixed(2)}-(${TOP.toFixed(2)}-p.y)/size); else if(p.y>2.42) p.y=2.42+(p.y-2.42)*(${(NECK - CONE).toFixed(3)}/(${(TOP - CONE).toFixed(3)}-2.30*size));
  float n=rim(p), deep=.050*min(9.,length(k)), body=p.y<4.52?cov(handle(p.y)*sqrt(1.+k.x*k.x)-abs(p.x),b)*cov(p.y,b):0., in_=cov(-(n+FACE+deep*.5),b);
  float solid=max(body,cov(-n+deep*.5,b)-in_);
  float i=p.x/DX, j=(Y0-p.y)/DY, wave=cos(3.14159265*(i+.5))*cos(3.14159265*j);
  float s=comb(p.x+k.x*.0030*wave,DX,THICK*BOLD,b), t=comb(Y0-p.y+DY*.5+k.y*.0058*wave,DY,THICK*BOLD,b)*step(p.y,Y0+DY*.5)*step(Y0-DY*21.5,p.y);
  float net=(s+t-s*t)*in_; return mix(vec3(1.),(1.-solid)*mix(vec3(1.),dye,net),open_); }
`;

/* ------------------------------------------------------------------ geometry
   a heap of triangles with normals; every part is thrown onto it, so one racket is one thing to draw */
class Heap {
  constructor() { this.p = []; this.n = []; this.i = []; }
  grid(a, b, at, round = false) {                    // at(i, j) → [x, y, z, nx, ny, nz]; round: the last column is the first
    const o = this.p.length / 3, w = round ? b : b + 1;
    for (let i = 0; i <= a; i++) for (let j = 0; j < w; j++) { const v = at(i, j); this.p.push(v[0], v[1], v[2]); this.n.push(v[3], v[4], v[5]); }
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const k = o + i * w + j, l = o + i * w + (j + 1) % w; this.i.push(k, l, k + w, l, l + w, k + w); }
    return this;
  }
  add(g) { const o = this.p.length / 3; for (const v of g.p) this.p.push(v); for (const v of g.n) this.n.push(v); for (const v of g.i) this.i.push(v + o); return this; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i); return g; }
}

/* points on the outline at equal distances, starting at the bottom and going round by the right: [x, y, outward x, outward y] */
export function outline(n) {
  const m = 1200, at = (a) => { const r = HALF * far(Math.cos(a)); return [Math.sin(a) * r, HEAD + Math.cos(a) * r]; }, L = [0]; let p = at(PI);
  for (let i = 1; i <= m; i++) { const q = at(PI - i / m * PI * 2); L.push(L[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); p = q; }
  const out = []; let k = 0; for (let i = 0; i < n; i++) { const s = i / n * L[m]; while (L[k + 1] < s) k++; const a = PI - (k + (s - L[k]) / (L[k + 1] - L[k])) / m * PI * 2, v = at(a), b = at(a - 1e-3), c = at(a + 1e-3), l = Math.hypot(b[0] - c[0], b[1] - c[1]); out.push([v[0], v[1], (b[1] - c[1]) / l, -(b[0] - c[0]) / l]); }
  return out;
}
/* the section of the rim: n = outward (0 at the outer edge), z = depth. A soft box, narrower outside, with a channel for the strings */
function section(phi, channel) {
  const f = (a) => { const c = Math.cos(a), s = Math.sin(a), e = 2 / 3, z = Math.sign(s) * Math.abs(s) ** e * DEEP / 2 * (1 - 0.10 * Math.max(0, c)); let n = Math.sign(c) * Math.abs(c) ** e * FACE / 2 - FACE / 2; if (c > 0) n -= channel * (1 - ease(Math.abs(z), 0.017, 0.024)); return [n, z]; };
  const [n, z] = f(phi), a = f(phi + 0.004), b = f(phi - 0.004), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [n, z, (a[1] - b[1]) / l, -(a[0] - b[0]) / l];
}
const ANGLES = {
  fine: [0, 9, 13, 15, 17, 20, 25, 33, 42, 51, 60, 70, 80, 90, 101, 113, 126, 140, 155, 168, 180],
  good: [0, 11, 15, 19, 27, 39, 52, 66, 80, 95, 111, 128, 146, 164, 180],
  middle: [0, 13, 18, 34, 54, 72, 90, 112, 136, 160, 180], light: [0, 16, 40, 68, 92, 124, 180], small: [0, 40, 90, 140, 180],
};

/* turns f(x, y, z) < 0 into a smooth mesh (surface nets), normals from the field itself: for the place where head and shaft grow into one another */
function grow(f, [x0, y0, z0], [x1, y1, z1], c) {
  const nx = Math.ceil((x1 - x0) / c) + 1, ny = Math.ceil((y1 - y0) / c) + 1, nz = Math.ceil((z1 - z0) / c) + 1, v = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), h = new Heap();
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(x0 + i * c, y0 + j * c, z0 + k * c);
  const id = new Int32Array(nx * ny * nz).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], q = new Float32Array(8), d = c * 0.4;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let n = 0; n < 8; n++) { q[n] = v[at(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2))]; if (q[n] < 0) m |= 1 << n; }
    if (m === 0 || m === 255) continue;
    let a = 0, b = 0, e = 0, w = 0; for (const [s, t] of E) if (((m >> s) & 1) !== ((m >> t) & 1)) { const u = q[s] / (q[s] - q[t]); a += mix(s & 1, t & 1, u); b += mix((s >> 1) & 1, (t >> 1) & 1, u); e += mix(s >> 2, t >> 2, u); w++; }
    const X = x0 + (i + a / w) * c, Y = y0 + (j + b / w) * c, Z = z0 + (k + e / w) * c, gx = f(X + d, Y, Z) - f(X - d, Y, Z), gy = f(X, Y + d, Z) - f(X, Y - d, Z), gz = f(X, Y, Z + d) - f(X, Y, Z - d), l = Math.hypot(gx, gy, gz) || 1;
    id[at(i, j, k)] = h.p.length / 3; h.p.push(X, Y, Z); h.n.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, e, g, flip) => { if (a < 0 || b < 0 || e < 0 || g < 0) return; if (flip) h.i.push(a, e, b, a, g, e); else h.i.push(a, b, e, a, e, g); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  return h;
}
const soft = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/* rim, neck, and the guards left and right of it that the strings run through */
const GUARDS = [[0.118, 0.060, 0.029], [0.268, 0.062, 0.027], [0.392, 0.050, 0.012]].map(([x, l, h]) => { let y = 4.45; for (let i = 0; i < 30; i++) y -= rim(x, y) * -1; return [x, y, l, h, Math.atan2(rim(x + 1e-3, y) - rim(x - 1e-3, y), -(rim(x, y + 1e-3) - rim(x, y - 1e-3)))]; });
function joint(x, y, z) {
  const n = rim(x, y), a = Math.abs((n + FACE / 2) / (FACE / 2)), b = Math.abs(z / (DEEP / 2)); let f = (Math.cbrt(a * a * a + b * b * b) - 1) * FACE / 2;
  if (y < 4.56) { const u = ease(y, 4.27, 4.47), hx = mix(SHAFT, 0.056, u * u), hz = mix(SHAFT, 0.043, u); f = soft(f, Math.max((Math.hypot(x / hx, z / hz) - 1) * SHAFT, y - 4.478), mix(0.040, 0.012, ease(y, 4.44, 4.50))); }
  const ax = Math.abs(x); for (const [gx, gy, l, h, t] of GUARDS) { const dx = ax - gx, dy = y - gy - 0.004, c = Math.cos(t), s = Math.sin(t), u = (dx * c + dy * s) / l, v = (-dx * s + dy * c) / h, e = Math.hypot(u, v, z / 0.034); f = soft(f, (e - 1) * h, 0.009); }
  return f;
}

/* lod: 'fine' for the one you can touch, 'middle' for the others, 'small' for far away */
/* fine: to be looked at closely; good: the same on a phone; middle: the other nine; light: the three on the home page; small: far away */
export function racketGeometry(lod = 'fine') {
  const h = new Heap(), near = lod === 'fine' || lod === 'good', small = lod === 'small', pick = (fine, good, middle, light, least) => ({ fine, good, middle, light, small: least })[lod], N = pick(220, 160, 104, 88, 48), ring = outline(N), half = ANGLES[lod], turn = [...half, ...half.slice(1, -1).reverse().map((a) => 360 - a)].map((a) => a * PI / 180), M = turn.length;
  /* the rim, all the way round except where the shaft grows out of it */
  const gap = small ? 0 : 0.455, rows = ring.filter(([x, y]) => y > HEAD || Math.abs(x) > gap), sec = [0, 0.4, 0.75, 1].map((k) => turn.map((a) => section(a, small ? 0 : 0.0125 * k)));
  h.grid(small ? N : rows.length - 1, M, (i, j) => { const [x, y, ox, oy] = (small ? ring : rows)[i % (small ? N : 1e9)], k = y > HEAD ? 3 : Math.min(3, Math.floor(ease(Math.abs(x), 0.46, 0.62) * 3.99)), [n, z, a, b] = sec[k][j]; return [x + ox * n, y + oy * n, z, ox * a, oy * a, b]; }, true);
  if (!small) h.add(grow(joint, [-0.472, 4.225, -0.066], [0.472, 4.70, 0.066], pick(0.0085, 0.0115, 0.015, 0.021)));
  /* shaft, cone, grip, butt: turned on a lathe, the grip with eight soft bevels */
  const lathe = (list, seg, bevel = 0) => { const at = (a, i) => { const [y, r] = list[i]; return [r * (1 + bevel * (ease(y, 0.05, 0.4) * (1 - ease(y, 1.8, 2.0))) * (Math.cos(a * 8) * 0.024 + Math.cos(a * 2) * 0.03)), y]; };
    h.grid(list.length - 1, seg, (i, j) => { const a = -j / seg * PI * 2, [r, y] = at(a, i), p = at(a, Math.max(0, i - 1)), q = at(a, Math.min(list.length - 1, i + 1)), e = (at(a + 0.02, i)[0] - at(a - 0.02, i)[0]) / 0.04 / Math.max(r, 1e-3), dy = q[1] - p[1], dr = q[0] - p[0], l = Math.hypot(dy, dr) || 1, c = Math.cos(a), s = Math.sin(a), nr = dy / l, ny = -dr / l, k = Math.hypot(1, e * nr) || 1; return [s * r, y, c * r, (s * nr - c * e * nr) / k, ny / k, (c * nr + s * e * nr) / k]; }, true); };
  const seg = pick(48, 34, 18, 14, 8), along = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
  if (small) lathe([[0, 0.16], [0.2, 0.146], [0.4, 0.131], [1.8, 0.131], [2.05, 0.099], [2.42, 0.037], [4.46, SHAFT]], seg);
  else {
    lathe(along(4.262, 2.41, near ? 14 : 6).reverse().map((y) => [y, SHAFT]), pick(40, 28, 14, 10));
    lathe([[2.045, 0.0935], [2.10, 0.0880], [2.18, 0.0752], [2.26, 0.0620], [2.33, 0.0506], [2.385, 0.0420], [2.405, 0.0398], [2.414, 0.0382], [2.418, 0.0350]], seg);
    lathe(along(0.045, GRIP, pick(96, 64, 26, 16)).map((y) => [y, wide(y)]).concat([[GRIP + 0.006, 0.0935]]), seg, 1);
    lathe([[0.014, 0.0005], [0.012, 0.06], [0.006, 0.105], [0.0, 0.130], [0.006, 0.149], [0.022, 0.1605], [0.040, 0.1655], [0.047, 0.1655]], seg);
  }
  /* the little collars every string goes through */
  if (!small && lod !== 'light') { const n = pick(9, 7, 5), r0 = 0.0125, r1 = 0.0102; for (const s of strings()) for (const e of [0, 1]) { const c = s.kind ? [e ? s.to : s.from, s.at] : [s.at, e ? s.to : s.from], d = s.kind ? [e ? -1 : 1, 0] : [0, e ? -1 : 1], t = [-d[1], d[0]], o = [[-0.045, r0], [0.004, r0], [0.0185, r1], [0.0185, 0.003]];
    h.grid(3, n, (i, j) => { const a = j / n * PI * 2, [u, r] = o[i], ca = Math.cos(a), sa = Math.sin(a), f = i === 3 ? 1 : 0; return [c[0] + d[0] * u + t[0] * ca * r, c[1] + d[1] * u + t[1] * ca * r, sa * r, f ? d[0] : t[0] * ca, f ? d[1] : t[1] * ca, f ? 0 : sa]; }, true); } }
  return h.geometry();
}

/* every string: kind 0 runs down, 1 across, 2 lies outside in the channel from one hole to the next */
let STRINGS = null;
export function strings() {
  if (STRINGS) return STRINGS; const out = [], edge = (f, a, b) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (f(m) > -FACE) b = m; else a = m; } return a; };
  for (let i = 0; i < LINES; i++) { const x = (i - (LINES - 1) / 2) * DX; out.push({ kind: 0, i, at: x, from: edge((y) => rim(x, y), HEAD, 4.3), to: edge((y) => rim(x, y), HEAD, 6.9) }); }
  for (let j = 0; j < LINES; j++) { const y = Y0 - j * DY, e = edge((x) => rim(x, y), 0, 1.1); out.push({ kind: 1, i: j, at: y, from: -e, to: e }); }
  return (STRINGS = out);
}
/* one flat ribbon that always faces you, used for all strings: x = along (0…1), y = side */
export function stringGeometry(owners, steps) {
  const g = new THREE.InstancedBufferGeometry(), v = [], ix = [], list = strings(), S = [], I = [];
  for (let i = 0; i <= steps; i++) v.push(i / steps, -1, 0, i / steps, 1, 0); for (let i = 0; i < steps; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  for (const o of owners) list.forEach((s, k) => { S.push(s.kind, s.at, s.from, s.to); I.push(s.i, k, o); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(S), 4)); g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(I), 3)); g.instanceCount = I.length / 3; return g;
}

/* ------------------------------------------------------------ the lettering
   his mark and his name, traced from his own logo; the motto as on the shaft. One mask: red = motto, green = logo, blue = the name on the rim */
export const MARK = ['M394 201.700C396.100 216.300 399.300 231.300 396.900 246.700C379.100 357.400 210.800 378.300 239 515.800C245.400 547 263.100 573.700 288.700 592.600C285.300 580.700 280.900 568.200 280 555.300C271.700 432.100 460.500 405.900 442 284.700C437 251.900 418.500 223.300 394 201.700Z',
  'M471 317C467.600 340.100 464.200 361.700 450.500 381.700C404.800 448.100 299.500 482.700 306.100 577C307.700 600.400 319.600 622.400 337 637.200C335.100 622 334.200 606.700 338.100 591.700C360 506.400 486.500 481.600 490.700 386.700C491.800 361.200 485 338.100 471 317Z',
  'M375.100 681.100C377.200 672.500 379.300 663.600 383.900 655.800C391.200 643.400 402.200 634.900 413.300 626.300C468.200 583.400 525.100 563.300 529 481.800C530.200 455.900 525.300 430.400 513 407.600C506.800 435 500.600 456.300 482 479.400C442.600 528.700 358.300 563.600 358.100 634.800C358.100 652.400 364.100 668.100 375.100 681.100Z'];
const NAME = 'M573.200 301.600H621L661 377.700L702 301.600H748.500L680.300 416V479.500H642.300V416ZM733 479.500L796 301.500H845L906 479.500H867L853.300 442.500H786.300L773 479.500ZM820 340L796.500 410.300H843.300ZM1003.300 297.500a87.500 93 0 1 0 .01 0ZM1003.300 329a47 61.500 0 1 1 -.01 0ZM587 514.800H696V545H622.800V581.500H688.400V610H622.800V669H587ZM721 514.800H757.300V641H821.700V669H721ZM835 669.200L888 514.700H932L985.500 669.200H949.200L938.300 639.400H881.500L870.400 669.200ZM909 550.600L889.500 610H929.300ZM1005 514.700H1049L1086 611.400L1124 514.700H1172V669.200H1137.500V566L1102 652.200H1071.300L1036.600 566V669.200H1005ZM1205 514.800H1311V544H1241.500V577H1305.300V605.600H1241.500V641H1311V669H1205Z';
export function lettering(S, big = true) {
  const W = big ? 2048 : 1024, k = W / 2048, [c, g] = S.cv(W, 512 * k), t = S.tex(c, false);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, 512 * k); g.globalCompositeOperation = 'lighter'; g.scale(k, k);
  g.fillStyle = '#f00'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '700 96px "Helvetica Neue",Arial,"Liberation Sans",sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '2px';
  { const s = 'PLAY WITH PASSION. BELIEVE IN YOURSELF.', w = g.measureText(s).width; g.save(); g.translate(14, 66); g.scale(2020 / w, 1.02); g.fillText(s, 0, 0); g.restore(); }                         // 0 … 128
  g.save(); g.translate(8, 140); g.scale(0.72, 0.72); g.translate(-225, -195); g.fillStyle = '#0f0'; for (const d of [...MARK, NAME]) g.fill(new Path2D(d), 'evenodd'); g.restore();                      // 128 … 512, left: 800 × 350
  g.fillStyle = '#00f'; g.font = '700 92px "Helvetica Neue",Arial,"Liberation Sans",sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '34px'; { const s = 'YAO FLAME', w = g.measureText(s).width; g.save(); g.translate(850, 210); g.scale(1160 / w, 1.0); g.fillText(s, 0, 0); g.restore(); }      // right: 840 … 2048, 128 … 292
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

/* ------------------------------------------------------------------- light
   One set of lamps for the whole film; the scene moves them. Black lacquer is only what it reflects, so there are six
   panels hanging in the dark that nobody sees except in the lacquer. */
export const PANELS = 6;
export const LAMPS = /* glsl */`
uniform vec3 uKey,uKeyC,uGlow,uGlowC,uSky,uGnd;                       // the lamp: place, power; the fire: place, power; what comes from above and from below
uniform vec3 uBoxC[${PANELS}],uBoxN[${PANELS}],uBoxU[${PANELS}],uBoxV[${PANELS}],uBoxL[${PANELS}]; uniform vec2 uBoxS[${PANELS}];
vec3 mirror(vec3 P, vec3 r, float rough){ vec3 c=mix(uGnd,uSky,smoothstep(-.35,.45,r.y));
  for(int i=0;i<${PANELS};i++){ float d=dot(r,uBoxN[i]); if(abs(d)<1e-3) continue; float t=dot(uBoxC[i]-P,uBoxN[i])/d; if(t<=0.) continue; vec3 h=P+r*t-uBoxC[i]; vec2 s=uBoxS[i]*(1.+rough*9.)+rough*.6, e=smoothstep(1.+s,1.-min(s,vec2(1.)),abs(vec2(dot(h,uBoxU[i]),dot(h,uBoxV[i])))); c+=uBoxL[i]*e.x*e.y/(1.+rough*1.6); } return c; }
/* plain light on a plain surface; w lets it reach round the edge a little */
vec3 daylight(vec3 P, vec3 N, float w){ vec3 a=uKey-P, b=uGlow-P; float la=dot(a,a), lb=dot(b,b); return uKeyC*clamp((dot(N,a)/sqrt(la)+w)/(1.+w),0.,1.)/la+uGlowC*clamp((dot(N,b)/sqrt(lb)+w)/(1.+w),0.,1.)/lb+mix(uGnd,uSky,N.y*.5+.5); }
`;
export function lamps() {
  const v = () => new THREE.Vector3(), U = { uKey: { value: v() }, uKeyC: { value: v() }, uGlow: { value: v() }, uGlowC: { value: v() }, uSky: { value: v() }, uGnd: { value: v() } };
  for (const k of ['uBoxC', 'uBoxN', 'uBoxU', 'uBoxV', 'uBoxL']) U[k] = { value: Array.from({ length: PANELS }, v) }; U.uBoxS = { value: Array.from({ length: PANELS }, () => new THREE.Vector2(0.2, 0.2)) };
  const n = v(), a = v(), b = v(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0);
  /* panel i: middle, what it looks at, how wide and high, colour, how soft its edges are, how far it is turned about its own middle */
  const panel = (i, c, to, w, h, l, s = 0.25, roll = 0) => {
    U.uBoxC.value[i].fromArray(c); n.fromArray(to).sub(U.uBoxC.value[i]).normalize(); a.crossVectors(Math.abs(n.y) > 0.99 ? side : up, n).normalize(); b.crossVectors(n, a); if (roll) { const q = a.clone(); a.multiplyScalar(Math.cos(roll)).addScaledVector(b, Math.sin(roll)); b.multiplyScalar(Math.cos(roll)).addScaledVector(q, -Math.sin(roll)); }
    U.uBoxN.value[i].copy(n); U.uBoxU.value[i].copy(a).multiplyScalar(2 / w); U.uBoxV.value[i].copy(b).multiplyScalar(2 / h); U.uBoxL.value[i].fromArray(l); if (Array.isArray(s)) U.uBoxS.value[i].fromArray(s); else U.uBoxS.value[i].set(s, s);
  };
  return { U, panel };
}

/* the colour of burning soot: a little of it is deep red, more is orange, a lot is gold */
export const BURN = /* glsl */`vec3 burn(float i){ i=max(i,0.); i=pow(i,1.42)*2.1; return vec3(1.,.125,.010)*i+vec3(.80,.36,.045)*i*i*.34+vec3(.30,.40,.17)*i*i*i*.030; }`;

/* -------------------------------------------------------------- what it is made of
   MADE: which places are finished. x = how far the lacquer has run up, y = how far the grip is wound, z = how much of the flame line is there, w = how much of the motto */
/* small heads (X25) keep the length of the racket and get a longer shaft; the drawing on his sheet has proportions of its own */
const POSE = /* glsl */`
uniform float uDrawn;
float knots(float y, float a0, float a1, float a2, float a3, float a4, float a5, float a6, float a7){ return y<.3?mix(a0,a1,y/.3):y<2.05?mix(a1,a2,(y-.3)/1.75):y<2.42?mix(a2,a3,(y-2.05)/.37):y<3.3?mix(a3,a4,(y-2.42)/.88):y<4.2?mix(a4,a5,(y-3.3)/.9):y<4.45?mix(a5,a6,(y-4.2)/.25):mix(a6,a7,(y-4.45)/2.3); }
vec3 drawn(vec3 p){ float g=p.y<1.?mix(1.80,1.55,p.y):p.y<2.05?mix(1.55,1.28,(p.y-1.)/1.05):p.y<2.42?mix(1.28,1.75,(p.y-2.05)/.37):p.y<4.2?1.35:p.y<4.45?mix(1.5,1.1,(p.y-4.2)/.25):1.085; return vec3(p.x*g,knots(p.y,-.02,.30,2.36,2.98,3.50,4.03,4.13,6.71),p.z*g*.8); }
vec3 shape(vec3 p, vec2 size){ float t=1.-size.y; vec3 q=p; if(p.y>4.45) q=vec3(p.x*size.x,6.75-(6.75-p.y)*size.x,p.z); else if(p.y>2.42){ q.y=2.42+(p.y-2.42)*((4.33-2.30*size.x)/2.03); q.xz*=1.-t*smoothstep(2.42,2.5,p.y)*smoothstep(4.40,4.25,p.y); }
  return uDrawn>0.?mix(q,drawn(p),uDrawn):q; }`;

const SKIN = NOISE + RIM + LAMPS + /* glsl */`
uniform sampler2D tText; uniform vec4 uMade; uniform float uHeat; varying vec3 vP; centroid varying vec3 vW,vO; flat varying vec3 vX,vY;
float line(float d, float w){ float f=max(fwidth(d),1e-6); return clamp((w-abs(d))/f+.5,0.,1.); }
float tooth(float s){ float i=floor(s), f=s-i, a=h21(vec2(i,3.7)), l=.30+.30*h21(vec2(i,9.1)), t=f<l?f/l:(1.-f)/(1.-l); return (.35+.65*a)*pow(t,1.5+a); }
/* the thin flames that wind round the shaft: smooth below, tongues above. y0 = where one crosses the front */
float flames(float y, float phi, float from){ float k=0.; for(int i=0;i<3;i++){ float y0=i==0?4.235:i==1?2.905:2.545, a=mod(phi+3.14159+6.28318*0.,6.28318)-3.14159, e=smoothstep(3.05,2.1,abs(a)); if(y0<from) continue;
    float d=(y-(y0-a*.040))*.70, s=(a*.035+(y0-y)*.0)*46.+float(i)*7., h=.0042+.030*tooth(s+d*22.)*e; float f=max(fwidth(d),1e-6); k=max(k,clamp(d/f+.5,0.,1.)*clamp((h*e-d)/f+.5,0.,1.)*step(.001,e)); } return k; }
/* the direction of the lacquer on the rim, worked out for every pixel from the same formula as its shape, so a line of light runs along it without a break */
vec3 lacquer(vec3 p, vec3 n){ float r=rim(p.xy), a=(r+FACE*.5)/(FACE*.5), k=${(DEEP / 2).toFixed(4)}*(1.-.10*pow(max(a,0.),1.5)), b=p.z/k; const float e=.002; vec2 g=normalize(vec2(rim(p.xy+vec2(e,0.))-rim(p.xy-vec2(e,0.)),rim(p.xy+vec2(0.,e))-rim(p.xy-vec2(0.,e)))); vec2 q=normalize(vec2(a*abs(a)/(FACE*.5),b*abs(b)/k)+1e-5); vec3 m=normalize(vec3(g*q.x,q.y));
  float free=step(.47,max(abs(p.x),(p.y-4.62)*9.)), ditch=smoothstep(.030,.026,abs(p.z))*smoothstep(-.030,-.018,r), collar=smoothstep(.0015,.0005,-(r+FACE)); return normalize(mix(n,m,free*(1.-ditch)*collar*step(.35,dot(n,m)))); }
struct Skin{ vec3 dye,n,own; float rough,gloss,metal; };
/* the finished racket at this place */
Skin skin(vec3 p, vec3 n, float px){ Skin s; float lod=max(0.,log2(px*1250.*float(textureSize(tText,0).x)/2048.)); s.dye=vec3(.0042,.0040,.0046); s.n=n; s.own=vec3(0.); s.rough=.0; s.gloss=1.; s.metal=0.; float y=p.y, phi=atan(p.x,p.z);
  if(y<2.0545){                                              // the grip: a black band wound round and round, each turn over the one before, drawn tight
    float w=y/.236-phi/6.2831853, f=fract(w), e=px/.236; float near=1.-smoothstep(.02,.35,e); vec3 T=normalize(vec3(cos(phi),0.,-sin(phi)));
    float edge=exp(-f*26.), fold=(vn(vec2(phi*3.4+floor(w)*3.1,f*1.7))-.5)+.5*(vn(vec2(phi*7.+f*3.,w*5.))-.5), pit=vn(vec2(phi*46.,y*350.))-.5;
    s.n=normalize(n-vec3(0.,1.,0.)*(edge*.95-.16*(f-.3))*near*step(.05,y)+T*fold*.16*near+vec3(0.,1.,0.)*fold*.12*near+(T+vec3(0.,1.,0.))*pit*.07*(1.-smoothstep(.0008,.0040,px)));
    s.dye=vec3(.0125,.0122,.0135)*(1.-.75*exp(-(1.-f)*46.)*near)*(.85+.3*vn(vec2(phi*9.,y*60.))); s.rough=.17+.10*fold; s.gloss=1.; if(y<.05){ s.rough=.30; s.dye=vec3(.010); s.n=n; }
  } else if(y<4.42&&abs(p.x)<.06){
    if(y<2.42){ float v=2.392-.045*max(0.,1.-abs(phi)*.9); float q=line(y-v,.0022); s.dye=mix(s.dye,vec3(.62,.60,.58),q); s.metal=q;                                  // a fine chrome V where the cone begins
      float r=length(p.xz); vec2 u=vec2((y-2.062)/.318,.5-phi*r/.1417); if(u.x>0.&&u.x<1.&&abs(u.y-.5)<.5&&abs(phi)<1.6){ float k=textureLod(tText,vec2((8.+u.x*790.)/2048.,1.-(140.+(1.-u.y)*352.)/512.),lod+.4).g; vec3 c=u.x<.29?mix(vec3(.95,.24,.018),vec3(.62,.030,.010),smoothstep(.15,.9,1.-u.y)):u.y>.38?vec3(.93,.40,.030):mix(vec3(.80,.115,.012),vec3(.56,.020,.008),u.x); s.dye=mix(s.dye,c,k); s.metal=max(s.metal,k*.25); } }
    else { float k=flames(y,phi,uMade.z); s.dye=mix(s.dye,vec3(.86,.170,.040),k); s.metal=k*.35;
      vec2 u=vec2((4.165-y)/1.175,.5+phi*.035/.0735); if(u.x>0.&&u.x<uMade.w&&abs(u.y-.5)<.5){ float m=textureLod(tText,vec2(u.x,1.-(2.+(1.-u.y)*124.)/512.),lod).r; vec3 c=mix(vec3(.74,.62,.70),vec3(.20,.19,.86),smoothstep(.10,.85,u.x)); s.dye=mix(s.dye,c,m); s.metal=max(s.metal,m*.80); s.own+=c*m*(.06+uHeat*exp(-(uMade.w-u.x)*26.)); } }
  } else {
    n=lacquer(p,n); s.n=n; float r=rim(p.xy), side=p.z>0.?1.:-1.; vec2 q=vec2(p.x*side,p.y-HEAD);
    if(r<-FACE-.0004||(r>.0035&&abs(p.x)>.05)){ s.dye=vec3(.0085); s.rough=.42; s.gloss=.55; }                                                          // collars and guards are plain nylon
    else if(abs(n.z)>.35){ float th=atan(q.x,q.y), v=(r+FACE*.5)/.085+.5, u=(th+1.225)/.70; if(u>0.&&u<1.&&abs(v-.5)<.5){ float k=textureLod(tText,vec2((846.+u*1170.)/2048.,1.-(150.+(1.-v)*122.)/512.),lod).b; s.dye=mix(s.dye,vec3(.80,.205,.062),k); s.metal=k*.5; }
      vec2 m=vec2(q.x/.150+.5,(p.y-4.4985)/.0668+.5); if(max(abs(m.x-.5),abs(m.y-.5))<.5){ float k=textureLod(tText,vec2((8.+m.x*790.)/2048.,1.-(140.+(1.-m.y)*352.)/512.),lod+1.4).g; s.dye=mix(s.dye,m.x<.29?vec3(.80,.12,.02):m.y>.38?vec3(.72,.60,.52):vec3(.74,.19,.07),k); s.metal=k*.4; } }
  }
  return s; }
vec3 shine(Skin s, vec3 P, vec3 V, float wide_){ float nv=clamp(dot(s.n,V),mix(.14,.46,smoothstep(.0025,.0085,length(fwidth(vP)))),1.), F=.04+.96*pow(1.-nv,5.); vec3 r=reflect(-V,s.n), m=mirror(P,r,clamp(s.rough+wide_,0.,1.)); vec3 d=s.dye*daylight(P,s.n,.15)*(1.-s.metal); return d+m*(F*s.gloss*(1.-s.metal)+s.dye*s.metal*1.5+F*s.metal)+s.own; }
`;

const VERT = (many) => /* glsl */`
${many ? 'attribute vec2 aSize;' : 'uniform vec2 uSize;'} varying vec3 vP; centroid varying vec3 vW,vO; varying vec2 vD; flat varying vec3 vX,vY; ${POSE}
void main(){ vec2 z=${many ? 'aSize' : 'uSize'}; vP=position; vO=normal; vD=drawn(position).xy; vec3 p=shape(position,z); mat4 M=modelMatrix${many ? '*instanceMatrix' : ''}; vec4 w=M*vec4(p,1.); vW=w.xyz; vX=normalize(M[0].xyz); vY=normalize(M[1].xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;

/* the racket as it left the workshop */
export const FINISHED = /* glsl */`
uniform float uLight;
void main(){ vec3 O=normalize(vO), V=normalize(cameraPosition-vW); mat3 M=mat3(vX,vY,cross(vX,vY)); Skin s=skin(vP,O,length(fwidth(vP))); s.n=normalize(M*s.n);
  gl_FragColor=vec4(shine(s,vW,V,min(.5,length(fwidth(O))*.55))*uLight,1.); }`;

/* The same racket while it is being made. It begins as his pencil marks (projected from the sheet), becomes lines in space on
   a body of paper, and then an ember eats its way up from the handle; what it leaves behind is black lacquer. */
export const MAKING = /* glsl */`
uniform sampler2D tMarks; uniform float uLine,uSmoke; varying vec2 vD;
float hatch(vec2 u, float seed){ float i=floor(u.x), f=fract(u.x)-.5+(vn(vec2(i*3.1+seed,u.y*.6))-.5)*.5, e=fwidth(u.x), w=.13+.10*h21(vec2(i,seed)); return smoothstep(w+e,w-e*.5,abs(f))*(.35+.65*vn(vec2(u.y*1.1+i*7.,i+seed)))*(1.-smoothstep(.5,1.1,e)); }
vec3 sketch(vec3 p, vec3 O, vec3 N, vec3 V, vec3 P, float px){ float y=p.y, phi=atan(p.x,p.z); vec3 paper=vec3(.60,.58,.535)*(.90+.16*vn(p.xy*90.)); float r=rim(p.xy); bool head=y>4.44||abs(p.x)>.06;
  float nv=abs(dot(N,V)), e=max(fwidth(nv),1e-4), press=vn(vec2(y*3.1,phi*1.3)+7.); float k=1.-smoothstep(1.7+2.2*press,3.2+3.0*press,nv/e);                                // the outline, wherever you look from
  vec2 at=head?vec2(atan(p.x,y-HEAD)*1.05,r):vec2(phi*.05,y); float dark=0.;
  if(y<2.05){ float w=y/.236-phi/6.2831853, f=fract(w); k=max(k,(1.-smoothstep(.0,.018+px*7.,min(f,1.-f)))*(.55+.45*press)); dark=smoothstep(-.2,-1.6,phi)*.9+.25*exp(-f*5.); k=max(k,line(y-.052,.004)*.8); k=max(k,line(y-.10,.003)*.5); }
  else if(!head){ k=max(k,line(y-2.415,.005)*.9); k=max(k,line(y-2.36,.003)*.5); dark=smoothstep(-.1,-1.4,phi); }
  else { k=max(k,line(abs(p.z)-.020,.0022)*step(-.03,r)*.8); k=max(k,line(r+.047,.0022)*step(.5,abs(O.z))*.55*press); dark=.42+.6*smoothstep(-.03,-.09,r)+.35*smoothstep(.2,-.6,O.y); if(r<-FACE-.0004) k=max(k,.55); }
  dark=clamp(dark+(vn(at*vec2(14.,5.))-.5)*.7,0.,1.); float h=0.; vec2 u=head?vec2(at.x*30.+at.y*120.,at.x*3.):vec2(y*22.+phi*.9,phi*1.2); h=max(hatch(u,1.)*smoothstep(.10,.45,dark),hatch(u*1.31+3.,5.)*smoothstep(.55,.95,dark)); if(!head&&y>2.05) h*=.8;
  float g=clamp(k+h*.80,0.,1.); vec3 lead=vec3(.030,.030,.035); vec3 lines=mix(paper*(.62+.38*smoothstep(-.3,.75,dot(N,normalize(uKey-P)))),lead,g*.95);
  vec2 m=vec2((vD.x+1.30)/2.60,(vD.y+.25)/7.20); vec3 marks=vec3(.86,.835,.78)*texture2D(tMarks,m).rgb; vec3 c=mix(marks,lines,uLine); vec3 E=daylight(P,N,.55); E*=1.15/(1.+.75*max(E.r,E.g)); return c*E+lead*mirror(P,reflect(-V,N),.6)*.5*g*uLine; }
void main(){ vec3 O=normalize(vO), V=normalize(cameraPosition-vW); mat3 M=mat3(vX,vY,cross(vX,vY)); vec3 N=normalize(M*O); float px=length(fwidth(vP)), y=vP.y, phi=atan(vP.x,vP.z), d;
  if(y<2.0545) d=(uMade.y-(floor(y/.236-phi/6.2831853)+phi/6.2831853+.5))*.80; else {      // the band has come as far as this turn and this angle
    bool head=y>4.44||abs(vP.x)>.06; vec2 u=head?vec2(rim(vP.xy)*26.+(vP.x>0.?9.:0.),vP.z*20.):vec2(sin(phi)*1.3,cos(phi)*1.3); d=uMade.x-y+(vn(u+vec2(y*3.,0.))-.5)*.20+(vn(u*2.7+vec2(5.,y*9.))-.5)*.09; }
  float f=max(fwidth(d),1e-5), done=clamp(d/f+.5,0.,1.); vec3 c=vec3(0.);
  if(done>0.){ Skin s=skin(vP,O,px); s.n=normalize(M*s.n); c=shine(s,vW,V,min(.5,length(fwidth(O))*.55))*done; }
  if(done<1.){ vec3 q=sketch(vP,O,N,V,vW,px); if(y>2.0545) q*=mix(vec3(.05,.022,.010),vec3(1.),smoothstep(.0,.085,-d)); c+=q*(1.-done); }
  if(y>2.0545){ float g=exp(-abs(d)*mix(150.,62.,step(d,0.)))*(.55+.75*vn(vec2(phi*3.+vP.x*30.,y*22.))); c+=vec3(1.,.23,.028)*g*uSmoke*3.4+vec3(1.,.62,.22)*g*g*uSmoke*1.6; }
  gl_FragColor=vec4(c,1.); }`;

export function racketMaterial(U, { many = false, text, size = [1, 1], body = FINISHED, uniforms = {} } = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VERT(many), fragmentShader: SKIN + body, side: THREE.DoubleSide,
    uniforms: { ...U, tText: { value: text }, uMade: { value: new THREE.Vector4(9, 9, 0, 1) }, uHeat: { value: 0 }, uDrawn: { value: 0 }, uLight: { value: 1 }, ...(many ? {} : { uSize: { value: new THREE.Vector2(...size) } }), ...uniforms } });
}

/* ------------------------------------------------------------------ strings
   thinner than a pixel they keep the width of a pixel and get fainter instead, so they never flicker */
export function stringMaterial(U, count, { uniforms = {}, weave = 1, tidy = false } = {}) {
  const at = Array.from({ length: count }, () => new THREE.Matrix4()), dye = Array.from({ length: count }, () => new THREE.Vector4(1, 1, 1, 1)), size = Array.from({ length: count }, () => new THREE.Vector2(1, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec4 aS; attribute vec3 aI; uniform mat4 uAt[${count}]; uniform vec4 uDye[${count}]; uniform vec2 uSizes[${count}],uPix; uniform float uShot,uNow,uBold; uniform float uTight[44];
      varying vec3 vW,vN,vT,vB; varying vec2 vS2; varying vec4 vC; varying float vQ,vA,vS,vTip; ${POSE}
      const float PI_=3.14159265;
      vec3 way(float s, vec2 z){ float v=aS.y, q=aS.x; vec3 p; float par=mod(aI.x,2.)<.5?1.:-1.;
        if(q<.5){ float j=(${Y0.toFixed(4)}-s)/${DY.toFixed(5)}; p=vec3(v,s,${(0.0026 * weave).toFixed(5)}*par*cos(PI_*j)${weave ? '' : '+.0030'}); } else { float i=s/${DX.toFixed(5)}+10.5; p=vec3(s,v,-${(0.0046 * weave).toFixed(5)}*par*cos(PI_*i)${weave ? '' : '-.0030'}); }
        float u=(s-aS.z)/(aS.w-aS.z), late=uNow-uTight[int(aI.y)]; if(late>0.&&late<1.4){ float d=sin(PI_*u)*.034*exp(-late*5.)*sin(late*74.+sin(PI_*2.*u)*1.5); p.z+=d; if(q<.5) p.x+=d*.5; else p.y+=d*.5; }
        return shape(p,z); }
      void main(){ int r=int(aI.z); mat4 M=uAt[r]; vec2 z=uSizes[r]; vC=uDye[r];
        float shot=clamp(uShot-aI.y,0.,1.), back=mod(aI.x,2.), t=position.x*shot; t=back>.5?1.-t:t; float s=mix(aS.z,aS.w,t), e=.004*(back>.5?-1.:1.);
        vS2=aS.x<.5?vec2(aS.y,s):vec2(s,aS.y); vec3 a=(M*vec4(way(s,z),1.)).xyz, b=(M*vec4(way(s+e,z),1.)).xyz; vT=normalize(b-a); vec3 V=normalize(cameraPosition-a); vB=normalize(cross(vT,V)); vN=cross(vB,vT);
        vec4 c=projectionMatrix*viewMatrix*vec4(a,1.); float k=length(vec3(M[0][0],M[0][1],M[0][2])), px=${THICK.toFixed(5)}*uBold*k*projectionMatrix[1][1]/c.w*uPix.y*.5, h=max(px*mix(1.35,1.,smoothstep(1.2,3.,px)),.66);      // half its width in pixels
        float g=h+.8; a+=vB*position.y*g/h*${THICK.toFixed(5)}*uBold*k*(h/max(px,1e-5)); vW=a; gl_Position=projectionMatrix*viewMatrix*vec4(a,1.); vQ=position.y*g; vS=h; vA=min(1.,px*1.35/.66)*vC.a*step(.0005,shot); vTip=shot<1.?exp(-(1.-position.x)*22.):0.; if(vA<.004) gl_Position=vec4(0.,0.,2.,1.); }`,
    fragmentShader: LAMPS + /* glsl */`
      uniform float uThrough,uAsh,uLead,uShine,uLight; varying vec2 vS2; varying vec3 vW,vN,vT,vB; varying vec4 vC; varying float vQ,vA,vS,vTip;
      void main(){ float cover=clamp(vS-abs(vQ)+.5,0.,1.)*vA, ash=vS2.y-uAsh; cover*=smoothstep(0.,.02,ash); if(cover<.004) discard; float q=clamp(vQ/vS,-1.,1.), thin=smoothstep(3.2,1.0,vS); q*=1.-.55*thin; vec3 n=normalize(vB*q+vN*sqrt(max(0.,1.-q*q))), V=normalize(cameraPosition-vW);
        vec3 dye=vC.rgb, L=normalize(uKey-vW); vec3 E=daylight(vW,n,.45)*1.15+.35*daylight(vW,-n,.45); E/=1.+.62*max(E.r,max(E.g,E.b)); vec3 c=dye*E*1.25;                          // nylon: some of the light comes through from behind
        float tl=dot(vT,L), tv=dot(vT,V), h=max(0.,sqrt(max(0.,1.-tl*tl))*sqrt(max(0.,1.-tv*tv))-tl*tv); vec3 e=uKey-vW; c+=(uKeyC/dot(e,e))*pow(h,60.)*mix(vec3(.5),dye,.55)*.42;
        c+=mirror(vW,reflect(-V,n),.35)*(.03+.25*pow(1.-clamp(dot(n,V),0.,1.),4.))*.6*uShine; c+=(dye*2.2+vec3(1.2,.5,.15))*vTip*uThrough; if(uLead>0.){ c=mix(c,dye*daylight(vW,vec3(0.,1.,0.),.6),uLead); c=mix(vec3(1.4,.36,.05),c,smoothstep(.0,.07,ash)); } gl_FragColor=vec4(c*uLight*cover,cover); ${tidy ? 'gl_FragDepth=cover>.6*vA?gl_FragCoord.z:1.;' : ''} }`,      // the soft edge of a string must not cut a notch into the one below it
    uniforms: { ...U, uAsh: { value: -9 }, uLead: { value: 0 }, uAt: { value: at }, uDye: { value: dye }, uSizes: { value: size }, uPix: { value: new THREE.Vector2(1, 1) }, uShot: { value: 99 }, uNow: { value: 0 }, uTight: { value: new Float32Array(44).fill(-9) }, uDrawn: { value: 0 }, uThrough: { value: 1 }, uShine: { value: 1 }, uLight: { value: 1 }, uBold: { value: 1 }, ...uniforms } });
  return Object.assign(m, { at, dye, size });
}

/* the loose end of the band while the grip is being wound: it leaves the handle where the last turn ends and swings round with it */
export function tapeMesh(S, U) {
  const N = 40, p = [], ix = []; for (let i = 0; i <= N; i++) for (const v of [-1, 0, 1]) p.push(i / N, v, 0); for (let i = 0; i < N; i++) for (const j of [0, 1]) { const a = i * 3 + j; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uWind: { value: 0 }, uLong: { value: 1 } },
    vertexShader: /* glsl */`uniform float uWind,uLong; varying vec3 vW,vN; varying vec2 vU; void main(){ float u=position.x, v=position.y;
      /* the end of the band goes round the handle once for every turn */
      float yc=uWind*.236, phi=3.05+.22*sin(uWind*6.2831853), R=mix(.137,.110,smoothstep(1.75,2.05,yc)); vec3 er=vec3(sin(phi),0.,cos(phi)), et=vec3(cos(phi),0.,-sin(phi)), T=normalize(et+vec3(0.,.28,0.)), B=normalize(cross(er,T)); if(B.y<0.) B=-B;
      float L=1.5*uLong*u; vec3 P=er*(R+.10*u*u+.10*sin(u*4.)*u)+vec3(0.,yc,0.)+T*L*(1.-.10*u)+er*L*L*.16+vec3(0.,.10*sin(u*3.4)*u,0.)+B*v*.116, d=normalize(T+er*L*.32), n=normalize(cross(d,B)); if(dot(n,er)<0.) n=-n;
      vU=vec2(u,v); vec4 w=modelMatrix*vec4(P,1.); vW=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + LAMPS + /* glsl */`varying vec3 vW,vN; varying vec2 vU; void main(){ vec3 V=normalize(cameraPosition-vW), N=normalize(vN); if(dot(N,V)<0.) N=-N; float g=vn(vU*vec2(190.,16.))-.5; N=normalize(N+vec3(g,g*.6,-g)*.05); float nv=clamp(dot(N,V),0.,1.); bool inner=dot(normalize(vN),V)<0.; vec3 c=inner?vec3(.34,.325,.30)*(.85+.25*vn(vU*vec2(600.,60.)))*daylight(vW,N,.4):vec3(.0130,.0127,.0140)*daylight(vW,N,.2)+mirror(vW,reflect(-V,N),.22)*(.04+.96*pow(1.-nv,5.)); c+=vec3(.01)*smoothstep(.93,1.,abs(vU.y)); gl_FragColor=vec4(c,1.); }` }));
  m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; S.scene.add(m); return m;
}
