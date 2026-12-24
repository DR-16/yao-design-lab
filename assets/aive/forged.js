/* What the forge made: shapes with light already lying on them.
   Every vertex knows how much of each lamp reaches it (bounces and soft shadows included), one number per lamp.
   The page only decides how bright and which colour each lamp is, so the light can change with every scroll and still costs nothing. */

import { THREE } from '../lab/kit.js';

/* let the page breathe between two pieces of work: give(ms) waits only when more than ms have passed since the last break */
const pipe = new MessageChannel(), waiting = []; pipe.port1.onmessage = () => waiting.shift()();
export const breath = () => { let t = performance.now(); return async (ms = 10) => { if (performance.now() - t < ms) return; await new Promise((ok) => { waiting.push(ok); pipe.port2.postMessage(0); }); t = performance.now(); }; };

/* The file is one header and rows of small numbers. Triangles are told one after the other across the sides they share, and every value
   is only the difference from what its neighbours suggest; that is what makes a whole room with all its light fit into 430 KB. */
export async function unpack(url) {
  const res = await fetch(url); if (!res.ok) throw new Error(url + ' ' + res.status);
  const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const give = breath();
  const n = new DataView(buf).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), D = new Uint8Array(buf, 4 + n), Z = info.z, geo = {};
  /* the next n numbers of a row; mode & 4: they need two bytes */
  const read = (key, n, mode) => { const q = new Int32Array(n), lo = Z[key + '0'], hi = Z[key + '1']; Z[key + '0'] += n; if (mode & 4) { Z[key + '1'] += n; for (let i = 0; i < n; i++) { const z = D[lo + i] | D[hi + i] << 8; q[i] = (z >>> 1) ^ -(z & 1); } } else for (let i = 0; i < n; i++) { const z = D[lo + i]; q[i] = (z >>> 1) ^ -(z & 1); } return q; };
  /* triangles: which open side comes next, and is its third point new, round the corner, or somewhere else? */
  const weave = (T, V) => {
    const cap = 3 * T + 3, I = () => new Int32Array(cap), ix = V > 65535 ? new Uint32Array(3 * T) : new Uint16Array(3 * T), A = new Int32Array(V), B = new Int32Array(V), C = new Int32Array(V), from = I(), to = I(), opp = I(), nx = I(), pv = I(), st = I(), up = new Uint8Array(cap), at = new Int32Array(V).fill(-1);
    let c = Z.c, x = Z.x, k = 0, sp = 0, next = 0, nodes = 0; const end = 3 * T;
    const node = (a, b, o) => { const i = nodes++; from[i] = a; to[i] = b; opp[i] = o; nx[i] = pv[i] = -1; up[i] = 1; at[a] = i; st[sp++] = i; return i; }, link = (p, q) => { nx[p] = q; pv[q] = p; };
    const born = (a, b, o) => { A[next] = a; B[next] = b; C[next] = o; return next++; }, num = () => { let z = 0, s = 0, b; do { b = D[x++]; z |= (b & 127) << s; s += 7; } while (b & 128); return z; };
    while (k < end) {
      while (sp && !up[st[sp - 1]]) sp--; const code = D[c++]; if (code === 250) { sp--; continue; }
      if (code >= 248) {                                     // somewhere new
        const v = [0, 0, 0]; if (code === 248) { const p = Math.max(0, next - 1); v[0] = born(p, p, p); v[1] = born(v[0], v[0], v[0]); v[2] = born(v[0], v[1], v[0]); } else { let p = Math.max(0, next - 1); for (let i = 0; i < 3; i++) { const z = num(); p = v[i] = z ? next - z : born(p, p, p); } }
        sp = 0; const n1 = node(v[0], v[2], v[1]), n2 = node(v[2], v[1], v[0]), n3 = node(v[1], v[0], v[2]); link(n1, n2); link(n2, n3); link(n3, n1); ix[k++] = v[0]; ix[k++] = v[1]; ix[k++] = v[2]; continue;
      }
      let e = code >> 2, i = sp - 1; while (!up[st[i]] || e--) i--;
      const g = st[i], how = code & 3, a = from[g], b = to[g], P = pv[g], Q = nx[g], w = how === 0 ? born(a, b, opp[g]) : how === 1 ? to[Q] : how === 2 ? from[P] : next - 1 - num(); up[g] = 0;
      if (how === 1 && from[P] === w) { up[P] = up[Q] = 0; if (P !== Q && nx[Q] !== P) node(a, w, b); }
      else if (how === 1) { up[Q] = 0; const m = node(a, w, b); link(P, m); link(m, nx[Q]); }
      else if (how === 2) { up[P] = 0; const m = node(w, b, a); link(pv[P], m); link(m, Q); }
      else { let s = how === 3 ? at[w] : -1; if (s >= 0 && !up[s]) s = -1; const p = s >= 0 ? pv[s] : -1, n1 = node(a, w, b), n2 = node(w, b, a); link(P, n1); link(n2, Q); if (s >= 0) { link(n1, s); link(p, n2); } else link(n1, n2); }
      ix[k++] = a; ix[k++] = b; ix[k++] = w;
    }
    Z.c = c; Z.x = x; return { ix, A, B, C };
  };
  /* one value per point, guessed from the points before it */
  const row = (key, mode, n, { A, B, C }) => {
    const q = read(key, n, mode), m = mode & 3;
    if (m === 0) for (let i = 1; i < n; i++) q[i] += q[i - 1]; else if (m === 1) for (let i = 1; i < n; i++) q[i] += q[B[i]]; else if (m === 2) for (let i = 1; i < n; i++) q[i] += (q[A[i]] + q[B[i]]) >> 1; else for (let i = 1; i < n; i++) q[i] += q[A[i]] + q[B[i]] - q[C[i]]; return q;
  };
  /* where every point faces, going by its triangles; the file only holds the corrections */
  const facing = (n, X, Y, Z3, ix) => {
    const s = new Float64Array(n * 3), out = new Float32Array(n * 3), k = Z.n; Z.n += 2 * n;
    for (let i = 0; i < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2], ux = X[b] - X[a], uy = Y[b] - Y[a], uz = Z3[b] - Z3[a], vx = X[c] - X[a], vy = Y[c] - Y[a], vz = Z3[c] - Z3[a], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; s[a * 3] += nx; s[a * 3 + 1] += ny; s[a * 3 + 2] += nz; s[b * 3] += nx; s[b * 3 + 1] += ny; s[b * 3 + 2] += nz; s[c * 3] += nx; s[c * 3 + 1] += ny; s[c * 3 + 2] += nz; }
    for (let i = 0; i < n; i++) {
      let x = s[i * 3], y = s[i * 3 + 1], z = s[i * 3 + 2]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z); if (l > 0) { x /= l; y /= l; } if (z < 0) { const t = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = t; }
      const d0 = D[k + i], d1 = D[k + n + i]; x = ((Math.round((x * 0.5 + 0.5) * 254) + ((d0 >>> 1) ^ -(d0 & 1))) & 255) / 127 - 1; y = ((Math.round((y * 0.5 + 0.5) * 254) + ((d1 >>> 1) ^ -(d1 & 1))) & 255) / 127 - 1; z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const t = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = t; } const r = 1 / Math.sqrt(x * x + y * y + z * z); out[i * 3] = x * r; out[i * 3 + 1] = y * r; out[i * 3 + 2] = z * r;
    }
    return out;
  };
  const four = (n, rows) => { const a = [new Uint8Array(n * 4), new Uint8Array(n * 4)]; rows.forEach(([q, m], j) => { const o = a[j >> 2]; for (let i = 0, k = j & 3; i < n; i++, k += 4) o[k] = Math.max(0, Math.min(255, q[i] * m)); }); return a; };
  for (const m of info.m) {
    const n = m.v, W = weave(m.i, n), g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), k = m.k[Symbol.iterator](), mode = () => k.next().value, P = [0, 1, 2].map(() => row('p', mode(), n, W)), put = (name, a, w, norm) => g.setAttribute(name, new THREE.BufferAttribute(a, w, norm));
    P.forEach((q, c) => { for (let i = 0; i < n; i++) pos[i * 3 + c] = (m.lo[c] + q[i]) / m.st; }); put('position', pos, 3); if (m.h) put('normal', facing(n, ...P, W.ix), 3);
    if (m.uv) { const uv = new Float32Array(n * 2); for (let c = 0; c < 2; c++) { const q = row('u', mode(), n, W); for (let i = 0; i < n; i++) uv[i * 2 + c] = m.uv[c * 2] + q[i] * m.uv[c * 2 + 1]; } put('uv', uv, 2); }
    if (m.c) { const [a] = four(n, [0, 1, 2].map(() => [row('a', mode(), n, W), 4.05])); put('aC', a, 4, true); }
    if (m.s) { const [a, b] = four(n, m.s.map((_, j) => [row('l' + j, mode(), n, W), m.q[j]])); put('aL0', a, 4, true); put('aL1', b, 4, true); }
    g.setIndex(new THREE.BufferAttribute(W.ix, 1)); if (!m.h) g.computeVertexNormals(); geo[m.n] = { geo: g, s: m.s || [], al: m.al }; await give();
  }
  const h = info.hair;
  if (h) {                                                  // strands: a point follows the way its strand was going, or the strand beside it
    const { N, K } = h, k = h.k[Symbol.iterator](), M = h.lk.length, pos = new Float32Array(N * K * 4), a = [new Uint8Array(N * K * 4), new Uint8Array(N * K * 4)];
    const line = (key, K) => { const mode = k.next().value, q = read(key, N * K, mode), m = mode & 3; for (let i = 0, j = 0; i < N; i++) for (let c = 0; c < K; c++, j++) { if (!c) { if (i) q[j] += q[j - K]; } else if (m === 1 && c > 1) q[j] += 2 * q[j - 1] - q[j - 2]; else if (m === 2 && i) q[j] += q[j - 1] + q[j - K] - q[j - K - 1]; else q[j] += q[j - 1]; } return q; };
    for (let c = 0; c < 3; c++) { const q = line('hp', K); for (let i = 0; i < N * K; i++) pos[i * 4 + c] = (h.lo[c] + q[i]) / h.st; }
    h.s.forEach((_, j) => { const q = line('hl', M), o = a[j >> 2]; for (let i = 0; i < N; i++) for (let c = 0, r = 0; c < K; c++) { while (r < M - 2 && h.lk[r + 1] <= c) r++; const f = (c - h.lk[r]) / (h.lk[r + 1] - h.lk[r]), v = q[i * M + r] * (1 - f) + q[i * M + r + 1] * f; o[(i * K + c) * 4 + (j & 3)] = Math.max(0, Math.min(255, v * h.q)); } });
    const par = new Uint8Array(N * 4); for (let c = 0; c < 4; c++) { for (let i = 0; i < N; i++) par[i * 4 + c] = D[Z.hq + i]; Z.hq += N; } h.pos = pos; h.par = par; h.l0 = a[0]; h.l1 = a[1]; await give();
  }
  for (const name in info) if (info[name] && info[name].pts) {      // loose points: where a leaf, a petal or a blade of grass grows
    const q = info[name], c = q.N, k = q.k[Symbol.iterator](), run = (key) => { const mode = k.next().value, lo = Z[key + '0'], v = mode & 1 ? read(key, c, mode) : null; if (v) { for (let i = 1; i < c; i++) v[i] += v[i - 1]; return v; } const w = new Int32Array(c), hi = Z[key + '1']; Z[key + '0'] += c; if (mode & 4) Z[key + '1'] += c; for (let i = 0; i < c; i++) w[i] = D[lo + i] | (mode & 4 ? D[hi + i] << 8 : 0); return w; };
    q.P = new Float32Array(c * 4); q.D = new Float32Array(c * 4); for (let a = 0; a < 3; a++) { const v = run('gp'); for (let i = 0; i < c; i++) q.P[i * 4 + a] = (q.lo[a] + v[i]) / q.st[a]; }
    for (let a = 0; a < 3; a++) { const v = run('gd'); for (let i = 0; i < c; i++) q.D[i * 4 + a] = (v[i] * 16 + 8) / 127.5 - 1; } { const v = run('gs'), t = run('gk'); for (let i = 0; i < c; i++) { q.P[i * 4 + 3] = (v[i] * 8 + 4) / 255 * q.sm; q.D[i * 4 + 3] = t[i]; } }
    q.L = four(c, q.s.map(() => [run('gl'), q.q]))[0]; await give();
  }
  return { geo, info };
}

