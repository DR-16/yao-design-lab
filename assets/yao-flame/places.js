/* YAO FLAME · the places the racket goes through: a dark table with his sheet on it, a pale wall, an oak floor.

   Nothing here uses shadow maps. A shadow is asked for the other way round: from a point of the wall or the floor, follow the
   light back to the lamp and see where it passes through each racket. The racket is a formula (racket.js), so its shadow is
   sharp where it touches and soft where it is far away, the strings show in it, and it can carry their colour. */

import { THREE, PI, NOISE } from '../lab/kit.js';
import { VEIL, LAMPS, BURN } from './racket.js';

/* his sheet: 1536 × 1070 px, 152 of them are 10 cm, because the big racket on it is then as long as a real one.
   The middle of the drawn butt, and the direction the racket points to, measured on the drawing */
export const SHEET = { w: 1536 / 152, h: 1070 / 152, x: 0.4, y: 0.014, z: 12.6, butt: [967 / 1536 - 0.5, 1008 / 1070 - 0.5], turn: 16.3 * PI / 180, marks: [-1.30, 1.30, -0.25, 6.95] };

/* the rackets that throw shadows: where they are (inverted), the colour their strings give to light, how big the head is */
export function shades(n) {
  const M = Array.from({ length: n }, () => new THREE.Matrix4()), T = Array.from({ length: n }, () => new THREE.Vector4(0.5, 0.5, 0.5, 0)), H = new Float32Array(n).fill(1);
  return { n, inv: M, tint: T, U: { uInv: { value: M }, uTint: { value: T }, uHead: { value: H } }, code: /* glsl */`
    uniform mat4 uInv[${n}]; uniform vec4 uTint[${n}]; uniform float uHead[${n}];
    vec3 through(vec3 P, vec3 L, float lamp){ vec3 v=vec3(1.); for(int i=0;i<${n};i++){ if(uTint[i].w<.004) continue; vec3 a=(uInv[i]*vec4(P,1.)).xyz, l=(uInv[i]*vec4(L,1.)).xyz, d=l-a; float flat_=abs(d.z)/length(d.xy);
        if(flat_<.22){ /* the light comes nearly along the strings: then the racket is only a bar as thick as its rim */ float u=clamp(-a.x/(abs(d.x)<.01?.01:d.x),0.,1.); vec3 h=a+d*u; float b=.015+lamp*u*.42, w=h.y>4.45?.056:handle(h.y); v*=1.-uTint[i].w*(1.-smoothstep(.12,.22,flat_))*cov(w-abs(h.z),b)*cov(h.y,b)*cov(6.75-h.y,b)*cov((h.y>4.45?.95:w)-abs(h.x),b+.05); }
        if(flat_<.09) continue; float t=-a.z/d.z; if(t<=0.||t>=1.) continue;
        vec2 k=d.xy/d.z, h=a.xy+d.xy*t; float b=.0025+lamp*t*sqrt(1.+dot(k,k)*.5), far_=2.*b+.12; if(abs(h.x)>.95+far_||h.y<-far_||h.y>6.75+far_) continue;      // the light passes beside it
        v*=mix(vec3(1.),veil(h,k,b,uTint[i].rgb,uHead[i]),uTint[i].w*smoothstep(.09,.20,flat_)); } return v; }` };
}

/* the air round the lamp: a faint glow in the dark behind things. One function for the dark itself and for the table that runs out into it */
export const AIR = { uHaze: { value: new THREE.Vector3() }, uHazeAt: { value: new THREE.Vector3(0.6, 0.5, 2) }, uRes: { value: new THREE.Vector2(1, 1) } };
const HAZE = 'uniform vec3 uHaze,uHazeAt; uniform vec2 uRes; vec3 haze(){ vec2 q=(gl_FragCoord.xy/uRes-uHazeAt.xy)*vec2(uRes.x/uRes.y,1.); return uHaze*exp(-dot(q,q)*uHazeAt.z); }';
export function buildAir(S) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: AIR, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: HAZE + ' void main(){ gl_FragColor=vec4(haze(),1.); }' })); m.frustumCulled = false; m.renderOrder = -40; S.scene.add(m); return m; }

