/* Small things of the evening: the sky over the town, thin curtains, paper lanterns, the plush pile of the rabbit, the phone. */

import { THREE, NOISE, PI, V2 } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* one sky for the whole page, painted by direction: q.x sideways, q.y above the horizon (about radians).
   uDay 1 = a quarter of an hour after sunset, 0 = night. Never black: the night here is violet. */
export const SKY = /* glsl */`
uniform float uDay,uDrift,uHushK; uniform vec4 uHush;      // uDrift: how far the clouds have moved; uHush: a part of the sky (middle, half its size) where no star stands behind the words
float hush(vec2 q){ vec2 h=abs(q-uHush.xy)-uHush.zw; return uHushK*smoothstep(.030,-.004,max(h.x,h.y)); }
vec3 skyAt(float e){ e=max(e,0.);
  vec3 a=mix(vec3(.62,.21,.33),vec3(1.12,.47,.33),uDay), b=mix(vec3(.31,.115,.33),vec3(.80,.27,.40),uDay), c=mix(vec3(.105,.058,.235),vec3(.36,.155,.45),uDay), d=mix(vec3(.040,.026,.112),vec3(.105,.070,.300),uDay);
  vec3 s=mix(a,b,smoothstep(0.,.055,e)); s=mix(s,c,smoothstep(.035,.150,e)); return mix(s,d,smoothstep(.11,.36,e)); }
vec3 heaven(vec2 q){ vec3 s=skyAt(q.y);
  float n=fbm(vec2((q.x+uDrift)*5.5+3.,q.y*46.)), m=fbm(vec2((q.x+uDrift)*2.1+9.,q.y*17.+4.)); float cl=smoothstep(.50,.78,n*.62+m*.44)*smoothstep(.006,.05,q.y)*smoothstep(.34,.10,q.y);
  s=mix(s,skyAt(q.y*.35)*vec3(1.16,1.02,1.02)+vec3(.05,.015,.03)*uDay,cl*mix(.34,.62,uDay));
  vec2 g=q*vec2(95.,95.), id=floor(g), f=fract(g)-.5; float r=h21(id), sz=h21(id+7.3); vec2 o=(vec2(h21(id+1.7),h21(id+3.1))-.5)*.7; float tw=.75+.25*sin(uTime*(.6+r)+r*40.);
  s+=vec3(.95,.90,1.)*step(.905,r)*exp(-dot(f-o,f-o)*mix(260.,70.,pow(sz,6.)))*mix(.95,.22,uDay)*(.30+1.1*pow(sz,7.))*tw*smoothstep(.05+.10*uDay,.22+.16*uDay,q.y)*(1.-cl)*(1.-hush(q));
  { vec2 m=q-vec2(-.185,.372); float r=length(m), R=.0125; float disc=smoothstep(R+.0006,R-.0006,r), cut=smoothstep(R*1.02+.0008,R*1.02-.0008,length(m-vec2(.0062,.0036))); float lit=disc*(1.-cut); s=mix(s,vec3(1.75,1.52,1.30),lit*(1.-uDay)); s+=vec3(.62,.44,.60)*exp(-r*42.)*.20*(1.-uDay)+vec3(.30,.22,.34)*disc*cut*.10*(1.-uDay); }
  return s; }`;

