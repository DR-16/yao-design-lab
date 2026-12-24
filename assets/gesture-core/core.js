/* DR Gesture Core · the particles.

   Two layers, as in the product: the ones inside listen to the hand, the shell around them does not.
   Every grain knows where it belongs in each of the forms; the forms lie on one line, 0 … 5, and going
   from one to another passes through those between. Grains leave a moment apart, so a change runs
   through the crowd like a wave. Where a fingertip comes near, the grains light up and give way.

       0 nobody there · 1 ball (squeezed … in bloom) · 2 disc · 3 seven rings · 4 cloud · 5 star

   Lengths: the shell has radius 1; R makes it the size it has in the scene. */

import { THREE } from '../lab/kit.js';

export const R = 1.30;

/* what the light of a form looks like, from its thin parts; the dense parts turn pale by themselves */
export const TINT = {
  quiet: [0.300, 0.052, 0.360], fist: [0.560, 0.800, 0.820], open: [0.055, 0.350, 0.400], disc: [0.050, 0.300, 0.165],
  rings: [0.105, 0.120, 0.420], cloud: [0.400, 0.105, 0.012], star: [0.330, 0.255, 0.150],
};
const T = (c) => `vec3(${TINT[c].map((v) => v.toFixed(3))})`;

const NOISE3 = /* glsl */`
vec3 g3(ivec3 c){ uvec3 v=uvec3(c+1024)*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return vec3(v)*(2./4294967295.)-1.; }
float gn(vec3 p){ vec3 b=floor(p),f=p-b,u=f*f*f*(f*(f*6.-15.)+10.); ivec3 i=ivec3(b);
  #define C(x,y,z) dot(g3(i+ivec3(x,y,z)),f-vec3(x,y,z))
  return 1.25*mix(mix(mix(C(0,0,0),C(1,0,0),u.x),mix(C(0,1,0),C(1,1,0),u.x),u.y),mix(mix(C(0,0,1),C(1,0,1),u.x),mix(C(0,1,1),C(1,1,1),u.x),u.y),u.z); }`;

