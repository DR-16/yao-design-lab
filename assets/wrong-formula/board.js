/* The Wrong Formula · the blackboard: slate, frame, tray and what lies on it.

   Units: 1 = 10 cm. The slate is the plane z = 0 and faces us (+z). y = 0 is the top of the tray,
   the slate goes from y = 0.55 to y = 12.3. One lesson after the other stands along x. */

import { THREE, NOISE, SURFACE, PI, clamp, mix } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { INK } from './chalk.js';

const TOP = 16, LOW = 0.55, TILE = 24;

/* the memory of the slate, 24 × 12 units, without a seam from left to right
   r: chalk that was wiped but not washed off   g: hair-fine scratches   b: the stone itself */
const SLATE_MAP = `
  vec2 p=vUv*vec2(24.,12.); float s=0.; float hz=0.,am=.5; vec2 hp=vUv*vec2(6.,3.);
  for(int i=0;i<5;i++){ vec2 a=floor(hp),f=fract(hp); f=f*f*(3.-2.*f); float w=6.*exp2(float(i)); vec2 m=vec2(w,1e4);
    hz+=am*mix(mix(h21(floor(mod(a+.5,m))+7.),h21(floor(mod(a+vec2(1.5,.5),m))+7.),f.x),mix(h21(floor(mod(a+vec2(.5,1.5),m))+7.),h21(floor(mod(a+1.5,m))+7.),f.x),f.y); hp=hp*2.; am*=.5; }
  s=.10+.42*smoothstep(.30,.78,hz);
  for(int i=0;i<46;i++){ float k=float(i); vec4 r=fract(sin(k*vec4(12.98,78.23,39.34,93.98)+vec4(1.3,4.1,2.7,6.9))*43758.5453);
    vec2 d=p-vec2(r.x*24.,r.y*13.-.5); d.x-=24.*floor(d.x/24.+.5);
    float a=(r.z-.5)*1.1+(r.w>.80?1.35:0.),ca=cos(a),sa=sin(a); vec2 q=vec2(ca*d.x+sa*d.y,-sa*d.x+ca*d.y); q.y+=q.x*q.x*(r.y-.5)*.11;
    float L=1.8+4.4*fract(r.w*7.3),W=.46+.34*fract(r.x*5.1),st=vn(vec2(q.x*.42+k*7.,q.y*17.+k*13.))*.6+vn(vec2(q.x*1.3+k*3.,q.y*46.+k*5.))*.4;
    float in_=smoothstep(L,L-1.6,abs(q.x))*smoothstep(W,W-.07-.10*st,abs(q.y)),edge=smoothstep(W-.20,W-.02,abs(q.y));
    s=mix(s,s*.42+(.05+.50*st*st)*(.55+.9*edge)*(.4+.6*smoothstep(-L,L,q.x)),in_*(.55+.35*fract(r.y*9.7))); }
  float g=0.; for(int i=0;i<34;i++){ float k=float(i); vec4 r=fract(sin(k*vec4(45.1,17.7,81.3,29.9)+vec4(.3,2.1,5.7,3.9))*24634.6345); vec2 d=p-vec2(r.x*24.,r.y*12.); d.x-=24.*floor(d.x/24.+.5);
    float a=(r.z-.5)*2.6,ca=cos(a),sa=sin(a); vec2 q=vec2(ca*d.x+sa*d.y,-sa*d.x+ca*d.y); float L=.3+2.4*r.w*r.w; q.y+=q.x*q.x*.04; g=max(g,smoothstep(L,L*.4,abs(q.x))*smoothstep(.012,.002,abs(q.y))*(.10+.55*r.y*r.y)); }
  #define HM(D) h21(floor(mod(a+D+.5,m))+o)
  float st2=0.; for(int i=0;i<3;i++){ float k=i==0?3.:i==1?9.:31.,o=float(i)*17.; vec2 e=vUv*vec2(24.,12.)*k,a=floor(e),f=fract(e); f=f*f*(3.-2.*f); vec2 m=vec2(24.*k,1e4); st2+=(i==0?.5:i==1?.3:.2)*mix(mix(HM(vec2(0.)),HM(vec2(1.,0.)),f.x),mix(HM(vec2(0.,1.)),HM(vec2(1.)),f.x),f.y); }
  c=vec3(clamp(s,0.,1.),g,st2);`;

