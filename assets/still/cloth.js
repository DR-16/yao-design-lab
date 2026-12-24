/* STILL · cloth, close enough to count the yarns.

   Two structures are painted once on the GPU as reliefs (height, normal, direction of the yarn, holes):
     jersey   the V-shaped loops every T-shirt is knitted from
     linen    plain weave, uneven yarns, daylight between them
   WEAVE is the shader code that walks a ray through such a relief, so yarns cover one another and
   throw shadows on one another at any distance; far away it fades to a plain matt surface by itself. */

import { THREE, NOISE } from '../lab/kit.js';

/* a fullscreen pass into a texture with all four channels (the kit's bake() keeps only three).
   paint() does it at once; paintSoon() lets the browser compile the shader in the background first, so nothing stutters */
function brush(S, w, h, body, uniforms, { mip = true, type = THREE.UnsignedByteType, format = THREE.RGBAFormat, wrap = THREE.RepeatWrapping } = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, { type, format, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: wrap, wrapT: wrap, anisotropy: mip ? S.aniso : 1, depthBuffer: false });
  const m = new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `precision highp float; ${NOISE} varying vec2 vUv; ${body}` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; sc.add(q);
  return { ready() { S.renderer.setRenderTarget(rt); const p = S.renderer.compileAsync(sc, cam); S.renderer.setRenderTarget(null); return p; },
    go() { S.renderer.setRenderTarget(rt); S.renderer.render(sc, cam); S.renderer.setRenderTarget(null); setTimeout(() => { m.dispose(); q.geometry.dispose(); }, 4000); return rt; } };            // thrown away later: the browser may still be asking whether it has finished compiling
}
export const paint = (S, w, h, body, uniforms = {}, o = {}) => brush(S, w, h, body, uniforms, o).go().texture;

/* noise that repeats after `n` cells, so the tile has no seams */
const TILE = /* glsl */`
float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float tn(vec2 p, vec2 n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); 
  return mix(mix(hh(mod(i,n)),hh(mod(i+vec2(1,0),n)),f.x),mix(hh(mod(i+vec2(0,1),n)),hh(mod(i+vec2(1,1),n)),f.x),f.y); }
`;

/* what both structures hand over for a point: top height, direction of the yarn there, place across it (-1…1), place along it in yarn radii, which yarn */
const YARN = /* glsl */`struct Y{ float h; vec2 t; float q; float s; float id; };`;

/* rows of loops: Crane's plain-knit curve seen from the front, so the legs of the V are on top */
const JERSEY = (nx, ny) => TILE + YARN + /* glsl */`
const vec2 N=vec2(${nx}.,${ny}.);
vec3 loop(float t, float row){ float c=t/6.2831853;
  float jx=(tn(vec2(c*2.,row*3.+.5),vec2(N.x*2.,N.y*3.))-.5)*.66, jy=(tn(vec2(c*2.+7.,row*3.+1.5),vec2(N.x*2.,N.y*3.))-.5)*.66;
  return vec3(t+1.52*sin(2.*t)+jx, 4.02*cos(t)+jy, -1.05*cos(2.*t)); }
Y top(vec2 uv){ vec2 P=uv*N*vec2(6.2831853,4.71); Y o; o.h=-9.; float row0=floor(P.y/4.71);
  for(int j=-1;j<=1;j++){ float row=row0+float(j), y0=(row+.5)*4.71, rr=mod(row,N.y); 
    vec3 a=loop(P.x-3.2,rr); a.y+=y0;
    for(int i=1;i<=24;i++){ float t=P.x-3.2+6.4*float(i)/24.; vec3 b=loop(t,rr); b.y+=y0; vec2 d=b.xy-a.xy; float l=length(d), u=clamp(dot(P-a.xy,d)/(l*l),0.,1.); vec2 e=P-a.xy-d*u; float dist=length(e);
      if(dist<1.4){ float R=1.27*(.92+.17*tn(vec2(t/6.2831853*3.,rr+.3),vec2(N.x*3.,N.y))); if(dist<R){ float z=mix(a.z,b.z,u)+sqrt(R*R-dist*dist)*.92; if(z>o.h){ o.h=z; o.t=d/l; o.q=dist/R*sign(d.x*e.y-d.y*e.x); o.s=mix(t-.26667,t,u)*2.7; o.id=rr*7.+floor(t/6.2831853+.25); } } }
      a=b; } }
  o.h=max(.17,clamp((o.h+1.15)/3.5,0.,1.)); return o; }`;

