/* Compare · the street at night, after and during rain. The car stands still in the middle of it and the street moves:
   `roll` is the number of metres driven. Everything out here is drawn on the background layer, so the lens can lose it
   when it looks at something inside the car.
   Lamps stand 26 m apart on both sides; the wet road shows them, the city and the car upside down. */

import { THREE, NOISE, PI, clamp, mix, FG, BG, MIRROR } from '../lab/kit.js';

export const LAMP = { x: 7.4, y: 7.6, gap: 26 }, FAR = 234, BACK = 24;           // the street exists from z = +24 (behind the viewer) to z = -210; its length is a whole number of lamps
const WARM = [1, 0.56, 0.24];

/* light that leaves the lamps, for any shader: `lampsOn` how much falls on a point, `lampsIn` what a shiny surface shows of them */
export const LAMPS = /* glsl */`
uniform float uRoll,uLampK;
float lampDz(float z){ return mod(z-uRoll+${(LAMP.gap / 2).toFixed(1)},${LAMP.gap.toFixed(1)})-${(LAMP.gap / 2).toFixed(1)}; }
float lampsOn(vec3 p){ float s=0.,dz=lampDz(p.z),h=${LAMP.y.toFixed(1)}-p.y; for(int i=-1;i<=1;i++){ float z=dz+float(i)*${LAMP.gap.toFixed(1)}; for(int k=-1;k<=1;k+=2){ float x=p.x-float(k)*${(LAMP.x - 1.6).toFixed(1)}; float r=x*x+z*z+h*h; s+=h*h/(r*sqrt(r)); } } return s*uLampK; }
vec3 lampsIn(vec3 p,vec3 r,float soft){ if(r.y<.02) return vec3(0.); float t=(${LAMP.y.toFixed(1)}-p.y)/r.y; vec3 q=p+r*t; float dz=lampDz(q.z), s=0.; float a=.16+soft*t, b=.42+soft*t;
  for(int k=-1;k<=1;k+=2){ float x=q.x-float(k)*${(LAMP.x - 1.6).toFixed(1)}; s+=exp(-(x*x)/(b*b)-(dz*dz)/(a*a))*(.42*.16)/(a*b); } return vec3(${WARM.join(',')})*s*uLampK*exp(-t*.012); }
`;

/* the air: dark above, a glow over the roofs, violet to the left and cyan to the right */
export const AIR = /* glsl */`
vec3 air(vec3 d){ float h=max(0.,d.y), side=d.x/max(.2,length(d.xz)); vec3 low=mix(vec3(.030,.034,.060),mix(vec3(.052,.030,.105),vec3(.016,.050,.078),smoothstep(-.7,.7,side)),smoothstep(.0,.35,abs(side)));
  return low*(exp(-h*7.)*.62+exp(-h*2.2)*.20)+vec3(.0035,.0045,.0095); }`;

