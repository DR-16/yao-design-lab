/* Lessons in Chemistry · everything made of glass.

   Glass is what this page is about, so it is not a transparent texture: every pixel of a flask
   follows its ray into the glass, through the liquid, past bubbles and the thermometer, off the
   surface or out of the far side, and only then looks up what is there, in a cube photograph of
   the room taken once from inside the flask. That is why the room stands on its head in the
   liquid, and why the lamp shows up where a real lamp would.

   A flask lives in its own space: the body is a sphere of radius 1 around 0, the neck goes up y. */

import { THREE, PI, V2, NOISE } from '../lab/kit.js';

export const NECK = { r: 0.27, fillet: 0.22, top: 2.10 };
const FY = Math.sqrt((1 + NECK.fillet) ** 2 - (NECK.r + NECK.fillet) ** 2), JOIN = FY / (1 + NECK.fillet);     // where the round body turns into the neck

/* outline of body and neck, turned on a lathe */
export function flaskProfile({ r = NECK.r, f = NECK.fillet, top = NECK.top, lip = 0.045, fine = 1 } = {}) {
  const fy = Math.sqrt((1 + f) ** 2 - (r + f) ** 2), a1 = Math.atan2(fy, r + f), p = [], n = Math.round(46 * fine), m = Math.round(12 * fine);
  for (let i = 0; i <= n; i++) { const a = -PI / 2 + (a1 + PI / 2) * i / n; p.push([Math.max(0, Math.cos(a)), Math.sin(a)]); }
  for (let i = 1; i <= m; i++) { const a = (a1 + PI) + (PI - (a1 + PI)) * i / m; p.push([r + f + Math.cos(a) * f, fy + Math.sin(a) * f]); }
  p.push([r, top - lip * 2.4]);
  for (let i = 0; i <= 8; i++) { const a = -PI / 2 + PI * i / 8; p.push([r + 0.012 + Math.cos(a) * lip, top - lip + Math.sin(a) * lip]); }
  p.push([r - 0.03, top - lip * 0.4]);
  return V2(p);
}

const VN3 = /* glsl */`
float h11(float n){ return fract(sin(n*127.1)*43758.5453); }
float h31(vec3 p){ p=fract(p*.3183099+vec3(.71,.113,.419)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

const FLASK_VS = /* glsl */`
uniform vec4 uAt; varying vec3 vP,vN,vCam;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=(w.xyz-uAt.xyz)/uAt.w; vN=normalize(mat3(modelMatrix)*normal); vCam=(cameraPosition-uAt.xyz)/uAt.w; gl_Position=projectionMatrix*viewMatrix*w; }`;

const FLASK_FS = /* glsl */`
uniform samplerCube tRoom; uniform float uTime,uHeat,uLevel,uFill,uLod,uGlow,uFog,uRod,uFlame; uniform float uCone,uPlate,uScat; uniform vec2 uTurn; uniform vec3 uDeep,uBright,uSigma,uLamp,uUnder; uniform vec4 uAt;
varying vec3 vP,vN,vCam;
#define JOIN ${JOIN.toFixed(4)}
#define RN ${(NECK.r - 0.022).toFixed(4)}
${VN3}
vec3 room(vec3 d,float l){ return min(textureLod(tRoom,vec3(uTurn.x*d.x-uTurn.y*d.z,d.y,uTurn.y*d.x+uTurn.x*d.z),l).rgb,vec3(24.)); }
float fres(float c){ return .035+.965*pow(1.-clamp(c,0.,1.),5.); }

/* what the ray meets once it has left the glass: the room, and the fire under the flask */
vec3 outside(vec3 q,vec3 d){ vec3 c=room(d,uLod); if(uPlate>.5&&d.y<-.02){ vec2 h=q.xz+d.xz*((-1.035-q.y)/d.y); float r=length(h); vec2 g=abs(fract(h*23.)-.5); vec3 under=uUnder*(.35+.65*smoothstep(.45,.0,r))+uFlame*mix(vec3(.05,.16,.22),vec3(.55,.30,.08),smoothstep(.34,.02,r))*.55;
    c=mix(c,under*.5,step(r,.74)*step(.36,max(g.x,g.y))); c=mix(c,under,smoothstep(.43,.41,r)); } return c; }

/* the surface of the liquid, moving a little, more when it boils */
vec3 ripple(vec2 q){ float t=uTime,a=.010+.055*uHeat*uHeat; vec2 g=vec2(vn3(vec3(q*5.,t*.9))-.5,vn3(vec3(q.yx*5.+9.,t*.9))-.5)+.6*uHeat*vec2(vn3(vec3(q*13.,t*2.4))-.5,vn3(vec3(q.yx*13.+5.,t*2.4))-.5); return normalize(vec3(g.x*a*6.,1.,g.y*a*6.)); }

/* light inside the liquid: the lamp comes in on one side and the round flask gathers it into a cone;
   warm streams rise in the middle and sink along the wall */