/* A lamp is not a point: close to the slate a shadow is sharp, further away it goes soft. Two rounds of looking:
   how far away is what stands in the light, and then as wide as that. (Only the slate does this, nothing else needs it.)
   least: how narrow the edge may get, in dots of the shadow picture. Seen from close by anything under one and a half has teeth */
const SOFT = (taps, least) => /* glsl */`
  uniform vec3 uLamp;                                                      // size of the lamp, near and far end of its shadow picture
  float deep(float d){ return uLamp.y*uLamp.z/(uLamp.z-d*(uLamp.z-uLamp.y)); }
  float getShadow(sampler2D map,vec2 size,float bias,float radius,vec4 c){
    c.xyz/=c.w; c.z+=bias; if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.) return 1.;
    float a=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),zr=deep(c.z),sum=0.,n=0.; float wide=.20/zr;                 // nothing stands further from the slate than makes a blur of a few centimetres
    for(int i=0;i<${taps[0]};i++){ float f=float(i)+.5,r=sqrt(f/${taps[0]}.)*wide,t=f*2.39996+a; float d=unpackRGBAToDepth(texture2D(map,c.xy+vec2(cos(t),sin(t))*r)); if(d<c.z){ sum+=d; n+=1.; } }
    if(n<.5) return 1.; float zb=deep(sum/n),pen=clamp(uLamp.x*(zr-zb)/zb/zr*.62,${least}/size.x,wide),s=0.;
    for(int i=0;i<${taps[1]};i++){ float f=float(i)+.5,r=sqrt(f/${taps[1]}.)*pen,t=f*2.39996+a; s+=step(c.z,unpackRGBAToDepth(texture2D(map,c.xy+vec2(cos(t),sin(t))*r))); }
    return s/${taps[1]}.; }
`;

/* fresh: the piece the last wipe goes over. It shows what the eraser left, and it can lie in the dark (uLit) like the sky it was a moment ago */
function slateMaterial(S, C, { map, env = 0.35, fresh = false } = {}) {
  const { phone } = S, U = { tGrain: C.tGrain, tSlate: { value: map }, uLamp: { value: new THREE.Vector3(0.9, 4, 40) }, uShift: { value: 0 }, tErase: C.ERASE.map, uBox: C.ERASE.box, uLit: { value: 1 }, uSmear: { value: 1 } };
  const m = S.std({ color: 0xffffff, roughness: 0.7, metalness: 0 }, env);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; uniform sampler2D tGrain,tSlate; uniform float uShift,uLit,uSmear; uniform sampler2D tErase; uniform vec4 uBox; vec3 mem_,gr_; float dust_;')
      .replace('#include <shadowmap_pars_fragment>', THREE.ShaderChunk.shadowmap_pars_fragment.replace('float getShadow(', 'float getShadowHard(').replace('vec2 cubeToUV', SOFT(phone ? [10, 14] : [18, 28], fresh ? 1.6 : 0.7) + '\nvec2 cubeToUV'))
      .replace('#include <map_fragment>', /* glsl */`
        vec2 b_=vec2(vB.x+uShift,vB.y); mem_=texture2D(tSlate,vec2(b_.x/${TILE}.,b_.y/12.)).rgb; gr_=texture2D(tGrain,b_*.21).rgb; vec3 g2_=texture2D(tGrain,vec2(b_.y,b_.x)*.55+.3).rgb;
        float hz_=smoothstep(.06,.80,mem_.r); dust_=hz_*(.62+.50*gr_.r)*(.80+.30*g2_.r);                                      // old chalk sits in the tooth of the stone
        vec3 stone=vec3(.0138,.0194,.0214)*(.86+.24*mem_.b)*(.95+.10*g2_.b)*(1.-.25*mem_.g);
        diffuseColor.rgb=stone+vec3(.888,.863,.791)*(dust_*.022+dust_*dust_*.042)+vec3(.05)*mem_.g*.25;
${fresh ? `if(uBox.z>0.){ vec2 e_=(vB.xy-uBox.xy)*uBox.zw; if(e_.x>0.&&e_.x<1.&&e_.y>0.&&e_.y<1.){ vec3 w_=texture2D(tErase,e_).rgb; vec3 m2_=texture2D(tGrain,vec2(vB.x*.021,vB.y*.034)).rgb; float sm_=w_.g*uSmear*(.35+.95*m2_.b); diffuseColor.rgb+=vec3(.888,.863,.791)*sm_*(.018+.070*sm_)*(.45+.75*gr_.r); } }` : ''}
      `)
      .replace('#include <opaque_fragment>', fresh ? 'outgoingLight=mix(vec3(.0150,.0212,.0236)*(.75+.5*mem_.b),outgoingLight,uLit);\n#include <opaque_fragment>' : '#include <opaque_fragment>')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=.42;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.62,.92,clamp(dust_*1.4+gr_.r*.16,0.,1.));')
      .replace('#include <normal_fragment_maps>', `{ vec3 P_=-vViewPosition,a=dFdx(P_),b=dFdy(P_),u=cross(b,normal),v=cross(normal,a); float d=dot(a,u),h=mem_.b*.0040+g2_.r*.0011+gr_.r*.0006+dust_*.0030-mem_.g*.004; normal=normalize(abs(d)*normal-sign(d)*(dFdx(h)*u+dFdy(h)*v)); }`);
  };
  m.customProgramCacheKey = () => 'slate' + fresh; m.userData.U = U; return m;
}

