/* The Wrong Formula · chalk.

   One material for everything that is drawn on this page. Chalk is a dust that only stays on the high
   points of the slate, so a stroke is never a line: it is a pressure, asked at every point whether the
   grain of the board stands higher than that. Two forms of it:

     line    a stroke with a body: a tube along its centre line, matt, pitted, open where the hand was light
     solid   a body in the dark of the slate that is shaded the way a teacher shades a globe:
             an outline where the form turns away, hatching that follows the form, denser towards the lamp */

import { THREE, PI, clamp, mix } from '../lab/kit.js';

export const INK = [0.888, 0.863, 0.791], RED = [0.60, 0.030, 0.022], GREEN = [0.115, 0.690, 0.330], BLUE = [0.24, 0.36, 0.66], SLATE = [0.0125, 0.0172, 0.0188];

/* r: the tooth of the slate   g: streaks along x, the way a stick of chalk leaves them   b: soft blotches.
   Every channel is spread evenly over 0 … 1, so that "pressure p" covers a share p of the surface. Repeats without a seam. */
const GRAIN = `
  vec2 q,i,f; float n,s=0.,t=0.,o=0.;
  #define H(D,P,K) h21(floor(mod(i+D+.5,P))+K)
  #define VAL(P,K) i=floor(q); f=fract(q); f=f*f*(3.-2.*f); n=mix(mix(H(vec2(0.),P,K),H(vec2(1.,0.),P,K),f.x),mix(H(vec2(0.,1.),P,K),H(vec2(1.),P,K),f.x),f.y);
  q=vec2(vUv.x+vUv.y,vUv.y-vUv.x)*72.;  VAL(vec2(72.),3.1) s+=n*.16;
  q=vUv*160.;                            VAL(vec2(160.),9.7) s+=n*.30;
  q=vec2(vUv.x+vUv.y,vUv.y-vUv.x)*230.; VAL(vec2(230.),21.3) s+=n*.34;
  q=vUv*512.;                            VAL(vec2(512.),5.5) s+=n*.20;
  q=vUv*vec2(10.,150.);  VAL(vec2(10.,150.),13.7) t+=n*.42;
  q=vUv*vec2(34.,330.);  VAL(vec2(34.,330.),31.9) t+=n*.36;
  q=vUv*vec2(150.,420.); VAL(vec2(150.,420.),17.2) t+=n*.22;
  q=vUv*5.;   VAL(vec2(5.),41.3)  o+=n*.44;
  q=vUv*13.;  VAL(vec2(13.),7.7)  o+=n*.32;
  q=vUv*41.;  VAL(vec2(41.),2.9)  o+=n*.24;
  c=vec3(smoothstep(.22,.78,s),smoothstep(.20,.80,t),smoothstep(.20,.80,o));`;

/* asked by both forms */
const PARS = /* glsl */`
  uniform sampler2D tGrain,tErase; uniform vec4 uBox; varying vec3 vW;
  float wiped(float tooth){ if(uBox.z<=0.) return 0.; vec2 e=(vW.xy-uBox.xy)*uBox.zw; if(e.x<0.||e.x>1.||e.y<0.||e.y>1.) return 0.; return smoothstep(.34,.66,texture2D(tErase,e).r+(tooth-.5)*.5); }
  float far_(vec2 uv){ vec2 a=dFdx(uv)*1024.,b=dFdy(uv)*1024.; return smoothstep(.4,3.2,.5*log2(max(max(dot(a,a),dot(b,b)),1e-8))); }        // so small that the grain cannot be seen any more: then a share of it is simply a grey
  float bite(float grain,float p,float soft,float away){ return mix(smoothstep(grain-soft,grain+soft,p),clamp(p,0.,1.),away); }
  vec3 rough(vec3 P,vec3 N,float h){ vec3 a=dFdx(P),b=dFdy(P),u=cross(b,N),v=cross(N,a); float d=dot(a,u); vec3 g=sign(d)*(dFdx(h)*u+dFdy(h)*v); return normalize(abs(d)*N-g); }
`;