vec3 glowAt(vec3 m){ float r=length(m.xz), t=uTime*(.10+.55*uHeat);
  float s=vn3(vec3(m.x*3.1+.4*sin(m.y*3.+t),(m.y-t*(.9-1.4*r))*1.9,m.z*3.1))*.65+.35*vn3(vec3(m.x*7.,m.y*4.-t*2.,m.z*7.));
  float a=dot(m,uLamp), dep=1.-a, w=mix(.80,.15,smoothstep(.0,1.75,dep)); vec3 off=m-uLamp*a; float cone=exp(-dot(off,off)/(w*w))*min(.055/(w*w),2.4)*exp(-dep*.18);
  float low=smoothstep(-.25,-1.,m.y)*uFlame;
  return (uDeep*(.05+.26*smoothstep(.28,.85,s)+.45*low)+mix(uDeep,uBright,.62)*cone*(.45+.95*s)*uCone+uBright*low*low*.16+mix(uDeep,uBright,.35)*uHeat*(.05+.16*smoothstep(.35,.8,s)))*uGlow; }

/* the thermometer, seen through the liquid */
float rodHit(vec3 p,vec3 d,out vec3 n){ n=vec3(0.); if(uRod<=0.) return 1e4; float a=dot(d.xz,d.xz),b=dot(p.xz,d.xz),c=dot(p.xz,p.xz)-uRod*uRod,h=b*b-a*c; if(h<0.) return 1e4;
  float t=(-b-sqrt(h))/a; vec3 q=p+d*t; if(t<0.) return 1e4; n=normalize(vec3(q.x,0.,q.z)); float e=(-.44+uRod-q.y)/uRod; if(e>0.){ vec3 sd=normalize(vec3(-d.z,0.,d.x)); float x=dot(n,sd); if(x*x+e*e>1.) return 1e4; n=normalize(n*sqrt(max(0.,1.-e*e))-vec3(0.,e,0.)); } return t; }
vec3 rodLook(vec3 q,vec3 d,vec3 n,vec3 through){ vec3 s=normalize(vec3(-d.z,0.,d.x)); float x=dot(n,s),e=1.-abs(dot(n,d)); vec3 R=reflect(d,n);
  float bulb=smoothstep(-.245,-.262,q.y), core=max(smoothstep(.44,.36,abs(x)),bulb*smoothstep(1.,.9,abs(x)));
  vec3 m=normalize(mix(s*x*2.2-d*.8,n,bulb)); vec3 hg=room(reflect(d,m),2.5)*.85+vec3(.045,.060,.048)+uBright*.10*uGlow*(.5+.5*x);
  vec3 g=through*mix(1.12,.45,smoothstep(.55,1.,abs(x)))+uBright*.05*uGlow; g+=room(R,1.5)*(.05+.6*pow(e,4.));
  return mix(g,hg,core); }

/* bubbles: born on the hot bottom, they grow as they rise */
void bubbles(vec3 p,vec3 d,float t,inout vec3 c,inout vec3 att){
  for(int i=0;i<BUBBLES;i++){ float f=float(i),h1=h11(f+1.),h2=h11(f+37.),h3=h11(f+91.); float on=smoothstep(h3*.92,h3*.92+.07,uHeat); if(on<.02) continue;
    float site=floor(h1*7.), hs=h11(site+11.), sp=mix(.20,.34,hs)*(.55+.75*uHeat), ph=fract(uTime*sp+h2), y=-.95+(uLevel+.935)*ph*(.35+.65*ph), a=hs*40.+site*2.4+sin(uTime*1.9+f*1.3)*.22*ph, w=min(sqrt(max(0.,1.-y*y))-.05,mix(.06+.30*hs,.10+.70*hs+.10*h3,ph));
    vec3 o=vec3(cos(a)*w,y,sin(a)*w); float r=mix(.008,.034,h3*h3*h3)*mix(.40,1.25,ph)*on; vec3 q=p-o; float b=dot(q,d),m=dot(q,q)-b*b; if(m>r*r||b>0.||-b>t) continue;
    float e=sqrt(m)/r; vec3 n=normalize(q+d*(-b-sqrt(r*r-m))); float ring=smoothstep(.30,.92,e)*(1.-smoothstep(.97,1.,e));
    vec3 s=room(reflect(d,n),2.)*.8+uBright*uGlow*(.30+.75*smoothstep(-.2,1.,n.y)); c=mix(c,c*.35+s*att,ring*.8); c+=att*uBright*pow(max(0.,dot(n,normalize(uLamp-d*.6))),30.)*2.2; att*=1.-ring*.6; } }