const FLAT = 'varying vec3 vW; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';

/* ------------------------------------------------------------------ the table
   nearly black wood with a dull polish. In the first picture it carries the shadow of the strings and mirrors the fire. */
export function buildTable(S, L, F, hero) {
  const wood = S.bake(1024, 1024, `vec2 p=vUv*vec2(3.,3.); float warp=fbm(vec2(p.x*.5,p.y*1.6))*1.4, ph=p.y*8.+warp*4.2, ring=pow(fract(ph),4.), fib=fbm(vec2(p.x*4.,p.y*120.)), pore=smoothstep(.66,.95,vn(vec2(p.x*13.,p.y*260.)));
    c=mix(vec3(.0125,.0092,.0080),vec3(.0270,.0200,.0165),smoothstep(.2,.8,.5+.25*sin(ph*.7)+fib*.5)); c*=1.-.30*ring; c*=.72+.56*fib; c*=1.-.45*pore;`);
  const U = { tWood: { value: wood }, tF: { value: F.rt.texture }, uGain: F.gain, uSee: { value: new THREE.Matrix4() }, uBlaze: { value: 1 }, uFlame: { value: [new THREE.Vector4(0, 8, -2, 1), new THREE.Vector4(0, 3, -1.4, 1)] }, uLit: { value: 1 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.ShaderMaterial({ uniforms: { ...L.U, ...hero.U, ...U, ...AIR }, vertexShader: FLAT, fragmentShader: '#define BOLD 2.1\n' + NOISE + LAMPS + VEIL + hero.code + BURN + HAZE + /* glsl */`
    uniform sampler2D tWood,tF; uniform mat4 uSee; uniform float uGain,uBlaze,uLit; uniform vec4 uFlame[2]; varying vec3 vW;
    float seen(vec3 h){ vec4 q=uSee*vec4(h,1.); vec2 u=q.xy/q.w*.5+.5; if(q.w<=0.) return 0.; vec2 e=smoothstep(vec2(-.02),vec2(.10),u)*smoothstep(vec2(1.02),vec2(.90),u); return textureLod(tF,u,0.).r*e.x*smoothstep(-.02,.03,u.y)*smoothstep(1.02,.8,u.y); }
    void main(){ vec3 P=vW, V=normalize(cameraPosition-P); vec2 w=P.xz*vec2(.10,.24); vec3 dye=texture2D(tWood,w).rgb, c=vec3(0.); float fib=dot(texture2D(tWood,w*vec2(1.7,3.1)+.3).rgb,vec3(20.)), nv=clamp(V.y,0.,1.), fres=.045+.955*pow(1.-nv,5.);
      if(uBlaze>.001){
        for(int i=0;i<2;i++){ vec3 d=uFlame[i].xyz-P; float r2=dot(d,d); vec3 v=through(P,uFlame[i].xyz,i==0?.013:.30); c+=dye*vec3(1.,.27,.045)*uFlame[i].w*v*d.y/(r2*sqrt(r2)); }
        /* the mirror image: the ray that leaves the table hits the fire somewhere behind the racket; a dull polish smears it upwards */
        vec3 r=reflect(-V,normalize(vec3((fib-.42)*.022,1.,(vn(P.xz*vec2(3.,9.))-.5)*.012))); float s=0., ws=0., zf=-.9; float t=(zf-P.z)/min(r.z,-1e-3); vec3 h=P+r*t;
        for(int i=0;i<=10;i++){ float o=float(i)/10., k=exp(-o*1.5); vec3 q=h; q.y+=o*(2.6+h.y*1.5); q.x+=(fib-.42)*.25+o*.22*sin(float(i)*2.4); if(q.y>0.){ s+=seen(q)*k; } ws+=k; }
        vec3 a=(uInv[0]*vec4(P,1.)).xyz, d=(uInv[0]*vec4(r,0.)).xyz; float q=-a.z/d.z; vec3 v=q>0.?veil(a.xy+d.xy*q,d.xy/d.z,.05+.04*q,vec3(.25),1.):vec3(1.);
        c+=burn(s/ws*uGain)*v*fres*(2.6+1.6*fib)*uBlaze; vec2 q2=P.xz-vec2(.1,.6); c*=mix(1.,.05+.95*exp(-dot(q2,q2)*.016),uBlaze); }
      vec3 d=uKey-P; float r2=dot(d,d); c+=dye*uKeyC*uLit*d.y/(sqrt(r2)*r2); c+=dye*uSky*.6;
      float far_=length(P-cameraPosition), clear_=exp(-far_*far_*.0013); c=mix(c*clear_+haze()*(1.-clear_),c,uBlaze);
      gl_FragColor=vec4(c,1.); }` }));
  m.rotation.x = -PI / 2; m.renderOrder = -20; S.scene.add(m); return { mesh: m, U };
}

/* ------------------------------------------------------------------- his sheet
   the drawing itself; the big racket on it is a layer of its own, so it can really leave the paper */
export function buildSheet(S, L, hero, tubes) {
  const pic = (url) => { const t = S.picture(url); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }, U = { tSheet: { value: pic('sheet.webp') }, tMarks: { value: pic('marks.webp') }, uInk: { value: 1 }, uTube: tubes, uTubes: { value: 0 }, uLit: { value: 1 }, uWarm2: { value: 0 } };
  const g = new THREE.PlaneGeometry(SHEET.w, SHEET.h, 48, 34), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / SHEET.w * 2, y = p.getY(i) / SHEET.h * 2; p.setZ(i, 0.05 * Math.max(0, x * y) ** 3 * (x > 0 ? 1 : 0.6) + 0.10 * Math.max(0, -x * y) ** 6 + 0.006 * Math.sin(x * 5 + y * 3)); }      // it has been rolled up once: two corners do not lie quite flat
  g.computeVertexNormals(); const [mx0, mx1, my0, my1] = SHEET.marks;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...L.U, ...hero.U, ...U }, side: THREE.DoubleSide, vertexShader: 'varying vec3 vW,vN; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: NOISE + LAMPS + VEIL + hero.code + /* glsl */`uniform sampler2D tSheet,tMarks; uniform float uInk,uTubes,uLit; uniform vec4 uTube[3]; varying vec3 vW,vN; varying vec2 vUv;
      void main(){ vec3 P=vW, N=normalize(vN); vec3 paper=texture2D(tSheet,vUv).rgb; vec2 q=vec2((vUv.x-.5-${SHEET.butt[0].toFixed(5)})*${SHEET.w.toFixed(4)},(.5-vUv.y-${SHEET.butt[1].toFixed(5)})*${SHEET.h.toFixed(4)});
        float s=q.x*${Math.sin(SHEET.turn).toFixed(5)}-q.y*${Math.cos(SHEET.turn).toFixed(5)}, x=q.x*${Math.cos(SHEET.turn).toFixed(5)}+q.y*${Math.sin(SHEET.turn).toFixed(5)}; vec2 u=vec2((x-(${mx0.toFixed(2)}))/${(mx1 - mx0).toFixed(3)},(s-(${my0.toFixed(2)}))/${(my1 - my0).toFixed(3)});
        if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) paper*=mix(vec3(1.),texture2D(tMarks,u).rgb,uInk);
        float tooth=vn(vUv*vec2(1900.,1330.))*.6+vn(vUv*vec2(820.,574.))*.4; vec3 dye=paper*vec3(.86,.835,.78)*(.955+.09*tooth); vec3 d=uKey-P; float r2=dot(d,d), nl=max(0.,dot(N,d)/sqrt(r2)); vec3 v=through(P,uKey,.42);
        /* what else hovers over the paper: the three cut tubes. xyz = one end, w = half its thickness; they lie along z */
        float k=1.; if(uTubes>.001) for(int i=0;i<3;i++){ vec3 o=uTube[i].xyz; float R=uTube[i].w; vec3 l=normalize(d); float t=(o.y-P.y)/l.y; vec3 h=P+l*t; float soft=.05+t*.055; float a=smoothstep(R+soft,R-soft,abs(h.x-o.x))*smoothstep(soft,-soft,h.z-o.z)*smoothstep(-2.9-soft,-2.9+soft,h.z-o.z); k*=1.-.86*a*uTubes; }
        vec3 c=dye*(uKeyC*uLit*nl*v*k/r2+mix(uGnd,uSky,.8)*.8*uLit); float edge=min(min(vUv.x,1.-vUv.x)*${SHEET.w.toFixed(3)},min(vUv.y,1.-vUv.y)*${SHEET.h.toFixed(3)}); c*=.93+.07*smoothstep(0.,.05,edge);
        gl_FragColor=vec4(c,1.); }` }));
  m.rotation.x = -PI / 2; m.position.set(SHEET.x, SHEET.y, SHEET.z); m.renderOrder = -15; S.scene.add(m);
  /* the place of the drawn racket in the room: middle of the butt on the paper, y along the drawing, z straight up */
  const rest = new THREE.Matrix4(), s = Math.sin(SHEET.turn), c = Math.cos(SHEET.turn); rest.makeBasis(new THREE.Vector3(c, 0, s), new THREE.Vector3(s, 0, -c), new THREE.Vector3(0, 1, 0)); rest.setPosition(SHEET.x + SHEET.butt[0] * SHEET.w, SHEET.y + 0.002, SHEET.z + SHEET.butt[1] * SHEET.h);
  return { mesh: m, U, rest };
}

/* -------------------------------------------------------------------- the wall
   pale, slightly rough plaster; one lamp above */
export function buildWall(S, L, shade, z) {
  const rough = S.bake(1024, 1024, `float a=0.,k=.5; vec2 p=vUv*88.; for(int i=0;i<3;i++){ vec2 g=floor(p),f=fract(p); f=f*f*(3.-2.*f); float n=88.*pow(2.,float(i)); a+=k*mix(mix(h21(mod(g,n)),h21(mod(g+vec2(1,0),n)),f.x),mix(h21(mod(g+vec2(0,1),n)),h21(mod(g+vec2(1,1),n)),f.x),f.y); p*=2.; k*=.58; } c=vec3(smoothstep(.20,.92,a),fbm(vUv*7.),0.);`, { colorSpace: THREE.NoColorSpace, wrap: THREE.RepeatWrapping });
  const U = { tRough: { value: rough }, uLamp: { value: 0.018 }, uLit: { value: 0 }, uFlash: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uFlashC: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uPool: { value: new THREE.Vector4(1.0, 5.3, 0.158, 0.150) }, uShade: { value: new THREE.Vector2(98, 99) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.ShaderMaterial({ uniforms: { ...L.U, ...shade.U, ...U }, vertexShader: FLAT, fragmentShader: '#define BOLD 1.7\n' + NOISE + LAMPS + VEIL + shade.code + /* glsl */`
    uniform sampler2D tRough; uniform float uLamp,uLit; uniform vec2 uShade; uniform vec4 uPool,uFlash[3]; uniform vec3 uFlashC[3]; varying vec3 vW;
    void main(){ vec3 P=vW; vec2 u=P.xy*.205; float h=texture2D(tRough,u).r, e=.0011; vec2 g=vec2(texture2D(tRough,u+vec2(e,0.)).r-h,texture2D(tRough,u+vec2(0.,e)).r-h); vec3 n=normalize(vec3(-g*.40,1.));
      vec3 dye=vec3(.40,.374,.322)*(.90+.20*texture2D(tRough,P.xy*.021+.4).g), d=uKey-P; float r2=dot(d,d); vec3 v=through(P,uKey,uLamp);
      vec3 c=dye*uLit*(uKeyC*max(0.,dot(n,d))/(sqrt(r2)*r2)*(.34+.66*v)+uSky*(.75+.25*n.y));
      for(int i=0;i<3;i++){ vec3 f=uFlash[i].xyz-P; float q=dot(f,f); c+=dye*uFlashC[i]*uFlash[i].w*max(0.,dot(n,f))/(sqrt(q)*q); }          // the swings throw their own light on it
      vec2 q=(P.xy-uPool.xy)*uPool.zw; float pool=1./(1.+pow(dot(q,q),2.2)); gl_FragColor=vec4(c*(.05+.95*pool)*(1.-.985*smoothstep(uShade.x,uShade.y,P.y)),1.); }` }));
  m.position.set(0, 20, z); m.renderOrder = -12; S.scene.add(m); return { mesh: m, U };
}


/* oak, board by board: 4 boards of 13.6 cm side by side, 96 cm long, each cut from the log in its own way.
   relief(u): x = height, y = how dark the wood is there, z = tone of the board */
const BOARDS = /* glsl */`
  float bi=floor(u.x*4.), bx=fract(u.x*4.)*1.36, by=fract(u.y+h21(vec2(bi,5.3)))*9.6, tone=h21(vec2(bi,9.1)), cut=h21(vec2(bi,2.7)); vec2 sd=vec2(bi*13.7,bi*41.3);
  float mid=1.36*(.5+(h21(vec2(bi,7.7))-.5)*.8), wob=fbm(vec2(by*.42,bx*.9)+sd), g=cut<.62?by*.62+pow(abs(bx-mid),1.55)*(5.2+5.*tone)*(.75+.5*wob)+wob*1.9:bx*8.6+wob*3.4+by*.16;
  float ph=g*(3.1+1.3*tone), ring=fract(ph), late=smoothstep(.42,.93,ring)*(1.-smoothstep(.945,1.,ring)), early=1.-smoothstep(.0,.45,ring); float fib=vn(vec2(bx*58.,by*1.15)+sd)*.46+vn(vec2(bx*120.,by*2.6)+sd)*.34+vn(vec2(bx*210.,by*6.)+sd)*.20, cloud=fbm(vec2(bx*1.6,by*.5)+sd);
  float pore=0.; for(int l=0;l<3;l++){ float fl=float(l), cw=.0074+.0035*fl, cl=.055+.055*fl; vec2 q=vec2(bx/cw,by/cl); q.y+=h21(vec2(floor(q.x),fl+bi))*7.; vec2 id=floor(q), f=fract(q)-.5; float hh=h21(id+fl*17.+bi*3.); pore=max(pore,step(hh,.12+.27*early)*smoothstep(.40,.12,abs(f.x+(h21(id+3.)-.5)*.5))*smoothstep(.48,.30,abs(f.y))); }
  float joint=min(min(bx,1.36-bx),min(by,9.6-by)), groove=smoothstep(.034,.004,joint), dark_=clamp(late*.24+pore*.30+(.5-fib)*.72,0.,1.), height=-.55*pore-.20*late+.16*fib-3.2*groove;