export function sky(S, L) {
  const m = S.glsl('varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }', NOISE + `uniform float uTime; ${SKY}
    varying vec3 vP;
    void main(){ vec2 q=(vP.xy-vec2(0.,13.2))/550.; vec3 c;
      if(q.y>-.0005) c=heaven(q); else c=skyAt(0.);
      // hills on the other side of the bay, a line of lights along the shore, the water
      float hill=.0085+.012*fbm(vec2(q.x*7.+2.,1.))+.006*fbm(vec2(q.x*26.,5.)), hf=fwidth(q.y); vec3 far=mix(vec3(.105,.058,.20),vec3(.42,.17,.33),uDay);
      c=mix(c,far,smoothstep(hf,-hf,q.y-hill)*.86);
      if(q.y<.001){ float d=clamp(-q.y/.060,0.,1.); vec3 wa=mix(skyAt(.012+d*.17)*.86,skyAt(.22)*.62,smoothstep(.25,1.,d)); float rp=vn(vec2(q.x*70.,q.y*2600.))*.6+vn(vec2(q.x*160.+uTime*.12,q.y*5200.))*.4; wa*=.80+.40*rp; wa+=skyAt(.0)*smoothstep(.72,.92,rp)*.30*(1.-d)*exp(-pow((q.x-.035)/.10,2.)); c=mix(c,wa,smoothstep(0.,-.0012,q.y)); }
      { float x=q.x*250.+1.6*sin(q.x*61.)+.9*sin(q.x*173.), i=floor(x), f=fract(x)-.5; float on=step(.40,h21(vec2(i,4.)))*smoothstep(.30,.62,vn(vec2(q.x*24.,3.))); vec3 lc=mix(vec3(1.5,.75,.32),vec3(1.4,1.,.85),step(.75,h21(vec2(i,9.)))); float dy=q.y-.0012; f+=.35*(h21(vec2(i,6.))-.5); float br=.35+.9*pow(h21(vec2(i,12.)),3.); c+=lc*on*br*exp(-f*f*26.-dy*dy*1.5e6)*mix(1.7,1.1,uDay); c+=lc*on*br*exp(-f*f*12.)*smoothstep(-.022,-.002,q.y)*step(q.y,-.001)*.15*(.5+.8*vn(vec2(i,q.y*2400.)))*mix(1.3,.6,uDay); }
      gl_FragColor=vec4(c,1.); }`, L, { depthWrite: false, depthTest: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3000, 1400), m); mesh.position.set(0, 150, -521); mesh.renderOrder = -10; mesh.frustumCulled = false; return mesh;
}