/* the eight lamps of a set, shared by all its materials: colour × strength each; plus a few lanterns that move */
export const lamps = () => ({ uC: { value: Array.from({ length: 8 }, () => new THREE.Color(0, 0, 0)) }, uP: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uMv: { value: new THREE.Vector3() } });

/* she breathes: her back widens a little, her shoulders and head rise with it. uBr = middle of the chest, depth of the breath right now.
   One field for cloth, head and hair, so nothing slides through anything else; it ends before it reaches the hands. */
export const BREATH = /* glsl */`uniform vec4 uBr; vec3 breathe(vec3 p){ vec3 q=p-uBr.xyz; float r=length(q.xz); return p+uBr.w*(vec3(q.x,0.,q.z)/max(r,.3)*.9*exp(-q.y*q.y*.16)*smoothstep(.4,1.4,r)+vec3(0.,.75*smoothstep(-2.2,1.2,q.y),0.))*smoothstep(3.3,1.9,r); }`;

const VS = `attribute vec4 aL0,aL1; uniform vec4 uS0,uS1; varying vec3 vN,vW,vO; varying vec4 vL0,vL1;
#ifdef BREATHES
${BREATH}
#endif
#ifdef USE_UV_
varying vec2 vT;
#endif
#ifdef USE_C_
attribute vec4 aC; varying vec3 vC;
#endif
void main(){ vO=position; vec4 w=modelMatrix*vec4(position,1.);
#ifdef BREATHES
w.xyz=breathe(w.xyz);
#endif
vW=w.xyz; vN=mat3(modelMatrix)*normal; vL0=aL0*aL0*uS0; vL1=aL1*aL1*uS1;
#ifdef USE_UV_
vT=uv;
#endif
#ifdef USE_C_
vC=aC.rgb*aC.rgb;
#endif
gl_Position=projectionMatrix*viewMatrix*w; }`;