const SEEDED = (n) => { let s = n * 7919 + 17; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/* the points of a stroke, evenly spaced on a smooth curve; a point given twice is a corner */
export function curve(pts, step) {
  const P = pts.map((q) => (q.isVector3 ? q : new THREE.Vector3(q[0], q[1], q[2] || 0))), runs = [[P[0]]], out = [];
  for (let i = 1; i < P.length; i++) { if (P[i].distanceToSquared(P[i - 1]) < 1e-10) runs.push([P[i]]); else runs[runs.length - 1].push(P[i]); }
  for (const r of runs) {
    if (r.length < 2) continue;
    if (r.length === 2) { const n = Math.max(1, Math.round(r[0].distanceTo(r[1]) / step)); for (let i = out.length ? 1 : 0; i <= n; i++) out.push(r[0].clone().lerp(r[1], i / n)); continue; }
    const c = new THREE.CatmullRomCurve3(r, false, 'centripetal'); c.arcLengthDivisions = r.length * 14; const n = Math.max(2, Math.round(c.getLength() / step)); c.getSpacedPoints(n).forEach((q, i) => { if (i || !out.length) out.push(q); });
  }
  return out;
}

/* Strokes → one geometry.
     p     points, [x, y, z] (z towards us)          w    width of the stroke        pr   pressure 0 … 1
     id    which sign it belongs to                  at   [from, to]: when it is written, as a share of the whole
     free  true: a line in space, with a frame of its own; otherwise it lies on the board
     wob   tremble of the hand, in units             fade [start, end]: how the pressure begins and ends, 1 = full */
export function strokes(list, { sides = 7 } = {}) {
  const C = [], T = [], N = [], S = [], A = [], I = [], Q = [], up = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), b = new THREE.Vector3();
  const lens = []; let total = 0;
  const made = list.map((s, k) => {
    const w = s.w ?? 0.1, pts = s.raw ? s.p : curve(s.p, s.step ?? Math.max(0.035, w * 0.55)), R = SEEDED((s.seed ?? k) + 3), ph = [R() * 6.28, R() * 6.28, R() * 6.28, R() * 6.28], wob = s.wob ?? w * 0.10; let len = 0; const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(len += pts[i].distanceTo(pts[i - 1]));
    if (wob) pts.forEach((q, i) => { const l = at[i]; q.x += wob * (Math.sin(l * 2.3 + ph[0]) + 0.6 * Math.sin(l * 6.1 + ph[1])); q.y += wob * (Math.sin(l * 2.7 + ph[2]) + 0.6 * Math.sin(l * 5.3 + ph[3])); });
    lens.push(len); total += len; return { s, pts, at, len, w, seed: R() };
  });
  let before = 0;
  for (const { s, pts, at, len, w, seed } of made) {
    const [a0, a1] = s.at || [before / total, (before + len) / total], n = pts.length, t = pts.map((_, i) => { const q = new THREE.Vector3().subVectors(pts[s.loop && i === n - 1 ? 1 : Math.min(n - 1, i + 1)], pts[s.loop && i === 0 ? n - 2 : Math.max(0, i - 1)]); return q.lengthSq() > 1e-12 ? q.normalize() : q.set(1, 0, 0); }); before += len;
    let nn = null; if (s.free) { nn = []; const f = Math.abs(t[0].z) < 0.9 ? up.clone() : new THREE.Vector3(0, 1, 0); for (let i = 0; i < n; i++) { f.addScaledVector(t[i], -f.dot(t[i])).normalize(); nn.push(f.clone()); } }
    const f0 = s.fade?.[0] ?? 0.9, f1 = s.fade?.[1] ?? 0.75, pr = s.pr ?? 0.85, base = C.length / 3;
    const ring = (i, off, r, cap) => { const c = pts[i], tt = t[i], l = at[i] + off, k = len ? clamp(l / len) : 0; v.copy(c).addScaledVector(tt, off); b.copy(nn ? nn[i] : up); const p = pr * mix(1, mix(f0, 1, clamp(l / (w * 2.2) + 0.2)), 1) * mix(f1, 1, clamp((len - l) / (w * 2.6) + 0.1)), width = w * 0.5 * r * (s.taper ? s.taper(k) : 1);
      for (let j = 0; j < sides; j++) { const a = j / sides * PI * 2; C.push(v.x, v.y, v.z); T.push(tt.x / Math.max(total, 1e-6), tt.y / Math.max(total, 1e-6), tt.z / Math.max(total, 1e-6)); N.push(b.x, b.y, b.z); S.push(mix(a0, a1, k), l, width, p); A.push(Math.cos(a), Math.sin(a), cap, (s.id ?? 0) + seed * 0.98); if (s.mid) Q.push(...s.mid); } };
    if (!s.loop) { ring(0, -w * 0.46, 0.02, 1); ring(0, -w * 0.34, 0.62, 0.75); ring(0, -w * 0.14, 0.92, 0.35); }
    for (let i = 0; i < n; i++) ring(i, 0, 1, 0);
    if (!s.loop) { ring(n - 1, w * 0.14, 0.92, -0.35); ring(n - 1, w * 0.34, 0.62, -0.75); ring(n - 1, w * 0.46, 0.02, -1); }
    const rows = (C.length / 3 - base) / sides;
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < sides; j++) { const p = base + i * sides + j, q = base + i * sides + (j + 1) % sides; I.push(p, q, p + sides, q, q + sides, p + sides); }
  }
  const g = new THREE.BufferGeometry(), put = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); put('position', C, 3); put('normal', N, 3); put('aT', T, 3); put('aS', S, 4); put('aA', A, 4); if (Q.length) put('aC', Q, 4); g.setIndex(I); g.userData.length = total; return g;
}