const VERTEX = /* glsl */`
attribute vec4 aRnd; attribute float aKind;                  // aRnd: order of leaving, size, brightness, depth in the layer · aKind: 0 inside, .25 inside but the first to go, .5 only in the first version, 1 shell
uniform float uMode,uVel,uOpen,uScale,uFlow,uSpin,uBeat,uOrbit,uShell,uRing,uStir,uFlash,uPx,uFocus,uLens,uGain,uWave,uCrowd,uNear,uSide;
uniform mat3 uTurn; uniform vec4 uQuiet; uniform vec2 uRes; uniform vec3 uTip[10]; uniform float uReach;
varying vec4 vC; varying float vBokeh;
${NOISE3}
const float PH=1.6180339887;
mat2 rot(float a){ float s=sin(a),c=cos(a); return mat2(c,-s,s,c); }

const mat3 LEAN=mat3(-0.8566,0.4698,-0.2130,0.3380,0.8232,0.4562,0.3897,0.3188,-0.8640);
/* the star: 12 directions, those of an icosahedron. Grains are spread evenly along slender cones. */
vec3 star(vec3 d0,float w,out vec3 nrm){
  vec3 d=d0*LEAN;
  vec3 q=abs(d),v1=vec3(0.),v2=vec3(0.); float c1=-1.,c2=-1.; const float s=1./1.9021130326;
  vec3 V[3]; V[0]=vec3(0.,1.,PH)*s; V[1]=vec3(1.,PH,0.)*s; V[2]=vec3(PH,0.,1.)*s;
  for(int i=0;i<3;i++) for(int k=0;k<4;k++){ vec3 v=V[i]*vec3(k<2?1.:-1.,(k%2)==0?1.:-1.,1.); if(i==1) v=V[1]*vec3(k<2?1.:-1.,1.,1.)*vec3(1.,(k%2)==0?1.:-1.,1.); if(i==2) v=V[2]*vec3(1.,1.,k<2?1.:-1.); 
    float c=dot(d,v); if(c<0.){ v=-v; c=-c; } if(c>c1+1e-4){ c2=c1; v2=v1; c1=c; v1=v; } else if(c>c2&&c<c1-1e-4){ c2=c; v2=v; } }
  float a1=acos(clamp(c1,-1.,1.)),a2=acos(clamp(c2,-1.,1.)),u=clamp(2.*a1/(a1+a2),0.,1.);
  float tip=1.17+.16*gn(v1*2.3+vec3(0.,w,0.)), h=1.-u, base=.335;
  vec3 side=normalize(d-v1*c1+1e-5),cs=cross(v1,side); float ab=.5*(a1+a2),tw=h*h*.55; side=side*cos(tw)+cs*sin(tw);
  float z=mix(base*cos(ab),tip,h*(.80+.20*h)),ro=base*sin(ab)*pow(u,1.42)*(1.+.16*gn(d*6.+w));
  nrm=LEAN*normalize(side*.93+v1*mix(.62,.20,h)); return LEAN*(v1*z+side*ro);
}

/* the ball in bloom: where two slow noises cross zero the skin falls back to the middle, and what is left between are petals */
float petal(vec3 d,float L){
  float a=gn(d*1.05+vec3(uFlow*.08,-uFlow*.12,3.7)),b=gn(d*1.05+vec3(-uFlow*.09,uFlow*.10,23.7));
  return .16+.78*pow(min(1.,abs(a)*1.9+abs(b)*.6),.62)+(L-.573)*.3;
}

vec3 form(vec3 d,float L,out float m,out vec3 nrm){
  float vel=clamp(abs(uVel),0.,10.), late=mix((aRnd.x-.5)*.62,(aRnd.x-.5)*.34-(uTurn*d).y*.46,uWave)*smoothstep(.4,4.,vel);
  m=clamp(uMode+late,0.,5.);
  nrm=vec3(0.); vec3 p=vec3(0.),nn; int a=int(floor(min(m,4.9999))); float k=m-float(a); k=k*k*(3.-2.*k);
  for(int j=0;j<2;j++){
    int f=a+j; float w=j==0?1.-k:k; if(w<=0.) continue; vec3 o; nn=vec3(0.);
    if(f==0){ o=d*(.370+.007*sin(uFlow*1.1+aRnd.x*6.283)); nn=d; }
    else if(f==1){
      float r0=L+.030*gn(d*5.+vec3(0.,uFlow*1.6,0.)),r1=r0; nn=d*.30;
      if(uOpen>.01){ r1=petal(d,L); vec3 t=normalize(cross(d,abs(d.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),q=cross(d,t); float g1=(petal(normalize(d+t*.05),L)-r1)/.05,g2=(petal(normalize(d+q*.05),L)-r1)/.05; nn=normalize(mix(d,normalize(d*r1-t*g1-q*g2),uOpen))*mix(.30,1.,uOpen); }
      o=d*mix(r0,r1,uOpen);
    }
    else if(f==2){ float r=sqrt(max(0.,1.-d.y*d.y)); o=vec3(d.x*L*1.70,d.y*.020+.003*sin(r*17.-uFlow*2.),d.z*L*1.70); o.xz=rot(uSpin)*o.xz; }
    else if(f==3){
      float i=clamp(floor((d.y+1.)*3.5)-3.,-3.,3.),rr=sqrt(1.-i*i*.0625),b=.72+.42*sin(i*1.75+uBeat),wide=(aRnd.w-.5); wide=wide*abs(wide)*2.;
      vec2 e=normalize(d.xz+1e-5); e=rot(uSpin*.35*(1.+.12*i))*e; float stray=smoothstep(.90,1.,aRnd.z);
      o=vec3(e.x,0.,e.y)*rr*.585*b*(1.+wide*.20+stray*(aRnd.x-.5)*.35); o.y=i*.1433+wide*.012+stray*(aRnd.w-.5)*.06;
    }
    else if(f==4){
      float w=uFlow*.16; vec3 q=d*(.55+.75*aRnd.w)+vec3(0.,w,0.); vec3 t=vec3(gn(q*1.7+5.1),gn(q*1.7+31.7),gn(q*1.7-17.3)); vec3 e=normalize(d+t*1.7+1e-4);
      float far=smoothstep(-.42,.55,gn(e*1.35+vec3(4.,w*.6,9.))), r=mix(.19,.44+.58*far,pow(aRnd.z*.6+aRnd.w*.4,.75)); vec3 k=e*r; k+=.20*vec3(gn(k*3.1+w+3.),gn(k*3.1+w+23.),gn(k*3.1-w+43.));
      o=k*min(1.,1.02/max(length(k),.01)); o.xz=rot(uFlow*.12)*o.xz;
    }
    else { o=star(normalize(d+(aRnd.xyw-.5)*.045),uFlow*.22,nn); o*=1.+.05*(aRnd.w-.5); }
    p+=o*w; nrm+=nn*w;
  }
  float churn=max(smoothstep(1.,6.,vel)*.16,uStir); if(churn>.001) p+=normalize(p+1e-4)*gn(d*3.+uFlow*.9+13.)*churn;
  return p;
}

/* the denser the form, the finer and fainter its grains: x size, y brightness */
vec2 grain(float m){
  vec2 g=vec2(.62,.40); g=mix(g,mix(vec2(.66,.66),vec2(.98,.74),uOpen),smoothstep(0.,1.,m)); g=mix(g,vec2(.95,.72),smoothstep(1.,2.,m)); g=mix(g,vec2(.66,.52),smoothstep(2.,3.,m));
  g=mix(g,vec2(1.06,.66),smoothstep(3.,4.,m)); return mix(g,vec2(.86,.78),smoothstep(4.,5.,m));
}
vec3 tint(float m){
  vec3 c=${T('quiet')}; c=mix(c,mix(${T('fist')},${T('open')},smoothstep(.02,.45,uOpen)),smoothstep(0.,1.,m));
  c=mix(c,${T('disc')},smoothstep(1.,2.,m)); c=mix(c,${T('rings')},smoothstep(2.,3.,m)); c=mix(c,${T('cloud')},smoothstep(3.,4.,m)); return mix(c,${T('star')},smoothstep(4.,5.,m));
}

void main(){
  vec3 d=position,p,n,nn; float m=clamp(uMode,0.,5.),e,size,hit=0.,lean=0.; bool shell=aKind>.75;
  if(shell){
    float k=clamp(uShell*1.35-aRnd.x*.35,0.,1.); k=k*k*(3.-2.*k);                 // from a ring to a whole shell, grain by grain
    float lat=asin(clamp(d.y,-1.,1.))*k+(1.-k)*(aRnd.w-.5)*.030, r=1.+(aRnd.y-.5)*.019+(1.-k)*(aRnd.z-.5)*.05+.004*sin(uFlow*1.2+aRnd.z*6.283);
    vec2 a=normalize(d.xz+1e-5); a=rot(uOrbit)*a; p=vec3(a.x*cos(lat),sin(lat),a.y*cos(lat))*r;
    p*=mix(uRing,1.,k); lean=1.-k;                                                                  // the ring stands off from the disc
    float nova=smoothstep(4.,5.,m); if(nova>.01){ vec3 q=normalize(p); float reach=length(star(q,uFlow*.22,nn)); hit=smoothstep(.90,1.06,reach)*nova; p+=q*hit*.055; }
    n=normalize(p)*k;
    e=(.16+.30*aRnd.z*aRnd.z)*mix(1.5,1.,k)*(1.+hit*3.)+uFlash*(.6+aRnd.z); size=.0085+.0050*aRnd.y;
  } else {
    p=form(d,.523+.100*aRnd.w,m,n); float s=aRnd.y*aRnd.y; vec2 g=grain(m);
    e=(.40+.55*aRnd.z+3.2*smoothstep(.965,1.,aRnd.z))*g.y; size=(.0082+.0120*s*aRnd.y)*g.x;
    if(aKind>.1){ float from=(aKind>.4?1.:.667)+aRnd.w*.30; e*=smoothstep(0.,.05,uCrowd-from); }     // how many there are: .667 = 6000, 1 = 9000, 1.333 = 12000
  }
  p=uTurn*p*uScale*${R.toFixed(2)};
  if(lean>0.){ p.xz=rot(-uSide)*p.xz; p.yz=rot(-.27*lean)*p.yz; p.xy=rot(-.11*lean)*p.xy; p.xz=rot(uSide)*p.xz; }                 // and leans towards you, so that from the side you still see that it is a ring
  if(!shell&&uReach>.001&&aRnd.w<.24){                       // where a finger touches the shell, some of the light comes to it, in fine threads
    int f=1+int(aRnd.x*3.999); float reach=uScale*${R.toFixed(2)},near=uReach*smoothstep(.60,.20,abs(length(uTip[f])-reach)),s=fract(aRnd.z*7.31+uFlow*.11),two=step(.74,aRnd.y),k=float(f)*7.3+two*2.9,late=smoothstep(aRnd.w*2.,aRnd.w*2.+.5,near);
    vec3 to=normalize(uTip[f]),mid=normalize(uTip[1]+uTip[2]+uTip[3]),a=normalize(mid+(to-mid)*1.9)*length(p)*.98,end=uTip[f]*.985,m=mix(a,end,.40)+normalize(a)*.14; vec3 q=mix(mix(a,m,s),mix(m,end,s),s);
    q+=(vec3(gn(vec3(s*1.25-uFlow*.32,k,uFlow*.24)),gn(vec3(s*1.25-uFlow*.32,k+3.,uFlow*.24)),gn(vec3(s*1.25-uFlow*.32,k+6.,uFlow*.24)))*(.30+.22*two)+(fract(aRnd.xyz*vec3(17.3,31.7,53.1))-.5)*(.012+.10*pow(fract(aRnd.y*13.7),5.)))*sin(s*2.75)*1.1;
    p=mix(p,q,late); e*=mix(1.,2.4*smoothstep(0.,.06,s)*smoothstep(1.02,.94,s),late); size*=mix(1.,.72,late); n*=1.-late; }
  float touch=0.; for(int i=0;i<10;i++){ vec3 q=p-uTip[i]; touch+=exp(-dot(q,q)*26.); } touch=min(touch,1.4); p+=normalize(p+1e-5)*touch*(shell?.075:.03);
  vec4 mv=modelViewMatrix*vec4(p,1.); float z=max(-mv.z,.05); gl_Position=projectionMatrix*mv;
  float px=uPx/z, r0=size*px, coc=uLens*abs(z-uFocus)/z*uRes.y*.001;
  float r1=sqrt(r0*r0+coc*coc), r2=clamp(r1,1.05,uRes.y*.030);
  vBokeh=smoothstep(1.2,3.2,coc/max(r0,.4));
  float dep=clamp(1.-(z-uFocus+1.4*uScale)/(3.4*uScale),0.,1.);                     // the far side is dimmer
  float light=e*(.30+.70*dep)*min(1.,(r0*r0+.35)/(r2*r2))*smoothstep(uNear,uNear+.65,z)*(1.+touch*(shell?3.4:1.2));
  light*=mix(1.,.30+1.55*smoothstep(-.20,.28,gn(d*1.6+vec3(5.,0.,9.))),1.-smoothstep(0.,1.,m));                    // asleep it has light and dark sides, so you can see it turn
  float thin=length(n); if(thin>.01){ float q=min(1.,abs(dot(normalize(mat3(modelViewMatrix)*(uTurn*n)),normalize(-mv.xyz)))); light*=mix(1.,.40+1.45*pow(1.-q,1.5),min(1.,thin)); }          // a thin skin shines where you look along it
  vec2 sc=gl_Position.xy/gl_Position.w; light*=mix(uQuiet.z,1.,smoothstep(uQuiet.x,uQuiet.y,uQuiet.w>.5?sc.y:sc.x));      // calmer where the words are
  vec3 c=tint(m); if(!shell) c=mix(c,vec3(max(c.r,max(c.g,c.b)))*vec3(1.,.86,.72),.34*aRnd.x*aRnd.x);
  vC=vec4(c*(1.+hit*.4),1.)*light*uGain; if(shell) vC*=.62*(1.-.45*smoothstep(3.,4.,m)*(1.-smoothstep(4.,5.,m)));
  gl_PointSize=vC.a<.002?0.:r2*4.4; if(vC.a<.002) gl_Position=vec4(2.,2.,2.,1.);
}`;