/* a thin curtain on a rod: x0…x1 along the wall at depth z, from y1 down to y0. wind 0…1 comes from the page */
export function curtain(S, L, { x0, x1, y0, y1, z, folds = 9, back = 1, tint = [0.90, 0.78, 0.84], seed = 0, dense = 0.20 }) {
  const nx = folds * 10, ny = 30, g = new THREE.PlaneGeometry(1, 1, nx, ny);
  const m = S.glsl(`uniform float uTime,uWind,uOpen; varying vec3 vW; varying vec2 vT; varying float vF;
    void main(){ float u=uv.x, v=1.-uv.y; float gather=mix(1.,.34,uOpen); float a=u*${(folds * 2 * PI).toFixed(3)}+${seed.toFixed(2)}+.7*sin(u*9.+${seed.toFixed(2)});
      float x=mix(${x0.toFixed(3)},${x1.toFixed(3)},u*gather), y=mix(${y1.toFixed(3)},${y0.toFixed(3)},v);
      float w=uWind, t=uTime*.55+${seed.toFixed(2)}; float s1=sin(t+v*2.2+u*1.7),s2=sin(t*1.7+v*3.6-u*2.9);
      float amp=(.13+.26*v)*mix(1.,1.5,uOpen); float zz=${z.toFixed(3)}+(sin(a+.6*s2*w*v)+.28*sin(a*1.63+1.3+v*1.4))*amp;
      zz+=${back.toFixed(1)}*w*(.55+.45*s1)*sin(3.1416*min(v*.62,.5))*v*1.5; x+=w*(.45*s1+.20*s2)*v*v+.05*cos(a)*v;
      y+=w*.10*v*v*(1.+s1); vF=sin(a); vT=vec2(u,v); vec4 q=modelMatrix*vec4(x,y,zz,1.); vW=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }`,
  NOISE + `uniform vec3 uC[8]; uniform vec3 uP[8]; uniform vec3 uT; uniform float uD,uBack; varying vec3 vW; varying vec2 vT; varying float vF;
    void main(){ vec3 N=normalize(cross(dFdx(vW),dFdy(vW))), V=normalize(cameraPosition-vW); float nv=abs(dot(N,V)); float a=1.-pow(1.-uD,1./max(nv,.20)); float weave=1.;
      vec3 sky=uC[1]*.55+uC[2]*.50; float fold=.5+.5*vF; vec3 d=uP[0]-vW; float ll=dot(d,d); vec3 lamp=uC[0]*9./(ll+26.)*(.4+.6*abs(dot(N,normalize(d))));
      vec3 lan=uC[7]*.11+uC[3]*.12+uC[5]*.5; vec3 c=uT*(sky*mix(.42,.88,fold)*uBack+lamp+lan)*weave; float hem=smoothstep(.965,.972,vT.y); a=mix(a,min(1.,a*1.5),hem); c*=1.-.14*hem;
      gl_FragColor=vec4(c,clamp(a,0.,.97)*smoothstep(0.,.012,vT.y+.012)); }`,
  { ...L, uWind: { value: 0.35 }, uOpen: { value: 0 }, uT: { value: new THREE.Color(...tint) }, uD: { value: dense }, uBack: { value: 1 } }, { side: THREE.DoubleSide, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; return mesh;
}

/* a paper lantern, the shape of a thought: one big, two small ones trailing under it */
export function lantern(S, tint = [1, 0.62, 0.42], small = false) {
  const g = new THREE.Group(), u = { uTint: { value: new THREE.Color(...tint) }, uGlow: { value: 1 }, uSeed: { value: tint[1] * 17 } };
  const mat = S.glsl('varying vec3 vN,vV,vO; void main(){ vO=position; vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', NOISE +
    `uniform vec3 uTint; uniform float uGlow,uSeed; varying vec3 vN,vV,vO;
     void main(){ float nv=max(0.,dot(normalize(vN),normalize(vV))), lat=asin(clamp(vO.y/.93,-1.,1.))/3.14159+.5, an=atan(vO.x,vO.z);
       float r=lat*17.+.03*sin(an*5.+uSeed), rib=smoothstep(.16,.02,abs(fract(r)-.5)), sag=.5-.5*cos(fract(r)*6.2832);
       float fib=fbm(vec2(an*5.+uSeed,vO.y*7.))*.6+vn(vec2(an*40.,vO.y*120.))*.4, seam=smoothstep(.985,1.,cos(an*8.));
       float core=exp(-dot(vO-vec3(0.,-.18,0.),vec3(0.,1.,0.))*dot(vO-vec3(0.,-.18,0.),vec3(0.,1.,0.))*1.5);
       float b=(.62+.30*core)*mix(.60,1.,pow(nv,.55))*(1.-.16*rib)*(.95+.05*sag)*(.93+.12*fib)*(1.-.10*seam);
       vec3 c=mix(uTint*uTint*vec3(1.,.80,.74),mix(uTint,vec3(1.,.90,.78),.40),smoothstep(.35,1.05,b))*b*1.02; c*=smoothstep(1.,.93,abs(vO.y)/.93*1.0)*.4+.6;
       gl_FragColor=vec4(c*uGlow,1.); }`, u);
  const ball = new THREE.SphereGeometry(1, small ? 28 : 56, small ? 18 : 36); ball.scale(1, 0.93, 1); const bead = new THREE.SphereGeometry(1, 24, 16); bead.scale(1, 0.93, 1);
  const wood = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.06, 0.05) }), ring = new THREE.TorusGeometry(0.30, 0.018, 8, 40);
  const one = (r, x, y, z) => { const o = new THREE.Group(); o.add(new THREE.Mesh(r < 1 ? bead : ball, mat)); for (const s of [-1, 1]) { const q = new THREE.Mesh(ring, wood); q.rotation.x = PI / 2; q.position.y = s * 0.89; o.add(q); } o.scale.setScalar(r); o.position.set(x, y, z); g.add(o); return o; };
  const big = one(1, 0, 0, 0), mid = one(0.17, 0.62, -1.18, 0.15), tiny = one(0.085, 0.92, -1.52, 0.2);
  g.userData = { u, big, mid, tiny, far(on) { big.children[0].geometry = on ? bead : ball; } }; return g;
}

