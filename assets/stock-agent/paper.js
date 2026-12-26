/* Stock Agent · the sheet, and what five pens write on it.

   A place on the sheet has two numbers: x across (-14 … 14 cm) and s along, the feed at which it passes under the pens.
   uFeed is how much paper has run so far, so a place s lies uFeed - s cm behind the pens; what lies in front of them
   (s > uFeed) has not been written yet and is not there.

   The five lines are sampled every 0.2 mm. Close up, the shader measures the exact distance to them; far away it reads
   the same lines from a picture that the graphics card filters, so nothing shimmers. */

import { THREE, PI, clamp, mix } from '../lab/kit.js';
import { SHEET, PITCH, HALF, INKS } from './recorder.js';

export const FROM = -84, TO = 80, STEP = 0.02, COUNT = Math.round((TO - FROM) / STEP);
/* where each pen leaves the paper: the fourth one long before the others. From 47 on it is a second company, one without anything to compare its price with */
export const LIFT = [77.4, 78.5, 76.4, 47, 78.9];
const TICKS = [-71, -41, -12.4, 41.0, 68.5], YEAR = 6.4, BAR = 4.5, GROUND = -1.85, YEAR0 = 28.6;      // the days with a filing; one bar per year, YEAR0 is where one begins
export const BAND = [-1.62, 0.22];                                                    // the range of the peers
/* before the wheel the lines sort themselves. The first strip gets the accounts alone, the second one all five, closer together: [middle of the first of them, from one to the next, how much smaller] */
export const LANES = { from: 27, till: 3.5, alone: -10.75, own: 0.94, first: 1.0, pitch: 0.82, small: 0.18 };

/* ------------------------------------------------------------- the five lines */
export function signals() {
  let q = 41; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, x = Array.from({ length: 5 }, () => new Float32Array(COUNT));
  /* 1 price: from knot to knot, never at rest */
  { let s = FROM, v = 0, a = 0, next = FROM, b = 0; for (let k = 0; k < COUNT; k++) { const at = FROM + k * STEP; while (at >= next) { a = b; s = next; next += 0.13 + 0.30 * rnd() * rnd() * 2; v = v * 0.80 + (rnd() + rnd() + rnd() - 1.5) * 0.80; b = clamp(0.78 * Math.sin(at / 15.5 + 0.9) + 0.42 * Math.sin(at / 6.1 + 2) + v, -1.95, 1.95); } x[0][k] = mix(a, b, clamp((at - s) / (next - s))); } }
  /* 2 interest rates: long flat steps */
  { let level = 0, want = 0, next = 21.4, i = 0; const steps = [[21.4, 0.62], [34.2, 0.98], [53.5, 0.44], [66.4, 0.8]]; let r = -0.45; const list = []; for (let s = FROM; s < 8; s += 7 + rnd() * 8) { r = clamp(r + (rnd() < 0.55 ? 0.36 : -0.36), -1.44, 1.44); list.push([s, r]); } list.push([8.8, 0.26], ...steps); level = want = list[0][1]; next = list[1][0];
    for (let k = 0; k < COUNT; k++) { const at = FROM + k * STEP; if (at >= next) { i++; want = list[i][1]; next = i + 1 < list.length ? list[i + 1][0] : 1e9; } level += clamp(want - level, -0.09, 0.09); x[1][k] = level; } }
  /* 3 the accounts: one bar for every year */
  for (let k = 0, v = GROUND; k < COUNT; k++) { const at = FROM + k * STEP, n = Math.floor((at - YEAR0) / YEAR), u = (at - YEAR0) - n * YEAR, h = height(n), want = u < BAR ? GROUND + h : GROUND; v += clamp(want - v, -0.22, 0.22); x[2][k] = v; }
  /* 4 valuation: a thin line that wanders above the range of its peers */
  for (let k = 0; k < COUNT; k++) { const s = FROM + k * STEP; x[3][k] = 0.92 + 0.62 * Math.sin(s / 4.3 + 1.1) + 0.26 * Math.sin(s / 1.87) + 0.08 * Math.sin(s / 0.71 + 1); }
  /* 5 filings: nothing, nothing, and then a day */
  for (let k = 0, v = -0.9; k < COUNT; k++) { const s = FROM + k * STEP, hit = TICKS.some((t) => s >= t && s < t + 0.16); v += clamp((hit ? 1.35 : -0.9) - v, -0.4, 0.4); x[4][k] = v + 0.012 * Math.sin(s * 2.3); }
  return x;
}
function height(n) { return Math.max(0.8, 3.42 * (n < 3 ? Math.pow(0.925, 2 - n) : Math.pow(0.91, Math.max(0, 6 - n)))); }      // each year a little higher than the last; the second company starts again