/* a profile (z, y) drawn along x, smooth where it bends gently */
function moulding(list, x0, x1, { crease = 0.75, uv = 0.09, turn = 0 } = {}) {
  const P = [], N = [], U = [], I = [], n = list.length, dir = [], len = [0]; for (let i = 0; i < n - 1; i++) { const a = list[i], b = list[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); dir.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]); len.push(len[i] + l); }
  const soft = (i, own) => { const o = dir[own], q = dir[own === i ? i - 1 : i]; if (!q || o[0] * q[0] + o[1] * q[1] < crease) return o; const x = o[0] + q[0], y = o[1] + q[1], l = Math.hypot(x, y); return [x / l, y / l]; };
  for (let i = 0; i < n - 1; i++) { const k = P.length / 3; for (const [x, j] of [[x0, i], [x1, i], [x0, i + 1], [x1, i + 1]]) { const q = soft(j, i); P.push(x, list[j][1], list[j][0]); N.push(0, -q[1], -q[0]); U.push(x * uv + turn, len[j] * uv + 0.3 + turn); } I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}

/* Everything here that is neither slate nor chalk is one and the same shader with several uses, because on a machine that sees
   this page for the first time every shader more is a moment more of waiting.
     plain   the picture (map) as it is                      wood   dust of years on it (groove: where it collects, much)
     cloth   a book: woven, rubbed pale along its edges      felt   grey, white where it works
     skin    an apple                                        bare   only the colour
     slate   a small piece of it, wiped a few times          chalk  the stubs on the tray */