export function buildWorld(S, { phone = false, still = false } = {}) {
  const { scene, rnd, glsl, onLayers, refl } = S;
  const W = { roll: { value: 0 }, lamp: { value: 1 }, coc: { value: 0.020 }, focus: { value: 7 }, tail: { value: new THREE.Vector4(0, 0, 1, 0) }, red: { value: 1 }, wet: { value: 1 }, traffic: { value: 1 }, hide: { value: 0 } };
  const own = { uRoll: W.roll, uLampK: W.lamp };
  const back = new THREE.Group(); scene.add(back);
  const far = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; back.add(m); return m; };

  const dome = far(new THREE.SphereGeometry(300, 40, 20), glsl('varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    NOISE + AIR + 'varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=air(d); c*=.86+.28*fbm(d.xz/(abs(d.y)+.25)*1.7+4.); gl_FragColor=vec4(c,1.); }', {}, { side: THREE.BackSide, depthTest: false, depthWrite: false }), -30);

  /* houses: tall dark blocks in the haze; windows are only soft patches of light, because the lens looks at the car */
  {
    const N = phone ? 34 : 56, box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const m = new THREE.InstancedMesh(box, glsl(
      `uniform float uRoll; attribute vec4 aB; varying vec3 vP,vN; varying vec4 vB; varying vec2 vF;
       void main(){ vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vec4 w=instanceMatrix*vec4(position,1.); w.z=w.z-instanceMatrix[3].z+mod(instanceMatrix[3].z+uRoll+${(FAR - BACK).toFixed(1)},${FAR.toFixed(1)})-${(FAR - BACK).toFixed(1)};
         vP=w.xyz; vN=normal; vB=aB; vF=abs(normal.x)>.5?vec2(position.z*s.z,position.y*s.y):vec2(position.x*s.x,position.y*s.y); gl_Position=projectionMatrix*viewMatrix*w; }`,
      NOISE + AIR + `varying vec3 vP,vN; varying vec4 vB; varying vec2 vF;
       void main(){ vec3 V=vP-cameraPosition; float d=length(V); vec3 dir=V/d; vec2 g=vF/vec2(2.9,3.3)+vB.xy*40.; vec2 id=floor(g), f=fract(g)-.5; float r=h21(id+vB.z*57.), on=step(.80,r);
         float soft=.10+.0022*d; float w=on*smoothstep(.36+soft,.36-soft,abs(f.x))*smoothstep(.30+soft,.30-soft,abs(f.y))*step(1.,id.y-floor(vB.y*40.))*(.35+.65*fract(r*91.));
         vec3 tint=mix(vec3(1.,.62,.30),mix(vec3(.55,.50,1.),vec3(.45,.85,1.),step(0.,vP.x)),step(.62,fract(r*37.)));
         float bay=vF.x/4.6+vB.w*9., open_=step(.42,h21(vec2(floor(bay),vB.z*31.))), fr=fract(bay)-.5, sf=.035+.0016*d;                      // shops: lit panes between dark piers, most of them shut
         float pane=smoothstep(.40+sf,.40-sf,abs(fr))*smoothstep(3.1+sf*4.,3.1-sf*4.,vP.y)*smoothstep(.35-sf*4.,.35+sf*4.,vP.y)*(.70+.30*smoothstep(.0,.34,abs(fract(bay*3.)-.5)))*open_*step(.5,abs(vN.x));
         float sign_=exp(-pow((vP.y-3.55)/(.16+sf*2.),2.))*smoothstep(.34+sf,.34-sf,abs(fr))*open_*step(.5,abs(vN.x)); vec3 neon=mix(vec3(.42,.16,1.),vec3(.08,.62,1.),step(0.,vP.x)); vec3 glow=mix(neon,vec3(1.,.55,.26),step(.60,h21(vec2(floor(bay),vB.x*17.))));
         vec3 c=vec3(.0040,.0046,.0075)*(1.2+.6*vN.x*sign(-vP.x))+tint*w*.16+glow*pane*(.10+.16*h21(vec2(floor(bay),5.)))+neon*sign_*.85+neon*.020*exp(-vP.y*.32);
         float fog=1.-exp(-d*.0105); c=mix(c,air(vec3(dir.x,max(0.,dir.y)*.8,dir.z))*1.05,fog); gl_FragColor=vec4(c,1.); }`), N);
    const o = new THREE.Object3D(), a = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { const s = i % 2 ? 1 : -1, z = -((i >> 1) + 0.5) / (N / 2) * FAR + rnd() * 2, w = 7 + rnd() * 5; o.position.set(s * (13.5 + w / 2 + rnd() * 3.2), 0, z); o.scale.set(w, 9 + rnd() * 20 + (rnd() < .25 ? 14 : 0), FAR / (N / 2) * (0.80 + rnd() * 0.16)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); for (let k = 0; k < 4; k++) a[i * 4 + k] = rnd(); }
    box.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4)); m.frustumCulled = false; m.renderOrder = -20; back.add(m);
  }

  /* lamp posts */
  {
    const n = Math.ceil(FAR / LAMP.gap) * 2, g = new THREE.BufferGeometry(), pos = [], idx = [];
    const bar = (x0, y0, x1, y1, w0, w1, z = 0.05) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, b = pos.length / 3; for (const zz of [-z, z]) pos.push(x0 - nx * w0, y0 - ny * w0, zz, x0 + nx * w0, y0 + ny * w0, zz, x1 + nx * w1, y1 + ny * w1, zz, x1 - nx * w1, y1 - ny * w1, zz); for (const f of [[0, 1, 2, 0, 2, 3], [4, 6, 5, 4, 7, 6], [0, 4, 1, 1, 4, 5], [2, 6, 3, 3, 6, 7], [1, 5, 2, 2, 5, 6], [0, 3, 4, 3, 7, 4]]) idx.push(...f.map((k) => k + b)); };
    bar(0, 0, 0, LAMP.y - .35, .085, .052); bar(0, LAMP.y - .38, -.35, LAMP.y + .02, .05, .04); bar(-.33, LAMP.y, -1.55, LAMP.y + .13, .04, .03); bar(-1.30, LAMP.y + .11, -2.05, LAMP.y + .13, .055, .040, .16);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.InstancedMesh(g, glsl(
      `uniform float uRoll; varying vec3 vP; varying float vH; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vH=position.y; float z0=instanceMatrix[3].z; w.z+=mod(z0+uRoll+${(FAR - BACK).toFixed(1)},${FAR.toFixed(1)})-${(FAR - BACK).toFixed(1)}-z0; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      AIR + `varying vec3 vP; varying float vH; void main(){ vec3 V=vP-cameraPosition; float d=length(V); vec3 c=vec3(.0055,.0058,.0085)+vec3(1.,.55,.25)*.03*smoothstep(3.,7.6,vH); c=mix(c,air(V/d),1.-exp(-d*.0105)); gl_FragColor=vec4(c,1.); }`), n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; o.position.set(s * LAMP.x, 0, -(i >> 1) * LAMP.gap); o.scale.set(s, 1, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.material.side = THREE.DoubleSide; m.frustumCulled = false; m.renderOrder = -12; back.add(m);
  }

  /* points of light, each as the round spot a lens makes of it when it is out of focus. aP = x, y, z, kind; aC = colour, size */
  {
    const P = [], C = [], dot = (x, y, z, c, k, size = 1, kind = 0) => { P.push(x, y, z, kind); C.push(c[0] * k, c[1] * k, c[2] * k, size); };
    const nL = Math.ceil(FAR / LAMP.gap);
    for (let i = 0; i < nL; i++) for (const s of [-1, 1]) { const x = s * (LAMP.x - 1.68), z = -i * LAMP.gap; dot(x, LAMP.y + .08, z, WARM, 5.2, 1, 1); dot(x, LAMP.y - .1, z, WARM, .060, 9, 2); }        // lamp, and its glow in the rain
    const VI = [.52, .26, 1], CY = [.16, .72, 1], AM = [1, .58, .24], RE = [1, .05, .03], WH = [.80, .88, 1];
    const many = phone ? 64 : 110;                                                 // few near, most of them far away and low; a handful bright, the rest a breath
    for (let i = 0; i < many; i++) { const s = rnd() < .5 ? -1 : 1, q = rnd(), y = q < .45 ? 1.2 + rnd() * 2.6 : 3 + rnd() * rnd() * 16, c = rnd() < .42 ? AM : rnd() < .62 ? (s < 0 ? VI : CY) : rnd() < .5 ? WH : (s < 0 ? CY : VI); dot(s * (10.5 + rnd() * 5), y * .62, -(40 + Math.pow(rnd(), .55) * (FAR - 60)), c, .05 + Math.pow(rnd(), 5) * 1.25, .45 + rnd() * .9); }
    for (let i = 0; i < 7; i++) { const lane = [-3.6, 3.6, 0][i % 3] + rnd() * .5, z = -62 - i * 19 - rnd() * 6; for (const s of [-1, 1]) dot(lane + s * .68, .82, z, RE, .62, .8, 4); }                              // traffic far ahead, which stays ahead
    for (const [x, y, z, c] of [[-5.2, 5.6, -172, [.10, 1, .55]], [5.2, 5.6, -172, [.10, 1, .55]]]) dot(x, y, z, c, 2.4, 1, 3);                                                                                // green light, far down the road
    const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(C), 4)); g.instanceCount = P.length / 4;
    const m = far(g, glsl(
      `uniform float uRoll,uCoc,uFocus,uLampK,uTraffic; attribute vec4 aP,aC; varying vec2 vQ; varying vec3 vC; varying float vK;
       void main(){ vec3 p=aP.xyz; if(aP.w<2.5) p.z=mod(p.z+uRoll+${(FAR - BACK).toFixed(1)},${FAR.toFixed(1)})-${(FAR - BACK).toFixed(1)}; vec4 v=viewMatrix*vec4(p,1.); float d=-v.z; vec4 c=projectionMatrix*v; vQ=position.xy; vK=aP.w;
         float r=uCoc*abs(1.-uFocus/max(.5,d)), a=.16*projectionMatrix[1][1]/max(.5,d); float s=(aP.w>1.5&&aP.w<2.5)?aC.w*.42*projectionMatrix[1][1]/max(2.,d)+uCoc:max(r*mix(1.,aC.w,.6),a*aC.w);
         float fade=smoothstep(${(-(FAR - BACK)).toFixed(1)},${(-(FAR - BACK) + 40).toFixed(1)},p.z)*smoothstep(1.2,4.,d)*exp(-d*.0045);
         vC=aC.rgb*fade*((aP.w>.5&&aP.w<2.5)?uLampK:aP.w>3.5?uTraffic:1.)*((aP.w>1.5&&aP.w<2.5)?1.:clamp(.00042/(s*s),.08,1.6)); gl_Position=c; gl_Position.xy+=position.xy*s*c.w*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.); if(d<.6) gl_Position=vec4(2.,2.,2.,1.); }`,
      `varying vec2 vQ; varying vec3 vC; varying float vK; void main(){ float r=length(vQ); if(r>1.) discard; float a=(vK>1.5&&vK<2.5)?pow(1.-r,2.6):smoothstep(1.,.74,r)*(.50+.60*r*r*r); gl_FragColor=vec4(vC*a,1.); }`,
      { uCoc: W.coc, uFocus: W.focus, uTraffic: W.traffic }, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }), -5);                // no depth test: a blurred light spills over the edge of whatever stands in front of it; the car is on another layer and still covers it
    Object.assign(m.material.uniforms, own);
  }

  /* the road: asphalt with stones, puddles, worn lines; what it mirrors comes from the stage's mirror picture,
     sampled along slightly different slopes, so every light is drawn out into a broken streak */
  const N_REFL = phone ? 6 : 10, looks = { value: N_REFL };                        // `looks`: how many slopes are tried per pixel; few are enough while the street is out of focus
  const road = far(new THREE.PlaneGeometry(64, 330, 1, 60).rotateX(-PI / 2).translate(0, 0, -135), glsl('varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    NOISE + LAMPS + AIR + `uniform vec4 uTailAt; uniform float uRed,uReflK,uWet; uniform int uLooks; uniform float uTime,uHide; uniform sampler2D tRefl; uniform mat4 uReflM; varying vec3 vP;
     float line(float x,float w,float px){ return smoothstep(w+px,w-px,abs(x)); }
     vec3 shown(vec3 r,vec3 p){                                                             // what lies in direction r, for machines that draw no mirror picture
       vec3 c=air(r)*1.4+lampsIn(p,r,.055)*2.2; float s=r.x/max(.05,length(r.xz)); return c+mix(vec3(.30,.12,.62),vec3(.07,.40,.60),step(0.,s))*smoothstep(.10,.42,abs(s))*exp(-pow((r.y-.07)/.075,2.))*.20; }
     /* rain falling into the wet: one drop per cell at a time, its ring runs out and dies. xy = slope of the water, z = the splash itself */
     vec3 ring(vec2 p,float seed){ vec2 id=floor(p), f=fract(p)-.5; float r=h21(id+seed), T=uTime*(.75+.5*r)+r*17., k=floor(T), u=T-k; vec2 o=f-(vec2(h21(id+k*1.7+seed),h21(id+k*2.3+seed+5.))-.5)*.44; float d=length(o)+1e-4, x=(d-u*.30)/.028; return vec3(o/d*x*exp(-x*x)*(1.-u)*(1.-u),smoothstep(.10,.0,u)*smoothstep(.030,.0,d)); }
     /* the back of the car upside down in the wet: xyz = its light, w = how much of the street it hides. sig = how rough the road is.
        Seen this flat, a rough wet road draws a light out towards the eye, four times as far as to the sides */
     vec4 tailIn(vec3 p,vec3 r,float sig){ float tt=(uTailAt.y-p.z)/min(-.001,r.z); if(tt<0.||uTailAt.z<.5) return vec4(0.); vec3 h=p+r*tt; float x=h.x-uTailAt.x, L=length(h-p), s=.05+L*sig*2.4, w=.05+L*sig*.80, body=smoothstep(.98+w,.98-w,abs(x))*smoothstep(1.40+s,1.40-s,h.y);
       float bar=exp(-pow((h.y-.91)/s,2.))*.0165/s*smoothstep(.92+w,.92-w,abs(x)), slit=exp(-pow((abs(x)-.86)/(.012+w),2.))*exp(-pow((h.y-.52)/(.10+s),2.))*.012/(.012+w), fog_=exp(-pow(x/(.010+w),2.))*exp(-pow((h.y-.29)/(.05+s),2.))*.010/(.010+w), plate=smoothstep(.22+w,.22-w,abs(x))*exp(-pow((h.y-.5)/(.075+s),2.))*.085/(.085+s);
       return vec4(vec3(2.9,.085,.040)*uRed*(bar*7.5+(slit+fog_)*1.1)+vec3(.50,.50,.42)*plate*.8,body); }
     float grit(vec2 p){ return smoothstep(.30,.66,vn(p*88.))*.62+smoothstep(.36,.70,vn(p*173.+9.))*.38; }                    // stones: flat tops, steep edges, water between them
     void main(){ if(gl_FragCoord.y<uHide){ gl_FragColor=vec4(0.,0.,0.,1.); return; }                                    // behind the dashboard
       vec3 V=cameraPosition-vP; float d=length(V); V/=d; vec2 q=vec2(vP.x,vP.z-uRoll), g=vec2(vP.x,vP.z-mod(uRoll,48.)); float px=d*d/max(.25,cameraPosition.y)*.0011, fine=exp(-px*26.), mid=exp(-px*3.2);
       vec2 e=vec2(.0032,0.); float s0=grit(g), sx=grit(g+e.xy), sz=grit(g+e.yx), big=fbm(q*vec2(.55,.21)+3.);
       float lane=abs(mod(q.x+1.8,3.6)-1.8), rut=exp(-pow((lane-.82)/.30,2.));
       float pud=smoothstep(.47,.63,fbm(q*vec2(.42,.17)+11.)+rut*.075-smoothstep(5.,6.,abs(q.x))*.2)*uWet, bz=vP.z-uTailAt.y;
       float own=uTailAt.z*smoothstep(2.1+.5*(vn(q*.9)-.5),1.,abs(vP.x-uTailAt.x))*smoothstep(-.2,.6,bz)*smoothstep(9.,5.,bz), close=uTailAt.z*smoothstep(2.6,1.4,abs(vP.x-uTailAt.x))*smoothstep(-2.2,-.8,bz)*smoothstep(10.,5.,bz); pud=max(pud,.92*own);      // behind the car the road is always wet enough to show its light
       vec2 n=vec2(s0-sx,s0-sz)*mix(.95,.03,pud)*fine;
       if(pud>.02&&px<1.2){ vec2 h=g*vec2(8.,12.), e2=vec2(.3,0.); float t=uTime*.8, a=vn(h+t), b=vn(h*2.3-t*1.5); n+=pud*exp(-px*4.)*.22*(vec2(a-vn(h+e2+t),a-vn(h+e2.yx+t))+.6*vec2(b-vn(h*2.3+e2-t*1.5),b-vn(h*2.3+e2.yx-t*1.5))); }      // rain keeps the puddles moving
       vec3 rg=vec3(0.); if(px<.12&&uWet>.01){ rg=ring(g*2.6,3.)+ring(g*4.3+7.3,29.); n+=rg.xy*mix(.10,.34,pud)*exp(-px*9.); }
       vec3 alb=vec3(.030,.031,.035)*(.62+.76*big)*mix(1.,.45+1.1*s0,fine)*mix(1.,.55,pud);
       float seam=line(abs(q.x)-1.8+.03*(vn(q*vec2(3.,.7))-.5),.008,px*.12+.004)*.5; alb*=1.-seam*mid;
       float dash=step(fract(q.y/15.),.40), wear=smoothstep(.28,.62,fbm(g*vec2(9.,3.))+.18); float mark=(line(abs(q.x)-1.8,.062,px*.10+.004)*dash+line(abs(q.x)-5.45,.075,px*.10+.004))*wear;
       alb=mix(alb,vec3(.30,.31,.32),mark*.8); float walk=smoothstep(6.05,6.1,abs(q.x)); alb=mix(alb,vec3(.022,.022,.026)*(.7+.6*step(.04,abs(fract(q.y/.6)-.5))),walk);
       vec3 lit=vec3(${WARM.join(',')})*lampsOn(vP)*5.2+vec3(.05,.055,.09)*.45+mix(vec3(.30,.12,.62),vec3(.07,.40,.60),step(0.,vP.x))*smoothstep(2.,12.,abs(vP.x))*.22;
       float bx=max(0.,abs(vP.x-uTailAt.x)-.75), r2=bx*bx+bz*bz+.83; float under=smoothstep(1.02,.80,abs(vP.x-uTailAt.x))*smoothstep(.16,-.04,bz)*smoothstep(-4.7,-4.5,bz)*uTailAt.z;
       lit*=1.-.94*smoothstep(1.18,.70,abs(vP.x-uTailAt.x))*smoothstep(.22,-.30,bz)*smoothstep(-4.95,-4.4,bz)*uTailAt.z;           // the car keeps the rain and the light off the road under it
       lit+=vec3(3.4,.055,.030)*uRed*uTailAt.z*.80*max(0.,bz)*smoothstep(-.10,.85,bz)/(r2*r2); vec3 c=alb*lit;                                                // what the lamp throws on the road behind it
       float grazing=clamp(1.-V.y,0.,1.); vec3 m=vec3(0.); float sig=mix(.058,.017,pud)+.020*(1.-fine); float turn=h21(floor(g*mix(70.,150.,step(.5,fine)))+3.)*6.2832;
       int many=d>36.?uLooks/2:d>13.?(uLooks*3)/4:uLooks; for(int i=0;i<${N_REFL};i++){ if(i>=many) break; float f=(float(i)+.5)/float(many), a=float(i)*2.39996+turn, r=sqrt(-log(1.-f*.96))*sig; vec3 nn=normalize(vec3(n.x+cos(a)*r,1.,n.y+sin(a)*r)); vec3 R=reflect(-V,nn); R.y=abs(R.y);
         vec3 o; if(uReflK>.004){ float tt=(uTailAt.y-vP.z)/min(-.001,R.z); vec3 h=vP+R*tt; bool on=uTailAt.z>.5&&tt>0.&&abs(h.x-uTailAt.x)<1.06&&h.y<1.42; vec3 w=on?h:vP+R*34.; vec4 uv=uReflM*vec4(w,1.); o=min(textureLod(tRefl,uv.xy/uv.w,mix(1.7,.6,pud)).rgb,vec3(7.)); if(uReflK<.996) o=mix(shown(R,vP),o,uReflK); if(!on) o=mix(o,min(o,vec3(.80,.66,.60)),close); } else o=shown(R,vP);
         m+=o*(.028+.972*pow(clamp(1.-dot(nn,V),0.,1.),4.6)); }
       m/=float(many); if(uReflK<.996){ vec3 R=reflect(-V,normalize(vec3(n.x*.45,1.,n.y*.45))); R.y=abs(R.y); vec4 T=tailIn(vP,R,max(sig,.026)); m=mix(m,m*(1.-.92*T.w)+T.rgb*smoothstep(-.10,2.4,bz)*.56*(.028+.972*pow(clamp(1.-V.y,0.,1.),4.6)),1.-uReflK); }
       if(uReflK>.004&&uTailAt.z>.5&&bz>-.3&&bz<8.){ vec3 R=reflect(-V,normalize(vec3(n.x*.7,1.,n.y*.7))); R.y=abs(R.y); vec3 F=reflect(-V,vec3(0.,1.,0.)); float hx=vP.x+F.x*(uTailAt.y-vP.z)/min(-.001,F.z)-uTailAt.x, st=vn(vec2(hx*7.,uRoll*.42))*.62+vn(vec2(hx*19.+5.,uRoll*.66+vP.z*.5))*.48; m+=tailIn(vP,R,.16).rgb*(.34+1.35*st*st)*mix(1.55,1.05,smoothstep(5.,10.,d))*uReflK*smoothstep(-.10,.80,bz)*smoothstep(8.,2.5,bz)*(.028+.972*pow(clamp(1.-V.y,0.,1.),4.6)); }      // and the long, dull part of the shine, in streaks, which a mirror picture cannot hold
       c+=m*mix(1.05,1.40,pud)*(1.-walk*.7)*(1.-.35*mark)*(1.-.97*under)+rg.z*(vec3(.30,.31,.36)+lit*.10)*.55*(1.-under)*exp(-px*7.);
       c=mix(c,air(vec3(-V.x,0.,-V.z)),1.-exp(-d*.0095)); gl_FragColor=vec4(c,1.); }`,
    { uTailAt: W.tail, uRed: W.red, uWet: W.wet, tRefl: refl.tex, uReflM: refl.m, uReflK: refl.k, uLooks: looks, uHide: W.hide }), -15);
  Object.assign(road.material.uniforms, own);
  S.mirrored(S.std({}));                                                         // asks the stage for its mirror picture; the road above reads it

  /* rain: thin streaks in a box round the camera, brighter near the lamps */
  const rain = (() => {
    const N = phone ? 700 : 2600, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = rnd();
    g.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
    const m = new THREE.Mesh(g, glsl(LAMPS + `attribute vec4 aR; uniform vec3 uBox; uniform float uTime; varying float vA; varying vec2 vQ;
       void main(){ vec3 b=vec3(15.,7.5,22.), p; float sp=7.2+aR.w*1.6; p.y=mod(aR.y*b.y-uTime*sp,b.y); vec2 o=vec2(aR.x*b.x,aR.z*b.z)+vec2(uTime*.35,uTime*1.4); p.x=mod(o.x-uBox.x+b.x*.5,b.x)-b.x*.5+uBox.x; p.z=mod(o.y-uBox.z+b.z,b.z)-b.z+uBox.z;
         float len=.12+.09*aR.w; vec3 q=p+vec3(-.030,1.,-.10)*len*position.y; vec4 v=viewMatrix*vec4(q,1.); float d=-v.z; v.x+=position.x*(.0005+.00030*d); gl_Position=projectionMatrix*v; vQ=vec2(position.x,position.y);
         float l=lampsOn(p)*26.; vA=(.004+l*.050)*smoothstep(1.6,4.6,d)*smoothstep(24.,10.,d); }`,
      `varying float vA; varying vec2 vQ; void main(){ float a=max(0.,1.-vQ.x*vQ.x)*max(0.,sin(3.1416*clamp(vQ.y,0.,1.))); gl_FragColor=vec4(vec3(.86,.88,1.)*vA*a,1.); }      // clamped: a streak thinner than a pixel is sampled beside itself, and less than nothing would print black specks`,
      { uBox: { value: new THREE.Vector3() } }, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); Object.assign(m.material.uniforms, own);
    m.frustumCulled = false; m.renderOrder = 40; scene.add(m); return m;
  })();

  /* what the back wheels throw up when it pulls away: soft clouds of water that drift apart, red where the lamps shine into them. power = how hard it accelerates */
  const spray = (() => {
    const N = phone ? 26 : 44, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = i % 4 === 0 ? (i / 4) % 2 + (i / 4 < N * .42 ? 0 : 2) : rnd();      // x: which wheel; + 2: only there when it really accelerates
    g.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N; const power = { value: 0 };
    const m = new THREE.Mesh(g, glsl(`attribute vec4 aS; uniform vec4 uTailAt; uniform float uTime,uRed,uPower; varying vec2 vQ; varying vec3 vC; varying float vR,vL;
       void main(){ float u=fract(uTime*(.50+.22*aS.w)+aS.y), more=step(1.5,aS.x), side=(aS.x-more*2.)*2.-1.; vec3 p=vec3(uTailAt.x+side*(.80+.10*(aS.z-.5))+side*u*.28*(aS.w-.35),.10+u*(.30+.62*aS.z),uTailAt.y+.05+u*(2.4+3.0*aS.w)); float size=.20+u*(.62+.55*aS.z); vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*size*vec2(1.,.82); gl_Position=projectionMatrix*v;
         vec2 l=vec2(max(0.,abs(p.x-uTailAt.x)-.86),p.y-.88); float near=exp(-(p.z-uTailAt.y)*.62)*exp(-dot(l,l)*1.4); vC=vec3(1.,.045,.026)*uRed*near*.105+vec3(.20,.18,.24)*.050; vL=u*pow(1.-u,1.3)*2.4*(more>.5?max(0.,uPower-.27)/.73:uPower*mix(1.8,1.,smoothstep(.27,.9,uPower)))*smoothstep(1.5,4.,-v.z); vQ=position.xy; vR=aS.w*37.+aS.z*11.; }`,
      NOISE + `uniform float uTime; varying vec2 vQ; varying vec3 vC; varying float vR,vL; void main(){ float r=length(vQ); if(r>1.||vL<.002) discard; float n=vn(vQ*1.7+vR+vec2(0.,-uTime*.7))*.62+vn(vQ*4.3+vR*2.-vec2(0.,uTime*1.2))*.38; float a=smoothstep(1.,.10,r)*smoothstep(.30,.92,n+.22*(1.-r))*(.55+.9*h21(floor(vQ*46.+vR))); gl_FragColor=vec4(vC*a*vL,1.); }`,
      { uTailAt: W.tail, uRed: W.red, uPower: power }, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 30; m.visible = false; scene.add(m); return { m, power, N };
  })();

  onLayers(back, BG, MIRROR); road.layers.set(BG); onLayers(rain, FG); onLayers(spray.m, FG);
  return { ...W, own, looks: (k) => { looks.value = Math.max(3, Math.round(N_REFL * k)); }, back, road, rain, dome, spray(k) { spray.power.value = k; spray.m.visible = k > .004; spray.m.geometry.instanceCount = k > .27 ? spray.N : Math.ceil(spray.N * .42); }, box: rain.material.uniforms.uBox.value };
}