/* inside the liquid, from p in direction d */
vec3 liquid(vec3 p,vec3 d){ vec3 att=vec3(1.),c=vec3(0.);
  for(int k=0;k<BOUNCES;k++){
    float b=dot(p,d),tS=-b+sqrt(max(0.,b*b-dot(p,p)+1.)),tP=d.y>1e-4?(uLevel-p.y)/d.y:1e4,t=max(0.,min(tS,tP)); bool up=tP<tS;
    vec3 rn; float tr=rodHit(p,d,rn); bool rod=tr<t; if(rod) t=tr;
    vec3 g1=glowAt(p+d*t*.18),g2=glowAt(p+d*t*.52),g3=glowAt(p+d*t*.84), T3=exp(-uSigma*t*.3333); c+=att*(g1+T3*(g2+T3*g3))*t*.3333*uScat; att*=T3*T3*T3;
    if(k==0&&uHeat>.01) bubbles(p,d,t,c,att); p+=d*t;
    if(rod){ vec3 thr=glowAt(p+d*.3)*.8+outside(p,d)*exp(-uSigma*.8)*.7; return c+att*rodLook(p,d,rn,thr); }
    if(up){ vec3 n=-ripple(p.xz),o=refract(d,n,1.34); float wall=smoothstep(.90,.985,length(p.xz)/sqrt(max(.01,1.-uLevel*uLevel)));
      c+=att*mix(uDeep,uBright,.5)*uGlow*wall*.22;
      if(dot(o,o)<.5){ d=reflect(d,n); att*=.97; continue; }
      float f=fres(-dot(d,n)); c+=att*(1.-f)*(room(o,uLod)+uBright*uFog*.05); att*=f; d=reflect(d,n); continue; }
    vec3 n=-p,o=refract(d,n,1.34); if(dot(o,o)<.5){ d=reflect(d,n); continue; }
    return c+att*outside(p,o)*.96; }
  return c; }

/* through the empty upper part: where does the ray leave, or does it land on the liquid */
float leave(vec3 p,vec3 d,out vec3 n){ float a=dot(d.xz,d.xz),t; vec3 q; n=vec3(0.);
  if(p.y>JOIN){ float b=dot(p.xz,d.xz); t=(-b+sqrt(max(0.,b*b-a*(dot(p.xz,p.xz)-RN*RN))))/max(a,1e-5); q=p+d*t; if(q.y>JOIN){ n=-normalize(vec3(q.x,0.,q.z)); return t; } }
  float b=dot(p,d); t=-b+sqrt(max(0.,b*b-dot(p,p)+.93)); q=p+d*t; if(q.y<JOIN){ n=-normalize(q); return t; }
  b=dot(p.xz,d.xz); t=(-b+sqrt(max(0.,b*b-a*(dot(p.xz,p.xz)-RN*RN))))/max(a,1e-5); q=p+d*t; n=-normalize(vec3(q.x,0.,q.z)); return t; }

/* mist that climbs the wall, and the drops it leaves */
float mist(vec3 q){ float a=atan(q.x,q.z),front=uLevel+uFog*2.6+(vn3(vec3(a*2.2,q.y*2.,3.))-.5)*.55; return smoothstep(front,front-.55,q.y)*smoothstep(uLevel-.02,uLevel+.05,q.y); }
vec3 drops(vec3 q,vec3 n,float s,inout float k){ float a=atan(q.x,q.z)*length(q.xz); vec2 g=vec2(a,q.y)*s,i=floor(g),f=fract(g)-.5; float r=h31(vec3(i,s)); vec2 o=(vec2(h31(vec3(i,1.+s)),h31(vec3(i,2.+s)))-.5)*.5,e=f-o; float R=.12+.30*r*r,l=length(e*vec2(1.,.82))/R; k=step(r,.62*min(1.,uFog*1.3)*(.35+.9*vn3(vec3(q.x*2.1,q.y*2.1,q.z*2.1+4.))))*smoothstep(1.,.82,l); vec3 u=vec3(0.,1.,0.),v=normalize(cross(u,n)); return normalize(n+(v*e.x+u*e.y)/R*l*1.5*k); }