const USE = { plain: 0, wood: 1, cloth: 2, felt: 3, skin: 4, bare: 5, slate: 6, chalk: 7 };
export function matter(S, C, use, { map, color = 0xffffff, roughness = 0.7, metalness = 0, env = 0.4, groove = 0, much = 0.5, size = [1, 1, 1] } = {}) {
  const m = S.std({ map, color, roughness, metalness }, env), U = { tGrain: C.tGrain, uUse: { value: USE[use] }, uDust: { value: new THREE.Vector2(groove, much) }, uBook: { value: new THREE.Vector3(size[0] / 2, size[1], size[2] / 2) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vB,vBn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vB=(modelMatrix*vec4(position,1.)).xyz; vBn=mat3(modelMatrix)*normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vB,vBn; uniform sampler2D tGrain; uniform vec2 uDust; uniform vec3 uBook; uniform float uUse; float du_,wv_;' + NOISE)
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
        du_=0.; wv_=0.;
        if(uUse<.5){}
        else if(uUse<1.5){ vec2 t_=.75/vec2(textureSize(map,0)),w_=vec2(vB.x,vB.z-vB.y);      // seen from close by the grain of the wood would have steps; the dust goes down over the edges with the wood
          diffuseColor.rgb=diffuse*.25*(texture2D(map,vMapUv+t_).rgb+texture2D(map,vMapUv-t_).rgb+texture2D(map,vMapUv+vec2(t_.x,-t_.y)).rgb+texture2D(map,vMapUv+vec2(-t_.x,t_.y)).rgb);
          vec3 a_=texture2D(tGrain,w_*.031).rgb,b_=texture2D(tGrain,w_*1.3).rgb; float up_=smoothstep(.55,.95,normalize(vBn).y);
          du_=up_*uDust.y*(smoothstep(.35,.85,a_.b)*.45+.18+uDust.x*(exp(-pow((vB.z-1.19)*7.,2.))*1.1+exp(-vB.z*5.)*.9)); du_=clamp(du_*(.35+1.1*b_.r),0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.60,.55),du_*.55); }
        else if(uUse<2.5){ vec2 q=vec2(vO.x+vO.y,vO.z); wv_=(.5+.5*sin(q.x*190.))*(.5+.5*sin(q.y*190.)); float st=fbm(q*2.3+uBook.z*7.),e=min(uBook.z-abs(vO.z),uBook.x-abs(vO.x)),rub=smoothstep(.075,.0,e+(fbm(q*9.)-.5)*.13)*.8+smoothstep(.62,.80,st)*.18;
          diffuseColor.rgb=diffuse*(.62+.70*st+.16*wv_); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.17,.135),clamp(rub,0.,1.)*.62); }
        else if(uUse<3.5){ vec2 q=abs(vO.y)>.17?vO.xz:vec2(vO.x+vO.z*.8,vO.y); vec3 a_=texture2D(tGrain,q*1.7).rgb,b_=texture2D(tGrain,q*3.9+.4).rgb,c_=texture2D(tGrain,q*vec2(.35,2.6)).rgb; float w_=smoothstep(.06,-.19,vO.y+(c_.g-.5)*.10)*(.25+.9*a_.r)+.14*a_.r*c_.g; diffuseColor.rgb=mix(diffuse*(.70+.6*b_.r),vec3(.78,.76,.70),clamp(w_,0.,.92)); }
        else if(uUse<4.5) diffuseColor.rgb=skin_(vO,diffuse);
        else if(uUse<5.5) diffuseColor.rgb=diffuse;
        else if(uUse>6.5){ vec3 q=vO*8.; float n=fbm(q.xy+q.zz)*.55+fbm(q.yz*2.3+q.xx*1.7)*.45; diffuseColor.rgb=diffuse*(.74+.42*n); }
        else { vec2 q=vO.xy; q.y+=q.x*q.x*.06; vec3 a_=texture2D(tGrain,q*.13+.2).rgb,b_=texture2D(tGrain,vec2(q.x*.09+q.y*.05,q.y*.17-q.x*.03)).rgb,c_=texture2D(tGrain,q*.9).rgb; float h_=smoothstep(.28,.92,a_.b*.55+b_.g*.45)*(.55+.6*c_.r); diffuseColor.rgb=diffuse*(.85+.3*c_.b)+vec3(.888,.863,.791)*(h_*.020+h_*h_*.050); }`)
      .replace('void main() {', SKIN + '\nvoid main() {')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,1.,du_);')
      .replace('#include <normal_fragment_maps>', '{ vec3 P_=-vViewPosition,a=dFdx(P_),b=dFdy(P_),u=cross(b,normal),v=cross(normal,a); float k=dot(a,u),h_=wv_*.0011; normal=normalize(abs(k)*normal-sign(k)*(dFdx(h_)*u+dFdy(h_)*v)); }');
  };
  m.customProgramCacheKey = () => 'matter'; return m;
}
/* red, streaked from stem to flower, with the small pale dots every apple has */
/* the ends of a pattern that runs around the apple have to meet: near the line where they do, one runs into the other */
const SKIN = /* glsl */`vec2 peel_(float a,float y){ return vec2(fbm(vec2(a*9.,y*1.6+4.))*.6+fbm(vec2(a*26.,y*3.))*.4,fbm(vec2(a*1.3+3.,y*2.))); }
  vec3 skin_(vec3 p,vec3 red){ float a=atan(p.z,p.x),r=length(p.xz),w=.5*smoothstep(2.4,3.1416,abs(a)); vec2 s=peel_(a,p.y); if(w>0.) s=mix(s,peel_(a-sign(a)*6.2831853,p.y),w);
  vec2 q=vec2(a*10.98169,p.y*26.),i=floor(q); i.x=mod(i.x,69.); float d=smoothstep(.16,.05,length(fract(q)-.5-(vec2(h21(i),h21(i+7.))-.5)*.6))*step(.55,h21(i+3.));
  vec3 c=red*mix(.55,1.35,smoothstep(.30,.68,s.x*.6+s.y*.4)); c=mix(c,red*vec3(1.5,2.6,1.5)+vec3(.05,.03,.012),smoothstep(.20,.03,r)*step(0.,p.y)*.75); return mix(c,c*1.3+vec3(.10,.055,.04),d*.55*smoothstep(.1,.3,r)); }`;

/* the felt eraser: a wooden back, five folds of felt, white from work. Its felt lies on y = 0, long side along x. */
export function buildEraser(S, C, { wood, size = 1 } = {}) {
  const { add } = S, g = new THREE.Group(), felt = matter(S, C, 'felt', { map: wood, color: 0x3b3e3f, roughness: 1, env: 0.2 }), back = matter(S, C, 'plain', { map: wood, color: 0x9a8a7c, roughness: 0.55, env: 0.5 }), L = 1.62 * size, D = 0.62 * size;
  for (let i = 0; i < 5; i++) add(new RoundedBoxGeometry(L, 0.36 * size, D / 5 * 0.97, 3, 0.035 * size), felt, g).position.set(0, 0.18 * size, (i - 2) * D / 5);
  const b = add(new RoundedBoxGeometry(L * 1.01, 0.17 * size, D * 1.02, 4, 0.05 * size), back, g); b.position.y = 0.43 * size; return g;
}

/* an old book, lying down; spine at -x … its long side along z */
function book(S, C, { w, d, h, cover, edge = 0xb9b1a0, wood }) {
  const { add } = S, g = new THREE.Group(), cloth = matter(S, C, 'cloth', { map: wood, color: cover, roughness: 0.82, env: 0.30, size: [w, h, d] }), [c, x] = S.cv(64, 128); x.fillStyle = '#b8b09f'; x.fillRect(0, 0, 64, 128); for (let y = 0; y < 128; y++) { x.fillStyle = `rgba(${y % 3 ? '60,54,44' : '250,246,236'},${0.10 + 0.32 * ((y * 7919) % 13) / 13})`; x.fillRect(0, y, 64, 1); }
  const t = S.tex(c), pages = matter(S, C, 'plain', { map: t, color: edge, roughness: 0.95, env: 0.2 }), T = 0.045;
  add(new RoundedBoxGeometry(w, T, d, 2, 0.018), cloth, g).position.set(0, T / 2, 0); add(new RoundedBoxGeometry(w, T, d, 2, 0.018), cloth, g).position.set(0, h - T / 2, 0);
  const sp = new THREE.CylinderGeometry(h * 0.62, h * 0.62, d, 20, 1, true, -PI * 0.5 - 0.94, 1.88); sp.rotateX(PI / 2); const s = new THREE.Mesh(sp, cloth); s.castShadow = s.receiveShadow = true; s.position.set(-w / 2 + h * 0.62 * Math.cos(0.94) + 0.005, h / 2, 0); g.add(s);
  const band = new THREE.CylinderGeometry(h * 0.655, h * 0.655, 0.055, 18, 1, true, -PI * 0.5 - 0.86, 1.72); band.rotateX(PI / 2); for (const k of [-0.36, -0.2, 0.2, 0.36]) { const q = new THREE.Mesh(band, cloth); q.castShadow = q.receiveShadow = true; q.position.set(s.position.x, h / 2, k * d); g.add(q); }
  add(new THREE.BoxGeometry(w - 0.12, h - 2 * T, d - 0.13), pages, g).position.set(0.035, h / 2, 0); return g;
}

/* the one red apple */
export function buildApple(S, C, { red = 0x9c100b, detail = 64, wood = null, fine = false } = {}) {      // fine: with a clear skin, for the last picture
  const { add, phys } = S, g = new THREE.Group(), P = [[0, -.335], [.07, -.372], [.16, -.402], [.25, -.392], [.345, -.32], [.43, -.19], [.482, -.03], [.492, .10], [.462, .23], [.40, .33], [.31, .395], [.21, .408], [.125, .372], [.06, .298], [.018, .235], [0, .225]];
  const c = new THREE.CatmullRomCurve3(P.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal'), geo = new THREE.LatheGeometry(c.getSpacedPoints(44).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y)), detail), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), low = clamp(-y * 2.2 + 0.1), high = clamp(y * 2.4 - 0.2), k = 1 + 0.022 * Math.cos(a * 5 + 0.4) * low + 0.022 * Math.cos(a * 5 + 1.3) * high + 0.02 * Math.cos(a + 0.8); p.setXYZ(i, x * k, y + 0.010 * Math.cos(a * 5 + 0.4) * low * clamp(Math.hypot(x, z) * 4) + 0.025 * Math.cos(a - 0.5) * high, z * k); } geo.computeVertexNormals();
  const n = geo.attributes.normal, rows = p.count / 45; for (let j = 0; j < 45; j++) { const a = j, b = (rows - 1) * 45 + j; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  let skin; if (!fine) skin = matter(S, C, 'skin', { map: wood, color: red, roughness: 0.36, env: 0.6 });
  else { skin = phys({ color: red, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.28 }, 0.8); skin.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;' + NOISE + SKIN).replace('#include <map_fragment>', 'diffuseColor.rgb=skin_(vO,diffuse);'); }; skin.customProgramCacheKey = () => 'apple'; }
  add(geo, skin, g).position.y = 0.40;
  const st = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .60, 0), new THREE.Vector3(.012, .76, 0), new THREE.Vector3(.05, .90, .01), new THREE.Vector3(.115, 1.0, .02)]), tg = new THREE.TubeGeometry(st, 14, 0.021, 8); { const q = tg.attributes.position; for (let i = 0; i < q.count; i++) { const k = clamp((q.getY(i) - 0.86) * 5) * 0.55 + 1, o = st.getPoint(clamp((q.getY(i) - 0.6) / 0.4)); q.setXYZ(i, o.x + (q.getX(i) - o.x) * k, q.getY(i), o.z + (q.getZ(i) - o.z) * k); } }
  add(tg, matter(S, C, 'bare', { map: wood, color: 0x3a2618, roughness: 0.8, env: 0.3 }), g); return g;
}

export function buildBoard(S, C, { from = -26, to = 150, fresh = false, wood = null, map = null } = {}) {
  const { bake, add } = S, group = new THREE.Group(); map = map || bake(2048, 1024, SLATE_MAP, { colorSpace: THREE.NoColorSpace, wrap: THREE.RepeatWrapping }); wood = wood || bake(1024, 1024, SURFACE.walnut);
  const slate = slateMaterial(S, C, { map, fresh }), plane = add(new THREE.PlaneGeometry(to - from, TOP - LOW + 0.2), slate, group, false, true); plane.position.set((from + to) / 2, (TOP + LOW) / 2, 0);

  /* frame and tray, one piece of wood along the whole wall */
  const rail = matter(S, C, 'wood', { map: wood, color: 0x7d7268, roughness: 0.62, env: 0.45, groove: 0, much: 0.55 }), shelf = matter(S, C, 'wood', { map: wood, color: 0x8b7f73, roughness: 0.62, env: 0.45, groove: 1, much: 1.0 });
  add(moulding([[-0.05, 0.56], [0.02, 0.56], [0.10, 0.545], [0.24, 0.50], [0.33, 0.44], [0.36, 0.36], [0.36, 0]], from, to, { turn: 0.17, uv: fresh ? 0.234 : 0.09 }), rail, group);
  add(moulding([[0.36, 0], [0.98, -0.012], [1.07, -0.035], [1.15, -0.060], [1.24, -0.058], [1.31, -0.025], [1.36, 0.035], [1.40, 0.075], [1.46, 0.092], [1.53, 0.082], [1.575, 0.035], [1.585, -0.02], [1.585, -0.20], [1.56, -0.25], [1.50, -0.275], [0, -0.275]], from, to, { turn: 0.41, uv: fresh ? 0.234 : 0.09 }), shelf, group);
  add(moulding([[-0.05, TOP + 0.80], [0.22, TOP + 0.78], [0.33, TOP + 0.72], [0.37, TOP + 0.62], [0.37, TOP + 0.16], [0.34, TOP + 0.10], [0.20, TOP + 0.03], [0.06, TOP - 0.02], [-0.05, TOP - 0.02]], from, to, { turn: 0.66 }), rail, group);
  if (!fresh) { const post = add(new RoundedBoxGeometry(0.62, TOP + 1.05, 0.42, 3, 0.05), rail, group); post.position.set(to + 0.22, (TOP + 0.55) / 2, 0.17); }            // here the board ends
  const wall = matter(S, C, 'bare', { map: wood, color: 0x23282a, roughness: 0.95, env: 0.15 }), w = add(new THREE.PlaneGeometry(to - from, 14), wall, group, false, true); w.position.set((from + to) / 2, -7.2, -0.06); const w2 = add(new THREE.PlaneGeometry(to - from, 10), wall, group, false, true); w2.position.set((from + to) / 2, TOP + 5.2, -0.06);
  return { group, wood, map, U: slate.userData.U };
}

/* stubs of chalk: [x, z, length, turn, roll] on the tray */
export function buildStubs(S, C, list, { r = 0.072, wood = null } = {}) {
  const pr = [[0, 0], [r * 0.55, 0.004], [r * 0.86, 0.022], [r, 0.06], [r, 0.5], [r, 0.94], [r * 0.9, 0.975], [r * 0.72, 0.995], [0, 1]], one = new THREE.LatheGeometry(pr.map(([x, y]) => new THREE.Vector2(x, y - 0.5)), 20), a = one.attributes, P = [], N = [], T = [], I = [], o = new THREE.Object3D(), v = new THREE.Vector3(), n = new THREE.Vector3();
  list.forEach(([x, z, len, turn, y = 0], k) => { o.position.set(x, y + r + 0.002 - (z > 1.08 && z < 1.28 ? 0.055 : 0.01), z); o.rotation.set(0, turn, PI / 2 + 0.02, 'YXZ'); o.scale.set(1, len, 1); o.updateMatrix(); for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrix); n.fromBufferAttribute(a.normal, i); n.y /= len; n.normalize().applyQuaternion(o.quaternion); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); T.push(a.uv.getX(i), a.uv.getY(i)); } for (let i = 0; i < one.index.count; i++) I.push(one.index.getX(i) + k * a.position.count); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, matter(S, C, 'chalk', { map: wood, color: new THREE.Color(...INK), roughness: 1, env: 0.12 })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}

/* the teacher's desk in front of the board, with two old books and the apple */
export function buildDesk(S, C, { wood }) {
  const { add, boxUV } = S, group = new THREE.Group(), top = matter(S, C, 'wood', { map: wood, color: 0x6b6057, roughness: 0.46, env: 0.7, much: 0.16 });
  const DESK = { x0: -5.5, x1: 13.5, z0: 2.9, z1: 17, y: -0.22 }, slab = boxUV(new RoundedBoxGeometry(DESK.x1 - DESK.x0, 0.55, DESK.z1 - DESK.z0, 4, 0.10), 0.07); add(slab, top, group).position.set((DESK.x0 + DESK.x1) / 2, DESK.y - 0.275, (DESK.z0 + DESK.z1) / 2);
  const still = new THREE.Group(); group.add(still);
  const a = book(S, C, { wood, w: 1.9, d: 2.7, h: 0.52, cover: 0x23221f }), b = book(S, C, { wood, w: 1.72, d: 2.45, h: 0.42, cover: 0x2f2b27 }); a.rotation.y = PI / 2 + 0.16; b.rotation.y = PI / 2 - 0.12; b.position.set(0.10, 0.52, -0.05); still.add(a, b);
  const apple = buildApple(S, C, { wood }); apple.position.set(0.28, 0.94, 0.05); apple.rotation.set(0.05, 0.6, -0.06); still.add(apple); still.position.set(5.0, DESK.y, 6.0);
  return { group, still, DESK };
}