/* ------------------------------------------------- the way the paper takes
   p = cm from the pens. It lies on the deck, bends over the nose, falls in one soft curve and lands on the table */
export const NOSE = { z: 6.5, y: 5, r: SHEET - 5, turn: 0.62 };
const LAND = 25.5, LIE = 0.05;
/* at the far end of the table the strips go up, over a rod, and down into the upper edge of a screen that leans back */
const HANG = 8.4;                                                                      // so much paper is in sight between the rod and the screen
export const RISE = 150, LID = { z: 177, lean: 0.35, high: 22.9, foot: [1.15, 1.43] }, ROD = (() => { const c = Math.cos(LID.lean), s = Math.sin(LID.lean), up = LID.high + HANG, r = 0.5; return { z: LID.z + LID.foot[0] - s * up - c * r, y: LID.foot[1] + c * up - s * r, r }; })();
export function way() {
  const z = [], y = [], a = [], d = 0.05, P = []; const push = (pz, py) => P.push([pz, py]);
  const curve = (b, n) => { for (let i = 1; i <= n; i++) { const t = i / n, m = 1 - t, w = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t]; push(w.reduce((r, k, j) => r + k * b[j][0], 0), w.reduce((r, k, j) => r + k * b[j][1], 0)); } };
  for (let u = -13; u < NOSE.z; u += 0.2) push(u, SHEET);
  for (let i = 0; i <= 24; i++) { const t = NOSE.turn * i / 24; push(NOSE.z + NOSE.r * Math.sin(t), NOSE.y + NOSE.r * Math.cos(t)); }
  const [z0, y0] = P[P.length - 1], c = Math.cos(NOSE.turn), s = Math.sin(NOSE.turn);
  curve([[z0, y0], [z0 + 6.6 * c, y0 - 6.6 * s], [LAND - 9.6, LIE], [LAND, LIE]], 120);
  push(RISE, LIE); const r = ROD.r + 0.03, a0 = PI * 0.96, a1 = PI / 2 - (PI / 2 - LID.lean) , zb = ROD.z + Math.cos(a0) * r, yb = ROD.y + Math.sin(a0) * r, tz = Math.sin(a0), ty = -Math.cos(a0);
  curve([[RISE, LIE], [RISE + 11.5, LIE], [zb - 12 * tz, yb - 15 * ty], [zb, yb]], 160);
  for (let i = 1; i <= 24; i++) { const t = mix(a0, a1, i / 24); push(ROD.z + Math.cos(t) * r, ROD.y + Math.sin(t) * r); }
  { const [ez, ey] = P[P.length - 1]; push(ez + Math.sin(LID.lean) * (HANG + 2.6), ey - Math.cos(LID.lean) * (HANG + 2.6)); }
  /* the same line, measured: a point every 0.5 mm, p = 0 under the pens */
  let i = 0, left = 0, [cz, cy] = P[0], start = -13; const out = { d, start, z, y, a };
  for (;;) { z.push(cz); y.push(cy); left = d; while (left > 0) { if (i + 1 >= P.length) return finish(out); const dz = P[i + 1][0] - cz, dy = P[i + 1][1] - cy, l = Math.hypot(dz, dy); if (l <= left) { left -= l; i++;[cz, cy] = P[i]; } else { cz += dz / l * left; cy += dy / l * left; left = 0; } } }
}
function finish(o) {
  const n = o.z.length; for (let i = 0; i < n; i++) { const j = Math.min(n - 1, i + 3), k = Math.max(0, i - 3); o.a.push(Math.atan2(o.y[j] - o.y[k], o.z[j] - o.z[k])); }
  o.at = (p) => { const u = clamp((p - o.start) / o.d, 0, n - 1.001), i = Math.floor(u), f = u - i; return [mix(o.z[i], o.z[i + 1], f), mix(o.y[i], o.y[i + 1], f), mix(o.a[i], o.a[i + 1], f)]; };
  o.pAt = (z) => { let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (o.z[m] < z) lo = m; else hi = m; } return o.start + lo * o.d; };
  return o;
}