`;

/* ------------------------------------------------------------------- the floor
   dark oak boards, a soft window somewhere behind us */
export function buildFloor(S, L, shade) {
  const size = S.phone ? 1024 : 2048, oak = S.bake(size, size, `vec2 u=vUv; ${BOARDS} vec3 a=mix(vec3(.150,.112,.081),vec3(.118,.093,.074),h21(vec2(bi,31.))), b=vec3(.030,.0195,.0135); c=mix(a*(.70+.40*cloud),b,dark_)*(.66+.60*tone); c*=1.-.90*smoothstep(.026,.004,joint);`, { wrap: THREE.RepeatWrapping });
  const relief = S.bake(size, size, `float H[3]; float gl=0.; for(int q=0;q<3;q++){ vec2 u=vUv+(q==1?vec2(1./2048.,0.):q==2?vec2(0.,1./1160.):vec2(0.)); ${BOARDS} H[q]=height; if(q==0) gl=dark_; } c=vec3(clamp(.5+(H[0]-H[1])*.42,0.,1.),clamp(.5+(H[0]-H[2])*.42,0.,1.),gl);`, { wrap: THREE.RepeatWrapping, colorSpace: THREE.NoColorSpace });
  const U = { tOak: { value: oak }, tRelief: { value: relief }, uLit: { value: 0 }, uLamp: { value: 0.5 }, uBird: { value: new THREE.Vector4(0, 0, 0, 0) }, uBirdTo: { value: new THREE.Vector3(1, 0, 0) }, uPool: { value: new THREE.Vector4(0, 0, 10, 0) }, uSpark: { value: new THREE.Vector4(0, 0, 0, 0) }, uFlag: { value: new THREE.Vector3(-6.9, -4.6, 0) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShaderMaterial({ uniforms: { ...L.U, ...shade.U, ...U }, vertexShader: FLAT, fragmentShader: '#define BOLD 1.9\n' + NOISE + LAMPS + VEIL + shade.code + /* glsl */`
    uniform sampler2D tOak,tRelief; uniform float uLit,uLamp; uniform vec4 uBird,uPool,uSpark; uniform vec3 uBirdTo,uFlag; varying vec3 vW;
    void main(){ vec3 P=vW, V=normalize(cameraPosition-P); vec2 u=vec2(P.x/5.44+.13,-P.z/9.6+.21), ux=dFdx(u), uy=dFdy(u); u.y+=floor(u.x)*.377; vec3 dye=textureGrad(tOak,u,ux,uy).rgb, k=textureGrad(tRelief,u,ux,uy).rgb;      // every four boards are pushed along, so that no grain stands in a row with itself
      vec2 slope=(k.xy-.5)*2.; vec3 d=uKey-P, nb=normalize(vec3(slope.x*.55,1.,-slope.y*.55)); float r2=dot(d,d); vec3 v=through(P,uKey,uLamp);
      /* the shuttlecock that lies there */
      if(uBird.w>.001&&dot(uBird.xyz-P,d)>0.){ vec3 l=normalize(d), a=uBird.xyz-P; float t=dot(a,l); vec3 q=a-l*t; float s=clamp(dot(-q,uBirdTo)/.62,-.5,.5); q+=uBirdTo*s*.62; float w=mix(.115,.30,s+.5); v*=1.-uBird.w*(1.-smoothstep(w-.07-t*.05,w+.03+t*.10,length(q)))*mix(.96,.80,s+.5); }
      float far_=length(fwidth(P.xz)), close_=1.-smoothstep(.004,.016,far_); if(close_>0.) { float f1=vn(P.xz*vec2(150.,3.6)), f2=vn(P.xz*vec2(390.,9.)), f3=vn(P.xz*vec2(820.,30.)); dye*=1.+close_*((f1-.5)*.30+(f2-.5)*.26+(f3-.5)*.14); dye*=1.-close_*.55*smoothstep(.70,.92,vn(P.xz*vec2(330.,19.)+7.))*smoothstep(.35,.6,vn(P.xz*vec2(9.,1.1))); }
      vec3 c=dye*uLit*(uKeyC*max(0.,dot(nb,d))/(sqrt(r2)*r2)*(.02+.98*v)+uSky*.9);
      vec3 n=normalize(vec3(slope.x*.10,1.,-slope.y*.10)), r=reflect(-V,n); float nv=clamp(V.y,0.,1.), fres=.035+.965*pow(1.-nv,5.); c+=mirror(P,r,.45)*(fres+.022)*1.5*uLit*(1.05-.85*k.z)*mix(vec3(1.),v,.55)*mix(1.,.28,uPool.w); if(uBird.w>.001){ vec3 a=P-uBird.xyz; float s=clamp(dot(a,uBirdTo)/.62,-.5,.5), w=mix(.10,.27,s+.5); c*=1.-uBird.w*.72*exp(-max(uBird.y-.3,0.)*5.)*(1.-smoothstep(w*.35,w+.20,length((a-uBirdTo*s*.62).xz))); }      // under cork and feathers hardly any light gets in
      vec2 out_=P.xz-vec2(1.,8.); c*=exp(-max(0.,dot(out_,out_)-190.)*.0016); c*=1.-uFlag.z*(1.-smoothstep(uFlag.x,uFlag.y,P.x)); out_=P.xz-uPool.xy; c*=mix(1.,.10+1.25*exp(-dot(out_,out_)/uPool.z),uPool.w); { vec3 q=uSpark.xyz-P; float r=dot(q,q)+.25; c+=dye*vec3(1.,.30,.055)*uSpark.w*max(0.,dot(nb,q))/(sqrt(r)*r); }                       // satin varnish: the light in the pores is broken
      gl_FragColor=vec4(c,1.); }` }));
  m.rotation.x = -PI / 2; m.position.y = 0; m.renderOrder = -20; S.scene.add(m); return { mesh: m, U };
}