export const LIT = /* glsl */`
uniform vec3 uC[8]; uniform vec3 uP[8]; uniform vec3 uMv;
/* light on this spot; b = the small bumps' normal, which only turns the light that has a direction.
   Lamp 6 is the lantern that is with her just now. The forge knows its light for one place only (c.z); on its way there it is worked out here,
   as a ball of the size √uMv.x without hard shadows, dimmer in corners (c.y says how open a spot is). */
vec3 lit(vec3 N,vec3 b,vec4 a,vec4 c){
  vec3 d6=uP[6]-vW, l0=normalize(uP[0]-vW), l1=normalize(uP[1]-vW), l6=normalize(d6);
  float r0=(.35+max(0.,dot(b,l0)))/(.35+max(0.,dot(N,l0))), r1=(.45+max(0.,dot(b,l1)))/(.45+max(0.,dot(N,l1))), r6=(.45+max(0.,dot(b,l6)))/(.45+max(0.,dot(N,l6)));
  float way=uMv.x/(dot(d6,d6)+uMv.x)*max(0.,.22+.78*dot(b,l6))*(.20+.80*c.y);
  return a.x*uC[0]*r0+(a.y*uC[1]+a.z*uC[2])*r1+a.w*uC[3]+c.x*uC[4]+c.y*uC[5]+(c.z*r6*uMv.z+way*uMv.y)*uC[6]+c.w*uC[7];
}
vec3 bump(vec3 N,float h,float k){ vec3 dx=dFdx(vW),dy=dFdy(vW); float hx=dFdx(h),hy=dFdy(h); vec3 r1=cross(dy,N),r2=cross(N,dx); float d=dot(dx,r1); return normalize(abs(d)*N-k*sign(d)*(hx*r1+hy*r2)); }`;