/* ----------------------------------------------------------------- the ribbon
   rows along the way, close together where it bends; the sheet is two halves that share their inner edge until the wheel has
   been there. bend(p, x, side, point) may move a point; call lay() again when it has changed */
export function ribbon(W, mat, { rows, columns = 8, bend = null }) {
  const n = rows.length, m = columns + 1, halves = [-1, 1].map((side) => {
    const count = n * m + n * 4, pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), idx = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * m + j; uv[k * 2] = side * HALF * (side < 0 ? 1 - j / columns : j / columns); uv[k * 2 + 1] = rows[i]; if (i && j) idx.push(k - m - 1, k - 1, k - m, k - m, k - 1, k); }
    for (const [e, j] of [[0, 0], [1, columns]]) for (let i = 0; i < n; i++) { const k = n * m + e * n * 2 + i * 2, o = i * m + j; for (const q of [0, 1]) { uv[(k + q) * 2] = uv[o * 2]; uv[(k + q) * 2 + 1] = rows[i]; } if (i) idx.push(...(e ? [k - 2, k, k - 1, k - 1, k, k + 1] : [k - 2, k - 1, k, k, k - 1, k + 1])); }      // the cut edge: paper has a thickness
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.name = 'paper'; W.add(mesh); return { side, g, mesh, pos, nor, uv };
  });
  const P = new THREE.Vector3(), base = rows.map((p) => way_.at(p));
  function lay() {
    for (const h of halves) {
      const { pos, nor, uv, side } = h;
      for (let i = 0; i < n; i++) { const [z, y] = base[i]; for (let j = 0; j < m; j++) { const k = i * m + j, x = uv[k * 2]; P.set(x, y, z); if (bend) bend(rows[i], x, side, P, base[i][2]); pos[k * 3] = P.x; pos[k * 3 + 1] = P.y; pos[k * 3 + 2] = P.z; } }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const k = i * m + j, a = (Math.min(n - 1, i + 1) * m + j) * 3, b = (Math.max(0, i - 1) * m + j) * 3, c = (i * m + Math.min(columns, j + 1)) * 3, d = (i * m + Math.max(0, j - 1)) * 3;
        const ux = pos[a] - pos[b], uy = pos[a + 1] - pos[b + 1], uz = pos[a + 2] - pos[b + 2], vx = pos[c] - pos[d], vy = pos[c + 1] - pos[d + 1], vz = pos[c + 2] - pos[d + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        nor[k * 3] = nx; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz;
        if (j === 0 || j === columns) { const q = (n * m + (j ? 1 : 0) * n * 2 + i * 2) * 3, T = 0.022, s = j ? 1 : -1, w = Math.hypot(vx, vy, vz) || 1; for (const e of [0, 1]) { pos[q + e * 3] = pos[k * 3] - nx * T * e; pos[q + e * 3 + 1] = pos[k * 3 + 1] - ny * T * e; pos[q + e * 3 + 2] = pos[k * 3 + 2] - nz * T * e; nor[q + e * 3] = vx / w * s; nor[q + e * 3 + 1] = vy / w * s; nor[q + e * 3 + 2] = vz / w * s; } }
      }
      h.g.attributes.position.needsUpdate = h.g.attributes.normal.needsUpdate = true;
    }
  }
  lay(); return { halves, lay, rows };
}
export const way_ = way();
export const pLid = way_.start + (way_.z.length - 1) * way_.d - 2.6, pRod = pLid - HANG - 0.5;      // here the paper is at the upper edge of the screen