const LINE_VP = /* glsl */`
  attribute vec3 aT; attribute vec4 aS,aA; varying vec4 vS,vA; varying vec3 vO,vW; uniform float uFlat,uFat;
  #ifdef SIGNS
    uniform float uSet; uniform mat4 uFrom[SIGNS],uTo[SIGNS]; uniform vec4 uGo[SIGNS];          // uSet: 1 if these are the signs on the tray. x how far it has gone, y how long the thread gets on the way, z how far it swings towards us, w relief
  #endif
  #ifdef SHARDS
    attribute vec4 aC; uniform vec4 uFall;                                    // the middle of the piece it belongs to, and when it lets go; time, gravity, spread, how far the pane is turned (down is still down)
  #endif
`;
/* where the tube is, from the centre line; gives transformed and objectNormal */
const LINE_V = /* glsl */`
  vec3 C_=position,T_=aT,F_=normal; float w_=aS.z*uFat,flat_=uFlat;
  #ifdef SIGNS
    if(uSet>.5){ int id_=int(aA.w); vec4 go=uGo[id_]; mat4 M0=uFrom[id_],M1=uTo[id_]; float raw=clamp(go.x*(1.+go.y)-aS.x*go.y,0.,1.),k_=raw*raw*raw*(raw*(raw*6.-15.)+10.),dk=-go.y*30.*raw*raw*(raw-1.)*(raw-1.);
    vec3 P0=(M0*vec4(position,1.)).xyz,P1=(M1*vec4(position,1.)).xyz,way=P1-P0; float up_=4.*k_*(1.-k_)*go.z;
    C_=mix(P0,P1,k_)+vec3(0.,0.,up_); float rate=length(aT);
    T_=mix(mat3(M0)*aT,mat3(M1)*aT,k_)+dk*rate*(way+vec3(0.,0.,4.*(1.-2.*k_)*go.z));
    F_=mix(normalize(mat3(M0)*normal),normalize(mat3(M1)*normal),k_); w_*=mix(length(M0[0].xyz),length(M1[0].xyz),k_); flat_=mix(.92,go.w,smoothstep(.75,1.,k_)); }
  #endif
  #ifdef SHARDS
    float ft=max(0.,uFall.x-aC.w); vec3 rd=fract(sin(aC.xyz*vec3(91.3,47.7,1.)+aC.yxz*vec3(13.1,71.9,3.)+vec3(.3,1.7,2.9))*43758.5453)-.5; vec3 ax=normalize(rd+vec3(.01)); float an=ft*(2.+5.*abs(rd.x)),cs=cos(an),sn=sin(an); mat3 RO=mat3(cs)+(1.-cs)*outerProduct(ax,ax)+sn*mat3(0.,ax.z,-ax.y,-ax.z,0.,ax.x,ax.y,-ax.x,0.);
    C_=aC.xyz+RO*(C_-aC.xyz)+vec3(rd.y*uFall.z*ft,abs(rd.z)*.12*ft,rd.z*uFall.z*ft)-.5*uFall.y*ft*ft*vec3(sin(uFall.w),cos(uFall.w),0.); T_=RO*T_; F_=RO*F_;
  #endif
  T_=normalize(T_); F_=normalize(F_-T_*dot(F_,T_)+vec3(1e-5)); vec3 B_=cross(F_,T_),N_=cross(T_,B_); float q_=sqrt(max(0.,1.-aA.z*aA.z));
  vec3 off_=(B_*aA.x+N_*aA.y*flat_)*w_;
`;

const LINE_FP = /* glsl */`
  varying vec4 vS,vA; varying vec3 vO; uniform vec3 uInk; uniform float uWrite,uPress,uTooth,uOwn,uMin,uSelf; uniform vec3 uGrain; uniform vec4 uWipe,uRun;
` + PARS;
/* how much chalk is left standing here */
const LINE_F = /* glsl */`
  float seed_=fract(vA.w)*17.; vec2 bo=(uOwn>.5?vec2(vS.y+seed_*3.1,vA.x*vS.z*1.3+vA.y*vS.z*.7+seed_):vO.xy+vec2(vO.z*.7,0.))*uTooth; vec3 g1=texture2D(tGrain,bo).rgb,g3=texture2D(tGrain,vec2(vS.y*.055+seed_*.7,seed_*.13)).rgb,g4=texture2D(tGrain,bo.yx*3.3+.17).rgb,g2=texture2D(tGrain,vec2(vS.y*.13+seed_*.31+g1.b*.02,vA.x*vS.z*.95+seed_+(g1.b-.5)*.035)).rgb;
  float away=far_(bo),edge=1.-smoothstep(.42,1.04,abs(vA.x)+(mix(g1.r,g2.g,min(1.,uGrain.y*2.5))-.5)*.50+(g3.b-.5)*.22);
  float p_=vS.w*uPress*(.66+.68*g3.b)*(.30+.70*edge)*mix(.55,1.,edge),n_=mix(mix(g1.r,g4.r,.42),g2.g,uGrain.y);
  p_*=smoothstep(0.,.02,uWrite*1.03-vS.x+(g1.r-.5)*.012); if(uRun.x>0.) p_*=1.-uRun.x*smoothstep(-.2,.9,sin(vS.y*uRun.z-uRun.y+seed_*9.*uRun.w));
  p_*=1.-smoothstep(-uWipe.y,uWipe.y,uWipe.x-vO.x+(g1.b-.5)*uWipe.y)*uWipe.z;
  p_*=1.-wiped(g1.r); float cov=bite(n_,p_*1.16,max(.085,uGrain.z*fwidth(n_)),away); if(cov<uMin) discard;
`;

