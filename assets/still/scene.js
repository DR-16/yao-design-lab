/* STILL · one needle, one thread, four cloths, four shirts. One take.

   Units: 1 = 1 mm at the scale of the yarns. The cloth lies in the plane z = 0, the seam runs along +x.
   While the cloth is a landscape, up is +z; when the camera has climbed until it looks straight down, the same
   plane is a wall in front of you, up is +y, and the last cloth turns out to be the front of a shirt on a rail.
   (The shirts are built in real millimetres and stand in this world at SCALE.)

   Film time t (MARKS, shared with the page; 14 screens of scroll = 1, the film ends at night[1]):
     hang     navy; the needle and its thread, looped as in the logo
     fall     it sinks, the loops draw tight, cloth rises, dusk turns into day
     near     down to the yarns
     stab     the point presses the cloth down and goes through, the eye follows, then the thread, then the knot stops it
     sweep    nothing moves but the light: one day passes over the stitch
     seam     along the seam to Hush, to Breath, to Whisper; at each the needle rests, and only the light goes on
     mark     up over Echo until the number fills the width; the thread runs out after the needle
     lift     up and back: four T-shirts
     no       four refusals; the sun stops at one shirt after the other, and that shirt hangs still
     night    the evening it was made, 20:08 to 22:07
   Then e = 0…1: down to the last hem, where the needle still sticks; the thread is tied off, cut, and lies as a butterfly again. */

import { createStage, THREE, PI, clamp, mix, ease, glide, NOISE } from '../lab/kit.js';
import { jersey, linen, paint, WEAVE } from './cloth.js';
import { LONG, EYE, THREAD, needleGeometry, threadGeometry, FRAME, PLY, butterfly, untie, radius } from './needle.js';
import { loadShirts, buildShirts, LIES_H, RAIL } from './shirts.js';

/* the seam: the needle goes down at 0, up at UP, then OVER the cloth for 3.4 mm, under it for 2.4 mm, and so on */
const UP = 2.4, OVER = 3.4, STEP = 5.8, LIPS = [30, 56, 82], NUMBER = [97, 5.4];
const SCALE = 20 / 150, FALL = 150, SIZE = 0.5;                      // the number is 20 wide on the cloth and 150 on the shirt; SIZE: the needle and its butterfly at the end
/* without motion: until this time of the scroll, show the picture of that time */
const STOPS = [[0.040, 0], [0.170, 0.090], [0.310, 0.245], [0.420, 0.343], [0.490, 0.452], [0.595, 0.555], [0.715, 0.655], [0.855, 0.795], [1.0225, 0.922], [1.086, 1.060], [1.131, 1.1145], [9, 2]];
const frozen = (t) => STOPS.find((s) => t < s[0])[1];
export const MARKS = { fall: [0.028, 0.165], near: [0.120, 0.190], touch: [0.182, 0.206], stab: [0.206, 0.268], pull: [0.268, 0.324], sweep: [0.360, 0.404],
  seam: [[0.406, 0.440], [0.464, 0.538], [0.570, 0.637]], mark: [0.673, 0.780], lift: [0.818, 0.908], no: [0.940, 1.022], night: [1.026, 1.176] };
/* where the point of the needle rests on the three cloths (a tall screen looks further ahead along the seam), always so that you see the thread go through its eye; and where it has gone when the number is read */
const REST = { from: 24.2, wide: [30.2, 53.2, 81.6], tall: [29.6, 47.2, 64.6], gone: 158 };
/* a journey with a soft start and a soft stop that never hurries in the middle */
const travel = (x, a, b) => { const u = clamp((x - a) / (b - a)), r = 0.3; return (u < r ? u * u / (2 * r) : u > 1 - r ? 1 - r - (1 - u) * (1 - u) / (2 * r) : u - r / 2) / (1 - r); };
const f = (x) => { const s = x.toFixed(4); return s.includes('.') ? s : s + '.'; };

/* ------------------------------------------------------------------ light
   one function for the sky, used by everything: what you see behind the cloth is also what lights it and what steel reflects */
const LIGHT = /* glsl */`
uniform vec3 uSun,uSunC,uZen,uHor,uGnd,uAmb; uniform vec2 uHaze; uniform vec4 uLens;       // uLens: focus distance, strength, how much sharp depth to spare
vec3 sky(vec3 d){ float e=d.z; vec3 c=mix(uZen,uHor,exp(-max(e,0.)*3.4)); float s=max(dot(d,uSun),0.); c+=uSunC*(.030*pow(s,5.)+.05*pow(s,60.)); return mix(c,uGnd,smoothstep(.02,-.30,e)); }
/* what every surface hands on: its light, squeezed so that edges between bright and dark come out smooth, and how far out of focus it is */
vec4 film(vec3 c, float blur){ c=min(max(c,vec3(0.)),vec3(6.)); return vec4(c/(1.+max(c.r,max(c.g,c.b))),blur); }
float lens(float dist){ float c=(dist-uLens.x)/max(dist,1e-3); return clamp(sign(c)*max(abs(c)-uLens.z,0.)*uLens.y,-1.,1.); }
vec3 air(vec3 c, vec3 P){ vec3 v=P-cameraPosition; float l=length(v); return mix(sky(normalize(vec3(v.xy/l,.03))),c,exp(-max(0.,l-uHaze.x)*uHaze.y)); }
/* soft shadow of a stick from a to b with radius r; the needle: pointed at a, like the real one */
float stick_(vec3 ro, vec3 rd, vec3 a, vec3 b, float r, float k, float point){ vec3 ba=b-a, oa=ro-a; float oad=dot(oa,rd), dba=dot(rd,ba), baba=dot(ba,ba), oaba=dot(oa,ba);
  vec2 th=vec2(-oad*baba+dba*oaba,oaba-oad*dba)/max(1e-4,baba-dba*dba); th.x=max(th.x,1e-4); th.y=clamp(th.y,0.,1.); r*=mix(1.,1.-.86*pow(1.-th.y,2.4),point); float d=length(a+ba*th.y-ro-rd*th.x)-r; float s=clamp(k*d/th.x+.5,0.,1.); return s*s*(3.-2.*s); }
float stick(vec3 ro, vec3 rd, vec3 a, vec3 b, float r, float k){ return stick_(ro,rd,a,b,r,k,0.); }
`;

/* where the cloth is: hills far from the seam, folded edges where one cloth lies over the next, and what the needle does to it */
const GROUND = NOISE + /* glsl */`
uniform vec4 uNeedle;     // x of the tip, x of the eye, height of both
uniform vec4 uPush;       // how strongly the cloth waves round the needle, depth of the dent at 0, height of the landscape, radius of the first hole
float swim(float x){ if(x<0.) return 1.65; if(x<${f(UP)}) return 1.65*cos(1.5708*x/${f(UP)}); float u=mod(x-${f(UP)},${f(STEP)}); return u<${f(OVER)}?-sin(3.14159*u/${f(OVER)}):sin(3.14159*(u-${f(OVER)})/${f(STEP - OVER)}); }        // before the first hole it lies over the needle like a tent
float lip(float d){ return d<=0.?0.:d<.5?sqrt(1.-(1.-d/.5)*(1.-d/.5)):exp(-pow((d-.5)/8.,2.)); }
uniform float uRise;   // height of the folded edges
uniform float uTail;   // where the thread ends: behind it the cloth has closed again
float lips(float x){ return uRise*(${LIPS.map((x) => `lip(x-${f(x)})`).join('+')}); }
float grip(float x){ return uPush.x*smoothstep(uNeedle.x+1.2,uNeedle.x-4.5,x)*(x<${f(UP)}?smoothstep(uNeedle.y-5.,uNeedle.y-2.2,x):smoothstep(uNeedle.y-8.,uNeedle.y+1.,x)); }
float hill(vec2 p){ vec2 q=p+vec2(9.*sin(p.y*.021+1.3),14.*sin(p.x*.018+.4)); 
  float a=.5+.5*sin(q.x*.050+q.y*.026+2.2*sin(q.y*.017)), b=.5+.5*sin(q.x*.031-q.y*.047+1.7+1.4*sin(q.x*.023)), c=.5+.5*sin(q.x*.017+q.y*.071+sin(q.x*.05)*.8);
  return 9.5*pow(a,1.7)+7.*pow(b,2.1)+3.4*c*c-3.; }
float ground(vec2 p){ float g=grip(p.x), y=p.y; float line=mix(uNeedle.w,uNeedle.z,clamp((p.x-uNeedle.y)/max(.1,uNeedle.x-uNeedle.y),0.,1.));
  float h=mix(lips(p.x),line+.66*swim(p.x),g*exp(-y*y/9.));
  float r2=dot(p,p); h-=uPush.y*(.55*exp(-r2/3.5)+.45*exp(-r2/26.)); if(uPush.w>.02) h-=1.5*smoothstep(uPush.w*1.05,uPush.w*.66,sqrt(r2));       // the hole is a real one: whatever goes in disappears behind its rim
  h+=.30*sin(p.x*.66+.30*y+1.3*sin(y*.11))*smoothstep(55.5,60.,p.x)*smoothstep(82.5,78.,p.x)*smoothstep(2.,9.,abs(y));
  float far=smoothstep(10.,60.,length(vec2(max(0.,abs(p.x-80.)-90.)*.8,y))); h+=uPush.z*hill(p)*far; return h; }`;

/* the same line in JavaScript, for the needle and the thread */
const lip = (d) => (d <= 0 ? 0 : d < 0.5 ? Math.sqrt(1 - (1 - d / 0.5) ** 2) : Math.exp(-(((d - 0.5) / 8) ** 2)));
const lipsAt = (x) => LIPS.reduce((s, l) => s + lip(x - l), 0), rise = { h: 1 }, over_ = (x) => rise.h * Math.max(lipsAt(x), (lipsAt(x - 0.7) + lipsAt(x) + lipsAt(x + 0.7) + lipsAt(x + 1.3)) / 4);
/* the same tent over the back of the needle: how high the cloth is there */
const tent = (x, y, tip, xe, k) => k * 0.66 * 1.65 * ease(tip + 1.2 - x, 0, 5.7) * ease(x, xe - 5, xe - 2.2) * Math.exp(-y * y / 9);