vec4 dry(vec3 p,vec3 d,vec3 n,float nv){ vec3 c=vec3(0.); float a=0.;
  float b=sqrt(1.-nv*nv), ring=smoothstep(.930,.975,b); c+=ring*(room(normalize(reflect(d,n)*.7+d*.6),uLod)*.75+uBright*uGlow*.05); a+=ring*.62;
  float line=smoothstep(.972,.985,b)*(1.-smoothstep(.992,1.,b)); c+=line*(uBright*.10*uGlow+room(d,3.)*.5);
  float m=mist(p); if(m>.01){ float k; vec3 nd=drops(p,n,15.,k),nd2; float k2; nd2=drops(p,n,34.,k2); vec3 rr=room(reflect(d,nd),1.)*fres(-dot(nd,d))*3.+room(reflect(d,nd2),1.5)*k2*fres(-dot(nd2,d))*2.5;
    vec3 hz=room(d,5.)*.55+(uBright*.09*uGlow+room(uLamp,4.)*.035); float h=m*(.16+.18*k2); c+=(1.-a)*(hz*h+rr*k*m*.6); a+=(1.-a)*h*.8; c+=(1.-a)*m*k*uBright*.10*uGlow*smoothstep(0.,1.,dot(nd,vec3(0.,-1.,0.))+.4); }
  vec3 q0=p*(p.y>JOIN?vec3(RN/length(p.xz),1.,RN/length(p.xz)):vec3(.965)),nn; float tw=leave(q0,d,nn),tP=d.y<-1e-4?(uLevel-q0.y)/d.y:1e4;
  if(tP<tw&&uFill>.5){ vec3 q=q0+d*tP,rn; float rr2=length(q.xz)/sqrt(max(.01,.93-uLevel*uLevel));
    if(rodHit(q0,d,rn)>tP){ vec3 u=ripple(q.xz); float edge=smoothstep(.93,1.,rr2); u=normalize(u-vec3(q.x,0.,q.z)*edge*.9); float f=fres(-dot(d,u)); vec3 o=refract(d,u,1./1.34);
      vec3 s=f*room(reflect(d,u),uLod)*1.1+(1.-f)*liquid(q,o)+mix(uDeep,uBright,.6)*uGlow*edge*.16; float foam=uHeat*uHeat*smoothstep(.55,.95,vn3(vec3(q.xz*26.,uTime*1.5))*.6+.5*smoothstep(.55,1.,rr2)); s+=uBright*uGlow*foam*.35; c+=(1.-a)*s; a=1.; } }
  else { vec3 q=q0+d*tw; float f=fres(abs(dot(nn,d))); c+=(1.-a)*f*room(reflect(d,nn),uLod)*.8; float mb=mist(q); if(mb>.01){ float k; drops(q,nn,17.,k); float h=mb*(.10+.10*k); c+=(1.-a)*h*(room(d,5.)*.5+uBright*.08*uGlow); a+=(1.-a)*h*.7; } }
  /* vapour hanging in the flask */
  float tv=min(tw,tP); vec3 mv=q0+d*tv*.5; float v=uFog*smoothstep(.30,.72,vn3(vec3(mv.x*2.6,mv.y*2.2-uTime*.22,mv.z*2.6)))*(1.-exp(-tv*.7)); c+=(1.-a)*v*(uBright*.10*uGlow+room(uLamp,4.)*.05); a+=(1.-a)*v*.28;
  return vec4(c,a); }