/* ------------------------------------------------------------------- reading the lines */
const READ = /* glsl */`
uniform highp sampler2D tLine; const float FROM=${FROM.toFixed(1)}, STEP=${STEP.toFixed(3)}, PITCH=${PITCH.toFixed(1)};
const float LIFT[5]=float[5](${LIFT.map((v) => v.toFixed(2)).join(',')});
float line_(int c, int k){ k=clamp(k,0,${COUNT - 1}); return texelFetch(tLine,ivec2(k&2047,c*${Math.ceil(COUNT / 2048)}+(k>>11)),0).r; }
/* distance to line c, which has been written up to s = now, in a lane squeezed by k; way = towards its nearest point; age = where on the line that is */
float pen(int c, vec2 q, float k, float now, int n, out vec2 way, out float age){ float best=1e9; way=vec2(1.,0.); age=now; int k0=int(floor((q.y-FROM)/STEP)); now=min(now,LIFT[c]); float xa=line_(c,k0-n)*k, sa=FROM+float(k0-n)*STEP;
  for(int i=-n;i<=n;i++){ if(sa>=now) break; float xb=line_(c,k0+i+1)*k, sb=sa+STEP, e=sb; if(sb>now){ xb=mix(xa,xb,(now-sa)/STEP); e=now; } vec2 a=vec2(xa,sa), d=vec2(xb,e)-a, r=q-a; float t=clamp(dot(r,d)/max(dot(d,d),1e-9),0.,1.); vec2 g=r-d*t; float l=dot(g,g); if(l<best){ best=l; way=g; age=mix(sa,e,t); } xa=line_(c,k0+i+1)*k; sa=sb; }
  return sqrt(best); }
/* the pale print under the lines: one bar per year in the third strip, the range of the peers in the fourth. x is counted from the middle of the strip */
float bars(vec2 q){ float n=floor((q.y-${YEAR0.toFixed(2)})/${YEAR.toFixed(2)}), u=q.y-${YEAR0.toFixed(2)}-n*${YEAR.toFixed(2)}, h=max(.8,3.42*(n<3.?pow(.925,2.-n):pow(.91,max(0.,6.-n)))); return step(u,${BAR.toFixed(2)})*step(${GROUND.toFixed(2)},q.x)*step(q.x,${GROUND.toFixed(2)}+h)*step(q.y,LIFT[2]); }
float band(vec2 q){ return step(${BAND[0].toFixed(2)},q.x)*step(q.x,${BAND[1].toFixed(2)})*step(q.y,LIFT[3]); }
/* its two edges */
float rim(vec2 q, float w){ float d=min(abs(q.x-(${BAND[0].toFixed(2)})),abs(q.x-(${BAND[1].toFixed(2)}))); return clamp((w-d)/w+.5,0.,1.)*step(q.y,LIFT[3]); }
/* parallel strokes, softened to the size of a point on screen */
float strokes(float v, float every, float wide, float px){ float w=max(wide,px), d=abs(fract(v/every)-.5)*every; return clamp((w*.5+px*.5-(every*.5-d))/px,0.,1.)*wide/w; }
`;