const FRAGMENT = /* glsl */`varying vec4 vC; varying float vBokeh;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard;
  float sharp=exp(-r*7.2)+.055*exp(-r*2.)*(1.-r), disc=smoothstep(1.,.72,r)*.30*(.75+.5*r);
  gl_FragColor=vC*mix(sharp,disc,vBokeh); }`;

/* the same grains straight into a lit scene, without a picture of their own: they lay over each other like a screen, so they cannot burn out either */
const PLAIN = /* glsl */`varying vec4 vC; varying float vBokeh;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float a=vC.a*exp(-r*5.); vec3 hue=vC.rgb/max(vC.a,1e-4); hue/=max(hue.r,max(hue.g,hue.b)); gl_FragColor=vec4(min(mix(hue,vec3(1.),.10+.35*a/(1.+a))*a*1.5/(1.+a),vec3(.98)),1.); }`;

/* evenly spread directions */
function fibonacci(n, out, o) {
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653; out[o + i * 3] = r * Math.cos(a); out[o + i * 3 + 1] = y; out[o + i * 3 + 2] = r * Math.sin(a); }
}

export function createCore(S, { inside = 9000, shell = 6500, more = 0, plain = false } = {}) {       // more: grains that only the first version had
  const usual = inside + shell, n = usual + more, pos = new Float32Array(n * 3), rnd = new Float32Array(n * 4), kind = new Float32Array(n);
  fibonacci(inside, pos, 0); fibonacci(shell, pos, inside * 3); if (more) fibonacci(more, pos, usual * 3);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) rnd[i * 4 + k] = S.rnd(); kind[i] = i >= usual ? 0.5 : i >= inside ? 1 : i % 3 ? 0 : 0.25; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4)); g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  const num = (v) => ({ value: v });
  const U = { uMode: num(0), uVel: num(0), uOpen: num(0), uScale: num(1), uFlow: num(0), uSpin: num(0), uBeat: num(0), uOrbit: num(0), uShell: num(1), uStir: num(0), uFlash: num(0), uPx: num(1), uFocus: num(6), uLens: num(6), uGain: num(1),
    uTurn: num(new THREE.Matrix3()), uQuiet: num(new THREE.Vector4(-2, -1.9, 1, 0)), uRes: num(new THREE.Vector2(1, 1)),
    uRing: num(1.30), uSide: num(0), uWave: num(0), uCrowd: num(1), uNear: num(0.10), uReach: num(0), uTip: num(Array.from({ length: 10 }, () => new THREE.Vector3(99, 99, 99))) };
  const material = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERTEX, fragmentShader: plain ? PLAIN : FRAGMENT, transparent: true, depthTest: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: plain ? THREE.OneMinusSrcColorFactor : THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const points = new THREE.Points(g, material); points.frustumCulled = false; g.setDrawRange(0, usual);

  /* the colour the form throws on the things around it */
  const light = new THREE.Color(), K = ['quiet', 'fist', 'disc', 'rings', 'cloud', 'star'], mixC = (o, c, k) => { o.r += (c[0] - o.r) * k; o.g += (c[1] - o.g) * k; o.b += (c[2] - o.b) * k; }, s01 = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  function glow() {
    const m = U.uMode.value; light.setRGB(...TINT.quiet);
    const ball = TINT.fist.map((v, i) => v + (TINT.open[i] - v) * s01((U.uOpen.value - 0.02) / 0.43));
    mixC(light, ball, s01(m)); for (let i = 2; i <= 5; i++) mixC(light, TINT[K[i]], s01(m - i + 1)); return light;
  }
  /* how many grains there are, as a share of the usual number */
  const crowd = (k) => { U.uCrowd.value = k; g.setDrawRange(0, k > 1.001 ? n : usual); };
  return { points, U, glow, crowd };
}