void main(){ vec3 N=normalize(vN),D=normalize(vP-vCam); if(dot(N,D)>0.) N=-N; float nv=-dot(N,D),F=fres(nv); vec4 o;
  float w=(uFill>.5&&vP.y<uLevel+.2)?smoothstep(-1.,1.,(uLevel-vP.y)/max(fwidth(vP.y),1e-4)):0.;
  if(w<.999) o=dry(vP,D,N,nv); if(w>.001){ vec3 in_=refract(D,N,1./1.34); vec4 l=vec4(liquid(vP*.9995,in_),1.); float dm=uLevel-vP.y, men=exp(-pow((dm-.012)/.0085,2.)), sidel=.25+.75*pow(.5+.5*dot(normalize(vP.xz),normalize(uLamp.xz)),2.); l.rgb*=1.-.55*smoothstep(.060,.020,dm); l.rgb+=uBright*uGlow*men*.55*sidel; o=w>.999?l:mix(o,l,w); }
  o.rgb+=F*room(reflect(D,N),uLod)*(1.-.4*o.a*step(o.a,.99));
  gl_FragColor=vec4(o.rgb,clamp(o.a+F*.5,0.,1.)); }`;

/* one flask. at = centre of the body, size = its radius, room = cube photograph of the surroundings */
export function flaskMaterial(S, { at, size = 1, room, level = 0.14, deep = 0x3a8a3a, bright = 0xc8e898, sigma = [1.15, 0.34, 1.05], lamp = [0.6, 0.35, -0.7], glow = 1, rod = 0, bubbles = 26, bounces = 3, fill = 1, cone = 1, scatter = 1, plate = 0 }) {
  return S.glsl(FLASK_VS, FLASK_FS, {
    tRoom: { value: room }, uHeat: { value: 0 }, uLevel: { value: level }, uFill: { value: fill }, uLod: { value: 1 }, uGlow: { value: glow }, uFog: { value: 0 }, uRod: { value: rod }, uFlame: { value: 0 },
    uDeep: { value: new THREE.Color(deep) }, uBright: { value: new THREE.Color(bright) }, uSigma: { value: new THREE.Vector3(...sigma) }, uCone: { value: cone }, uScat: { value: scatter }, uPlate: { value: plate }, uTurn: { value: new THREE.Vector2(1, 0) }, uUnder: { value: new THREE.Color(0.20, 0.22, 0.17) }, uLamp: { value: new THREE.Vector3(...lamp).normalize() }, uAt: { value: new THREE.Vector4(...at, size) },
  }, { defines: { BUBBLES: bubbles, BOUNCES: bounces }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
}

/* ------------------------------------------------------------ the thermometer
   A solid glass rod: it bends what is behind it, like a tall thin lens. In the middle a thread of
   mercury; on the front engraved lines, and one mark somebody made by hand with a wax pencil. */
export const ROD = { R: 0.062, bore: 0.0155, y0: 0, per: 0.0186 };     // per = height of one degree

const ROD_VS = /* glsl */`varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const ROD_FS = NOISE + /* glsl */`
uniform samplerCube tRoomA,tRoomB; uniform sampler2D tNum,tMark; uniform float uRoom,uLvl,uSoft,uMarkT,uDim,uTime,uOpal; uniform vec3 uBase; uniform vec3 uAxis; uniform vec4 uScale; uniform float uCut,uTurnBy,uMarkS;   // R, bore, y of 0 degrees, height of a degree
varying vec3 vW;
/* the room around the rod. While one is changed for the other the light walks round the glass: the laboratory leaves to the left, the studio comes in from the right */
vec3 turned(vec3 d,float a){ float c=cos(a),s=sin(a); return vec3(c*d.x+s*d.z,d.y,c*d.z-s*d.x); }
vec3 one(vec3 d,float l){ if(uRoom<.002) return min(textureLod(tRoomA,d,l).rgb,vec3(14.)); if(uRoom>.998) return min(textureLod(tRoomB,d,l).rgb,vec3(14.)); float k=smoothstep(-.35,.35,(uRoom*2.-1.)*1.36+normalize(d.xz+1e-4).x);
  return mix(min(textureLod(tRoomA,turned(d,-uRoom*TURN),l).rgb,vec3(14.)),min(textureLod(tRoomB,turned(d,(1.-uRoom)*TURN),l).rgb,vec3(14.)),k); }
/* and the dim rest of it behind the camera, in soft upright bands: metal only looks like metal when it has light and dark to show */
vec3 behind(vec3 d,float calm){ d=turned(d,uRoom<.5?-uRoom*TURN:(1.-uRoom)*TURN); float a=atan(d.x,d.z), b=.40+(.34*sin(a*5.4+.7)+.18*sin(a*13.+2.))*smoothstep(.86,.40,abs(d.y))*calm; return mix(vec3(.40,.55,.47),vec3(.47,.47,.36),smoothstep(.3,.7,uRoom))*max(0.,b)*(.30+.70*smoothstep(-.35,.45,d.y))*smoothstep(-.15,.35,d.z); }
vec3 soft(vec3 d,float w,float l){ if(w<.004) return one(d,l); vec3 u=normalize(cross(d,vec3(.13,1.,.07))),v=cross(u,d),s=vec3(0.); for(int i=0;i<TAPS;i++){ float f=(float(i)+.5)/float(TAPS),a=float(i)*2.39996; s+=one(normalize(d+(u*cos(a)+v*sin(a))*sqrt(f)*w),l); } return s/float(TAPS); }
float band0(float y){ return smoothstep(.0026,.0018,abs(y)); }
float line(float y,float w,float px){ return smoothstep(w+px,w-px*.3,abs(y)); }
void main(){ if(vW.y<uCut) discard;
  float R=uScale.x,B=uScale.y; vec3 p=vW-uAxis,D=normalize(vW-cameraPosition),n=normalize(vec3(p.x,0.,p.z)); float nv=max(0.,-dot(n,D)),F=.04+.96*pow(1.-nv,5.); if(nv<=0.) discard;
  vec3 s=normalize(cross(vec3(0.,1.,0.),vec3(-D.x,0.,-D.z)));                                   // sideways as we see it
  float x=dot(n,s), px=max(fwidth(vW.y),1e-6);
  float far_=clamp(log2(px*3000.),0.,3.5); vec3 d=refract(D,n,1./1.5); float a=dot(d.xz,d.xz),b=dot(p.xz,d.xz),c=dot(p.xz,p.xz)-B*B,h=b*b-a*c;
  vec3 col; float bx=(p.x*d.z-p.z*d.x)/sqrt(a);                                                // how far the ray passes from the axis
  float tb=2.*-b/a; vec3 q=p+d*tb,m=-normalize(vec3(q.x,0.,q.z)); vec3 o=refract(d,m,1.5); if(dot(o,o)<.5) o=reflect(d,m);
  float op=smoothstep(.90,.78,abs(x+.04)); vec3 clear=(op<.999?soft(o,uSoft,mix(2.,3.0,smoothstep(0.,.05,uSoft))):vec3(0.))*vec3(.90,.95,.90); clear*=1.-.55*smoothstep(.86,1.,abs(x));
  vec3 lit=one(normalize(n+vec3(.22,.1,.1)),6.)*.36+one(normalize(n-vec3(.22,.1,.1)),6.)*.36+one(normalize(n+vec3(0.,.9,0.)),6.)*.8+one(normalize(n+vec3(0.,-.9,0.)),6.)*.34;                         // the light this side of the rod stands in
  vec3 opal=vec3(.90,.87,.74)*(lit*uOpal+uBase)*(1.-.30*smoothstep(.45,.9,abs(x)))*(1.-.45*exp(-pow((abs(bx)-B*1.05)/(B*.42),2.))); opal/=1.+.22*dot(opal,vec3(.33));      // white glass melted in behind the thread
  col=mix(clear,opal,op); col+=one(reflect(d,m),4.)*.05;
  /* the bore: empty glass thread above, mercury below */
  float edge=smoothstep(B+max(px,B*.02),B-max(px,B*.02),abs(bx));
  if(h>0.&&edge>.001){ float t=(-b-sqrt(h))/a; vec3 qb=p+d*t; float cap=uLvl+sqrt(max(0.,B*B-bx*bx))*.75-B*.75; float hg=smoothstep(-px,px,cap-qb.y);
    vec3 nb=normalize(vec3(qb.x,0.,qb.z)); float dome=smoothstep(B*1.1,0.,cap-qb.y); nb=normalize(nb+vec3(0.,1.,0.)*dome*1.1);
    vec3 r=reflect(d,nb); vec3 r2=refract(r,normalize(vec3(r.x,0.,r.z)),1.); vec3 silver=soft(normalize(r*vec3(1.,.92,1.)),uSoft*.8+far_*.02,2.+far_)*vec3(.80,.82,.80)+vec3(.010,.013,.011)+behind(normalize(r),1.-far_/3.5)*.62; float e=abs(bx)/B, on=smoothstep(-.30,.62,dot(normalize(r),d)); silver=mix(silver,opal*vec3(.50,.54,.55),on*.85); silver*=mix(1.,.45,smoothstep(.86,1.,e)); silver+=one(normalize(vec3(-D.x,.35,-D.z)),6.)*.10;
    vec3 thread=col*mix(.90,.66,smoothstep(.5,1.,abs(bx)/B)); col=mix(col,mix(thread,silver,hg),edge); }
  /* the scale, engraved and filled with black */
  float T=(vW.y-uScale.z)/uScale.w, arc=asin(clamp(x,-1.,1.)), tick=0.;
  vec3 ink=vec3(.012,.020,.016)+opal*.03;
  if(T>-1.&&T<112.&&nv>.05){ float k=floor(T+.5),g=(T-k)*uScale.w; float len=mod(k,10.)<.5?1.02:mod(k,5.)<.5?.88:.72; float m5=step(mod(k,5.),.5), m10=step(mod(k,10.),.5), show=m10*smoothstep(.030,.012,px)+(m5-m10)*smoothstep(.016,.007,px)+(1.-m5)*smoothstep(.0065,.0028,px); tick=line(g,.00062,px)*min(1.,.0024/px+.35)*smoothstep(.43,.45,arc)*smoothstep(len+.02,len-.02,arc)*show;
    float k10=floor(T/10.+.5); vec2 u=vec2((arc+.98)/.62,((T-k10*10.)*uScale.w)/.030+.5); if(k10>=0.&&k10<12.&&u.x>.03&&u.x<.97&&u.y>.04&&u.y<.96) tick=max(tick,texture2D(tNum,vec2((mod(k10,4.)+u.x)/4.,1.-(floor(k10/4.)+1.-u.y)/3.)).r); }
  col=mix(col,ink,tick*.92*(1.-band0(vW.y-uMarkT)));
  /* the hand-made mark: a ring of wax pencil at 78, and the number */
  float my=vW.y-uMarkT, wob=.0009*sin(arc*5.+1.)+.0006*sin(arc*13.); float grit=vn(vec2(arc*95.+my*900.,my*5200.))*.62+vn(vec2(arc*260.,my*14000.))*.38, band=line(my-wob,max(.00100,px*.62)*(.86+.28*vn(vec2(arc*26.,2.))),px)*mix(1.,.12+.88*smoothstep(.27,.36,grit),smoothstep(.0002,.00003,px)); vec2 mu=vec2((arc+1.06)/(.56*uMarkS),(my-.0030)/(.0152*uMarkS)); float num=(mu.x>.02&&mu.x<.98&&mu.y>.02&&mu.y<.98)?texture2D(tMark,mu).r:0.; num*=mix(1.,.12+.88*smoothstep(.27,.36,grit),smoothstep(.0002,.00003,px));
  vec3 wax=vec3(.80,.145,.002)*(lit*uOpal*1.05+uBase*1.3); col=mix(col,wax,clamp(max(band,num),0.,1.)*.96*step(.02,nv));
  col=mix(col,soft(reflect(D,n),uSoft*.6+far_*.02,1.5+far_)*1.05,F);
  gl_FragColor=vec4(col*uDim,1.); }`;