/* plain weave, flat yarns of very uneven thickness */
const LINEN = (n) => TILE + YARN + /* glsl */`
const vec2 N=vec2(${n}.,${n}.);
float slub(float along, float id){ float a=tn(vec2(along*.35,id*1.7+.5),vec2(N.x*.35,64.)), b=tn(vec2(along*1.3,id*2.3+9.5),vec2(N.x*1.3,64.)); return .235+.155*tn(vec2(id+.5,3.5),vec2(N.x,64.))+.20*pow(a,3.)*1.6+.05*(b-.5); }
Y top(vec2 uv){ vec2 P=uv*N; Y o; o.h=-9.;
  for(int j=-1;j<=1;j++){ float i=floor(P.x)+float(j), id=mod(i,N.x); float c=i+.5+(tn(vec2(P.y*.5,id*3.+.5),vec2(N.y*.5,99.))-.5)*.38+(hh(vec2(id,71.))-.5)*.2, R=slub(P.y,id), d=P.x-c;
    if(abs(d)<R){ float z=cos((P.y-.5)*3.14159265+id*3.14159265)*.20+sqrt(R*R-d*d)*.62; if(z>o.h){ o.h=z; o.t=vec2(0.,1.); o.q=d/R; o.s=P.y*2.6; o.id=id; } } }
  for(int j=-1;j<=1;j++){ float i=floor(P.y)+float(j), id=mod(i,N.y)+32.; float c=i+.5+(tn(vec2(P.x*.5,id*3.+.5),vec2(N.x*.5,199.))-.5)*.38+(hh(vec2(id,17.))-.5)*.2, R=slub(P.x,id), d=P.y-c;
    if(abs(d)<R){ float z=-cos((P.x-.5)*3.14159265+id*3.14159265)*.20+sqrt(R*R-d*d)*.62; if(z>o.h){ o.h=z; o.t=vec2(1.,0.); o.q=-d/R; o.s=P.x*2.6; o.id=id; } } }
  o.h=o.h<-8.?0.:clamp((o.h+.30)/.86,0.,1.); return o; }`;

/* The fibres of a yarn run along it at a slight angle (the twist); a few have come loose and lie across everything */
const FIBRES = (twist, amount, loose) => /* glsl */`
float fibre(Y y){ float a=asin(clamp(y.q,-1.,1.)), l=y.s*${Math.cos(twist).toFixed(3)}+a*${Math.sin(twist).toFixed(3)}, w=a*${Math.cos(twist).toFixed(3)}-y.s*${Math.sin(twist).toFixed(3)};
  return (vn(vec2(l*.55+y.id*13.,w*5.5+y.id*3.))*.50+vn(vec2(l*.9+y.id*7.,w*12.))*.34+vn(vec2(l*1.6,w*23.+y.id))*.16-.5)*${amount.toFixed(3)}; }
float stray(vec2 uv){ float m=0.; for(int k=0;k<2;k++){ float c=11.+float(k)*8.; vec2 g=uv*c, i=floor(g); for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){ vec2 q=i+vec2(a,b), w=mod(q,c)+float(k)*31.; float r=hh(w); if(hh(w+9.3)>${loose.toFixed(2)}) continue;
    vec2 d=g-q-.5-(vec2(hh(w+3.1),hh(w+7.7))-.5); float an=r*6.283, ca=cos(an), sa=sin(an); d=vec2(ca*d.x+sa*d.y,-sa*d.x+ca*d.y); d.y-=(hh(w+5.)-.5)*2.4*d.x*d.x+.07*sin(d.x*7.+r*40.); float w0=(.006+.005*hh(w+1.))*(1.+float(k)*.5); m=max(m,smoothstep(w0,w0*.3,abs(d.y))*smoothstep(.72,.35,abs(d.x))); } } return m; }`;