export function createPaper(S, L, { phone = false } = {}) {
  const x = signals(), H = Math.ceil(COUNT / 2048), data = new Float32Array(2048 * H * 5); x.forEach((a, c) => data.set(a, c * H * 2048));
  const lineT = new THREE.DataTexture(data, 2048, H * 5, THREE.RedFormat, THREE.FloatType); lineT.minFilter = lineT.magFilter = THREE.NearestFilter; lineT.needsUpdate = true;
  const at = (c, s) => { const u = clamp((s - FROM) / STEP, 0, COUNT - 1.001), i = Math.floor(u); return mix(x[c][i], x[c][i + 1], u - i); };

  /* the picture for far away: how near the line is in red (1 on it, 0 from 6 mm on), the pale print in green */
  const FW = phone ? 768 : 1024, FH = phone ? 2048 : 4096, far = new THREE.WebGLRenderTarget(FW, FH, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: S.aniso, depthBuffer: false });
  const farM = new THREE.ShaderMaterial({ uniforms: { tLine: { value: lineT } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 vUv; ${READ} void main(){ vec2 q=vec2((vUv.x-.5)*${(HALF * 2).toFixed(1)},mix(FROM,${TO.toFixed(1)},vUv.y)); int c=int(clamp(floor(q.x/PITCH+2.5),0.,4.)); q.x-=(float(c)-2.)*PITCH; vec2 w; float age, d=pen(c,q,1.,1e4,30,w,age);
      float p=c==2?bars(q)*(.20+.80*strokes(q.y,.24,.05,.07)):c==3?max(band(q)*(.20+.80*strokes(q.x+q.y,.34,.06,.07)),rim(q,.045)):0.; gl_FragColor=vec4(clamp(1.-d/.6,0.,1.),p,0.,1.); }` });

  const blankT = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blankT.needsUpdate = true;
  /* ---------------------------------------------------------------- the sheet */
  const V4 = (n) => Array.from({ length: n }, () => new THREE.Vector4()), MARKS = 11, LANE_MARK = 0, lin = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
  const U = { tLine: { value: lineT }, tFar: { value: far.texture }, uFeed: { value: 0 }, uWet: { value: 1.6 }, uInk: { value: INKS.map(lin) }, uTip: { value: V4(5) }, uTop: { value: V4(5) }, uRoot: { value: V4(5) },
    tPrint: { value: blankT }, uMark: { value: V4(MARKS) }, uMarkT: { value: V4(MARKS) }, uMarkC: { value: V4(MARKS) }, uMarkR: { value: V4(MARKS) }, uSort: { value: 0 }, uLane: { value: new THREE.Vector2(1e4, 1e4 + 1) }, tPage: { value: blankT }, uPage: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const mat = L.glsl(/* glsl */`varying vec3 vP,vN; varying vec2 vQ; void main(){ vQ=uv; vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    READ + /* glsl */`
    uniform sampler2D tFar,tPrint,tPage; uniform float uFeed,uWet,uSort; uniform vec2 uLane; uniform vec4 uPage; uniform vec3 uInk[5]; uniform vec4 uTip[5],uTop[5],uRoot[5],uMark[${MARKS}],uMarkT[${MARKS}],uMarkC[${MARKS}],uMarkR[${MARKS}]; varying vec3 vP,vN; varying vec2 vQ;
    float uThin=0.;
    /* soft shadow of a stick from a to b: sharp where it touches the paper, soft where it is far above */
    float stick(vec3 ro, vec3 rd, vec3 a, vec3 b, float r, float k){ vec3 ba=b-a, oa=ro-a; float oad=dot(oa,rd), dba=dot(rd,ba), baba=dot(ba,ba), oaba=dot(oa,ba);
      vec2 th=vec2(-oad*baba+dba*oaba,oaba-oad*dba)/max(1e-4,baba-dba*dba); th.x=max(th.x,1e-4); th.y=clamp(th.y,0.,1.); float w=max(r,uThin); float d=length(a+ba*th.y-ro-rd*th.x)-w; float s=clamp(k*d/th.x+.5,0.,1.); return mix(1.,s*s*(3.-2.*s),r/w); }
    /* printed grid, averaged over the size of a point on screen (after Inigo Quilez): no pattern of its own, however far it runs away */
    float grid(vec2 p, vec2 w, float n){ w=max(w,vec2(1e-4)); vec2 a=p+.5*w, b=p-.5*w, i=(floor(a)+min(fract(a)*n,1.)-floor(b)-min(fract(b)*n,1.))/(n*w); return 1.-(1.-i.x)*(1.-i.y); }
    void main(){
      vec2 q=vec2(vQ.x,uFeed-vQ.y), dx=dFdx(q), dy=dFdy(q), fw=abs(dx)+abs(dy); float px=max(length(vec2(dx.x,dy.x)),length(vec2(dx.y,dy.y))), dist=length(cameraPosition-vP);
      vec3 V=(cameraPosition-vP)/dist, N=normalize(vN); bool back=dot(N,V)<0.; if(back) N=-N; float edge=smoothstep(.5,.9,abs(vN.x)*(1.-abs(vN.y)));
      /* round holes for the pins */
      float hx=abs(abs(q.x)-13.25), hs=abs(fract(q.y)-.5), hole=length(vec2(hx,hs))-.20, open=smoothstep(max(.012,px),-max(.012,px)*.6,hole)*smoothstep(.55,.18,px); if(open>.985) discard;
      /* the sheet: warm white, a little cloudy, fine fibres; close up its tooth shows in the low light */
      float near=smoothstep(.030,.010,px), cloud=fbm(q*.22+7.), fine=near>0.?vn(q*vec2(58.,41.))*.6+vn(q*vec2(131.,97.)+9.)*.4:.5; vec3 paper=vec3(.880,.862,.806)*(.965+.05*cloud)*(1.+.055*near*(fine-.5));
      if(near>0.){ float fib=vn(vec2(q.x*9.+vn(q*3.)*5.,q.y*70.)); paper*=1.-.05*near*smoothstep(.80,.95,fib); }
      vec3 X=vec3(1.,0.,0.); X=normalize(X-N*N.x); vec3 Y=normalize(cross(N,X));      // across the sheet; along it, towards later paper
      vec3 n=N; if(near>0.){ float e=.010, h0=vn(q*58.)+.6*vn(q*127.+3.), hx_=vn((q+vec2(e,0.))*58.)+.6*vn((q+vec2(e,0.))*127.+3.), hy=vn((q+vec2(0.,e))*58.)+.6*vn((q+vec2(0.,e))*127.+3.); n=normalize(N-(X*(hx_-h0)+Y*(hy-h0))*.26*near); }
      { vec2 g=vec2(vn(q*.55+3.)-.5,vn(q*.48+19.)-.5); n=normalize(n+(X*g.x+Y*g.y)*.045); }
      bool face=!back&&edge<.5; vec3 dye=paper; float wet=0., shine=0., deep=0.; vec2 sunward=normalize(vec2(dot(uSun,X),dot(uSun,Y)));
      { /* pale mint grid */
        float a=grid(q/.5,fw/.5,34.), b=grid(q/2.5,fw/2.5,96.); float k=max(a*.62,b)*smoothstep(12.62,12.58,abs(q.x))+.0; k=max(k,(1.-smoothstep(.010,.010+px,abs(abs(q.x)-12.6)))*.8); dye=mix(dye,dye*vec3(.40,.74,.63),k*(back?.12:1.)); }
      float seen=smoothstep(-.02,.02,uFeed-q.y), sort=uSort*smoothstep(uLane.x,uLane.y,vQ.y); vec2 lane3=vec2(q.x-PITCH,1.);
      if(edge<.5&&q.y<${(TO).toFixed(1)}&&q.y<uFeed+.22){ mat2 inv=inverse(mat2(dx,dy)); float farther=smoothstep(.050,.072,px)*smoothstep(.3,.7,uFeed-q.y);
        for(int j=0;j<6;j++){ if(j==5&&sort<=0.) break; int c=j==5?2:j; float X=j==5?${LANES.alone.toFixed(2)}:mix((float(c)-2.)*PITCH,${LANES.first.toFixed(2)}+float(j)*${LANES.pitch.toFixed(2)},sort), k=j==5?${LANES.own.toFixed(2)}:mix(1.,${LANES.small.toFixed(3)},sort); if(j==3) lane3=vec2(q.x-X-mix(uMark[${LANE_MARK}].x,.05,sort),mix(1.,.56/uMark[${LANE_MARK}].z,sort));      // the mark keeps to the free place between its neighbours
          vec2 u=vec2((q.x-X)/k,q.y); if(abs(u.x)>2.5) continue; float r=.074*mix(1.,j==5?1.:.70,sort), cov=0., pale=0., w=0., e=0., ago=0., age=0.; vec2 g=vec2(1.,0.);
          if(farther>0.){ vec2 t=vec2((u.x+(float(c)-2.)*PITCH)/${(HALF * 2).toFixed(1)}+.5,(q.y-FROM)/${(TO - FROM).toFixed(1)}), sc=vec2(1./k/${(HALF * 2).toFixed(1)},1./${(TO - FROM).toFixed(1)}); vec4 f=textureGrad(tFar,t,dx*sc,dy*sc); float st=max(.06,fw.y*.8); int at=int((q.y-FROM)/STEP), h=int(st/STEP);
            float lean=(line_(c,at+h)-line_(c,at-h))/(2.*float(h)*STEP), d=(1.-f.r)*.6*k*sqrt((1.+lean*lean)/(1.+lean*lean*k*k)); vec2 n_=normalize(vec2(1.,-lean*k)); float ppc=length(inv*n_), wide=max(r,1.12/ppc); cov=clamp((wide-d)*ppc+.5,0.,1.)*seen; pale=f.g; }
          if(farther<1.){ vec2 to; float d=pen(c,vec2(u.x*k,q.y),k,uFeed,6,to,age); ago=uFeed-age; g=to/max(length(to),1e-6); float ppc=length(inv*g), wide=max(r,1.05/ppc);
            float rough=(vn(q*vec2(46.,46.))-.5)*.014*near+(vn(q*vec2(150.,120.))-.5)*.008*near; wide+=.010*vn(vec2(age*3.,float(c)))-.004+.020*exp(-ago/.09)*step(uFeed,LIFT[c]); float q_=clamp((wide+rough-d)*ppc+.5,0.,1.)*step(0.,ago);
            w=exp(-ago/max(uWet,.05)); e=clamp(d/wide,0.,1.); cov=mix(q_,cov,farther); float p=c==2?bars(u)*(.20+.80*strokes(u.y,.24,.022,px)):c==3?max(band(u)*(.14+.86*strokes(u.x+u.y,.30,.034,px*1.4)),rim(u,max(.022,px*.6))):0.; pale=mix(p,pale,farther); }
          pale*=smoothstep(0.,.3,uFeed-q.y); if(j==5){ float on=smoothstep(.55,.95,sort); cov*=on; pale*=on; } if(back){ cov*=.10; pale*=.05; w=0.; } vec3 ink=uInk[c];
          dye=mix(dye,mix(dye,ink*1.1+.02,.72),pale*.84); if(cov>0.){ float dark=.46*w+.20*smoothstep(.55,.95,e)*(1.-w); dye=mix(dye,ink*(1.-dark)*(.88+.24*fine),cov*.97);
            /* while it is wet a line stands up like a bead: a bright streak on the side of the window, the colour glowing through on the other */
            if(cov*w>.01){ float b=dot(g*e,sunward), run=.72+.56*(vn(vec2(age*5.,float(c)+3.))-.5); shine=max(shine,cov*w*run*exp(-pow((b-.40)/.17,2.))); dye+=ink*cov*w*1.3*exp(-pow((b+.52)/.30,2.)); wet=max(wet,cov*w); } }
        }
      }
      /* everything that is printed or stamped. hand: 1 = a stamp, 0 = print, -1 = to be seen on the strips only, -2 = to be seen on both sides of the wheel only */
      for(int i=0;i<${MARKS};i++){ vec4 m=uMark[i]; if(uMarkC[i].w<=0.||!face) continue; vec2 r=q-m.xy; if(i==${LANE_MARK}) r=vec2(lane3.x,r.y)/lane3.y; r=vec2(r.x*uMarkR[i].x+r.y*uMarkR[i].y,r.y*uMarkR[i].x-r.x*uMarkR[i].y)/m.zw; if(max(abs(r.x),abs(r.y))>1.) continue;
        vec4 t=uMarkT[i]; vec2 a=mix(t.xy,t.zw,r*.5+.5), sc=(t.zw-t.xy)*.5/m.zw; vec2 gx=vec2(dx.x*uMarkR[i].x+dx.y*uMarkR[i].y,dx.y*uMarkR[i].x-dx.x*uMarkR[i].y)*sc, gy=vec2(dy.x*uMarkR[i].x+dy.y*uMarkR[i].y,dy.y*uMarkR[i].x-dy.x*uMarkR[i].y)*sc; vec4 g=textureGrad(tPrint,a,gx,gy);
        float hand=uMarkR[i].z, k=g.r; if(hand<0.) k*=hand<-1.5?smoothstep(uLane.y-10.,uLane.y-4.,vQ.y)*(1.-smoothstep(uLane.y+19.,uLane.y+29.,vQ.y)):smoothstep(uLane.y+2.,uLane.y+7.,vQ.y); if(hand>0.&&px<.06){ vec2 d_=vec2(.0016,.0016); float a0=textureLod(tPrint,a,2.6).r; vec2 e=vec2(textureLod(tPrint,a+vec2(d_.x,0.),2.6).r-a0,textureLod(tPrint,a+vec2(0.,d_.y),2.6).r-a0)*uMarkC[i].w; n=normalize(n+(X*e.x+Y*e.y)*hand*.85); } if(hand>0.){ float grain=vn(q*21.)*.55+vn(q*63.+4.)*.45, press=vn(q*1.7+11.); k*=mix(1.,smoothstep(.06,.40,grain+.46*press),hand*.42)*(.94+.06*grain); }
        dye=mix(dye,uMarkC[i].rgb*(1.-.28*uMarkR[i].w),k*uMarkC[i].w*.97); float w=k*uMarkR[i].w; if(w>.01){ wet=max(wet,w); shine=max(shine,w*smoothstep(.50,.86,vn(q*13.)*.6+vn(q*29.+5.)*.4)*.7); } }
      if(uPage.w>0.&&face&&q.y>uPage.x&&q.y<uPage.x+uPage.y){ vec2 a=vec2(.5+q.x/uPage.z,(q.y-uPage.x)/uPage.y); if(abs(a.x-.5)<.497) dye*=min(vec3(1.),pow(textureGrad(tPage,a,dx/uPage.zy,dy/uPage.zy).rgb/vec3(.896,.871,.799),vec3(1.12))); }
      /* light */
      float up=dot(N,uSun), falls=window_(vP); vec3 M=up>0.?N:-N; if(falls>0.) falls*=open_(vP+M*.02,M)*gather(vP); float sunny=up>0.?falls:0.;      // the sun reaches one side of the sheet; what falls on the other side shines through
      uThin=px*.62; if(sunny>0.&&vP.z<10.&&vP.z>-9.5){ int a=int(clamp(floor(vP.x/PITCH+2.5),0.,4.)); float k=1./uShadeI.z; vec3 o=vP+N*.004; for(int i=max(0,a-1);i<=min(4,a+1);i++){ sunny*=stick(o,uSun,uTip[i].xyz,uTop[i].xyz,.052,k); sunny*=stick(o,uSun,uTop[i].xyz,uRoot[i].xyz+vec3(uRoot[i].w,0.,0.),.056,k); sunny*=stick(o,uSun,uTop[i].xyz,uRoot[i].xyz-vec3(uRoot[i].w,0.,0.),.056,k); } }
      float ao=vP.z<-5.?mix(.05,1.,smoothstep(-12.6,-6.2,vP.z)):1.; float touch=1.; for(int i=0;i<5;i++){ vec3 r=vP-uTip[i].xyz; touch*=1.-.5*exp(-dot(r.xz,r.xz)/.012)*exp(-uTip[i].w*30.); }
      vec3 amb=room(n,1.)*ao*touch; float nl=dot(n,uSun); vec3 col=dye*(uSunC*max(nl,0.)*sunny+amb);
      col+=dye*(vec3(1.,.93,.80)*uSunC*max(-up,0.)*.34*falls+vec3(.046,.045,.042)*ao);      // light that comes through the sheet
      vec3 R=reflect(-V,n); float nv=max(dot(n,V),0.); col+=room(R,.55)*(.025+.16*pow(1.-nv,5.))*(1.-wet)*ao*.6;
      if(shine>0.) col=mix(col,vec3(.90,.95,1.)*(uSunC*.42*(.35+.65*sunny)+amb*1.1),min(shine,1.)*.80);
      if(open>0.) col=mix(col,(vQ.y<9.?vec3(.012):vec3(.10,.082,.062))*(amb*.5+uSunC*.2*sunny),open);
      gl_FragColor=film(col,lens(dist)); }`, U, { side: THREE.DoubleSide });

  return { mat, U, at, lineT, far, farM, lin };
}