/* The crowd is drawn into its own picture first and developed like film: brightness is added up, then
   bent, so thousands of grains on one spot turn pale and never burn out, and keep their colour.
   A small second picture holds the same light far out of focus: the dust around it that glows.
   Things that stand in the way (solids) go into that picture as a hole. So the glow can be laid behind
   the hand and the grains over it, and every grain is behind the hand or in front of it as it should be. */
export function createFilm(S, { split = 0.0014, scale = 1, solids = [] } = {}) {
  const { renderer } = S, size = new THREE.Vector2(), own = new THREE.Scene(), black = new THREE.Color(0, 0, 0), HF = THREE.HalfFloatType, num = (v) => ({ value: v });
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), soft = new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false });
  const FS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), plane = new THREE.PlaneGeometry(2, 2), second = new THREE.Scene();
  const blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tP: num(rt.texture), uLod: num(5), uPix: num(new THREE.Vector2(1, 1)) }, vertexShader: FS,
    fragmentShader: /* glsl */`uniform sampler2D tP; uniform float uLod; uniform vec2 uPix; varying vec2 vUv;
      vec4 ring(float lod,float r){ vec4 s=vec4(0.); float w=0.; for(int i=0;i<14;i++){ float a=float(i)*2.39996,d=sqrt((float(i)+.5)/14.),k=exp(-d*d*2.4); s+=textureLod(tP,vUv+vec2(cos(a),sin(a))*uPix*d*r*exp2(lod),lod)*k; w+=k; } return s/w; }
      void main(){ gl_FragColor=ring(uLod-2.2,3.2)*.42+ring(uLod-1.,3.4)*.34+ring(uLod+.2,3.4)*.24; }` });
  const back = new THREE.Mesh(plane, blur); back.frustumCulled = false; second.add(back);
  const U = { tP: num(rt.texture), tSoft: num(soft.texture), uSplit: num(split), uK: num(1.15), uAmp: num(1.55), uHaze: num(1), uGlare: num(0) };
  const layer = (order, fragmentShader) => { const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U, vertexShader: FS, fragmentShader })); m.frustumCulled = false; m.renderOrder = order; return m; };
  const haze = layer(5, /* glsl */`uniform sampler2D tP,tSoft; uniform float uHaze; varying vec2 vUv;
      void main(){ vec4 h=texture2D(tSoft,vUv); float body=h.a*.55; gl_FragColor=vec4(h.rgb*(1.-.35*clamp(texture2D(tP,vUv).a,0.,1.))*uHaze,.78*body/(1.+body)); }`);
  const quad = layer(14, /* glsl */`uniform sampler2D tP; uniform float uSplit,uK,uAmp,uGlare; varying vec2 vUv;          // uGlare: the first version, before the brightness was kept in check
      vec3 dev(vec4 p){ float a=p.a; vec3 hue=p.rgb/max(a,1e-4); float top=max(hue.r,max(hue.g,hue.b)); hue/=max(top,1e-4); float b=a*uK/(1.+a*uK); vec3 kept=mix(hue,vec3(1.),.04+.62*b*b*b)*b*mix(top,1.,.25+.75*b)*uAmp; return uGlare>.001?mix(kept,mix(hue,vec3(1.),.75)*min(a*3.2,3.4),uGlare):kept; }
      void main(){ vec2 o=(vUv-.5)*uSplit; vec4 p=texture2D(tP,vUv); vec3 c=dev(p); c.r=dev(texture2D(tP,vUv+o)).r; c.b=dev(texture2D(tP,vUv-o)).b; float body=p.a*.9; gl_FragColor=vec4(c,.78*body/(1.+body)); }`);
  solids.forEach((m) => { m.renderOrder = -1; own.add(m); });
  return {
    own, quad, haze, rt, U,
    shoot(camera) {                                          // call once per frame, after the camera is in place
      renderer.getDrawingBufferSize(size); const w = Math.max(8, Math.round(size.x * scale)), h = Math.max(8, Math.round(size.y * scale));
      if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); soft.setSize(w >> 2, h >> 2); blur.uniforms.uPix.value.set(1 / w, 1 / h); blur.uniforms.uLod.value = Math.log2(h) - 5.4; }
      renderer.setRenderTarget(rt); renderer.setClearColor(black, 0); renderer.clear(); renderer.render(own, camera);
      renderer.setRenderTarget(soft); renderer.render(second, cam); renderer.setRenderTarget(null);
    },
    async warm(camera) { renderer.setRenderTarget(rt); const p = renderer.compileAsync(own, camera), q = renderer.compileAsync(second, cam); renderer.setRenderTarget(null); await Promise.all([p, q]); },
  };
}