/* a short soft pile: one tiny blade per point of the mesh, a few times over */
export function pile(S, L, part, look, { per = 3, len = 0.105, wide = 0.032, seed = 5 } = {}) {
  const src = part.geo, p = src.attributes.position.array, n = src.attributes.normal.array, a0 = src.attributes.aL0.array, a1 = src.attributes.aL1.array, ix = src.index.array, T = ix.length / 3, N = T * per, uv = src.attributes.uv;
  const pos = new Float32Array(N * 9), nor = new Float32Array(N * 9), l0 = new Uint8Array(N * 12), l1 = new Uint8Array(N * 12), tt = new Float32Array(N * 6); let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0, o = 0; i < N; i++) {
    const t = (i % T) * 3, A = ix[t], B = ix[t + 1], C = ix[t + 2]; let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, q = [], m = [];
    for (let k = 0; k < 3; k++) { q[k] = p[A * 3 + k] * w + p[B * 3 + k] * u + p[C * 3 + k] * v; m[k] = n[A * 3 + k] * w + n[B * 3 + k] * u + n[C * 3 + k] * v; }
    const d = [m[0] + (r() - 0.5) * 0.9, m[1] + (r() - 0.5) * 0.9 - 0.25, m[2] + (r() - 0.5) * 0.9], dl = Math.hypot(...d), an = r() * 6.28, sx = Math.cos(an), sy = Math.sin(an) * 0.6, sz = Math.sin(an), L_ = len * (0.55 + 0.7 * r());
    for (let k = 0; k < 3; k++, o++) { const e = k === 2 ? 0 : (k ? 1 : -1) * wide * 0.5, h = k === 2 ? L_ / dl : -0.01; pos[o * 3] = q[0] + sx * e + d[0] * h; pos[o * 3 + 1] = q[1] + sy * e + d[1] * h; pos[o * 3 + 2] = q[2] + sz * e + d[2] * h; for (let c = 0; c < 3; c++) nor[o * 3 + c] = m[c]; for (let c = 0; c < 4; c++) { l0[o * 4 + c] = a0[A * 4 + c]; l1[o * 4 + c] = a1[A * 4 + c]; } tt[o * 2] = k === 2 ? 1 : 0; tt[o * 2 + 1] = uv ? uv.array[A * 2 + 1] : 0; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aL0', new THREE.BufferAttribute(l0, 4, true)); g.setAttribute('aL1', new THREE.BufferAttribute(l1, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(tt, 2));
  return g;
}

/* the phone: rounded, glass in front, its display a texture that the page paints */
export function phone(S, screen, { w = 0.72, h = 1.5, d = 0.078 } = {}) {
  const g = new THREE.Group(), frame = S.std({ color: 0xd9b9c4, metalness: 1, roughness: 0.36 }, 2.6), glass = S.std({ color: 0x050407, roughness: 0.16 }, 0.8);
  const body = new RoundedBoxGeometry(w, h, d, 5, 0.038); { const p = body.attributes.position; const R = 0.105; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); const ax = Math.abs(x), ay = Math.abs(y), cx = w / 2 - R, cy = h / 2 - R; if (ax > cx && ay > cy) { const l = Math.hypot(ax - cx, ay - cy), k = Math.min(1, R / Math.max(l, 1e-4)); x = Math.sign(x) * (cx + (ax - cx) * k); y = Math.sign(y) * (cy + (ay - cy) * k); p.setXY(i, x, y); } } body.computeVertexNormals(); }
  S.add(new THREE.ExtrudeGeometry(round(w, h, 0.105), { depth: d - 0.024, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 14 }), frame, g, false, false).position.z = -d / 2 + 0.012;
  const front = S.add(new THREE.ShapeGeometry(round(w - 0.012, h - 0.012, 0.100), 16), glass, g, false, false); front.position.z = d / 2 + 0.0015; body.dispose();
  const sw = w - 0.052, sh = h - 0.052, sg = new THREE.PlaneGeometry(sw, sh);
  const mat = S.glsl('varying vec2 vT; void main(){ vT=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `uniform sampler2D tS; uniform float uOn; varying vec2 vT; void main(){ vec2 s=vec2(${sw.toFixed(4)},${sh.toFixed(4)}), p=abs(vT-.5)*s-(s*.5-.082); float d=length(max(p,0.))-.082; if(d>0.) discard; gl_FragColor=vec4(texture2D(tS,vT).rgb*uOn,1.); }`, { tS: { value: screen }, uOn: { value: 1 } });
  const face = new THREE.Mesh(sg, mat); face.position.z = d / 2 + 0.003; g.add(face); g.userData = { mat, frame, sw, sh, z: d / 2 + 0.003 }; return g;
  function round(W, H, r) { const s = new THREE.Shape(), x = W / 2, y = H / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; }
}