export function buildRod(S, { axis = [0, 0, 0], y0, y1, roomA, roomB, zero, mark = 78, phone = false }) {
  const [nc] = S.cv(1024, 384), [mc] = S.cv(512, 256), tNum = S.tex(nc, false), tMark = S.tex(mc, false);
  function draw() {
    const g = nc.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 384); g.fillStyle = '#fff'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = '500 92px Jost,"Helvetica Neue",Arial,sans-serif';
    for (let i = 0; i < 12; i++) g.fillText(String(i * 10), (i % 4) * 256 + 232, Math.floor(i / 4) * 128 + 68);
    const w = mc.getContext('2d'); w.fillStyle = '#000'; w.fillRect(0, 0, 512, 256); w.strokeStyle = '#fff'; w.lineCap = w.lineJoin = 'round'; w.lineWidth = 27;       // drawn, not typed
    w.beginPath(); w.moveTo(66, 50); w.bezierCurveTo(120, 40, 176, 44, 226, 40); w.bezierCurveTo(190, 96, 152, 150, 138, 226); w.stroke();
    w.beginPath(); w.moveTo(402, 74); w.bezierCurveTo(380, 26, 300, 34, 304, 82); w.bezierCurveTo(308, 128, 424, 134, 420, 186); w.bezierCurveTo(416, 236, 296, 238, 298, 186); w.bezierCurveTo(300, 138, 408, 122, 402, 74); w.stroke();
    w.globalCompositeOperation = 'destination-out'; w.fillStyle = 'rgba(0,0,0,.55)'; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;       // the pencil skips on glass
    w.globalCompositeOperation = 'destination-over'; w.fillStyle = '#000'; w.fillRect(0, 0, 512, 256); w.globalCompositeOperation = 'source-over';
    tNum.needsUpdate = tMark.needsUpdate = true;
  }
  draw();
  const U = { tRoomA: { value: roomA }, tRoomB: { value: roomB }, tNum: { value: tNum }, tMark: { value: tMark }, uRoom: { value: 0 }, uCut: { value: -9 }, uTurnBy: { value: 1.25 }, uMarkS: { value: 1 }, uLvl: { value: 0 }, uSoft: { value: 0 }, uMarkT: { value: zero + mark * ROD.per }, uDim: { value: 1 }, uOpal: { value: 2.2 }, uBase: { value: new THREE.Color(0.050, 0.060, 0.045) }, uAxis: { value: new THREE.Vector3(...axis) }, uScale: { value: new THREE.Vector4(ROD.R, ROD.bore, zero, ROD.per) } };
  const mat = S.glsl(ROD_VS, ROD_FS, U, { defines: { TAPS: phone ? 4 : 6, TURN: 'uTurnBy' } });
  const h = y1 - y0, geo = new THREE.CylinderGeometry(ROD.R, ROD.R, h, phone ? 40 : 72, 1, true), mesh = new THREE.Mesh(geo, mat); mesh.position.set(axis[0], (y0 + y1) / 2, axis[2]);
  return { mesh, U, draw, yOf: (T) => zero + T * ROD.per };
}