/* h = height      a = colour of the fibres, normal x y, light left in the hollows      b = yarn direction, solid or hole */
async function relief(S, size, code, tall) {
  const u = { tRaw: { value: null } }, px = (1 / size).toFixed(8), loose = TILE + code.slice(code.indexOf('float stray')) + 'uniform sampler2D tRaw; ';
  const raw = brush(S, size, size, code + /* glsl */`void main(){ Y y=top(vUv); float f=y.h>0.?fibre(y):0.; gl_FragColor=vec4(clamp(y.h+f*sqrt(max(0.,1.-y.q*y.q*.8))*.8,0.,1.), y.h>0.?atan(y.t.y,y.t.x):0., clamp(.5+f*2.6+(hh(vec2(y.id,5.))-.5)*.2,0.,1.), y.h>0.?1.:0.); }`, {}, { mip: false, type: THREE.HalfFloatType });
  const h = brush(S, size, size, loose + 'void main(){ gl_FragColor=vec4(clamp(texture2D(tRaw,vUv).r*.94+.05*stray(vUv),0.,1.)); }', u, { format: THREE.RedFormat, type: THREE.HalfFloatType });             // 8 bits would show as terraces from close up
  const a = brush(S, size, size, loose + /* glsl */`float h(vec2 o){ return texture2D(tRaw,vUv+o*${px}).r; }
    void main(){ float c=h(vec2(0.)); vec2 n=vec2(h(vec2(-1.,0.))-h(vec2(1.,0.)), h(vec2(0.,-1.))-h(vec2(0.,1.)))*${(size * tall * 0.5).toFixed(2)};
      float occ=0.; for(int i=0;i<20;i++){ float a=float(i)*2.4, r=(1.+float(i))*${(size / 1500).toFixed(3)}; occ+=max(0.,h(vec2(cos(a),sin(a))*r)-c)/(1.+r*.05); }
      gl_FragColor=vec4(clamp(texture2D(tRaw,vUv).b+.22*stray(vUv),0.,1.), .5+.5*n/sqrt(1.+dot(n,n)), exp(-occ*.24)); }`, u);
  const b = brush(S, size, size, 'uniform sampler2D tRaw; void main(){ vec4 r=texture2D(tRaw,vUv); gl_FragColor=vec4(.5+.5*cos(r.g),.5+.5*sin(r.g),r.a,1.); }', u);
  await Promise.all([raw.ready(), h.ready(), a.ready(), b.ready()]);
  const r = raw.go(); u.tRaw.value = r.texture; const out = { h: h.go().texture, a: a.go().texture, b: b.go().texture }; r.dispose(); return out;
}

/* one tile of jersey is 24 wales wide, one of linen 20 yarns: weave() below counts on it */
export const jersey = (S, size) => relief(S, size, JERSEY(24, 32) + FIBRES(0.42, 0.13, 0.45), 3.5 / (24 * 6.2831853));
export const linen = (S, size) => relief(S, size, LINEN(20) + FIBRES(0.2, 0.15, 0.5), 0.86 / 20);

/* ---------------------------------------------------------------- shading
   weave(): the yarn you really see at a point. q = place on the cloth in mm, T B N = its directions in the world,
   fine = 0 where the picture is out of focus anyway and the walk can be saved, far = how much of the sun is left between the yarns then.
   cloth(): how light leaves it. feel = fuzz, silk, light that gets through. */