/* look: { albedo, sheen: [strength, r, g, b], gloss: [strength, power], body: glsl that may change `vec3 a` (colour), `float h` (height), `float k` (how high), uses } */
export function surface(S, L, part, { albedo = part.al, sheen = [0, 1, 1, 1], gloss = [0, 40], body = '', uniforms = {}, side = THREE.FrontSide, noise = '', after = '', breath = null } = {}) {
  const s = part.s, defines = {}; if (part.geo.attributes.uv) defines.USE_UV_ = 1; if (part.geo.attributes.aC) defines.USE_C_ = 1; if (breath) defines.BREATHES = 1;
  const m = S.glsl(VS, noise + `varying vec3 vN,vW,vO; varying vec4 vL0,vL1;
#ifdef USE_UV_
varying vec2 vT;
#endif
#ifdef USE_C_
varying vec3 vC;
#endif
uniform vec3 uA; uniform vec4 uSh,uS0,uS1; uniform vec2 uGl; uniform float uTime;
${LIT}
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 V=normalize(cameraPosition-vW), a=uA; float h=0.,k=0.;
#ifdef USE_C_
a=vC;
#endif
${body}
vec4 l0_=clamp(vL0,vec4(0.),uS0), l1_=clamp(vL1,vec4(0.),uS1);      // a pixel at the edge of a thin triangle asks for light from outside it
vec3 B=k>0.?bump(N,h,k):N; vec3 E=lit(N,B,l0_,l1_); float nv=max(0.,dot(B,V));
vec3 c=a*E+E*uSh.yzw*uSh.x*pow(1.-nv,3.);
if(uGl.x>0.){ vec3 R=reflect(-V,B); c+=uGl.x*(l0_.x*uC[0]*pow(max(0.,dot(R,normalize(uP[0]-vW))),uGl.y)*6.+(l0_.y*uC[1]+l0_.z*uC[2])*pow(max(0.,dot(R,normalize(uP[1]-vW))),uGl.y*.35)*3.+l1_.z*uMv.z*uC[6]*pow(max(0.,dot(R,normalize(uP[6]-vW))),uGl.y*.5)*4.); }
${after}
gl_FragColor=vec4(c,1.); }`, { ...L, uA: { value: new THREE.Color(...albedo) }, uSh: { value: new THREE.Vector4(...sheen) }, uGl: { value: new THREE.Vector2(...gloss) }, uS0: { value: new THREE.Vector4(...[0, 1, 2, 3].map((i) => s[i] || 0)) }, uS1: { value: new THREE.Vector4(...[4, 5, 6, 7].map((i) => s[i] || 0)) }, ...(breath ? { uBr: breath } : {}), ...uniforms }, { defines, side });
  return m;
}