export function chalk(S) {
  /* where the eraser has been, seen from the front: r = wiped, g = the smear it left. box: left, bottom, 1/width, 1/height (0 = nothing is wiped) */
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true; const ERASE = { map: { value: blank }, box: { value: new THREE.Vector4(0, 0, 0, 0) } }, off = { value: new THREE.Vector4(0, 0, 0, 0) };
  const HARD = { value: 0.04 };                                  // without several samples per pixel a speck of chalk is there or not
  const grain = S.bake(1024, 1024, GRAIN, { colorSpace: THREE.NoColorSpace, wrap: THREE.RepeatWrapping }), tGrain = { value: grain };

  /* ------------------------------------------------------------------ lines */
  /* plain lines and the signs of the tray are one program: every program less is a moment less of waiting at the first visit */
  const SET = 10, idle = { uFrom: { value: Array.from({ length: SET }, () => new THREE.Matrix4()) }, uTo: { value: Array.from({ length: SET }, () => new THREE.Matrix4()) }, uGo: { value: Array.from({ length: SET }, () => new THREE.Vector4(1, 0, 0, 1)) } };
  /* grain: how deep it is, how much of it are streaks, how softly it ends. The first is right for everything that is looked at from a few steps away, NEAR for a line right in front of us */
  const NEAR = [0.005, 0.12, 0.75];
  function lineMaterial({ ink = INK, flat = 0.42, signs = 0, shards = false, tooth = 0.27, press = 1, own = !!signs, cut = true, self = 0, grain = [0.022, 0.40, 0] } = {}) {
    const U = { tGrain, uInk: { value: new THREE.Color(...ink) }, uFlat: { value: flat }, uFat: { value: 1 }, uWrite: { value: 1 }, uPress: { value: press }, uTooth: { value: tooth }, uWipe: { value: new THREE.Vector4(-999, 0.2, 1, 0) }, uOwn: { value: own ? 1 : 0 }, uRun: { value: new THREE.Vector4(0, 0, 4, 0) }, uMin: HARD, uSelf: { value: self }, uGrain: { value: new THREE.Vector3(...grain) }, tErase: ERASE.map, uBox: cut ? ERASE.box : off };
    if (shards) U.uFall = { value: new THREE.Vector4(0, 9, 1, 0) };
    else { Object.assign(U, idle); U.uSet = { value: signs ? 1 : 0 }; }
    if (signs) { const ms = () => Array.from({ length: SET }, () => new THREE.Matrix4()); U.uFrom = { value: ms() }; U.uTo = { value: ms() }; U.uGo = { value: Array.from({ length: SET }, () => new THREE.Vector4(1, 0.6, 0, flat)) }; }
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff }), key = 'chalk-line-' + shards, defs = shards ? { SHARDS: 1 } : { SIGNS: SET }; if (flat <= 0.2) { m.transparent = true; m.depthWrite = false; U.uMin = { value: 0.01 }; } else m.alphaToCoverage = true; m.defines = { ...(m.defines || {}), ...defs };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + LINE_VP).replace('#include <beginnormal_vertex>', LINE_V + 'vec3 objectNormal=normalize((B_*aA.x*flat_+N_*aA.y)*q_-T_*aA.z);').replace('#include <begin_vertex>', 'vec3 transformed=C_+off_; vS=aS; vA=aA; vO=transformed; vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + LINE_FP).replace('#include <map_fragment>', LINE_F + 'diffuseColor.rgb=uInk*(.80+.24*g1.b)*mix(.80,1.04,smoothstep(.0,.8,cov));')
        .replace('#include <normal_fragment_maps>', 'normal=rough(-vViewPosition,normal,(g1.r*.40+g4.r*.22+g2.g*.45)*uGrain.x*(1.-away));')
        .replace('#include <opaque_fragment>', 'gl_FragColor=vec4(outgoingLight+diffuseColor.rgb*uSelf,cov);');
    };
    m.customProgramCacheKey = () => key; m.userData.U = U;
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.defines = { ...(d.defines || {}), ...defs };
    d.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + LINE_VP).replace('#include <begin_vertex>', LINE_V + 'vec3 transformed=C_+off_; vS=aS; vA=aA; vO=transformed; vW=transformed;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vS; varying vec3 vO; uniform float uWrite; uniform vec4 uWipe;').replace('#include <map_fragment>', 'if(vS.x>uWrite*1.03||(uWipe.z>.5&&vO.x<uWipe.x)) discard;');
    };
    d.customProgramCacheKey = () => key + '-depth'; m.userData.depth = d; m.userData.key = key;
    return m;
  }
  function line(list, o = {}) {
    const m = o.material || lineMaterial(o), mesh = new THREE.Mesh(list.isBufferGeometry ? list : strokes(list, o), m); mesh.castShadow = o.cast ?? true; mesh.receiveShadow = true; mesh.customDepthMaterial = m.userData.depth; mesh.U = m.userData.U;
    if (o.signs) mesh.frustumCulled = false; if (o.parent) o.parent.add(mesh); return mesh;
  }

  /* strokes that change their shape in every frame (the stickman). defs: [{ n: points, w, pr, loop }, …]; set(k, points, facing) */
  function live(defs, o = {}) {
    const sides = o.sides || 8, list = defs.map((d, k) => ({ ...d, raw: true, wob: 0, seed: k * 5 + 2, p: Array.from({ length: d.n }, (_, i) => new THREE.Vector3(i * 0.1, k * 0.2, 0)) })), geo = strokes(list, { sides }), mesh = line(geo, { flat: 0.85, own: true, tooth: 0.34, ...o }); mesh.frustumCulled = false;
    const at = ['position', 'normal', 'aT', 'aS'].map((n) => { const a = geo.attributes[n]; a.setUsage(THREE.DynamicDrawUsage); return a; }), [C, N, T, L] = at, first = []; { let v = 0; for (const d of defs) { first.push(v); v += (d.n + (d.loop ? 0 : 6)) * sides; } }
    const thick = Float32Array.from({ length: L.count }, (_, i) => L.array[i * 4 + 2]), t = new THREE.Vector3(), q = new THREE.Vector3(), OFF = [-0.46, -0.34, -0.14, 0.14, 0.34, 0.46];
    function set(k, P, F, wide = 1) {
      const d = defs[k], n = d.n, w = d.w * wide; let v = first[k], len = 0;
      const ring = (i, off) => { const a = P[d.loop && i === 0 ? n - 2 : Math.max(0, i - 1)], b = P[d.loop && i === n - 1 ? 1 : Math.min(n - 1, i + 1)]; t.subVectors(b, a); if (t.lengthSq() < 1e-12) t.set(1, 0, 0); t.normalize(); q.copy(P[i]).addScaledVector(t, off * w); const f = F.isVector3 ? F : F[i];
        for (let j = 0; j < sides; j++, v++) { C.array[v * 3] = q.x; C.array[v * 3 + 1] = q.y; C.array[v * 3 + 2] = q.z; T.array[v * 3] = t.x; T.array[v * 3 + 1] = t.y; T.array[v * 3 + 2] = t.z; N.array[v * 3] = f.x; N.array[v * 3 + 1] = f.y; N.array[v * 3 + 2] = f.z; L.array[v * 4 + 1] = len; L.array[v * 4 + 2] = thick[v] * wide; } };
      if (!d.loop) for (let i = 0; i < 3; i++) ring(0, OFF[i]); for (let i = 0; i < n; i++) { if (i) len += P[i].distanceTo(P[i - 1]); ring(i, 0); } if (!d.loop) for (let i = 3; i < 6; i++) ring(n - 1, OFF[i]);
    }
    return { mesh, set, done() { for (const a of at) a.needsUpdate = true; } };
  }

  /* grains that fall. fill(i) → { p, v, born, land, size }: position, speed, when it comes loose, when it lies still (seconds) */
  function dust(n, fill, { ink = INK, light = 1.15, gravity = 9.8 } = {}) {
    const P = new Float32Array(n * 3), V = new Float32Array(n * 3), R = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const g = fill(i); P.set(g.p, i * 3); V.set(g.v, i * 3); R.set([g.born, g.land, g.size, Math.random()], i * 4); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('aV', new THREE.BufferAttribute(V, 3)); geo.setAttribute('aR', new THREE.BufferAttribute(R, 4));
    const m = S.glsl(`attribute vec3 aV; attribute vec4 aR; uniform float uT,uPx,uG,uGone,uK; varying float vA,vS;
      void main(){ float t=uT-aR.x,tau=clamp(t,0.,aR.y); vec3 p=position+aV*tau; p.y-=.5*uG*tau*tau; vec4 w=modelMatrix*vec4(p,1.),v=viewMatrix*w; float px=aR.z*uPx/max(.05,-v.z); gl_Position=projectionMatrix*v; gl_PointSize=clamp(px*1.25,1.25,64.); vA=uK*clamp(px*px*.75,0.,1.)*step(0.,t)*(1.-smoothstep(aR.y+uGone*(.5+aR.w),aR.y+uGone*(.5+aR.w)+.5,t)); vS=aR.w; if(vA<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
      `uniform vec3 uInk; varying float vA,vS; void main(){ vec2 q=gl_PointCoord-.5; float a=atan(q.y,q.x),r=length(q*vec2(1.,1.15+.5*fract(vS*13.)))*(1.+.10*sin(a*2.+vS*40.)+.09*sin(a*5.+vS*90.)+.07*sin(a*7.+vS*17.)); float k=smoothstep(.5,.34,r); gl_FragColor=vec4(uInk*(.62+.5*fract(vS*7.))*(1.05-.7*(q.y+.2)),k*vA); }`,
      { uT: { value: -1 }, uPx: S.PX || { value: 1000 }, uG: { value: gravity }, uGone: { value: 1e4 }, uK: { value: 1 }, uInk: { value: new THREE.Color(...ink).multiplyScalar(light) } }, { transparent: true, depthWrite: false });
    const o = new THREE.Points(geo, m); o.frustumCulled = false; o.U = m.uniforms; return o;
  }

  /* ----------------------------------------------------------------- solids
     tone      how white the hatching gets where the lamp stands on it
     dir       the hatching lies in planes across this direction (in the body's own space): that is why it follows the form
     lines     strokes per unit      rim   width of the outline      size   the body's scale, so that the grain is the same everywhere
     look      0 plain · 1 the Earth · 2 the Moon · 3 Jupiter · 4 the Sun    (extra pattern from `map`) */
  const SOLID_FP = /* glsl */`
    varying vec3 vO,vNo,vRound; uniform vec3 uInk,uBody,uDir,uTone; uniform float uSquash; uniform vec4 uHatch; uniform float uSize,uFade;
    #if LOOK>0
      uniform sampler2D tMap; uniform vec4 uHit; uniform float uCrack,uLook;
    #endif
  ` + PARS + /* glsl */`
    vec3 tri(vec3 p,vec3 n){ vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; return texture2D(tGrain,p.yz).rgb*w.x+texture2D(tGrain,p.zx+.37).rgb*w.y+texture2D(tGrain,p.xy+.71).rgb*w.z; }
    vec3 side(vec3 a){ return normalize(cross(a,abs(a.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))); }
    /* one set of strokes: x how much chalk a stroke carries here, given how bright it should be */
    float hatch(vec3 p,vec3 dir,float per,float bright,float thick,float s){
      vec3 e=side(dir),f=cross(dir,e); float al=dot(p,e),be=dot(p,f),h=dot(p,dir)*per+(texture2D(tGrain,vec2(al,be)*.10+s).b-.5)*1.1,i=floor(h),t=abs(fract(h)-.5)*2.;
      vec4 r=vec4(fract(sin((i+s)*vec2(12.9898,78.233))*43758.5453),fract(sin((i+s)*vec2(39.346,11.135))*24634.6345)); float run=texture2D(tGrain,vec2(al*.16+r.x*3.,r.y)).g,wide=thick*(.60+.55*r.z)*(.52+.42*bright);
      return bright*(.62+.62*r.w)*(.55+.75*run)*(1.-smoothstep(wide*.55,wide,t+(run-.5)*.28)); }
  `;
  function solid({ ink = INK, body = SLATE, dir = [0.42, 0.86, 0.28], lines = 9, thick = 0.66, rim = 0.32, tone = 1, low = 0.10, look = 0, map = null, size = 1, dark = 1, fill = 0, side = THREE.FrontSide } = {}) {
    const U = { tGrain, uInk: { value: new THREE.Color(...ink) }, uBody: { value: new THREE.Color(...body).multiplyScalar(dark) }, uDir: { value: new THREE.Vector3(...dir).normalize() }, uTone: { value: new THREE.Vector3(tone, low, fill) }, uHatch: { value: new THREE.Vector4(lines, thick, rim, 0) }, uSize: { value: size }, uFade: { value: 1 }, uSquash: { value: 1 }, tErase: ERASE.map, uBox: ERASE.box };
    const both = look === 1 || look === 2; if (look) Object.assign(U, { uLook: { value: look }, tMap: { value: map || grain }, uHit: { value: new THREE.Vector4(1, 0, 0, 0) }, uCrack: { value: 0 } });
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side }); m.defines = { LOOK: both ? 12 : look }; m.alphaToCoverage = false;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vNo,vW,vRound; uniform float uSquash;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vNo=normal; vW=(modelMatrix*vec4(position,1.)).xyz; vRound=mat3(viewMatrix)*(mat3(modelMatrix)*position*vec3(1.,1.,1./uSquash));\n#ifdef USE_INSTANCING\nvO=position*length(instanceMatrix[0].xyz);\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + SOLID_FP)
        .replace('#include <normal_fragment_maps>', `vec3 no=normalize(vNo),P=vO*uSize; vec3 g=tri(P*.27,no),gf=tri(P.zxy*.86+.4,no.zxy); float away=far_(P.xy*.27+P.zz*.19); g.r=mix(g.r,gf.r,.42); if(wiped(g.r)>.5) discard; normal=rough(-vViewPosition,normal,g.r*.013*(1.-away));`)
        .replace('#include <opaque_fragment>', /* glsl */`
          vec3 E=outgoingLight; float lum=dot(E,vec3(.30,.52,.18)),t1=clamp(lum*uTone.x*.92,0.,1.),nv=abs(dot(uSquash<.999?normalize(vRound):nonPerturbedNormal,geometryViewDir)); vec3 around=no;
          float bright=mix(uTone.y,1.,smoothstep(.02,.95,t1)),p=hatch(P,uDir,uHatch.x,bright,uHatch.y,3.);
          p=max(p,hatch(P,normalize(uDir.zxy+vec3(.2,-.1,.3)),uHatch.x*1.12,smoothstep(.66,1.15,t1)*.80,uHatch.y,11.)); p=max(p,uTone.z*(.5+.6*t1)*(.6+.7*g.b));
          float line=0.;
          #if LOOK>0
            __LOOK__
          #endif
          float rw=uHatch.z*(.62+.75*texture2D(tGrain,vec2(atan(normal.y,normal.x)*.17,.3)).b); line=max(line,(1.-smoothstep(rw*.62,rw,nv))*step(.001,uHatch.z)*1.02);
          p=max(p*.92,line*(.78+.40*g.b)); float cov=bite(mix(g.r,g.g,.25),p*1.10,.10,away);
          float dusty=.05*g.b*(.4+t1); vec3 body=mix(uBody,uInk,dusty*.5)*(E*1.05+.04);
          vec3 lit=mix(E,vec3(1.,.97,.90)*max(lum,.34),.42);
          gl_FragColor=vec4(mix(body,uInk*(.84+.22*g.b)*lit,cov)*uFade,1.);`.replace('__LOOK__', both ? 'if(uLook<1.5)' + LOOKS[1] + ' else ' + LOOKS[2] : LOOKS[look] || ''));
    };
    m.customProgramCacheKey = () => 'chalk-solid-' + (both ? 12 : look); m.userData.U = U; return m;
  }

  /* chalk itself: sticks, stubs, crumbs */
  function stick({ ink = INK, tooth = 0.9, deep = 0.03 } = {}) {
    const U = { tGrain, uInk: { value: new THREE.Color(...ink) }, uTooth: { value: new THREE.Vector2(tooth, deep) }, tErase: ERASE.map, uBox: off }, m = new THREE.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vNo,vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vNo=normal; vW=position;\n#ifdef USE_INSTANCING\nvO=position*length(instanceMatrix[1].xyz)+instanceMatrix[3].xyz*1.7;\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vNo; uniform vec3 uInk; uniform vec2 uTooth;' + PARS + 'vec3 tri(vec3 p,vec3 n){ vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; return texture2D(tGrain,p.yz).rgb*w.x+texture2D(tGrain,p.zx+.37).rgb*w.y+texture2D(tGrain,p.xy+.71).rgb*w.z; }')
        .replace('#include <normal_fragment_maps>', 'vec3 g=tri(vO*uTooth.x,normalize(vNo)),g5=tri(vO*uTooth.x*.31+.3,normalize(vNo)); float away=far_(vO.xy*uTooth.x+vO.zz*uTooth.x*.6); normal=rough(-vViewPosition,normal,(g.r*.6+g5.r*.8+g5.g*.4)*uTooth.y*(1.-away)); diffuseColor.rgb=uInk*(.74+.20*g.r+.14*g5.b);');
    };
    m.customProgramCacheKey = () => 'chalk-stick'; m.userData.U = U; return m;
  }

  return { grain, tGrain, ERASE, HARD, NEAR, line, lineMaterial, live, dust, solid, stick };
}

/* patterns that belong to one body each. In: P, no (its own space), g, t1, bright. Out: p (hatching), line (drawn lines) */
const LOOKS = {
  1: /* the Earth: continents hatched, their coasts drawn, the sea left dark with a few strokes of wind. globe.webp: grey, the distance to the coast */ `
    { vec3 q=no+(vec3(texture2D(tGrain,no.xy*.35).b,texture2D(tGrain,no.yz*.35+.4).b,texture2D(tGrain,no.zx*.35+.7).b)-.5)*.022; q=normalize(q);
      vec2 uv=vec2(atan(q.x,q.z)/6.2831853+.5,asin(clamp(q.y,-1.,1.))/3.14159265+.5); vec2 dx=dFdx(uv),dy=dFdy(uv); dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5); float d=(textureGrad(tMap,uv,dx,dy).r-.5)*2.;      // > 0 on land
      float land=smoothstep(-.012,.030,d),sea=1.-land; p*=mix(.0,1.02,land); p=max(p,land*.16*(.5+t1));
      float lon=uv.x*6.2831853,lat=(uv.y-.5)*3.14159265,la=lat*15.+.9*sin(lon*2.+2.2*sin(lat*4.))+(texture2D(tGrain,uv*vec2(1.,.4)).b-.5)*2.4,i=floor(la),ls=abs(fract(la)-.5)*2.,where_=texture2D(tGrain,vec2(uv.x+.11,uv.y*.55+.2)).b,run=smoothstep(.56,.84,where_+(texture2D(tGrain,vec2(uv.x,i*.173)).b-.5)*.60);
      p=max(p,sea*run*(1.-smoothstep(.08+.22*run,.22+.30*run,ls))*(.30+.50*t1)*smoothstep(.14,.36,-d));
      p=max(p,(smoothstep(.86,.97,abs(q.y))*.55)*(.35+.65*t1));
      line=max(line,(1.-smoothstep(.016,.056,abs(d)))*(.74+.42*g.b)*(.55+.45*smoothstep(0.,.4,t1)));
      if(uCrack>0.){ vec3 h=normalize(uHit.xyz); float a=acos(clamp(dot(no,h),-1.,1.)); vec3 e=side(h),f=cross(h,e); float th=atan(dot(no,f),dot(no,e)),far=uCrack*uHit.w;
        float best=9.; for(int i=0;i<9;i++){ float k=float(i),c0=(k+.35*sin(k*4.1))*.698; float w=c0+(.20*sin(a*7.+k*2.3)+.10*sin(a*19.+k*5.1))*min(1.,a*3.); float o=abs(atan(sin(th-w),cos(th-w)))*sin(a); float reach=far*(.55+.45*fract(k*.618)); best=min(best,o+max(0.,a-reach)*3.+step(a,.02)); if(i<6){ float w2=w+.42*smoothstep(reach*.35,reach,a)*(fract(k*.37)>.5?1.:-1.); o=abs(atan(sin(th-w2),cos(th-w2)))*sin(a); best=min(best,o+max(0.,a-reach*.9)*3.+max(0.,reach*.35-a)*3.); } }
        float open=mix(.016,.004,smoothstep(0.,max(far,.01),a)),gap=1.-smoothstep(open*.7,open*1.5,best),lip=(1.-smoothstep(open*1.5,open*3.6,best)); line=max(line,lip*.75); p*=1.-gap; line*=1.-gap; p=max(p,(1.-smoothstep(.05,.20+.06*sin(th*9.),a))*uCrack*.85); }
    }`,
  2: /* the Moon: white with chalk, the seas left dark, craters as rings. moon.webp: green = the seas, blue = the rims of the craters */ `
    { vec2 uv=vec2(atan(no.x,no.z)/6.2831853+.5,asin(clamp(no.y,-1.,1.))/3.14159265+.5); vec2 dx=dFdx(uv),dy=dFdy(uv); dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5); vec3 k=textureGrad(tMap,uv,dx,dy).rgb;
      p=max(p,.62*(.35+.75*t1)*(.7+.5*g.b)); p*=mix(1.,.34,smoothstep(.42,.60,k.g)); line=max(line,smoothstep(.45,.75,k.b)*(.70+.4*g.b)); }`,
  3: /* Jupiter: bands, streaks along them, the great spot */ `
    { float la=no.y+.035*sin(atan(no.x,no.z)*3.+no.y*9.)+(texture2D(tGrain,vec2(atan(no.x,no.z)*.16,no.y*.35)).b-.5)*.09,st=texture2D(tGrain,vec2(atan(no.x,no.z)*.13+la*.3,la*1.15)).g,st2=texture2D(tGrain,vec2(atan(no.x,no.z)*.30,la*2.7+.4)).g,band=smoothstep(-.25,.35,sin(la*15.)+.55*sin(la*6.3+1.));
      p=mix(.16,.98,band)*(.42+.75*t1)*(.48+.80*mix(st,st2,.45)); vec3 sp=normalize(vec3(.42,-.36,.83)); vec2 d=vec2(dot(no-sp,normalize(cross(vec3(0.,1.,0.),sp))),no.y-sp.y)*vec2(3.2,6.2); float r=length(d); p*=smoothstep(.55,1.05,r); line=max(line,(1.-smoothstep(.10,.24,abs(r-.86)))*.95); line=max(line,(1.-smoothstep(.06,.16,abs(r-.45)))*.75); }`,
  4: /* the Sun, as in the game: rubbed full of chalk, a few round dark spots, and nothing on it is in the shade */ `
    { float n1=tri(no*.55+.2,no).b,n2=tri(no*1.9+.6,no).b,sp=9.; for(int i=0;i<9;i++){ float k=float(i); vec3 c=normalize(vec3(sin(k*2.4+.6)*sqrt(1.-pow(1.-2.*(k+.5)/9.,2.)),1.-2.*(k+.5)/9.,cos(k*2.4+.6)*sqrt(1.-pow(1.-2.*(k+.5)/9.,2.)))); sp=min(sp,acos(clamp(dot(no,c),-1.,1.))/(.13+.11*fract(k*.618))+(n2-.5)*.55); }
      p=max(.34+.30*n1,(.40+.62*smoothstep(.30,.72,n1*.55+n2*.45))*(.80+.36*g.r)); p*=mix(.10,1.,smoothstep(.72,1.02,sp)); line=max(line,(1.-smoothstep(.10,.24,abs(sp-1.02)))*.70); E=max(E,vec3(.70,.675,.62)); }`,
};