/* thin glass (necks from inside, tubes, beakers, cups): seen only by its edges and by what it reflects */
export function thinGlass(S, room, { tint = [0.8, 0.95, 0.85], k = 1, side = THREE.DoubleSide, lod = 1.5, ink = 0 } = {}) {
  return S.glsl('varying vec3 vN,vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    `uniform samplerCube tRoom; uniform vec3 uTint; uniform float uK,uLod,uInk; varying vec3 vN,vW;
     void main(){ vec3 N=normalize(vN),D=normalize(vW-cameraPosition); if(dot(N,D)>0.) N=-N; float nv=-dot(N,D),F=.04+.96*pow(1.-nv,5.),e=smoothstep(.72,.10,nv);
       vec3 c=min(textureLod(tRoom,reflect(D,N),uLod).rgb,vec3(20.))*(F+.02)*1.1+min(textureLod(tRoom,normalize(D+N*.55),uLod+1.).rgb,vec3(4.))*uTint*e*.55; gl_FragColor=vec4(c*uK,clamp(F*.45+e*.34+uInk,0.,1.)); }`,
    { tRoom: { value: room }, uTint: { value: new THREE.Vector3(...tint) }, uK: { value: k }, uLod: { value: lod }, uInk: { value: ink } },
    { transparent: true, depthWrite: false, side, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
}

/* steam: a soft column that always faces the camera; col = what lights it */
export function steamMaterial(S, col = 0x8c8570, seed = 1.7) {
  return S.glsl('varying vec2 vUv; void main(){ vUv=uv; vec3 c=(modelMatrix*vec4(0.,position.y,0.,1.)).xyz; vec3 r=normalize(cross(vec3(0.,1.,0.),cameraPosition-c)); gl_Position=projectionMatrix*viewMatrix*vec4(c+r*position.x*length(modelMatrix[0].xyz),1.); }', NOISE + `
    uniform float uTime,uK,uSeed,uNarrow; uniform vec3 uCol; varying vec2 vUv; void main(){ vec2 p=vec2((vUv.x-.5)*2.,vUv.y); float t=uTime*.16; p.x+=(vn(vec2(p.y*2.2-t*2.,uSeed))-.5)*.75*p.y; float n=fbm(vec2(p.x*2.1+uSeed,p.y*2.6-t*3.2)+vn(vec2(p.x*3.,p.y*3.-t*3.))*.7); float w=uNarrow+.55*p.y; float a=smoothstep(w,w*.15,abs(p.x))*smoothstep(0.,.10,p.y)*smoothstep(1.,.35,p.y)*smoothstep(.36,.78,n); gl_FragColor=vec4(uCol*a*uK,a*uK*.32); }`,
  { uK: { value: 0 }, uSeed: { value: seed }, uNarrow: { value: 0.16 }, uCol: { value: new THREE.Color(col) } }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
}

/* a photograph of the surroundings in all six directions, taken from one point; one direction at a
   time with a pause in between, so the page never stands still for it. before / after: set the stage and clear it again.
   Each direction is drawn like the main picture (four samples) and then copied: for another kind of picture the graphics card would make every shader again. */
export function roomCamera(S, size = 512) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  return { rt, texture: rt.texture, async shoot(at, { near = 0.12, far = 120, extra = [], hide = [], before = null, after = null, pause }) {
    const flat = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: 4 }), copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor=texture2D(t,vUv); }', uniforms: { t: { value: flat.texture } }, depthTest: false, depthWrite: false })); copy.frustumCulled = false;
    const c = new THREE.CubeCamera(near, far, rt), r = S.renderer; c.position.set(...at); c.layers.enable(1); c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); c.updateMatrixWorld(true);
    for (let i = 0; i < 6; i++) {
      if (before) before(); const was = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); extra.forEach((o) => S.scene.add(o)); rt.texture.generateMipmaps = i === 5;
      r.setClearColor(0x000000, 1); r.shadowMap.needsUpdate = true; r.setRenderTarget(flat); r.clear(); r.render(S.scene, c.children[i]); r.setRenderTarget(rt, i); r.render(copy, c.children[i]); r.setRenderTarget(null);
      hide.forEach((o, k) => { o.visible = was[k]; }); extra.forEach((o) => S.scene.remove(o)); if (after) after(); await pause();
    }
    setTimeout(() => { flat.dispose(); copy.geometry.dispose(); copy.material.dispose(); }, 4000);
  } };
}

/* the same for a place nobody has photographed: panels = [[direction, half width, softness, colour, strength]] */
export function paintedRoom(panels, { size = 48, floor = [0.004, 0.006, 0.004], sky = [0.010, 0.014, 0.012] } = {}) {
  const H = THREE.DataUtils.toHalfFloat, P = panels.map(([d, w, s, c, k]) => { const v = new THREE.Vector3(...d).normalize(), q = new THREE.Color(c); return [v.x, v.y, v.z, Math.cos(w + s), Math.cos(w), q.r * k, q.g * k, q.b * k]; });
  const DIR = [(a, b) => [1, -b, -a], (a, b) => [-1, -b, a], (a, b) => [a, 1, b], (a, b) => [a, -1, -b], (a, b) => [a, -b, 1], (a, b) => [-a, -b, -1]];
  const faces = DIR.map((f) => { const D = new Uint16Array(size * size * 4); let o = 0; for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const [x, y, z] = f((i + 0.5) / size * 2 - 1, (j + 0.5) / size * 2 - 1), n = 1 / Math.hypot(x, y, z), m = Math.min(1, Math.max(0, y * n * 0.5 + 0.5)); let r = floor[0] + (sky[0] - floor[0]) * m, g = floor[1] + (sky[1] - floor[1]) * m, b = floor[2] + (sky[2] - floor[2]) * m;
      for (const p of P) { let t = ((x * p[0] + y * p[1] + z * p[2]) * n - p[3]) / (p[4] - p[3]); if (t <= 0) continue; t = Math.min(1, t); t = t * t * (3 - 2 * t); r += p[5] * t; g += p[6] * t; b += p[7] * t; } D[o++] = H(r); D[o++] = H(g); D[o++] = H(b); D[o++] = 15360; }
    const t = new THREE.DataTexture(D, size, size, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; return t; });
  const c = new THREE.CubeTexture(faces); c.format = THREE.RGBAFormat; c.type = THREE.HalfFloatType; c.generateMipmaps = true; c.minFilter = THREE.LinearMipmapLinearFilter; c.magFilter = THREE.LinearFilter; c.colorSpace = THREE.NoColorSpace; c.needsUpdate = true; return c;
}