export const WEAVE = /* glsl */`
uniform sampler2D tJh,tJa,tJb,tLh,tLa,tLb;
struct Weave{ vec3 n,yarn; float ao,sh,tint,hole,h,near; };
float deep_(bool lin, vec2 uv, float l){ return lin?textureLod(tLh,uv,l).r:textureLod(tJh,uv,l).r; }
Weave weave(bool lin, vec2 q, vec2 qx, vec2 qy, float pitch, vec3 V, vec3 S, vec3 T, vec3 B, vec3 N, float fine, float far){ Weave w;
  float tile=1./((lin?20.:24.)*pitch), D=(lin?.86:.557)*pitch; vec2 uv=q*tile, dx=qx*tile, dy=qy*tile;
  float sz=float(textureSize(tJa,0).x), lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))*sz*sz)-.6); vec3 v=vec3(dot(V,T),dot(V,B),max(.12,dot(V,N))), l=vec3(dot(S,T),dot(S,B),dot(S,N));
  /* walk down into the relief until the ray meets a yarn */
  w.near=(1.-smoothstep(2.7,4.5,lod))*fine; float d=0.; vec2 at=uv;
  if(w.near>.01){ float st=D/mix(16.,8.,v.z), prev=0., dp=0., h=0.; vec2 s=-v.xy/v.z*tile;
    for(int i=0;i<18;i++){ h=D*(1.-deep_(lin,uv+s*d,lod)); if(d>=h||d>D) break; prev=h-d; dp=d; d+=st; }
    for(int i=0;i<3;i++){ float m=mix(dp,d,clamp(prev/max(prev+d-h,1e-5),.12,.88)), hm=D*(1.-deep_(lin,uv+s*m,lod)); if(m>=hm){ d=m; h=hm; } else { dp=m; prev=hm-m; } }
    d=mix(dp,d,clamp(prev/max(prev+d-h,1e-5),0.,1.)); at=uv+s*d; }
  vec4 a=lin?textureGrad(tLa,at,dx,dy):textureGrad(tJa,at,dx,dy), b=lin?textureGrad(tLb,at,dx,dy):textureGrad(tJb,at,dx,dy);
  w.h=deep_(lin,at,lod); vec2 m=(a.gb-.5)*2.*(1.-smoothstep(2.3,4.8,lod)); w.n=normalize(T*m.x+B*m.y+N*sqrt(max(.04,1.-dot(m,m)))); vec2 t=normalize(b.rg*2.-1.+1e-4); w.yarn=normalize(mix(T*t.x+B*t.y,B,smoothstep(2.0,4.0,lod)));
  /* and from there towards the light */
  w.sh=1.; if(w.near>.01&&l.z>.02){ float dep=D*(1.-w.h), e=dep/9.; vec2 s=l.xy/max(l.z,.10)*tile; for(int i=1;i<=8;i++){ float up=float(i)*e, hh=D*(1.-deep_(lin,at+s*up,lod+.6)); w.sh=min(w.sh,1.-clamp((dep-up-hh)/(.05*pitch+up*.34),0.,1.)); } w.sh=mix(far*mix(.70,1.,smoothstep(.10,.55,v.z)),w.sh,w.near); } else w.sh=far*mix(.70,1.,smoothstep(.10,.55,v.z));                                   // far away the shadows between the yarns are still there, only too small to see
  w.ao=mix(.80,a.a,w.near); w.tint=a.r; w.hole=(1.-smoothstep(.25,.95,b.b))*w.near*(lin?1.:.55); return w; }
vec3 cloth(Weave w, vec3 dye, vec3 feel, vec3 V, vec3 N, vec3 S, vec3 sun, vec3 amb, vec3 behind, float ao, bool lin){
  float nl=dot(w.n,S), hor=smoothstep(-.10,.24,dot(N,S)), wr=.28*feel.x+.10, lit=clamp((nl+wr)/(1.+wr),0.,1.)*w.sh; sun*=hor; ao*=w.ao;
  vec3 occ=vec3(ao)/(1.-dye*(1.-ao)*.85), c=dye*(sun*lit+amb*occ);
  c+=dye*dye*sun*.10*clamp(.5-nl,0.,1.)*ao;                                                                   // light that went into the fibres and comes out again
  float rim=pow(1.-clamp(dot(w.n,V),0.,1.),3.); c+=dye*(sun*.55*mix(w.sh,1.,.5)+amb*.35)*rim*(.35+.65*feel.x)*ao;     // the fuzz on the edge
  float tl=dot(w.yarn,S), tv=dot(w.yarn,V), h=max(0.,sqrt(max(0.,1.-tl*tl))*sqrt(max(0.,1.-tv*tv))-tl*tv); bool silk=feel.y>.5; c+=(sun*w.sh*(silk?pow(h,120.)*3.4+pow(h,9.)*.12:pow(h,26.)*1.1+pow(h,7.)*.18)+amb*pow(1.-abs(tv),4.)*.25)*feel.y*mix(vec3(1.),dye*1.6,.45);     // mercerised cotton: one narrow band of light, which walks when the light does
  c=mix(c,dye*amb*(lin?.10:.45),w.hole); return min(max(c+behind*(w.hole*2.2+dye*(1.-w.h*.55)*.42*feel.z),vec3(0.)),vec3(6.)); }`;