/* hair: the forge combed a few hundred guide strands (outer layers first); each one is drawn with companions beside it.
   A strand is a thin ribbon that always turns its flat side to the camera; paths and light live in textures. */
export function hairMesh(S, L, h, { middle, width = 0.022, color = [0.066, 0.034, 0.050], tip = [0.185, 0.088, 0.105], outer = 0.62, more = 3, few = 1, spread = 0.062, breath, air = 0.05 } = {}) {
  const data = (arr, w, hh, type) => { const t = new THREE.DataTexture(arr, w, hh, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
  const K = h.K, N = h.N, N1 = Math.floor(N * outer), g = new THREE.InstancedBufferGeometry(), v = [], ix = [];
  const R = 2 * Math.round(K * 0.55), side = (a, b) => ix.push(2 * a, 2 * a + 1, 2 * b + 1, 2 * a, 2 * b + 1, 2 * b);
  for (let k = 0; k <= R; k++) { const x = k / R, u = x * (0.55 + 0.45 * x); v.push(u, -1, 0, u, 1, 0); }      // closer together on the head, where a strand bends most
  for (let k = 0; k < R; k += 2) side(k, k + 2); for (let k = 0; k < R; k++) side(k, k + 1); g.setDrawRange(3 * R, 6 * R);      // first the coarse strand (for far away), then the fine one
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.instanceCount = N1 * more + (N - N1) * few;
  const s = h.s, m = S.glsl(`uniform highp sampler2D tP; uniform sampler2D tL0,tL1,tQ; uniform vec4 uS0,uS1; uniform float uW,uTime,uSp,uPix,uFar,uAir; uniform vec3 uMid; ${BREATH} varying float vA; varying vec3 vW,vTn,vSd; varying vec4 vL0,vL1; varying vec4 vQ; varying vec2 vU;
    vec3 at(int k,int i){ return texelFetch(tP,ivec2(clamp(k,0,${K - 1}),i),0).xyz; }
    float hs(float n){ return fract(sin(n*12.9898)*43758.5453); }
    void main(){ float u=position.x, s=u*float(${K - 1}); int k=min(int(s),${K - 2}), n=gl_InstanceID, i, c; float f=s-float(k); if(uFar>.5){ i=n; c=0; } else if(n<${N1 * more}){ i=n/${more}; c=n%${more}; } else { n-=${N1 * more}; i=${N1}+n/${few}; c=n%${few}; }
      vec3 a0=at(k-1,i),a1=at(k,i),a2=at(k+1,i),a3=at(k+2,i),c1=a2-a0,c2=2.*a0-5.*a1+4.*a2-a3,c3=3.*(a1-a2)+a3-a0, p=a1+.5*f*(c1+f*(c2+f*c3)), t=normalize(c1+f*(2.*c2+3.*f*c3));      // a smooth curve through the guide points
      vec4 q=texelFetch(tQ,ivec2(i,0),0); float id=float(i)*7.+float(c), len=c==0?1.:mix(.80,1.,hs(id+.7));
      if(c>0){ vec3 out_=p-uMid; out_.y=max(out_.y,0.); vec3 e1=normalize(cross(t,out_)+vec3(1e-4)),e2=cross(e1,t); float an=6.2832*(float(c)/${(more - 1).toFixed(1)}+hs(id)*.3), r=uSp*(.55+.9*hs(id+.3))*(.9+.5*smoothstep(.55,1.,u)*hs(id+.9))*smoothstep(0.,.16,u); p+=(e1*cos(an)+e2*sin(an)*.8*smoothstep(.08,.34,u))*r; }      // companions lie beside it, along the head
      p=breathe(p); p+=uAir*u*u*vec3(sin(uTime*.83+p.y*.42+id*.017),0.,.6*sin(uTime*1.21+p.y*.31+id*.023));
      { float g=max(s,min(3.,float(${K - 1})*.2)); k=min(int(g),${K - 2}); f=g-float(k); } vec4 a=mix(texelFetch(tL0,ivec2(k,i),0),texelFetch(tL0,ivec2(k+1,i),0),f),b=mix(texelFetch(tL1,ivec2(k,i),0),texelFetch(tL1,ivec2(k+1,i),0),f); vL0=a*a*uS0; vL1=b*b*uS1;
      vec4 w=modelMatrix*vec4(p,1.); vec3 e=cameraPosition-w.xyz; float px=length(e)*uPix/projectionMatrix[1][1]; e=normalize(e); vec3 sd=cross(t,e); float turn=length(sd); sd/=max(turn,1e-3); float r=uW*q.x*2.*mix(.22,1.,smoothstep(0.,.10,u))*(1.-smoothstep(len-.40,len+.02,u))*(uFar>.5?3.2:c==0?1.35:1.)*smoothstep(.04,.42,turn), rr=max(r,px*.75); vA=mix(min(1.,r/rr*1.15),1.,smoothstep(26.,60.,length(cameraPosition-w.xyz))*(1.-smoothstep(.45,.80,u))); w.xyz+=(sd+e*.8)*position.y*rr;
      vW=w.xyz; vTn=t; vSd=sd; vQ=vec4(q.x,fract(q.y*.7+hs(id)*.45),hs(id+.5),q.w); vU=vec2(u,position.y); gl_Position=projectionMatrix*viewMatrix*w; }`,
  `uniform vec3 uC[8]; uniform vec3 uP[8]; uniform vec3 uA,uTip,uMv; varying float vA; varying vec3 vW,vTn,vSd; varying vec4 vL0,vL1; varying vec4 vQ; varying vec2 vU;
    /* light runs along hair in two bands (one white, one in the colour of the hair) and shines through it from behind */
    vec3 strand(vec3 T,vec3 V,vec3 L,vec3 amount,vec3 a,float g){ float tl=dot(T,L),tv=dot(T,V),sl=sqrt(max(0.,1.-tl*tl)),sv=sqrt(max(0.,1.-tv*tv)), sh=(vQ.z-.5)*.11, m=tl+tv;
      float r1=exp(-pow((m-.08+sh)/.15,2.)),r2=exp(-pow((m+.16+sh)/.30,2.)),back=pow(max(0.,-dot(V,L)),4.);
      return amount*(a*(.50*sl+.22)+(vec3(1.,.88,.86)*r1*.11+a*r2*1.25)*sv*g+a*3.6*back*sl); }
    void main(){ vec3 T=normalize(vTn),V=normalize(cameraPosition-vW); T=normalize(T+.12*vU.y*vSd); float u=vU.x; vec3 a=mix(uA,uTip,smoothstep(.30,1.,u))*(.80+.40*vQ.y); float wd=fwidth(vU.y), fine=smoothstep(.34,.10,wd); a*=1.-.30*vU.y*vU.y; { float q=vU.y*2.6+vQ.z*9.+.35*sin(u*9.+vQ.y*20.); float ln=.5+.5*cos(q*6.2832); a*=mix(1.,.62+.62*ln,fine); T=normalize(T+vSd*.10*sin(q*6.2832)*fine); }
      float open=vL1.y, d6=dot(uP[6]-vW,uP[6]-vW); vec3 c=strand(T,V,normalize(uP[0]-vW),vL0.x*uC[0],a,1.)+strand(T,V,normalize(uP[1]-vW),vL0.y*uC[1]+vL0.z*uC[2],a,1.)+strand(T,V,normalize(uP[4]-vW),vL1.x*uC[4],a,1.)+strand(T,V,normalize(uP[6]-vW),(vL1.z*uMv.z+uMv.x/(d6+uMv.x)*uMv.y*(.15+.6*open))*uC[6],a,1.);
      c+=strand(T,V,normalize(uP[5]-vW),open*uC[5]+vL0.w*uC[3]+vL1.w*uC[7],a,2.6);
      gl_FragColor=vec4(c,vA); }`,
  { ...L, tP: { value: data(h.pos, K, N, THREE.FloatType) }, tL0: { value: data(h.l0, K, N, THREE.UnsignedByteType) }, tL1: { value: data(h.l1, K, N, THREE.UnsignedByteType) }, tQ: { value: data(h.par, N, 1, THREE.UnsignedByteType) },
    uS0: { value: new THREE.Vector4(s[0], s[1], s[2], s[3]) }, uS1: { value: new THREE.Vector4(s[4], s[5], s[6], s[7]) }, uW: { value: width }, uSp: { value: spread }, uPix: { value: 0.002 }, uFar: { value: 0 }, uAir: { value: air }, uBr: breath || { value: new THREE.Vector4(0, 0, 0, 0) }, uMid: { value: new THREE.Vector3(...middle) }, uA: { value: new THREE.Color(...color) }, uTip: { value: new THREE.Color(...tip) } }, { side: THREE.DoubleSide });
  m.alphaToCoverage = true; const mesh = new THREE.Mesh(g, m), all = g.instanceCount; mesh.frustumCulled = false;
  let level = -1; mesh.userData.strands = N; mesh.userData.far = (k) => { if (k === level) return; level = k; m.uniforms.uFar.value = +(k > 1); g.instanceCount = k > 1 ? N : all; if (k) g.setDrawRange(0, 3 * R); else g.setDrawRange(3 * R, 6 * R); };      // 0 close by, 1 across the room: the same strands with half the bends, 2 from the garden: a few broad ones do
  return mesh;
}