export function createStill(canvas, { phone = false, still = false, assets = '', marks = MARKS, debug = null } = {}) {
  const S = createStage(canvas, { phone, still, assets, budget: phone ? 1.3e6 : 2.6e6, fov: 28, near: 0.5, far: 900, exposure: 2.0, bloom: 0.16, glowFrom: 1.7, vignette: 0.22, blacks: [0.0010, 0.0012, 0.0020], clear: 0x0d141d, shadows: false, smooth: 0 });              // what the stage gets from here is smooth already
  const { renderer, scene, camera, cv, tex, view } = S, W = new THREE.Scene(), HF = THREE.HalfFloatType;
  const cargo = [loadShirts(assets + 'shirts.bin'), new THREE.TextureLoader().loadAsync(assets + 'wall.png')]; for (const c of cargo) c.catch(() => {});      // on their way while the first picture is being made; unpacked in furnish()

  /* uniforms shared by everything in the picture */
  const L = { uSun: { value: new THREE.Vector3(-0.5, 0.4, 0.5).normalize() }, uSunC: { value: new THREE.Vector3(1, 1, 1) }, uZen: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uGnd: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Vector3() }, uHaze: { value: new THREE.Vector2(0, 0.002) }, uLens: { value: new THREE.Vector4(100, 0, 0.02, 0) } };
  const G = { uRise: { value: 1 }, uNeedle: { value: new THREE.Vector4(0, -LONG, 0, 0) }, uPush: { value: new THREE.Vector4(0, 0, 1, 0) }, uTail: { value: 0 } };
  const N = { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3(0, 0, 1) }, uSlim: { value: new THREE.Vector2(0.50, 0.20) } };     // the needle as a stick, for its shadow
  const glsl = (vertexShader, fragmentShader, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...L, ...uniforms }, toneMapped: false, ...extra });
  const put = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; W.add(m); return m; };

  /* ---------------------------------------------------------------- sky */
  const dome = put(new THREE.SphereGeometry(1, 24, 16), glsl('varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
    LIGHT + 'varying vec3 vD; void main(){ gl_FragColor=film(sky(normalize(vD)),1.); }', {}, { side: THREE.BackSide, depthWrite: false, depthTest: false })); dome.renderOrder = -10;

  /* -------------------------------------------------------------- cloth */
  const size = phone ? 1024 : 2048, blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1), fabrics = { tJh: { value: blank }, tJa: { value: blank }, tJb: { value: blank }, tLh: { value: blank }, tLa: { value: blank }, tLb: { value: blank } }; blank.needsUpdate = true;
  const C3 = (a) => new THREE.Vector3(...a);
  const TYPES = {                                    // Hush, Breath, Whisper, Echo
    uDye: { value: [[0.80, 0.735, 0.63], [0.66, 0.565, 0.405], [0.345, 0.328, 0.286], [0.0165, 0.0340, 0.0700]].map(C3) }, uInk: { value: C3([0.50, 0.29, 0.27]) },
    uPitch: { value: [0.62, 0.66, 0.40, 0.50] }, uFar: { value: [0.58, 0.48, 0.76, 0.66] },
    uFeel: { value: [[1, 0, 1], [0.8, 0.10, 1], [0.10, 0.66, 0.7], [0.12, 0.012, 0]].map(C3) },          // fuzz, silk, how much daylight comes through
  };
  const [nc, ng] = cv(1024, 256), number = tex(nc, false);
  function drawNumber() { ng.clearRect(0, 0, 1024, 256); ng.fillStyle = '#fff'; ng.textAlign = 'center'; ng.textBaseline = 'middle'; ng.font = 'italic 500 168px "Cormorant Garamond",Georgia,serif'; ng.fillText('N° 001 / 100', 512, 128); number.needsUpdate = true; }
  drawNumber();

  const land = { uAt: { value: new THREE.Vector2(0, 0) }, uDense: { value: 14 }, uWide: { value: 240 } };
  const seg = phone ? 200 : 270, plane = new THREE.PlaneGeometry(2, 2, seg, Math.round(seg * 0.85));
  const cloth = put(plane, glsl(GROUND + /* glsl */`
    uniform vec2 uAt; uniform float uDense,uWide; varying vec3 vP,vN; varying vec2 vQ;
    void main(){ vec2 u=position.xy, p=uAt+sign(u)*(abs(u)*uDense+u*u*abs(u)*uWide); float h=ground(p), e=.05; 
      vN=normalize(vec3(h-ground(p+vec2(e,0.)),h-ground(p+vec2(0.,e)),e)); vP=vec3(p,h); vQ=p; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  LIGHT + GROUND + WEAVE + /* glsl */`
    uniform sampler2D tNum; uniform vec3 uInk,uSee[4]; uniform vec4 uBend; uniform vec4 uLoose[9]; uniform vec3 uTied; uniform vec3 uDye[4],uFeel[4]; uniform float uPitch[4],uFar[4]; uniform vec3 uA,uB,uBack; uniform vec2 uSlim; varying vec3 vP,vN; varying vec2 vQ;
    /* a needle never goes through a yarn, it finds the gap beside it: where is the nearest gap of this cloth? (knit: two per loop, in weave.js at these places; linen: between the yarns) */
    vec2 gap(vec2 c, bool lin, float p){ if(lin) return floor(c/p+.5)*p; vec2 L=vec2(p,.75*p), a=vec2(0.,.645), b=vec2(.5,.365); a=(floor(c/L-a+.5)+a)*L; b=(floor(c/L-b+.5)+b)*L; return dot(a-c,a-c)<dot(b-c,b-c)?a:b; }
    /* yarns are pushed aside by whatever goes through: look up the place they came from. R = how far they are pushed, H = the hole that stays open */
    vec2 part(vec2 p, vec2 c, vec2 g, float R, float H, inout float gone){ vec2 d=p-c; float r=length(d); if(r>R*7.||R<.01) return p; if(r<H*1.04) gone=max(gone,smoothstep(H*1.04,H*.72,r)); float w=exp(-max(0.,r-R)/(R*1.7)), r0=r<R?r*.30:r-.70*R*w; return c+(g-c)*w+d/max(r,1e-4)*max(0.,r0); }
    void main(){
      vec2 q=vQ, qx=dFdx(vQ), qy=dFdy(vQ); int k=q.x<${f(LIPS[0])}?0:q.x<${f(LIPS[1])}?1:q.x<${f(LIPS[2])}?2:3; bool lin=k==1;
      vec3 V=normalize(cameraPosition-vP), N=normalize(vN), T=normalize(vec3(1.,0.,0.)-N*N.x), B=cross(N,T); float dist=length(cameraPosition-vP), gone=0.;
      if(abs(q.y)<4.){ float pit=uPitch[k]; q=part(q,vec2(0.),gap(vec2(0.),lin,pit),uPush.w,uPush.w,gone); float n=floor((q.x-${f(UP)})/${f(STEP)}+.5);
        for(int i=0;i<2;i++){ float hx=${f(UP)}+(n+float(i))*${f(STEP)}-(i==1?${f(STEP - OVER)}:0.); if(hx<1.) continue; float R=hx<uNeedle.y?${f(THREAD * 1.6)}*smoothstep(-1.6,.2,hx-uTail):hx<uNeedle.x?.44*smoothstep(0.,7.,uNeedle.x-hx):0.; vec2 c=vec2(hx,0.); q=part(q,c,gap(c,lin,pit),R,hx<uNeedle.y?R*.92:R,gone); } }
      if(k==3){ vec2 p=q-vec2(${f(NUMBER[0])},${f(NUMBER[1])}); float m=1.-smoothstep(15.,34.,length(p)); vec3 e=vec3(1.,p), g=vec3(p.x*p.x,p.x*p.y,p.y*p.y)*m;      // the last cloth is already the front of a shirt: slightly curved
        vec2 b3=uBend.xz*p.x*p.x*p.x+uBend.yw*p.x*p.x*p.x*p.x, d3=3.*uBend.xz*p.x*p.x+4.*uBend.yw*p.x*p.x*p.x; mat2 J=mat2(uSee[0].y+(2.*uSee[1].x*p.x+uSee[1].y*p.y+d3.x)*m,uSee[2].y+(2.*uSee[3].x*p.x+uSee[3].y*p.y+d3.y)*m,uSee[0].z+(uSee[1].y*p.x+2.*uSee[1].z*p.y)*m,uSee[2].z+(uSee[3].y*p.x+2.*uSee[3].z*p.y)*m);
        q=vec2(${f(NUMBER[0])},${f(NUMBER[1])})+vec2(dot(uSee[0],e)+dot(uSee[1],g),dot(uSee[2],e)+dot(uSee[3],g))+b3*m; qx=J*qx; qy=J*qy; }
      float blur=lens(dist); Weave w=weave(lin,q,qx,qy,uPitch[k],V,uSun,T,B,N,(1.-smoothstep(.06,.70,abs(blur)))*smoothstep(.25,.55,N.z),uFar[k]);
      /* shadows of the needle and of the stitches */
      float veil=min(stick_(vP+N*.05,uSun,uA,uB,uSlim.x,9.,1.),stick(vP+N*.05,uSun,uB,uB+(uB-uA)*.6,uSlim.y,9.));
      if(q.y*uSun.y<0.&&vP.x>-8.){ float t=-vP.y/uSun.y, xh=vP.x+uSun.x*t, u=mod(xh-${f(UP)},${f(STEP)}); if(xh>max(${f(UP)},uTail)&&xh<uNeedle.y+1.5&&u<${f(OVER)}){ float s=u/${f(OVER)}*2.-1., g=grip(xh), z=lips(xh)+mix(${f(THREAD)}*1.1*(1.-pow(abs(s),6.)),.1,g), dz=abs(vP.z+uSun.z*t-z)*abs(uSun.y)/length(uSun.yz); veil*=mix(1.,smoothstep(${f(THREAD * 0.55)},${f(THREAD * 1.35)}+t*.12,dz),smoothstep(1.02,.9,abs(s))); } }
      float ao=1.; if(vP.x>max(1.,uTail)&&vP.x<uNeedle.y){ float u=mod(vP.x-${f(UP)},${f(STEP)}); if(u<${f(OVER)}) ao*=1.-.55*exp(-max(0.,abs(vP.y)-${f(THREAD * 0.8)})/.16)*(1.-grip(vP.x)); }
      ao*=1.-.5*exp(-max(0.,length(vP.xy)-uPush.w)/.5)*step(.02,uPush.w);
      /* and of the loose ends: from each point of uLoose with w = 1 a piece of thread goes to the next one; uTied is the knot */
      if(uTied.z>-5.&&(vP.x<4.||uLoose[0].w>.5)){ float near=1.; vec3 o=vP+N*.05; for(int i=0;i<9;i++){ bool last=i==8; if(!last&&uLoose[i].w<.5) continue; vec3 a=last?uTied:uLoose[i].xyz, b=last?uTied+vec3(.12,0.,.0):uLoose[i+1].xyz; float r=last?.46:.215; veil=min(veil,stick(o,uSun,a,b,r,10.));
        vec2 e=vP.xy-a.xy, g=b.xy-a.xy; float u=clamp(dot(e,g)/max(dot(g,g),1e-4),0.,1.); near=min(near,1.-.62*exp(-max(0.,length(e-g*u)-r*.7)/.20)*exp(-max(0.,mix(a.z,b.z,u)-vP.z-r)*2.2)); } ao*=near; }
      vec3 dye=uDye[k]*(.80+.40*w.tint)*(.94+.12*vn(q*1.7));
      vec2 nu=(q-vec2(${f(NUMBER[0])},${f(NUMBER[1])}))/vec2(20.,5.); float ink=textureGrad(tNum,nu+.5,qx/vec2(20.,5.),qy/vec2(20.,5.)).a; if(max(abs(nu.x),abs(nu.y))<.5) dye=mix(dye,uInk*(.8+.4*w.tint),ink);
      vec3 c=cloth(w,dye,uFeel[k],V,N,uSun,uSunC*veil,uAmb*(.62+.38*w.n.z),uBack,ao,lin); if(gone>0.) c*=mix(1.,.003,smoothstep(0.,.60,gone));
      gl_FragColor=film(air(c,vP),blur); }`,
  { ...G, ...N, ...land, ...TYPES, uBack: { value: new THREE.Vector3() }, uSee: { value: [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 0, 0]].map(C3) }, uBend: { value: new THREE.Vector4(0, 0, 0, 0) }, uLoose: { value: Array.from({ length: 9 }, () => new THREE.Vector4()) }, uTied: { value: new THREE.Vector3(0, 0, -9) }, ...fabrics, tNum: { value: number } },
  { blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: 1 }));
  const back = cloth.material.uniforms.uBack.value;

  /* ------------------------------------------------------------- needle */
  const needle = new THREE.Group(); W.add(needle); needle.matrixAutoUpdate = false;
  const steel = glsl(/* glsl */`uniform float uShort; centroid varying vec3 vP,vN; centroid varying float vZ; void main(){ vec3 p=position; vZ=p.z; p.z-=uShort*clamp((p.z-9.)/22.,0.,1.); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`,
    LIGHT + NOISE + /* glsl */`uniform vec3 uKeyDir; uniform float uGleam; centroid varying vec3 vP,vN; centroid varying float vZ;
    /* what polished steel sees: the sky, the cloth, one tall window and the dark edge beside it */
    vec3 room(vec3 r){ vec2 h=normalize(r.xy+1e-4), k=normalize(uKeyDir.xy); float a=dot(h,k), side_=h.x*k.y-h.y*k.x, e=smoothstep(-.45,.30,r.z); vec3 c=sky(r)*(.50+.22*a-.16*side_);
      c*=1.-.78*smoothstep(.86,.40,a)*smoothstep(-.70,-.02,a)*smoothstep(-.10,.45,side_)-.60*smoothstep(-.20,-.68,a)*smoothstep(-1.,-.78,a);
      c+=uSunC*(.45+.55*e)*(smoothstep(.70,.95,a)*.95+uGleam*(.085*smoothstep(-.6,.9,a)+.16*smoothstep(.30,.75,-side_)*smoothstep(-.35,.1,a))); c+=uSunC*.30*smoothstep(.88,.98,-a); return c; }
    void main(){ vec3 V=normalize(cameraPosition-vP), n=normalize(vN); n=normalize(n+.012*smoothstep(.030,.010,fwidth(vZ))*(vn(vec2(vZ*2.,atan(vN.y,vN.x)*40.))-.5)); vec3 r=reflect(-V,n); float nv=clamp(dot(n,V),0.,1.);
      vec3 c=room(r)*.6+room(normalize(r+vec3(.10,.0,.05)))*.2+room(normalize(r+vec3(-.10,.0,-.05)))*.2; vec3 F=mix(vec3(.60,.605,.62),vec3(.98),pow(1.-nv,5.)); c*=F;
      c+=uSunC*2.6*pow(max(0.,dot(r,uSun)),140.); gl_FragColor=film(c,lens(length(cameraPosition-vP))); }`,
    { uShort: { value: 0 }, uGleam: { value: 1 }, uKeyDir: { value: new THREE.Vector3(-0.75, -0.66, 0.1).normalize() } });
  { const g = needleGeometry(phone ? 0.062 : 0.05); for (const k of ['head', 'shaft']) { const m = new THREE.Mesh(g[k], steel); m.frustumCulled = false; needle.add(m); } }

  /* ------------------------------------------------------------- thread */
  const COUNT = 900, path = new Float32Array(COUNT * 4), pathT = new THREE.DataTexture(path, COUNT, 1, THREE.RGBAFormat, THREE.FloatType); pathT.minFilter = pathT.magFilter = THREE.NearestFilter; pathT.needsUpdate = true;
  const line = { tPath: { value: pathT }, uCount: { value: COUNT }, uThick: { value: THREAD }, uSide: { value: new THREE.Vector3(0, 1, 0) } };
  const rose = { value: new THREE.Vector3(0.62, 0.345, 0.325) }, twine = (rings, round, own = {}) => put(threadGeometry(rings, round), glsl(FRAME + PLY + /* glsl */`
    uniform float uThick,uBig; uniform vec3 uAway; centroid varying vec3 vP,vN0,vB0,vT; centroid varying float vS,vA;
    void main(){ vec3 P,T,N,B; float s; along(position.x,P,T,s); frame(T,N,B); float a=position.y+s*TURN, c=cos(a), k=sin(a); vec2 pl=ply(position.y); float end=smoothstep(0.,.004,position.x)*smoothstep(1.,.996,position.x);
      vP=P*uBig+uAway+(N*c+B*k)*uThick*pl.x*(.25+.75*end); vN0=N*c+B*k; vB0=B*c-N*k; vT=T; vS=s; vA=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  LIGHT + PLY + NOISE + /* glsl */`uniform vec3 uRose; uniform float uThick; centroid varying vec3 vP,vN0,vB0,vT; centroid varying float vS,vA;
    void main(){ vec2 pl=ply(vA); vec3 er=normalize(vN0), et=normalize(vB0), T=normalize(vT); float px=length(fwidth(vP))/uThick, soft=smoothstep(.60,.13,px);
      float dr=pl.y/pl.x*soft; vec3 n=normalize(er-et*dr*.95+T*dr*TURN*uThick*.8), V=normalize(cameraPosition-vP);
      float fib=(vn(vec2(vA*7.+vS*5.,vS*2.6))*.6+vn(vec2(vA*17.+vS*12.,vS*4.))*.4-.5)*soft; n=normalize(n+et*fib*.6);
      vec3 fd=normalize(T+et*.25); float nl=dot(n,uSun), lit=clamp((nl+.42)/1.42,0.,1.), gro=mix(.86,smoothstep(.60,.98,pl.x),soft); vec3 dye=uRose*(1.+fib*.45);
      vec3 amb=uAmb*(.95+.30*n.z); vec3 c=dye*(uSunC*lit*mix(.50,1.,gro)+amb*mix(.45,1.,gro)); c+=dye*dye*uSunC*.22*clamp(.6-nl,0.,1.)*mix(.6,1.,gro); float rim=pow(1.-clamp(dot(n,V),0.,1.),2.6); c+=dye*(uSunC*.5+amb*.6)*rim*.8;
      float tl=dot(fd,uSun), tv=dot(fd,V), hs=max(0.,sqrt(max(0.,1.-tl*tl))*sqrt(max(0.,1.-tv*tv))-tl*tv); c+=uSunC*pow(hs,22.)*.16*gro*step(0.,nl+.2)*mix(vec3(1.),uRose*2.2,.5);
      gl_FragColor=film(c,lens(length(cameraPosition-vP))); }`, { ...line, uRose: rose, uAway: { value: new THREE.Vector3() }, uBig: { value: 1 }, ...own }));
  const thread = twine(phone ? 1100 : 1700, phone ? 12 : 18);
  /* the knot at its end: a real one, tied from the same thread */
  const TIED = 160, tied = new Float32Array(TIED * 4); for (let i = 0; i < TIED; i++) { const a = i / (TIED - 1) * PI * 2 + 0.5, o = i * 4; tied[o] = 0.150 * (Math.sin(a) + 2 * Math.sin(2 * a)); tied[o + 1] = 0.150 * (Math.cos(a) - 2 * Math.cos(2 * a)); tied[o + 2] = -0.215 * Math.sin(3 * a); if (i) tied[o + 3] = tied[o - 1] + Math.hypot(tied[o] - tied[o - 4], tied[o + 1] - tied[o - 3], tied[o + 2] - tied[o - 2]); }
  const tiedT = new THREE.DataTexture(tied, TIED, 1, THREE.RGBAFormat, THREE.FloatType); tiedT.minFilter = tiedT.magFilter = THREE.NearestFilter; tiedT.needsUpdate = true;
  const knot = twine(phone ? 150 : 240, phone ? 12 : 16, { tPath: { value: tiedT }, uCount: { value: TIED }, uThick: { value: THREAD * 0.94 }, uSide: { value: new THREE.Vector3(0, 0, 1) } }), knotAt = knot.material.uniforms.uAway.value; knot.visible = false;

  /* ------------------------------------------------------------- loose fibres
     no yarn is clean: fine hairs lie on the cloth and stand off the thread. They live in a square that travels with the camera */
  const HAIRS = phone ? 700 : 2000, strand = (n) => { const g = new THREE.InstancedBufferGeometry(), v = [], ix = [], r = new Float32Array(n * 4); for (let i = 0; i <= 10; i++) v.push(i / 10, -1, 0, i / 10, 1, 0); for (let i = 0; i < 10; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } for (let i = 0; i < n * 4; i++) r[i] = S.rnd();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(r, 4)); g.setIndex(ix); g.instanceCount = n; return g; };
  const hairy = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };      // they leave the focus of what is behind them alone
  const HAIR_FS = LIGHT + 'varying vec3 vP,vC; varying float vA,vS; void main(){ vec3 V=normalize(cameraPosition-vP); float back=pow(max(0.,dot(-V,uSun)),2.); gl_FragColor=film(vC*(uSunC*vS*(.50+1.4*back)+uAmb),vA); }';
  const RIBBON = 'uniform float uPix; vec4 ribbon(vec3 a, vec3 b, float side, float wide, out float thin){ vec4 p=projectionMatrix*viewMatrix*vec4(a,1.), q=projectionMatrix*viewMatrix*vec4(b,1.); vec2 d=q.xy/q.w-p.xy/p.w; d.x*=uPix; d=normalize(d+1e-6); float px=wide*projectionMatrix[1][1]/p.w*uHigh; thin=clamp(px/1.1,0.,1.); px=max(px,1.1); p.xy+=vec2(-d.y/uPix,d.x)*side*px/uHigh*p.w; return p; }';
  const pix = { uPix: { value: 1.6 }, uHigh: { value: 900 } };
  const fluff = put(strand(HAIRS), glsl(LIGHT + GROUND + 'uniform float uHigh;' + RIBBON + /* glsl */`
    attribute vec4 aRnd; uniform vec2 uAt; uniform vec3 uDye[4],uFeel[4],uA,uB; uniform vec2 uSlim; varying vec3 vP,vC; varying float vA,vS;
    vec3 on(vec2 b, float s){ float a=aRnd.z*6.2832, l=mix(.4,1.9,aRnd.w*aRnd.w), bend=(fract(aRnd.w*7.3)-.5)*1.7, up=mix(.02,.26,fract(aRnd.z*11.7)); vec2 t=vec2(cos(a),sin(a)); s-=.5; vec2 p=b+t*s*l+vec2(-t.y,t.x)*(bend*s*s+.9*(fract(aRnd.x*31.)-.5)*s*s*s)*l; return vec3(p,ground(p)+.02+up*(aRnd.y>.80?s+.5:1.-4.*s*s)); }
    void main(){ const float S=30.; vec2 b=aRnd.xy*S; b+=S*floor((uAt-b)/S+.5); vec3 p=on(b,position.x), q=on(b,position.x+.08); int k=b.x<${f(LIPS[0])}?0:b.x<${f(LIPS[1])}?1:b.x<${f(LIPS[2])}?2:3; float thin; gl_Position=ribbon(p,q,position.y,.0060,thin); vP=p; vC=uDye[k]*1.05; float dist=length(cameraPosition-p), h=ground(b);
      vec3 n=normalize(vec3(h-ground(b+vec2(.3,0.)),h-ground(b+vec2(0.,.3)),.3)), o=p+vec3(0.,0.,.05); vS=min(stick_(o,uSun,uA,uB,uSlim.x,9.,1.),stick(o,uSun,uB,uB+(uB-uA)*.6,uSlim.y,9.))*smoothstep(-.10,.24,dot(n,uSun));
      vA=.55*thin*uFeel[k].x*smoothstep(0.,.15,position.x)*smoothstep(1.,.75,position.x)*smoothstep(14.,9.,length(b-uAt))*smoothstep(.7,1.8,length(b))*smoothstep(80.,35.,dist); if(vA<.01) gl_Position=vec4(0.,0.,2.,1.); }`, HAIR_FS, { ...G, ...N, ...land, ...TYPES, ...pix }, hairy)); fluff.renderOrder = 5;
  const halo = put(strand(phone ? 300 : 900), glsl(FRAME + 'uniform float uHigh;' + RIBBON + /* glsl */`
    attribute vec4 aRnd; uniform float uThick; uniform vec3 uRose; varying vec3 vP,vC; varying float vA,vS;
    vec3 off(float s){ vec3 P,T,N,B; float len; along(aRnd.x,P,T,len); frame(T,N,B); float a=aRnd.y*6.2832; vec3 o=N*cos(a)+B*sin(a), w=cross(T,o); float l=uThick*mix(1.0,3.6,aRnd.w*aRnd.w), lean=(fract(aRnd.z*5.3)-.5)*2.6; return P+o*(uThick*.84+s*l*(.70-.40*s*aRnd.z))+T*lean*l*s*.9+w*(fract(aRnd.z*9.1)-.5)*l*s*s*1.6; }
    void main(){ vec3 p=off(position.x), q=off(position.x+.08), c0=pt(floor(aRnd.x*(uCount-1.))).xyz, c1=pt(floor(aRnd.x*(uCount-1.))+1.).xyz; float thin; gl_Position=ribbon(p,q,position.y,uThick*.030,thin); vP=p; vC=uRose; vS=.85;
      vA=.60*thin*thin*smoothstep(1.05,.4,position.x)*step(fract(aRnd.w*17.31),length(c1-c0)*2.6); if(vA<.01) gl_Position=vec4(0.,0.,2.,1.); }`, HAIR_FS, { ...line, ...pix, uRose: rose }, hairy)); halo.renderOrder = 6;

  /* ------------------------------------------------ depth of field, own pass */
  const rt = (o) => new THREE.WebGLRenderTarget(4, 4, { type: HF, ...o }), full = rt({ samples: 4 }), half = rt({ depthBuffer: false }), soft = rt({ depthBuffer: false });
  const fcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fs = new THREE.Scene(), fq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fq.frustumCulled = false; fs.add(fq);
  const screen = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const px = { value: new THREE.Vector2() }, hp = { value: new THREE.Vector2() }, reach = { value: 20 };
  const OPEN = 'vec4 open_(vec4 c){ return vec4(c.rgb/max(1.-max(c.r,max(c.g,c.b)),.13),c.a); } ';
  const downM = screen(`uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv; ${OPEN}void main(){ vec4 a=texture2D(tSrc,vUv+uPx*vec2(-.5,-.5)),b=texture2D(tSrc,vUv+uPx*vec2(.5,-.5)),c=texture2D(tSrc,vUv+uPx*vec2(-.5,.5)),d=texture2D(tSrc,vUv+uPx*vec2(.5,.5));
    vec4 s=(a+b+c+d)*.25; float m=min(min(a.a,b.a),min(c.a,d.a)); gl_FragColor=vec4(open_(s).rgb,m<0.?m:s.a); }`, { tSrc: { value: full.texture }, uPx: px });
  const TAPS = phone ? 34 : 52;
  const softM = screen(`uniform sampler2D tSrc; uniform vec2 uPx; uniform float uR; varying vec2 vUv; void main(){ vec4 c=texture2D(tSrc,vUv); float r0=abs(c.a)*uR, w=1., near=0., turn=(mod(floor(gl_FragCoord.x),2.)+2.*mod(floor(gl_FragCoord.y),2.))*.6; vec3 s=c.rgb;
    for(int i=0;i<${TAPS};i++){ float f=float(i)+.5, r=sqrt(f/${TAPS}.)*uR, a=f*2.39996323+turn; vec4 q=texture2D(tSrc,vUv+vec2(cos(a),sin(a))*r*uPx); float rs=abs(q.a)*uR; if(q.a>c.a) rs=min(rs,r0*1.6); float m=smoothstep(r-1.2,r+1.2,rs); s+=q.rgb*m; w+=m; near+=m*step(q.a,-.015); }
    gl_FragColor=vec4(s/w,clamp(near*2.6/${TAPS}.,0.,1.)); }`, { tSrc: { value: half.texture }, uPx: hp, uR: reach });
  /* a pixel on an edge belongs to the sharper of its neighbours, otherwise every outline in focus would turn into steps; the pixel next to it is pure background and stays soft */
  const show = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), screen(`uniform sampler2D tSharp,tSoft; uniform vec2 uPx; uniform float uR; varying vec2 vUv; ${OPEN}float c(float x,float y){ return abs(texture2D(tSharp,vUv+vec2(x,y)*uPx).a); }
    void main(){ vec2 h=uPx; vec4 a=texture2D(tSharp,vUv), b=(texture2D(tSoft,vUv+h)+texture2D(tSoft,vUv-h)+texture2D(tSoft,vUv+vec2(h.x,-h.y))+texture2D(tSoft,vUv+vec2(-h.x,h.y)))*.25; float own=abs(a.a), lo=own, hi=own;
      for(int i=0;i<9;i++){ if(i==4) continue; float q=c(float(i%3)-1.,float(i/3)-1.); lo=min(lo,q); hi=max(hi,q); } float m=mix(lo,own,smoothstep(.86,.97,own/max(hi,1e-4)));
      gl_FragColor=vec4(mix(open_(a).rgb,b.rgb,max(smoothstep(.45,2.2,m*uR),b.a)),1.); }`,
    { tSharp: { value: full.texture }, tSoft: { value: soft.texture }, uPx: px, uR: reach })); show.frustumCulled = false; show.renderOrder = 999; show.material.depthTest = false; scene.add(show);
  const buf = new THREE.Vector2(); let bw = 0, bh = 0;
  function fit() {
    renderer.getDrawingBufferSize(buf); if (buf.x === bw && buf.y === bh) return; bw = buf.x; bh = buf.y; full.setSize(bw, bh); pix.uPix.value = bw / bh; pix.uHigh.value = bh; half.setSize(bw >> 1, bh >> 1); soft.setSize(bw >> 1, bh >> 1); px.value.set(1 / bw, 1 / bh); hp.value.set(1 / (bw >> 1), 1 / (bh >> 1)); reach.value = bh * 0.5 * 0.024; }
  const pass = (m, t) => { fq.material = m; renderer.setRenderTarget(t); renderer.render(fs, fcam); };
  /* The page asks how bright the picture is behind its own words, so that they can turn from ink to ivory by themselves at any window size.
     A few points of the picture, toned as they will appear, are read back without making the graphics card wait */
  const SPOTS = 4, NX = 16, NY = 6, probe = new THREE.WebGLRenderTarget(NX, NY * SPOTS, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), spots = Array.from({ length: SPOTS }, () => new THREE.Vector4()), gl = renderer.getContext(), pixels = new Uint8Array(NX * NY * SPOTS * 4); let tell = null, asked = false, newer = false, pack = null;
  const probeM = screen(`uniform sampler2D tSrc; uniform vec4 uSpot[${SPOTS}]; varying vec2 vUv;
    void main(){ float r=vUv.y*${SPOTS}., i=floor(r); vec4 s=uSpot[int(i)]; vec2 u=mix(s.xy,s.zw,vec2(vUv.x,r-i)), q=u-.5; vec3 c=texture2D(tSrc,u).rgb*(1.-dot(q,q)*.22)*${(S.renderer.toneMappingExposure / 0.6).toFixed(4)};
      c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c; gl_FragColor=vec4(sqrt(clamp(dot(c,vec3(.2126,.7152,.0722)),0.,1.)),0.,0.,1.); }`, { tSrc: { value: soft.texture }, uSpot: { value: spots } });
  function ask() {
    if (!tell || asked) { newer = true; return; } asked = true; newer = false; if (!pack) pack = gl.createBuffer(); pass(probeM, probe); renderer.setRenderTarget(probe);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack); gl.bufferData(gl.PIXEL_PACK_BUFFER, pixels.length, gl.STREAM_READ); gl.readPixels(0, 0, NX, NY * SPOTS, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); renderer.setRenderTarget(null);
    const look = async () => { await S.drawn(); if (gl.isContextLost()) return;                  // asked while the card is busy, the answer would hold up the page
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); asked = false;
      tell(spots.map((_, i) => { const v = []; for (let k = 0; k < NX * NY; k++) { const q = pixels[(i * NX * NY + k) * 4] / 255; v.push(q * q); } v.sort((a, b) => a - b); return [v[Math.round(v.length * 0.06)], v[Math.round(v.length * 0.94) - 1]]; })); if (newer) ask(); };      // the darkest and the brightest there, without the outliers
    setTimeout(look, 24);
  }
  function picture() { fit(); renderer.setRenderTarget(full); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(W, camera); pass(downM, half); pass(softM, soft); ask(); }

  /* ------------------------------------------------ the thread's own story */
  const bf = butterfly(phone ? 420 : 560), SLIP = 80, TAIL = (bf.n - 1 - bf.b) * bf.step, FRAMES = 64; let reel = [bf.p];      // on the way down the thread is half carried along and slips only SLIP mm
  const P = new THREE.Vector3();
  function put4(i, x, y, z, s) { const o = i * 4; path[o] = x; path[o + 1] = y; path[o + 2] = z; path[o + 3] = s; }
  /* once the head is through, both strands go down into one hole: close to the cloth they are drawn together */
  let pinch = 0; const throat = (o, z0) => { const w = mix(1, mix(0.30, 1, ease(path[o + 2] - z0, 0.1, 3.4)), pinch); path[o] *= w; path[o + 1] *= w; };
  /* in the air: the recorded picture k (0…1), hanging from the eye at E; the twist is counted from the eye */
  function hang(k, E) {
    const g = reel.length > 1 ? clamp(k) * (FRAMES - 1) : 0, i = Math.min(FRAMES - 2, Math.floor(g)), u = g - i, a = reel[i], b = reel[i + 1] || a, n = bf.n, mid = Math.round(bf.a / (n - 1) * (COUNT - 1));
    for (let j = 0; j < COUNT; j++) { const q = j / (COUNT - 1) * (n - 1), m = Math.min(n - 2, Math.floor(q)) * 3, v = q - m / 3, o = j * 4; for (let d = 0; d < 3; d++) path[o + d] = mix(mix(a[m + d], b[m + d], u), mix(a[m + 3 + d], b[m + 3 + d], u), v); path[o] += E.x; path[o + 1] += E.y; path[o + 2] += E.z; if (pinch > 0) throat(o, 0); }
    path[mid * 4 + 3] = 0; for (let j = mid + 1; j < COUNT; j++) { const o = j * 4; path[o + 3] = path[o - 1] + Math.hypot(path[o] - path[o - 4], path[o + 1] - path[o - 3], path[o + 2] - path[o - 2]); }
    for (let j = mid - 1; j >= 0; j--) { const o = j * 4; path[o + 3] = path[o + 7] - Math.hypot(path[o] - path[o + 4], path[o + 1] - path[o + 5], path[o + 2] - path[o + 6]); }
    pathT.needsUpdate = true;
  }
  const len = () => { path[3] = 0; for (let o = 4; o < COUNT * 4; o += 4) path[o + 3] = path[o - 1] + Math.hypot(path[o] - path[o - 4], path[o + 1] - path[o - 3], path[o + 2] - path[o - 2]); pathT.needsUpdate = true; };
  /* The thread runs double behind the eye, as when you really sew: the long end from the knot to the eye, the short end back the same way.
     It turns round the head of the needle at xa. side: +1 the long end, -1 the short one */
  const SHORT = 18.5, turnAt = (xe) => xe - 1.46;
  const beside_ = (x, xa) => { const d = xa - x; return d < 0.66 ? 0.66 * Math.sqrt(Math.max(0, 1 - (1 - Math.max(0, d) / 0.66) ** 2)) : mix(0.66, 0.20, ease(d, 1.3, 3.4)) * line.uThick.value / THREAD; };
  /* both strands use the same hole: they come together at every place where the thread goes through */
  const meet = (x) => { const u = (((x - UP) % STEP) + STEP) % STEP, d = Math.min(u, Math.abs(u - OVER), STEP - u); return mix(0.30, 1, ease(d, 0.05, 1.15)); };
  const level = (x, xe) => { const u = (x - UP) % STEP, over = x > UP && u < OVER, w = (x < UP ? x / UP : over ? u / OVER : (u - OVER) / (STEP - OVER)) * 2 - 1, near = clamp((x - (xe - 6.5)) / 4.5); return over_(x) + (over ? 1.12 : -1.7) * THREAD * (1 - Math.pow(Math.abs(w), 5)) * (1 - near * near) + near * 0.05; };
  /* where the short end comes out of the first hole and lies on the cloth, l mm from there */
  let high_ = () => 0;
  const lying = (l, d) => { const u = l / 14.5; return d === 0 ? -0.25 - 14.2 * u + 1.2 * Math.sin(u * 3.1) : d === 1 ? -0.36 - 4.6 * u * u + 1.5 * Math.sin(u * 5.2) * u : 0.24 + 0.62 * Math.sin(Math.min(1, u * 2.4) * PI) + 0.10 * u + high_(-0.25 - 14.2 * u, -4.6 * u * u); };
  function shortEnd(j, count, xe, length) { const xa = turnAt(xe); for (let i = 0; i < count; i++) { const v = i / (count - 1), s = length * (0.55 * v + 0.45 * v * v), x = xa - s, k = ease(s - xa, -0.35, 0.35), l = Math.max(0, s - xa), px = Math.max(0.02, x); put4(j + i, mix(px, lying(l, 0), k), mix(-beside_(px, xa) * meet(px), lying(l, 1), k), mix(level(px, xe), lying(l, 2), k), 0); } }
  /* being pulled in: the long end comes down from the air with its knot, goes through the hole to the eye and back; the short end is still sticking out and falls over */
  function pullIn(k, virtual, short, xe) {
    const g = clamp(k) * (FRAMES - 1), i = Math.min(FRAMES - 2, Math.floor(g)), u = g - i, a = reel[i], b = reel[i + 1] || a, n = bf.n, z = (j) => virtual + mix(a[j * 3 + 2], b[j * 3 + 2], u); let j0 = n - 1; while (j0 > bf.b + 1 && z(j0 - 1) > 0.1 + high_(0, 0)) j0--;
    const A = 430, B = 90; let j = 0; for (; j < A; j++) { const q = mix(n - 1, j0, j / (A - 1)), m = Math.min(n - 2, Math.floor(q)), v = q - m, o = j * 4; for (let d = 0; d < 3; d++) path[o + d] = mix(mix(a[m * 3 + d], b[m * 3 + d], u), mix(a[m * 3 + 3 + d], b[m * 3 + 3 + d], u), v); path[o + 2] += virtual; throat(o, high_(0, 0)); }
    const xa = turnAt(xe), up_ = ease(xa, 0.6, 2.0);
    for (; j < A + B; j++) { const v = (j - A) / (B - 1), o = j * 4, w = 1 - Math.abs(2 * v - 1), x = Math.max(0.02, xa * (1 - (1 - w) ** 1.6)), sd = v < 0.5 ? 1 : -1; path[o] = mix(Math.sin(v * PI) * Math.max(0.2, xe) * 0.9, x, up_); path[o + 1] = mix(0.3 * v, sd * beside_(x, xa), up_); path[o + 2] = mix(-1.8 * Math.sin(Math.min(1, w * 4) * PI / 2), level(x, xe), up_); }
    const fall_ = 1 - ease(short, 16, 40); for (; j < COUNT; j++) { const v = (j - A - B) / (COUNT - 1 - A - B), o = j * 4, l = v * short; path[o] = mix(-0.01 * l, lying(l, 0), fall_); path[o + 1] = mix(-0.20 * (1 + 1.2 * ease(l, 0.2, 3.2)), lying(l, 1), fall_); path[o + 2] = mix(l + high_(0, 0), lying(l, 2), fall_); }
    len();
  }
  /* on the seam, the eye at xe; `run` mm of thread lie behind it */
  function seam(xe, run) {
    const M1 = COUNT - 260, xa = turnAt(xe), x0 = Math.max(0.02, xe - run), from = xa - SHORT;
    for (let j = 0; j < M1; j++) { const v = j / (M1 - 1), x = mix(x0, xa, 1 - Math.pow(1 - v, 1.35)); put4(j, x, beside_(x, xa) * meet(x) * Math.max(ease(x, from, from + 2.5), from < 0 ? 1 : 0), level(x, xe), 0); }
    shortEnd(M1, COUNT - M1, xe, SHORT);
    len(); const s0 = x0 * 1.12; for (let o = 3; o < COUNT * 4; o += 4) path[o] += s0;                            // the twist belongs to the cloth, not to the part of the thread that is drawn
  }

  /* tell the cloth where the loose ends are, for their shadows */
  function loose(out, landed) {
    const L9 = cloth.material.uniforms.uLoose.value, put = (i, j, w) => L9[i].set(path[j * 4], path[j * 4 + 1], path[j * 4 + 2], w); for (const v of L9) v.w = 0; if (!out) return;
    let from = 520; if (!landed) { put(0, 0, 1); put(1, 215, 1); put(2, 429, 0); } else { from = COUNT - 260; while (from < COUNT && path[from * 4] > -0.1) from++; if (from > COUNT - 6) return; }
    for (let i = 0; i < 6; i++) put(3 + i, Math.round(mix(from, COUNT - 1, i / 5)), i < 5 ? 1 : 0);
  }

  /* The end. When the last shirt comes back, the needle still sticks in its hem and the thread runs into the last stitch, its wings hanging down.
     Then the knot is drawn tight, the thread is cut, its end curls up and the wings lift: the same picture as at the beginning, lying down.
     Everything is measured from the eye of the needle, in its own millimetres: x right, y away from you, z up */
  const HEM = [-1.35, -29.4], cut = (() => { let j = bf.n - 1; while (j > bf.b && bf.p[j * 3] < 0) j--; return j; })(), slack = new Float32Array(bf.p);
  { const q = new THREE.Vector3(), at = (j) => { const x = bf.p[j * 3], z = bf.p[j * 3 + 2], g = -0.20 * Math.sign(x) * ease(Math.abs(x), 0.5, 12), c = Math.cos(g), k = Math.sin(g); return q.set(x * c - z * k, 0, z * c + x * k); };
    for (let j = 0; j <= cut; j++) { at(j); slack[j * 3] = q.x; slack[j * 3 + 2] = q.z; }
    const p0 = at(cut).clone(), p1 = at(cut - 3).clone().sub(p0).normalize(), run = new THREE.CubicBezierCurve3(p0, p0.clone().addScaledVector(p1, -11), new THREE.Vector3(HEM[0] - 13, 0, HEM[1] + 6), new THREE.Vector3(HEM[0], 0, HEM[1]));
    for (let j = cut + 1; j < bf.n; j++) { run.getPointAt((j - cut) / (bf.n - 1 - cut), q); slack[j * 3] = q.x; slack[j * 3 + 1] = 0; slack[j * 3 + 2] = q.z; } }
  let posed = -1;
  function settle(e, l, gx, gz) {
    const w = room.position, k = l.k, R = THREAD * k, X0 = l.x, Y0 = l.y, NEEDLE = 0.50 * k + 2.1 * R, n = bf.n, key = clamp(e, 0.5, 0.95);
    if (posed !== key) { posed = key; const taut = ease(e, 0.50, 0.60), wings = glide(e, 0.68, 0.92); let s = 0, q3 = [0, 0, 0];
      const where = (m, out) => { const o = m * 3; for (let d = 0; d < 3; d++) { const tail = m > cut ? (m - cut) / (n - 1 - cut) : 0, open = m > cut ? glide(e, 0.66 - 0.02 * tail, 0.90 - 0.06 * tail) : wings; let v = slack[o + d]; if (tail && d === 0) v *= 1 - 0.42 * taut * Math.sin(tail * PI); out[d] = mix(v, bf.p[o + d], open); } return out; }, A = [0, 0, 0], B = [0, 0, 0];
      for (let j = 0; j < COUNT; j++) {
        const f_ = j / (COUNT - 1) * (n - 1), m = Math.min(n - 2, Math.floor(f_)), v = f_ - m; where(m, A); where(m + 1, B); for (let d = 0; d < 3; d++) q3[d] = mix(A[d], B[d], v); const [bx, by, bz] = q3, x = X0 + bx * k, y = Y0 + bz * k, hole = 1 - ease(Math.hypot(bx, bz), 0.5, 2.6);
        const rest_ = mix(R * (1.0 + 2.0 * (1 - ease(by, -1.6, 1.2))), NEEDLE - by * k * 0.95, hole), into = f_ > n - 9 ? (1 - ease(e, 0.655, 0.70)) * ease(f_, n - 9, n - 1) : 0, z = l.height(x, y) + mix(Math.max(R * 1.05, rest_), -R * 1.3, into), o = j * 4;
        path[o] = w.x + x * SCALE; path[o + 1] = w.y + y * SCALE; path[o + 2] = w.z + z * SCALE; if (j) s += Math.hypot(path[o] - path[o - 4], path[o + 1] - path[o - 3], path[o + 2] - path[o - 2]) / SIZE; path[o + 3] = s;
      }
      pathT.needsUpdate = true; }
    /* the needle lies on its thread, the point has gone into the hem */
    const top = [X0, Y0, l.height(X0, Y0) + NEEDLE], ty = Y0 - EYE * k, tz = l.height(X0, ty) - 1.7, y1 = top[1] - ty, z1 = top[2] - tz, len = Math.hypot(y1, z1);
    thread.material.uniforms.uAway.value.set(gx * SCALE, 0, gz * SCALE); thrust(w.x + (X0 + gx) * SCALE, w.y + ty * SCALE, w.z + (tz + gz) * SCALE, 0, -y1 / len, -z1 / len, 0, SIZE);
    rail.R.uA.value.set(X0, ty, tz); rail.R.uB.value.set(X0, ty + y1 * LONG / EYE, tz + z1 * LONG / EYE); rail.R.uDone.value = ease(e, 0.68, 0.90);
    { const kx = X0 + (HEM[0] - 0.2) * k, ky = Y0 + HEM[1] * k, tie = ease(e, 0.56, 0.64); knot.visible = tie > 0.01; knot.material.uniforms.uBig.value = 0.70 * tie; knot.material.uniforms.uThick.value = R * SCALE * 1.05 * tie; knotAt.set(w.x + (kx + gx) * SCALE, w.y + ky * SCALE, w.z + (l.height(kx, ky) + 2.4 + gz) * SCALE); }
  }

  /* ---------------------------------------------------------------- pose */
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), up = new THREE.Vector3(), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  /* stand at `d` from the point, `yaw` to the right of looking along +y, `el` above the cloth; `round`: then walk round it, about the axis that is upright on the wall */
  const AXIS = new THREE.Vector3(0, 1, 0);
  function stand(x, y, z, d, yaw, el, round = 0) { const c = Math.cos(el), s = Math.sin(el); aim.set(x, y, z); eye.set(x - Math.sin(yaw) * c * d, y - Math.cos(yaw) * c * d, z + s * d); up.set(Math.sin(yaw) * s, Math.cos(yaw) * s, c); if (round) { eye.sub(aim).applyAxisAngle(AXIS, round).add(aim); up.applyAxisAngle(AXIS, round); } camera.position.copy(eye); camera.up.copy(up); camera.lookAt(aim); }
  /* put the needle: tip at (x, y, z), pointing along the direction from its head to its tip */
  function thrust(x, y, z, dx, dy, dz, short = 0, size = 1) { Z.set(-dx, -dy, -dz).normalize(); X.set(1, 0, 0); if (Math.abs(Z.x) > 0.9) X.set(0, 0, 1); Y.crossVectors(Z, X).normalize(); X.crossVectors(Y, Z); M.makeBasis(X, Y, Z); M.scale(P.setScalar(size)); M.setPosition(x, y, z); needle.matrix.copy(M); needle.matrixWorldNeedsUpdate = true; steel.uniforms.uShort.value = short;
    const l = (LONG - short) * size; N.uA.value.set(x, y, z); N.uB.value.set(x + Z.x * l, y + Z.y * l, z + Z.z * l); }


  /* ------------------------------------------------- the rail, when it is there */
  let rail = null, woven = false, lit = false; const room = new THREE.Group(); room.scale.setScalar(SCALE); room.visible = false; W.add(room);
  const breath_ = () => new Promise((ok) => setTimeout(ok, 24));             // between two pieces of work, so scrolling never waits for both
  async function furnish() {
    const d = await cargo[0]; await breath_();
    const r = buildShirts(S, d, { L, LIGHT, TYPES, fabrics, number, scale: SCALE, phone });
    await breath_(); r.wallU.tWall.value = await cargo[1]; r.stencil(); room.add(r.group); await breath_();
    r.shirts[3].u.uShift.value.set(NUMBER[0], NUMBER[1] + 300 * SCALE); room.position.set(NUMBER[0] - r.mark.x * SCALE, NUMBER[1] - r.mark.y * SCALE, -r.mark.z * SCALE); room.updateMatrixWorld(true); r.R.uRoom.value.set(room.position.x, room.position.y, room.position.z, SCALE);
    { /* the resting place: the eye of the needle lies here, its point goes into the last hem. Two maps say how far the thread is from every place: as it lies at the end (r), as it hangs before that (g) */
      const k = SIZE / SCALE, at = r.on(66, -607), wide = 208, high = wide * LIES_H, down = 38, u = 66; r.last = { x: at.x, y: at.y, z: at.z, u, k, height: r.relief([at.x - wide / 2, at.y - down - high / 2, at.x + wide / 2, at.y - down + high / 2], 48, 48) };
      const N_ = 200, pts = []; for (let i = 0; i < N_; i++) { const j = Math.round(i / (N_ - 1) * (bf.n - 1)) * 3; pts.push(new THREE.Vector4(bf.p[j] * k, bf.p[j + 2] * k + down, slack[j] * k, slack[j + 2] * k + down)); }
      r.R.tLies.value = paint(S, phone ? 256 : 512, phone ? 256 : 512, `uniform vec4 q[${N_}]; float seg(vec2 p, vec2 a, vec2 b){ p-=a; b-=a; p-=b*clamp(dot(p,b)/max(dot(b,b),1e-6),0.,1.); return dot(p,p); }
        void main(){ vec2 p=(vUv-.5)*vec2(${wide}.,${high.toFixed(2)}), m=vec2(1e9); for(int i=0;i<${N_ - 1};i++) m=min(m,vec2(seg(p,q[i].xy,q[i+1].xy),seg(p,q[i].zw,q[i+1].zw))); gl_FragColor=vec4(sqrt(m)/12.,0.,1.); }`, { q: { value: pts } }, { type: HF });
      r.R.uLies.value.set(at.x, at.y - down, wide, 0); r.R.uPool.value.set(at.x - 30, at.y - 10, 250, 0);
    }
    renderer.setRenderTarget(full); const p = renderer.compileAsync(r.group, camera, W); renderer.setRenderTarget(null); await p; await breath_();
    await rehearse(r.group);                                  // everything goes to the graphics card now, not in the middle of a move
    rail = r; S.touch();
  }

  /* ------------------------------------------------------------- the light
     a state = [zenith, horizon, ground, ambient, sun, direction of the sun (degrees round, degrees up), haze from, haze] */
  const SKY = {
    night: [[0.0135, 0.0212, 0.0325], [0.0225, 0.0345, 0.0510], [0.0085, 0.0130, 0.0205], [0.050, 0.070, 0.100], [0.95, 0.90, 0.84], [222, 41], 165, 0.030],
    dawn: [[0.030, 0.042, 0.062], [0.40, 0.235, 0.185], [0.05, 0.05, 0.06], [0.070, 0.078, 0.100], [1.25, 0.88, 0.60], [168, 24], 120, 0.0085],
    day: [[0.46, 0.44, 0.40], [0.95, 0.74, 0.50], [0.42, 0.36, 0.28], [0.125, 0.142, 0.172], [1.75, 1.36, 0.98], [149, 18.5], 30, 0.0035],
    noon: [[0.50, 0.49, 0.46], [1.00, 0.80, 0.56], [0.44, 0.38, 0.30], [0.150, 0.165, 0.190], [1.70, 1.40, 1.06], [92, 40], 30, 0.0035],
    low: [[0.42, 0.36, 0.30], [1.05, 0.68, 0.38], [0.40, 0.31, 0.22], [0.120, 0.122, 0.140], [1.95, 1.22, 0.70], [38, 15], 30, 0.0040],
    seam: [[0.46, 0.44, 0.40], [0.95, 0.76, 0.53], [0.42, 0.36, 0.28], [0.130, 0.144, 0.170], [1.72, 1.36, 1.00], [52, 23], 40, 0.0040],
    window: [[0.42, 0.41, 0.39], [0.95, 0.78, 0.56], [0.40, 0.35, 0.28], [0.100, 0.106, 0.118], [0.42, 0.34, 0.26], [60, 26], 40, 0.0040],
    silk: [[0.44, 0.43, 0.41], [0.92, 0.76, 0.55], [0.40, 0.35, 0.28], [0.105, 0.115, 0.132], [0.65, 0.53, 0.40], [20, 30], 60, 0.0018],
    silk2: [[0.44, 0.43, 0.41], [0.92, 0.76, 0.55], [0.40, 0.35, 0.28], [0.105, 0.115, 0.132], [0.65, 0.53, 0.40], [110, 30], 60, 0.0018],
    ink: [[0.30, 0.31, 0.33], [0.60, 0.53, 0.43], [0.10, 0.11, 0.13], [0.200, 0.215, 0.235], [1.75, 1.45, 1.14], [82, 30], 160, 0.0010],
    end: [[0.050, 0.070, 0.100], [0.110, 0.135, 0.170], [0.014, 0.020, 0.030], [0.080, 0.092, 0.116], [0.86, 0.74, 0.62], [138, 36], 400, 0.001],
    room: [[0.30, 0.31, 0.33], [0.60, 0.53, 0.43], [0.10, 0.11, 0.13], [0.250, 0.245, 0.240], [1.66, 1.36, 1.03], [147.8, 34], 400, 0.0010],
  };
  /* [[time, state], …] → the state at t, always moving softly; colours change by ratio, angles and lengths by difference */
  const deepMix = (a, b, k, ratio) => (Array.isArray(a) ? a.map((x, i) => deepMix(x, b[i], k, ratio)) : ratio ? Math.exp(mix(Math.log(a + 1e-3), Math.log(b + 1e-3), k)) - 1e-3 : mix(a, b, k));
  function keyed(states, list, t) { let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++; const a = states[list[i][1]], b = states[list[i + 1][1]], k = ease(t, list[i][0], list[i + 1][0]); return a.map((v, n) => deepMix(v, b[n], k, Array.isArray(v) && v.length === 3)); }
  function sky(t) {
    const s = keyed(SKY, DAY, t); L.uZen.value.fromArray(s[0]); L.uHor.value.fromArray(s[1]); L.uGnd.value.fromArray(s[2]); L.uAmb.value.fromArray(s[3]); L.uSunC.value.fromArray(s[4]);
    const az = s[5][0] * PI / 180, up = s[5][1] * PI / 180; L.uSun.value.set(Math.cos(az) * Math.cos(up), Math.sin(az) * Math.cos(up), Math.sin(up)); L.uHaze.value.set(s[6], s[7]);
  }
  /* the room with the rail: [window, what the walls give back, sun, towards the sun (x, y to z = 1), patch of sun on the wall: middle, size] */
  const ROOMS = {
    day: [[2.45, 2.50, 2.60], [3.20, 2.92, 2.56], [1.58, 1.30, 0.99], [-1.25, 0.79], [-120, -165, 2800, 1610]],
    gold: [[2.20, 1.90, 1.56], [3.90, 3.02, 2.08], [2.10, 1.16, 0.50], [-1.62, 0.30], [180, -90, 2700, 1500]],
    rose: [[0.90, 0.62, 0.62], [1.30, 0.80, 0.70], [0.60, 0.22, 0.12], [-1.80, 0.10], [420, 60, 2700, 1400]],
    blue: [[0.46, 0.58, 0.84], [0.62, 0.62, 0.74], [0.0005, 0.0005, 0.0005], [-0.95, 0.42], [420, 60, 2700, 1400]],
    dusk: [[0.255, 0.375, 0.60], [0.34, 0.42, 0.60], [0.0005, 0.0005, 0.0005], [-0.80, 0.55], [420, 60, 2700, 1400]],
  };
  const K = marks, DAY = [[0, 'night'], [mix(...K.fall, 0.50), 'night'], [K.near[0] + 0.022, 'dawn'], [K.near[1], 'day'], [K.sweep[0], 'day'], [mix(...K.sweep, 0.5), 'noon'], [K.sweep[1] - 0.004, 'low'],
    [K.seam[0][1], 'seam'], [K.seam[1][0], 'seam'], [mix(...K.seam[1], 0.62), 'window'], [K.seam[2][0], 'window'], [mix(...K.seam[2], 0.72), 'silk'], [K.mark[0] + 0.004, 'silk2'], [mix(...K.mark, 0.45), 'ink'], [mix(...K.mark, 0.88), 'ink'], [K.mark[1], 'room'], [K.night[0], 'room'], [mix(...K.night, 0.5), 'end']];
  const at = (k) => mix(...K.night, k), HOURS = [[0, 'day'], [K.night[0], 'day'], [at(0.13), 'gold'], [at(0.325), 'gold'], [at(0.455), 'rose'], [at(0.63), 'rose'], [at(0.78), 'blue'], [K.night[1], 'dusk']];

  /* ------------------------------------------------------------ the camera
     a pose = [x, y, z of what it looks at, distance, turn, height angle, slide x, slide y, focus distance, blur, walk round] */
  const blend = (a, b, k) => Array.from({ length: 11 }, (_, i) => i).map((i) => { const v = a[i] || 0, w = b[i] || 0; return i === 3 || i === 8 ? Math.exp(mix(Math.log(v), Math.log(w), k)) : mix(v, w, k); });
  const E = new THREE.Vector3(); let swing = [0, 0, 0, 0].map(() => ({ a: 0, v: 0, b: 0, w: 0, c: 0, u: 0, off: 0, push: 0, on: false })), speed = 0, goal = 0, rush = 0, rest = true, matched = 0, opening = still ? 1 : 0; const lean = { x: 0, y: 0, tx: 0, ty: 0 };

  const ctl = S.run((dt, now) => {
    let { t } = now; const { W: w, H: h, aspect, stacked } = now, e = still ? (now.e < 0.5 ? 0 : Math.max(1, now.e)) : now.e, D = debug || {}; if (still) t = frozen(t);
    const tall = stacked || aspect < 1.05, tan = Math.tan(14 * PI / 180), mm = Math.min(h * 0.01425, w * 0.0193), far = h / mm / (2 * tan), side = stacked ? -0.285 : -0.135, high = stacked ? -0.10 : 0;      // mm = pixels per millimetre in the first picture, the same sum as --mm in the page
    camera.fov = 28;

    /* the last cloth is the front of the last shirt: same place, same yarns. From then on we are in the room. renewed: the evening has got to 21:55, the needle sticks in the last hem */
    const swap = ease(t, K.mark[1], K.mark[1] + 0.012), there = !!rail && swap > 0, hour = clamp((t - K.night[0]) / (K.night[1] - K.night[0])), renewed = there && hour > 0.60;
    rise.h = G.uRise.value = 1 - ease(t, mix(...K.mark, 0.45), K.mark[1]);         // before the last cloth becomes the shirt it lies flat

    /* --- the needle and the thread ---
       The point comes down, presses the cloth down 0.85 mm and goes through. Until then the cloth sinks exactly as far as the point does. */
    const fall = glide(t, ...K.fall), touch = ease(t, ...K.touch), stab = ease(t, ...K.stab) * 0.35 + clamp((t - K.stab[0]) / (K.stab[1] - K.stab[0])) * 0.65, pull = clamp((t - K.pull[0]) / (K.pull[1] - K.pull[0])), slide = pull * pull * (3 - 2 * pull), LEN = 20;
    const tip = mix(mix(FALL, 1.6, fall), -0.85, touch) - 40.15 * stab, through = ease(-(tip + LONG), -0.3, 1.2); E.set(0, 0, tip + EYE);
    const dent = (t < K.stab[0] ? Math.max(0, -tip) : 0.85 * (1 - ease(t, K.stab[0], K.stab[0] + 0.010))) + 0.40 * ease(t, K.stab[0], K.stab[0] + 0.012) * (1 - ease(t, K.stab[1] - 0.012, K.pull[1])), at = stab > 0 ? clamp(-tip - dent, 0, LONG) : 0;
    /* then it lies in the seam: xt is where its point is, xe its eye. It travels and rests, travels and rests, and at the end it runs ahead and out of the picture */
    const out = t > K.pull[0] + 0.004, stops = tall ? REST.tall : REST.wide; let xt = 0; if (out) { xt = mix(-7, REST.from, ease(t, K.pull[0] + 0.004, K.pull[1] + 0.012)); K.seam.forEach((m, i) => { xt = mix(xt, stops[i], travel(t, ...m)); }); xt = mix(xt, REST.gone, ease(t, K.mark[0], mix(...K.mark, 0.92))); }
    const xe = xt - LEN + (LONG - EYE), deep = out ? -4 * (1 - ease(xt, -5, 1.2)) : 0;                               // under the cloth it comes up only just before the next hole
    G.uNeedle.value.set(out ? xt : -200, out ? xe : -240, zAt(xt - 3), zAt(xe));
    G.uPush.value.set(out ? ease(t, K.pull[0] + 0.004, K.pull[0] + 0.020) : 0, dent, 1, stab <= 0 ? 0 : t < K.pull[0] + 0.004 ? Math.max(0.02, mix(mix(radius(at) + 0.02, 0.88, ease(at, 31.8, 34.8)), 0.47, through)) : mix(0.47, THREAD * 1.25, ease(t, K.pull[1] - 0.02, K.pull[1])));
    N.uSlim.value.y = out ? -9 : 0.20;                                                        // the thread above the eye throws a shadow only while it hangs
    if (!out) { thrust(0, 0, tip, 0, 0, -1); } else thrust(xt, 0, zAt(xt - 3) + deep, LEN, 0, zAt(xt - 3) - zAt(xe), LONG - LEN);
    { const k = G.uPush.value.x, a = xt, b = xe; high_ = (x, y) => tent(x, y, a, b, k); }
    line.uThick.value = THREAD; line.uSide.value.set(0, 1, 0); pinch = out ? 1 : through;
    const landed = t >= K.pull[1], virtual = out ? mix(-41 + EYE, -TAIL + 0.3, slide) : tip + EYE;
    const behind = mix(62, 1.6, ease(t, mix(...K.mark, 0.18), mix(...K.mark, 0.90))); G.uTail.value = landed ? Math.max(0, xe - behind) : 0;
    if (!renewed) if (landed) seam(xe, behind); else if (out && reel.length > 1) pullIn((SLIP * fall + EYE - virtual) / (SLIP + EYE + TAIL), virtual, mix(90, SHORT - turnAt(xe), slide), xe); else { E.z = virtual; hang((SLIP * fall + Math.max(0, EYE - virtual)) / (SLIP + EYE + TAIL), E); }
    knot.material.uniforms.uBig.value = 1; knot.material.uniforms.uThick.value = THREAD * 0.94; knot.visible = out && t < K.mark[0]; loose(out, landed); { const z = 0.42 + high_(0, 0); if (landed) knotAt.set(0, 0, z); else knotAt.set(path[0], path[1], Math.max(path[2], z)); } cloth.material.uniforms.uTied.value.copy(knotAt); if (!knot.visible) cloth.material.uniforms.uTied.value.z = -9;

    /* --- the camera --- */
    const zE = tip + EYE, open = [0, 0, zE - 15.6, far, 0, 0, 0, 0, far, 2.6], over = [0, 0, zE - 24, stacked ? 150 : 112, -0.06, 0.055, side, stacked ? -0.02 : -0.03, stacked ? 150 : 112, 2.4];
    const close = [0, 0, 2.4, stacked ? 27 : 23, -0.34, 0.25, side, stacked ? -0.16 : -0.10, stacked ? 26.5 : 22.6, 2.1], down = [0, 0, 1.5, stacked ? 23 : 19.5, -0.30, 0.31, side, stacked ? -0.16 : -0.10, stacked ? 22.6 : 19.2, 2.1];
    const seen = tall ? [9.7, 0.6, 0.2, 62, 0.95, 0.80, 0, -0.15, 61.5, 2.2] : [9.5, 1.2, 0, 35, 0.40, 0.47, side * 0.55, -0.09, 34, 2.0], xc = Math.min(xt, stops[2]), along = tall ? [xc - 13, 0.6, 0.2, 62, 0.95, 0.80, 0, -0.15, 61.5, 2.2] : [xc - 9.5, 1.8, 0.2, 40, 0.52, 0.55, side * 0.8, -0.10, 39.5, 2.2];      // on a tall screen the seam runs up the picture
    const signAt = Math.min(24.5 / Math.min(1.6, aspect), 28.5 / aspect) / (2 * tan); if (rail && Math.abs(signAt - matched) > 0.2) { matched = signAt; const q = rail.mark.see(-0.4 / SCALE, (stacked ? 2 : 2.7) / SCALE, signAt / SCALE), u = cloth.material.uniforms.uSee.value, z = SCALE / 100 / (SCALE * SCALE); for (let i = 0; i < 2; i++) { const c = q[i]; u[i * 2].set(c[0] * SCALE, c[1], c[2]); u[i * 2 + 1].set(c[3] * z, c[4] * z, c[5] * z); } cloth.material.uniforms.uBend.value.set(q[0][6] / 1e4 / SCALE ** 2, q[0][7] / 1e6 / SCALE ** 3, q[1][6] / 1e4 / SCALE ** 2, q[1][7] / 1e6 / SCALE ** 3); }
    const sign = [NUMBER[0] - 0.4, NUMBER[1] + (stacked ? 2 : 2.7), 0, signAt, 0, PI / 2, 0, 0, signAt, 1.5];      // the number fills the width
    const rh = (high_mm) => high_mm * SCALE / (2 * tan), o = room.position, tallest = stacked ? 1440 / aspect : Math.max(1990, 2640 / aspect);
    /* at the rail the camera hardly moves: a hand's breadth to the right while the sun goes from shirt to shirt, and a little closer to the last one as it gets dark */
    const all = [o.x, o.y - 470 * SCALE, 0, rh(tallest), 0, PI / 2, 0, 0, rh(tallest), 0.3, 0.05 * (2 * travel(t, K.no[0] - 0.012, K.no[1]) - 1)], dusk = stacked ? [o.x + 660 * SCALE, o.y - 330 * SCALE, 0, rh(tallest), 0, PI / 2, 0, -0.13, rh(tallest), 0.3, 0] : [o.x + 55 * SCALE, o.y - 478 * SCALE, 0, rh(tallest * 0.955), 0, PI / 2, 0, 0, rh(tallest * 0.955), 0.3, 0];
    /* on a phone the rail is too wide for one look: walk along it, one shirt at a time, and step back for the evening */
    const beside = () => { const q = clamp((t - K.no[0]) / (K.no[1] - K.no[0])) * 4, i = clamp(Math.floor(q), 0, 3), x = t < K.no[0] ? mix(990, -990, glide(t, mix(...K.lift, 0.35), K.no[0] - 0.004)) : -990 + 660 * (i ? i - 1 + ease(q - i, 0, 0.62) : 0), d = 800 * SCALE / aspect / (2 * tan); return [o.x + x * SCALE, o.y - 400 * SCALE, 0, d, 0, PI / 2, 0, -0.16, d, 0.6, 0.16 * (1 - ease(t, K.no[1] - 0.01, K.no[1]))]; };
    const last = rail && rail.last, END = last ? [o.x + (last.x - (tall ? 2 : 76)) * SCALE, o.y + (last.y - (tall ? 34 : 36)) * SCALE, o.z + last.z * SCALE, SCALE / (2 * tan) * (tall ? 258 / Math.min(0.61, aspect) : clamp(455 / aspect, 228, 282) * Math.max(1, 1.42 / aspect)), 0, PI / 2, 0, tall ? mix(-0.04, 0.17, ease(e, 0.78, 0.96)) : 0, 1, 1.1] : null; if (END) END[8] = END[3];
    let p = blend(open, over, glide(t, K.fall[0], mix(...K.fall, 0.82))); p = blend(p, close, glide(t, ...K.near)); p = blend(p, down, ease(t, K.touch[1], K.stab[1])); p = blend(p, seen, glide(t, K.stab[1] - 0.006, K.pull[1] + 0.010)); p = blend(p, along, glide(t, K.sweep[1] - 0.004, K.seam[0][1]));
    p = blend(p, sign, travel(t, ...K.mark)); const rest_at = !rail ? null : stacked ? blend(beside(), dusk, travel(t, K.no[1] - 0.002, mix(...K.night, 0.20))) : blend(all, dusk, ease(hour, 0.05, 0.95));
    /* backing away from one point, or coming closer to one: the picture opens and closes evenly round it */
    const zoom = (p, to, q) => { const d0 = p[3], g = Math.exp(mix(Math.log(d0), Math.log(to[3]), q)), s = Math.abs(to[3] - d0) < 1e-3 ? q : clamp((g - d0) / (to[3] - d0)); return p.map((v, i) => (i === 3 || i === 8 ? g : mix(v, to[i] || 0, s))); };
    if (rail) p = zoom(p, rest_at, travel(t, ...K.lift));
    if (END) { p = zoom(p, END, travel(e, 0, 0.64)); if (e > 1) { const far_ = tall ? (aspect > 0.58 ? 0.46 : 0.40) : 0.70, go = e - 1; p[1] -= (go < far_ - 0.1 ? go : far_ - 0.1 * Math.exp(-(go - far_ + 0.1) / 0.1)) * 2 * tan * p[3]; } }      // past the end the picture moves up with the words, screen for screen, until only the hem is left
    /* the first look: from the side it is a tangle; only from the front does the thread make the logo. After that the picture leans a little with the pointer */
    opening = t > 0.02 || debug ? 1 : Math.min(1, opening + dt / 2.6); lean.x += (lean.tx - lean.x) * (1 - Math.exp(-dt * 4)); lean.y += (lean.ty - lean.y) * (1 - Math.exp(-dt * 4)); const moving = opening < 1 || Math.abs(lean.tx - lean.x) + Math.abs(lean.ty - lean.y) > 0.002;
    { const flat = ease(p[5], 1.1, 1.5), air = 1 - glide(t, K.fall[0], K.near[0]); p[4] += (1 - flat) * (lean.x * mix(0.022, 0.20, air) - 0.95 * (1 - glide(opening, 0, 1))); p[5] += (1 - flat) * lean.y * mix(0.012, 0.07, air); p[10] = (p[10] || 0) + flat * lean.x * 0.045; }
    if (D.pose) p = D.pose; stand(p[0], p[1], p[2], p[3], p[4], p[5], p[10]); camera.near = Math.max(0.4, p[3] * 0.06); camera.far = Math.max(420, p[3] * 5); L.uLens.value.set(p[8], p[9], mix(0.075, 0.035, glide(t, K.fall[0], K.near[0])), 0);
    land.uAt.value.set(p[0] + Math.sin(p[4]) * p[3] * 0.14, p[1] + Math.cos(p[4]) * p[3] * 0.14); land.uDense.value = clamp(p[3] * 0.62, 12, 60);

    /* --- the light --- */
    sky(t); { const [, a] = K.seam[1], [b] = K.seam[2], m = (a + b) / 2, breath = mix(0.22, 1, ease(t, a - 0.014, m)) * (1 - 0.55 * ease(t, m, b)); back.set(1.70, 1.36, 0.96).multiplyScalar(ease(xt, 36, 46) * (1 - ease(xt, 60, 70)) * breath); }      // daylight through the linen: it breathes once while the needle rests

    steel.uniforms.uGleam.value = Math.max(1 - ease(t, K.near[0], K.near[1]), ease(hour, 0.5, 0.6));

    /* --- the shirts --- */
    room.visible = there; cloth.visible = woven && (!there || swap < 1); fluff.visible = cloth.visible && swap < 0.3 && p[3] < 90; cloth.material.transparent = there && swap < 1; cloth.material.blendAlpha = there ? 1 - swap : 1; cloth.material.depthTest = !there; cloth.renderOrder = there ? 20 : 0;
    /* the evening it was made. At eight the hangers turn round one after the other: on their back there are only drawings.
       At 21:49 the rail is empty. At 21:55 four real shirts come along it, and the last one still has the needle in its hem. */
    rest = true;
    if (there) {
      const R = rail.R, light = keyed(ROOMS, HOURS, t), lamp = ease(hour, 0.70, 0.93), close = ease(e, 0.05, 0.62), turning = hour > 0 && !renewed;
      R.uWin.value.fromArray(light[0]).multiplyScalar(1 + 0.9 * close); R.uBounce.value.fromArray(light[1]).multiplyScalar(1 + 0.9 * close); R.uRayC.value.fromArray(light[2]); R.uRay.value.set(light[3][0], light[3][1], 1).normalize(); if (e > 0) R.uRay.value.lerp(P.set(-0.74, 0.66, 0.74).normalize(), ease(e, 0.05, 0.40)).normalize(); R.uPane.value.fromArray(light[4]); if (stacked) R.uPane.value.y -= 230 * ease(hour, 0.34, 0.45);      // on a phone the words stand where the last sun would fall
      /* the curtain is drawn until the sun reaches only one shirt; with every refusal it goes on to the next. In the evening it is open again */
      { const q = clamp((t - K.no[0]) / (K.no[1] - K.no[0])) * 4, i = clamp(Math.floor(q), 0, 3), x = -990 + 660 * (i ? i - 1 + ease(q - i, 0, 0.62) : 0), r = R.uRay.value, u = r.x / r.z * 235, v = r.y / r.z * 235, drawn = ease(t, K.no[0] - 0.012, K.no[0] + 0.014) * (1 - ease(t, K.no[1] + 0.001, K.night[0] + 0.020));
        R.uGap.value.set(x - u + 0.24 * (-390 - v), mix(1500, 372, drawn), drawn); R.uPane.value.x += 250 * travel(t, K.no[0], K.no[1]) * (1 - ease(t, K.no[1], K.night[0] + 0.020)); }
      /* everything on the rail swings: with the scroll, and when it is pushed along */
      { const f = still || dt <= 0 ? 0 : clamp(rush / dt * 14, -4, 4); rush = 0; speed = still ? 0 : mix(speed, f, 1 - Math.exp(-dt * 11)); }
      const slope = R.uRay.value.x / R.uRay.value.z, soft = (x, m) => m * Math.tanh(x / m);
      rail.shirts.forEach((s, i) => {
        const q = swing[i], calm = ease(t, mix(...K.no, i / 4), mix(...K.no, i / 4 + 0.13)), held = renewed ? ease(hour, 0.90, 0.99) : calm, loose_ = ease(t, K.lift[0] + 0.02, K.lift[1]) * (1 - held), om = 3.55 + 0.17 * ((i * 7) % 4), zeta = mix(0.23, 0.85, held);
        const off = renewed ? 3300 * (1 - glide(hour, 0.635 + i * 0.018, 0.815 + i * 0.022)) : -3300 * ease(hour, 0.345 + i * 0.012, 0.515 + i * 0.012), push = dt > 0 && !still ? clamp((off - q.off) / dt, -9000, 9000) : 0, jolt = q.on === renewed ? push - q.push : 0; q.off = off; q.push = push; q.on = renewed;      // pushed along the rail, the cloth stays behind; stopped, it swings on
        q.v -= clamp(jolt * (renewed ? 1.0e-4 : 0.6e-4), -0.3, 0.3);
        for (let j = 0; j < 4; j++) { const st = dt / 4, force = speed * loose_ * (0.70 + 0.32 * Math.sin(t * 58 + i * 1.9)), acc = -om * om * q.a - 2 * zeta * om * q.v + force; q.v += acc * st; q.a += q.v * st; q.w += (-om * om * 3.4 * q.b - 2 * mix(0.24, 0.8, held) * om * 1.84 * q.w - 0.55 * acc) * st; q.b += q.w * st; const fwd = -om * om * 1.25 * q.c - 2 * zeta * om * q.u - speed * loose_ * 0.20; q.u += fwd * st; q.c += q.u * st; }
        if (Math.abs(q.a) + Math.abs(q.b) + Math.abs(q.c) > 5e-4 || Math.abs(q.v) + Math.abs(q.w) + Math.abs(q.u) > 3e-3) rest = false; else if (Math.abs(speed) < 1e-3) q.a = q.v = q.b = q.w = q.c = q.u = 0;
        const a = soft(q.a, 0.085), b = soft(q.b, 0.06), c = soft(q.c, 0.07); s.u.uSwing.value.set(c, c * 0.6, a, b);
        /* turning: at the moment you see it from the side, the shirt gives way to the paper */
        const phi = turning ? PI * ease(hour, 0.02 + i * 0.034, 0.125 + i * 0.034) : 0, side_ = Math.atan2(eye.z - o.z, o.x + (s.x + off) * SCALE - eye.x), cloth_ = s.turn + phi < side_, thin = mix(mix(1, 0.34, ease(phi, 0.1, 1.0)), 0.06, ease(phi, side_ - s.turn - 0.42, side_ - s.turn - 0.04));
        s.u.uTurn.value.set(phi, thin); s.u.uAt.value.x = s.x + off; s.mesh.visible = cloth_ && Math.abs(off) < 3290; s.sheet.visible = !cloth_ && Math.abs(off) < 3290; s.hanger.visible = Math.abs(off) < 3290;
        s.hanger.position.x = s.x + off; s.hanger.rotation.z = a; s.hanger.rotation.x = -c; s.turner.rotation.y = s.turn * (1 - ease(phi, 1.2, PI)) + phi; s.turner.scale.z = cloth_ ? thin : 1;
        rail.wallU.uWay.value[i].set(s.x + off, a + b * 0.5, Math.cos(phi) + slope * Math.sin(phi), cloth_ ? 0 : 1);
      });
      rail.wallU.uBare.value = ease(hour, 0.0, 0.04) * (1 - ease(hour, 0.90, 0.98));
      /* the lamp over the last shirt */
      { const l = rail.last; R.uPool.value.set(mix(l.x + 10, l.x - 40, close), mix(-330, l.y - 10, close), mix(520, 270, close), lamp * mix(0.80, 1, close)); R.uPoolC.value.set(1.55, mix(1.27, 1.36, close), mix(0.96, 1.14, close)); rail.wallU.uLamp.value = 0.40 * (1 - ease(e, 0.02, 0.45)); }
      R.uRun.value = renewed ? rail.last.u - 1 : -400; R.uLies.value.w = renewed ? 1 : 0;
      /* needle and thread go wherever the cloth of the last shirt goes */
      if (renewed) { const q = swing[3], d = RAIL - rail.last.y, h = d / 800, b = soft(q.b, 0.06), gx = q.off + d * (soft(q.a, 0.085) + b * h * h), gz = d * soft(q.c, 0.07) * (1 + 0.6 * h) + b * h * (92 + 70 * h * Math.sin(1.386 + rail.shirts[3].turn * 60)) + Math.abs(b) * 50; R.uGo.value.set(gx, 0, gz); line.uThick.value = THREAD * SIZE; settle(e, rail.last, gx, gz); }
    }
    if (!renewed) { posed = -1; thread.material.uniforms.uAway.value.set(0, 0, 0); }
    needle.visible = renewed || t < K.mark[1] + 0.01; thread.visible = renewed || !there || swap < 0.98; halo.visible = thread.visible && p[3] < 120; line.uSide.value.set(0, renewed ? 0 : 1, renewed ? 1 : 0);
    if (D.on) D.on({ G, N, L, needle, thread, cloth, room, rail, p });
    view(p[6], p[7]); if (lit) picture();
    return { quiet: rest && !moving, glow: 0.16 };
  }, { fonts() { drawNumber(); if (rail) rail.letters(); }, follow: 4 });
  /* Getting ready, in the order the visitor needs it: navy, needle and thread first; then the yarns; then the shirts.
     Every shader is compiled in the background, every longer calculation gets a moment of its own. */
  const compile = (obj, cam, target) => { renderer.setRenderTarget(target); const p = renderer.compileAsync(obj, cam); renderer.setRenderTarget(null); return p; };
  const { warm, set } = ctl;
  /* everything is drawn once, unseen, before anybody needs it: thing by thing, in moments in which nobody scrolls (unless somebody is far ahead already and waits for it) */
  const waited = () => (goal > marks.fall[0] - 0.12 ? S.drawn() : S.calm()), rehearse = (o) => S.rehearse(o, { world: W, eye: camera, samples: 4, pause: waited });
  const weaving = () => Promise.all([jersey(S, size), linen(S, size)]).then(([j, l]) => { fabrics.tJh.value = j.h; fabrics.tJa.value = j.a; fabrics.tJb.value = j.b; fabrics.tLh.value = l.h; fabrics.tLa.value = l.a; fabrics.tLb.value = l.b; woven = true; S.touch(); });
  let spun = null; const yarns = new Promise((ok) => { spun = ok; });
  const arriving = new Promise((ok, no) => { ctl.rest = async () => { try { const falls = await untie(bf, FRAMES, SLIP + EYE + TAIL, () => new Promise((go) => setTimeout(go, 12))); reel = falls; S.touch(); await weaving(); spun(); await rehearse(W); await furnish(); ok(); } catch (e) { no(e); } }; }); arriving.catch(() => {});                  // the page listens too, a moment later
  return Object.assign(ctl, { arriving,
    /* rects: up to four places [left, top, right, bottom] in 0…1 of the screen from its top left corner; fn gets [darkest, brightest] of each, 0…1 */
    watch(rects, fn) { rects.forEach(([l, t, r, b], i) => spots[i].set(l, 1 - b, r, 1 - t)); tell = fn; if (lit && bw) ask(); },
    shown: (t) => (still ? frozen(t) : t), lean(x, y) { if (still) return; lean.tx = x; lean.ty = y; S.touch(); }, parts: { cloth, thread, needle, room, L, G }, set(t, e) { if (Math.abs(t - goal) < 0.1) rush += t - goal; goal = t; set(t, e); }, async warm() {
    fit(); const passes = [downM, softM, probeM, show.material].map((m) => { fq.material = m; return compile(fs, fcam, half); }); await Promise.all([compile(W, camera, full), ...passes]);
    /* opened at the top: the needle is enough, the rest follows. Opened in the middle: wait for the yarns, and a moment for the shirts too, so that the first picture is already the right one */
    const top = !debug && goal <= marks.fall[0]; if (!top) { ctl.rest(); if (debug) await arriving; else { await yarns; await Promise.race([arriving, new Promise((ok) => setTimeout(ok, 1500))]); } }
    await warm(); const seen = new Set(); W.traverseVisible((o) => { if (o.material) seen.add(o); }); await S.rehearse(W, { world: W, eye: camera, samples: 4, only: (o) => seen.has(o) });
    for (const [m, t] of [[downM, half], [softM, soft], [probeM, probe]]) pass(m, t); renderer.setRenderTarget(null); await S.drawn(); lit = true; if (top) setTimeout(ctl.rest, 200);
  } });

  function zAt(x) { let s = 0; for (let i = -2; i <= 2; i++) s += lipsAt(x + i * 1.5); return s / 5 * rise.h; }
}