/* leaves, petals and grass: one small shape, thousands of times, each with its own light; the shader cuts the outline of leaves and petals.
   kind: 'leaf' | 'near' (a leaf seen from close by, folded along the middle) | 'flower' | 'grass' */
export function growth(S, L, q, kind) {
  const g = new THREE.InstancedBufferGeometry(), v = [], ix = [], petal = [];
  if (kind === 'leaf') { v.push(-0.31, -0.5, 0.05, 0.31, -0.5, 0.05, 0.31, 0.62, 0.03, -0.31, 0.62, 0.03); ix.push(0, 1, 2, 0, 2, 3); }
  if (kind === 'near') { kind = 'leaf'; for (const [y, z] of [[-0.5, 0], [0.62, -0.03]]) v.push(-0.31, y, z + 0.10, 0, y, z - 0.03, 0.31, y, z + 0.10); ix.push(0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4); }
  if (kind === 'flower') {                                        // two rings of petals, each one a strip lying over its neighbour; the shader cuts the round outline
    const ring = (n, r, w, up, off) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + off, o = v.length / 3, c = Math.cos(a), s = Math.sin(a); for (const y of [0, 0.5, 1.02]) for (const x of [-0.4, 0.4]) { v.push(c * y * r - s * x * r * w, s * y * r + c * x * r * w, up * Math.pow(y, 1.6) + 0.16 * x * y); petal.push(x, y, -s * r, c * r); } for (const k of [0, 2]) ix.push(o + k, o + k + 1, o + k + 3, o + k, o + k + 3, o + k + 2); } }; ring(5, 1, 1.25, 0.16, 0); ring(4, 0.62, 1.3, 0.38, 0.63); g.setAttribute('aT', new THREE.Float32BufferAttribute(petal, 4)); }
  if (kind === 'grass') { v.push(-1, 0, 0, 1, 0, 0, -0.7, 0.45, 0, 0.7, 0.45, 0, 0, 1, 0); ix.push(0, 1, 3, 0, 3, 2, 2, 3, 4); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.instanceCount = q.N;
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(q.P, 4)); g.setAttribute('aD', new THREE.InstancedBufferAttribute(q.D, 4)); g.setAttribute('aL0', new THREE.InstancedBufferAttribute(q.L, 4, true));
  const m = S.glsl(`attribute vec4 aP,aD,aL0${kind === 'flower' ? ',aT' : ''}; varying vec3 vT; uniform vec4 uS0; uniform float uTime,uWind; varying vec4 vL; varying vec3 vN,vW; varying vec3 vQ; float hs(float n){ return fract(sin(n*12.9898)*43758.5453); }
    void main(){ vL=aL0*aL0*uS0; float r=hs(aP.x*3.1+aP.y*7.7+aP.z); vec3 n=normalize(aD.xyz), p;
      ${kind === 'grass' ? `float a=r*6.2832; vec3 s=vec3(cos(a),0.,sin(a)); float h=position.y, w=uWind*sin(uTime*1.3+aP.x*.21+aP.z*.17)*.16; p=aP.xyz+s*position.x*.030*(1.-h*.4)+vec3(n.x*h*h*.7+w*h*h,h*aP.w*(1.-.18*h),n.z*h*h*.7)*vec3(aP.w,1.,aP.w); vN=normalize(vec3(n.x,.9,n.z)); vQ=vec3(h,r,aD.w);`
      : `vec3 e=normalize(cross(n,vec3(.13,.2,1.))), f=cross(n,e); float a=r*6.2832; vec3 u=e*cos(a)+f*sin(a), w=cross(n,u); p=aP.xyz+(u*position.x+w*position.y+n*position.z)*aP.w; p.x+=uWind*sin(uTime*.9+aP.x*.3+aP.y*.2)*.035; vN=normalize(n+${kind === 'leaf' ? '(u*position.x*.9)' : '(u*position.x+w*position.y)*.25+(u*aT.z+w*aT.w)*aT.x*.7'});vT=${kind === 'leaf' ? 'position' : 'vec3(aT.xy,length(aT.zw))'}; vQ=vec3(${kind === 'leaf' ? 'position.y+.5' : 'length(position.xy)'},r,aD.w);`}
      vec4 q=modelMatrix*vec4(p,1.); vW=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }`,
  `uniform vec3 uC[8]; varying vec4 vL; varying vec3 vN,vW,vQ,vT; void main(){ vec3 a; float al=1.;
      ${kind === 'leaf' ? `a=mix(vec3(.12,.20,.12),vec3(.24,.32,.18),vQ.y)*(.70+.55*vQ.x); if(vQ.z>.5) a=mix(vec3(.10,.14,.11),vec3(.19,.215,.15),vQ.y)*(.75+.5*vQ.x);
      { float t=clamp((vT.y+.49)/1.10,0.,1.), f=abs(vT.x)-.300*pow(sin(3.1416*pow(t,.78)),.85); al=clamp(.5-f/max(fwidth(f),1e-4),0.,1.); if(al<.3) discard; a*=mix(1.,.93+.30*smoothstep(.022,.006,abs(vT.x)),smoothstep(.030,.010,fwidth(vT.y))); }`
      : kind === 'flower' ? `a=vQ.z<.5?vec3(.90,.46,.54):vQ.z<1.5?vec3(.93,.80,.80):vQ.z<2.5?vec3(.72,.40,.66):vQ.z<3.5?vec3(.62,.52,.86):vQ.z<4.5?vec3(.80,.58,.84):vec3(.92,.88,.90); 
      { float y=vT.y+.06*exp(-vT.x*vT.x*160.), w=vT.x/(.365*mix(.25,1.,sin(1.5708*clamp(y/.60,0.,1.)))), z=max(0.,y-.60)*2.5, f=w*w+z*z-1., mid=vT.z*length(vec2(vT.x*1.27,vT.y)), near=smoothstep(.034,.010,fwidth(vT.y)); al=clamp(.5-f/max(fwidth(f),1e-4),0.,1.); if(al<.3) discard;
        a*=.72+.40*mid; a*=mix(1.,(1.-.12*smoothstep(.35,1.,abs(sin(vT.x/(.10+.30*vT.y)*6.5)))*smoothstep(.1,.45,vT.y))*(.94+.10*smoothstep(-.40,0.,f)),near); a*=mix(.76,1.,smoothstep(-.36,.02,vT.x)); a=mix(a*vec3(1.05,.74,.50),a,smoothstep(.10,.32,mid)); a=mix(vec3(.95,.70,.34)*(.75+.4*vQ.y),a,smoothstep(.055,.095,mid)); }`
      : 'a=mix(vec3(.050,.075,.045),vec3(.27,.37,.22),vQ.x*vQ.x)*(.70+.6*vQ.y); if(vQ.z>.5) a*=vec3(1.12,1.,.92);'}
      float wl=vL.x/(1.+vL.x*7.); vec3 V=normalize(cameraPosition-vW); vec3 c=a*(wl*uC[0]+vL.y*uC[1]+vL.z*uC[2]+vL.w*uC[3]); c+=a*wl*uC[0]*pow(max(0.,-dot(V,normalize(vec3(1.,14.,33.)-vW))),4.)*1.6; gl_FragColor=vec4(c,al); }`,
  { ...L, uS0: { value: new THREE.Vector4(...q.s) }, uWind: { value: 0.5 } }, { side: THREE.DoubleSide }); m.alphaToCoverage = kind !== 'grass';
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
