/* The AI Revolution · the room around the desk: the wood you look down on, and a window with rain running down it.
   The game opens with "It's raining outside — classic BC weather." That is the weather here too. */

import { THREE, NOISE, PI, BG } from '../lab/kit.js';

const GRAIN = /* glsl */`
  vec2 p=vUv*4.8; float b=vUv.y*4., row=floor(b), f=fract(b), id=h21(vec2(row,3.)), id2=h21(vec2(row,9.));
  vec2 q=vec2(p.x+id*31.,(f-.5)*1.2+id2*17.);                                          // x runs along the board
  float flow=fbm(vec2(q.x*.21,q.y*.95))*1.0+fbm(vec2(q.x*.62+4.,q.y*2.6))*.16;           // how the tree grew
  float ph=q.y*3.4+flow*7.2, rings=.5+.5*sin(ph*6.2832), thin=pow(.5+.5*sin(ph*18.85+fbm(vec2(q.x*.8,q.y*9.))*5.),2.2);
  float fibre=fbm(vec2(q.x*4.,q.y*210.)), silk=vn(vec2(q.x*1.7,q.y*46.));
  float pore=smoothstep(.60,.90,vn(vec2(q.x*7.5,q.y*330.)))*smoothstep(.30,.75,vn(vec2(q.x*1.1,q.y*17.)))*(.45+.55*rings);`;

export function makeDesk(S) {
  const { bake, phys, add, scene } = S;
  const wood = bake(1536, 3072, GRAIN + `
    vec3 pale=vec3(.168,.087,.046), deep=vec3(.078,.036,.019);
    c=mix(pale,deep,clamp(.42*rings+.26*thin+.34*(id-.5)+.20*(silk-.5)+.16,0.,1.));
    c*=.86+.28*fibre; c*=1.-.42*pore; c*=mix(.86,1.12,id2);
    float j=min(f,1.-f)*1.2; c*=mix(.22,1.,smoothstep(.001,.0085,j)); c*=1.+.10*exp(-abs(j-.012)*160.);`);
  const rough = bake(768, 1536, GRAIN + 'float j=min(f,1.-f)*1.2; c=vec3(clamp(.54+.07*rings+.20*pore+.16*(fbm(p*.9+3.)-.5)+.10*(fibre-.5)+.3*(1.-smoothstep(0.,.01,j)),0.,1.));', { colorSpace: THREE.NoColorSpace });
  const g = new THREE.PlaneGeometry(24, 52.6); g.rotateX(-PI / 2); g.translate(0, 0, 23.7);
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4.8 + 0.37, -p.getZ(i) / 4.8 + 0.655);
  const m = phys({ map: wood, roughnessMap: rough, roughness: 1, specularIntensity: 0.20, clearcoat: 0.05, clearcoatRoughness: 0.30, transparent: true }, 0.34);
  const paper = { value: new THREE.Vector2(5, 0) };
  m.onBeforeCompile = (sh) => { sh.uniforms.uBack = S.focus; sh.uniforms.uPaper = paper; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uBack; uniform vec2 uPaper;' + NOISE).replace('#include <map_fragment>', 'if(uBack.z>.99&&vWp.z<uBack.y) discard;\n#include <map_fragment>\n{ vec2 q=abs(vWp.xz-vec2(0.,uPaper.x))-vec2(1.08,uPaper.x); float d=length(max(q,0.)); diffuseColor.rgb*=1.-.46*exp(-d/.028)-.20*exp(-d/.12);\n float px=fwidth(vWp.z), close=1.-smoothstep(.0016,.0060,px); if(close>.01){ vec3 fine=texture2D(map,vMapUv*5.7+.31).rgb, soft_=textureLod(map,vMapUv*5.7+.31,6.).rgb; diffuseColor.rgb*=mix(vec3(1.),clamp(fine/max(soft_,vec3(.004)),.45,1.7),.62*close);      // very close, the same wood again, smaller: grain within the grain\n vec2 g=vWp.xz+vec2(0.,.004*sin(vWp.x*3.1)); float a=vn(vec2(g.x*5.2,g.y*360.)), b=vn(vec2(g.x*17.+7.,g.y*610.+3.)); float pore=smoothstep(.66,.90,a)*smoothstep(.35,.75,vn(vec2(g.x*1.3,g.y*21.))); diffuseColor.rgb*=1.+close*(.10*(b-.5)-.34*pore); } }      // a little darker where the paper lies on it').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=1.-uBack.z*smoothstep(uBack.x,uBack.y,vWp.z);'); };
  const desk = add(g, m, scene, false, true); desk.renderOrder = -20; S.fades(desk);
  const edge = add(new THREE.BoxGeometry(24, 0.5, 0.06), S.std({ color: 0x1c0f08, roughness: 0.6 }, 0.4), scene, false, false); edge.position.set(0, -0.252, -2.62);
  return { desk, edge, wood, material: m, paper };
}

export function makeWindow(S, lampAt) {
  const { bake, glsl, scene, U } = S, group = new THREE.Group(), Z = -3.5; scene.add(group);
  /* a city across the water, out of focus */
  const city = bake(2048, 1024, `
    vec2 p=vUv; float hz=.30;
    c=mix(vec3(.0170,.0250,.0500),vec3(.0045,.0080,.0200),smoothstep(hz,1.,p.y));
    c+=vec3(.060,.040,.036)*exp(-abs(p.y-hz-.03)*13.)+vec3(.020,.022,.040)*exp(-abs(p.y-hz)*4.);
    float ridge=hz+.115+.10*fbm(vec2(p.x*2.6,1.3))+.03*fbm(vec2(p.x*11.,5.)); c=mix(c*.42,c,smoothstep(ridge-.012,ridge+.012,p.y));
    if(p.y<hz) c=vec3(.0050,.0080,.0170)+vec3(.030,.024,.022)*exp(-(hz-p.y)*10.);
    vec2 a=vec2(2.,1.);
    for(int k=0;k<5;k++){ float fk=float(k), s=mix(13.,30.,fk/4.); vec2 g=p*a*s+fk*7.3, i0=floor(g);
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 id=i0+vec2(x,y); float r1=h21(id+fk*3.1), r2=h21(id*1.7+9.2+fk), r3=h21(id*2.3+1.4), r4=h21(id*.7+5.5);
        vec2 at=(id+.15+.7*vec2(r1,r2)-fk*7.3)/s/a; float band=exp(-pow((at.y-hz-.055)/.060,2.));
        if(r3>.20*band) continue; if(band<.05) continue;
        float R=mix(.30,.62,r4)/s*(1.+.4*fk*.2), d=length((p-at)*a), disc=1.-smoothstep(R*.86,R,d); disc*=.72+.28*smoothstep(R*.4,R*.92,d);
        vec3 hue=r2<.56?vec3(1.,.56,.20):r2<.80?vec3(1.,.76,.48):r2<.90?vec3(.50,.70,1.):r2<.965?vec3(1.,.15,.08):vec3(.16,.85,.52);
        c+=hue*disc*mix(.05,.46,r4*r4*r4)*band;
        // the same light, smeared on the water
        vec2 q=vec2(at.x,2.*hz-at.y-.02); float w=exp(-pow((p.x-q.x)*a.x/(R*.9),2.))*exp(-pow((p.y-q.y)/.050,2.)); c+=hue*w*mix(.02,.10,r4)*band*(.55+.45*sin(p.y*700.+r1*20.));
      } }
    if(p.y>ridge-.05){ float t=abs(fract(p.x*1.)-.63); for(int k=0;k<6;k++){ vec2 at=vec2(.60+float(k)*.011,ridge-.055+float(k)*.011); float d=length((p-at)*a); c+=vec3(.8,.85,1.)*(1.-smoothstep(.004,.0062,d))*.30; } }`, { wrap: THREE.MirroredRepeatWrapping });

  const uLamp = { value: new THREE.Vector3(...lampAt) }, uWarmth = { value: 1 };
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(26, 9), glsl(
    'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    NOISE + /* glsl */`
    uniform float uTime,uWarmth; uniform sampler2D tCity; uniform vec3 uLamp; varying vec3 vW;
    /* xy = which way the water bends the light, z = is there a drop */
    vec3 bead(vec2 p,vec2 c,float r,float tall){ vec2 d=(p-c)*vec2(1.,tall); float l=length(d)/r; return l>1.?vec3(0.):vec3(d/r*sqrt(max(0.,l)),1.-smoothstep(.80,1.,l)); }
    vec3 still_(vec2 p,float cell,float t,float seed){ vec2 g=p/cell, id=floor(g); vec3 s=vec3(0.);
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 q=id+vec2(x,y); float a=h21(q+seed), b=h21(q*1.9+seed+4.), e=h21(q*.63+seed+8.);
        float life=fract(t*.021+e), r=cell*mix(.05,.40,a*a*a)*step(.34,b)*smoothstep(0.,.10,life)*(1.-smoothstep(.93,1.,life)); vec3 k=bead(p,(q+.2+.6*vec2(b,e))*cell,max(r,1e-4),.88); if(k.z>s.z) s=k; } return s; }
    vec3 running(vec2 p,float w,float t,float seed,out float wet){ float col=floor(p.x/w), h=h21(vec2(col,seed)); p.y+=h*13.; float len=3.6, row=floor(p.y/len), k=h21(vec2(col,row+seed*2.)), y=p.y-row*len;
      float T=fract(t*mix(.030,.062,k)+k*7.), fall=T+.045*sin(T*34.+k*6.)*(1.-T), at=len*(1.05-1.25*fall), x=(col+.5+.22*sin(row*3.+p.y*1.4+k*6.))*w, r=w*mix(.13,.21,k)*smoothstep(0.,.06,T);
      vec3 d=bead(vec2(p.x,y),vec2(x,at),max(r,1e-4),.72); float up=y-at, tr=step(0.,up)*exp(-up*.75); wet=tr*(1.-smoothstep(r*.55,r*.95,abs(p.x-x)));
      float by=floor(y*9.), rb=h21(vec2(col*3.,by+row*17.)); vec3 b=bead(vec2(p.x,y),vec2(x+(rb-.5)*r*.9,(by+.5)/9.),max(r*.34*rb*tr*1.6,1e-4),1.); if(b.z>d.z) d=b; return d; }
    vec3 sky(vec2 u,float lod){ vec3 k=textureLod(tCity,u,lod).rgb; return k*1.35+k*k*2.6; }
    void main(){
      vec2 p=vW.xy, u=vec2(p.x/17.+.40,.150+p.y*.165); float w1,w2;
      vec3 a=still_(p,.150,uTime,1.), b=still_(p+3.3,.30,uTime*.8,5.), r1=running(p,.52,uTime,2.,w1), r2=running(p+vec2(.31,1.7),.83,uTime*.9,6.,w2);
      float wet=max(w1,w2); if(wet>.12) a.z*=.0; vec3 d=r1.z>r2.z?r1:r2; if(d.z<.01){ d=b.z>a.z?b:a; if(d.z<.3) d*=0.; }
      vec3 fog=sky(u,2.0)*.80; fog=mix(fog,sky(u,.6),wet*.8);
      vec2 n=d.xy; vec3 lens=sky(vec2(u.x-n.x*.11,.40-n.y*.30),3.2)*1.15; lens*=.25+.75*smoothstep(1.02,.55,length(n)); lens+=vec3(.016,.021,.034)*pow(max(0.,-n.y),3.);      // a drop is a small lens: it shows the whole view upside down
      vec3 V=normalize(vW-cameraPosition), R=vec3(V.xy,-V.z), L=normalize(uLamp-vW); float s=max(0.,dot(R,L));
      vec3 c=mix(fog,lens,d.z);
      c+=vec3(1.,.58,.25)*uWarmth*(.55*pow(s,2600.)+.050*pow(s,160.)+.012*pow(s,14.));                                 // the lamp, seen again in the glass
      c+=vec3(1.,.62,.30)*uWarmth*d.z*.30*pow(max(0.,dot(normalize(vec3(n*.9,.6)),normalize(vec3(.6,-.25,.75)))),26.);     // and once more in every drop
      gl_FragColor=vec4(c,1.); }`, { tCity: { value: city }, uLamp, uWarmth }));
  glass.position.set(0, 4.5 + 0.10, Z); group.add(glass);

  /* frame: painted wood, only lit by the lamp from inside */
  const wood = glsl('varying vec3 vW,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    `uniform vec3 uLamp; uniform float uWarmth; varying vec3 vW,vN; void main(){ vec3 d=uLamp-vW; float q=dot(d,d); vec3 N=normalize(vN); float l=max(0.,dot(N,normalize(d)))*5.0/q+.10/q;
      vec3 c=vec3(.42,.38,.33)*(vec3(1.,.58,.27)*l*uWarmth+vec3(.012,.017,.030)*(.4+.6*max(0.,N.y))); gl_FragColor=vec4(c,1.); }`, { uLamp, uWarmth });
  const bar = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood); m.position.set(x, y, z); group.add(m); };
  bar(26, 0.34, 0.30, 0, 0.02, Z + 0.10); bar(26, 0.09, 0.85, 0, -0.16, Z + 0.45);
  for (const x of [-7.4, -1.15, 5.1]) bar(0.30, 9, 0.24, x, 4.6, Z + 0.07);
  group.traverse((o) => { o.layers.set(BG); });
  return { group, uWarmth, uLamp, city };
}

/* steam over the tea: two soft sheets that always face you, lit by the lamp from behind */
export function makeSteam(S, [mx, mz]) {
  const { glsl, scene } = S, group = new THREE.Group(), warm = { value: 1 }; group.position.set(mx, 0.86, mz); scene.add(group);
  const mat = (seed) => glsl(`varying vec2 vUv; void main(){ vUv=uv; vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz, d=cameraPosition-c; d.y=0.; d=normalize(d); vec3 r=normalize(cross(vec3(0.,1.,0.),d)); vec3 w=c+r*position.x+vec3(0.,1.,0.)*position.y; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    NOISE + `uniform float uTime,uSeed,uOn; varying vec2 vUv; void main(){ vec2 p=vUv; float t=uTime*.16+uSeed*9.; float sway=(fbm(vec2(p.y*1.5-t*1.5,uSeed*7.+t*.2))-.5)*.62*p.y; float x=(p.x-.5-sway)/(.13+.26*p.y);
      vec2 q=vec2(x*.85+3.*uSeed+.9*(vn(vec2(p.y*2.2-t*2.,uSeed*5.))-.5),p.y*1.25-t*2.4); float w=fbm(vec2(x*1.1+uSeed*4.,p.y*2.3-t*3.2)), rib=1.-abs(2.*(vn(q*1.4)*.72+vn(q*vec2(3.1,1.7)+5.)*.28)-1.); float a=exp(-x*x*1.5)*smoothstep(.02,.16,p.y)*pow(max(0.,1.-p.y),1.6)*pow(max(0.,rib),2.2)*(.30+.9*w);
      gl_FragColor=vec4((vec3(1.,.70,.42)*uOn+vec3(.10,.15,.26))*a*.34,1.); }`, { uSeed: { value: seed }, uOn: warm }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  for (const [k, w, h] of [[0.31, 0.95, 1.55], [0.77, 0.75, 1.25]]) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, mat(k)); m.frustumCulled = false; m.renderOrder = 5; group.add(m); }
  return { group, warm };
}

/* soft dark patches where something lies very close to the paper: [x, z, half width, half depth, turn, softness, strength, y] */
export function makeContacts(S, max = 24) {
  const { glsl, scene } = S, on = { value: 1 }, geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-PI / 2);
  const m = new THREE.InstancedMesh(geo, glsl('attribute vec4 aBox; varying vec2 vQ; varying vec4 vBox; void main(){ vBox=aBox; vQ=position.xz*(aBox.xy+aBox.z*3.); gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(vQ.x,0.,vQ.y,1.); }',
    'uniform float uOn; varying vec2 vQ; varying vec4 vBox; void main(){ vec2 q=abs(vQ)-vBox.xy; float d=length(max(q,0.))+min(max(q.x,q.y),0.); float a=vBox.w*(d<0.?1.:exp(-d/vBox.z)); a*=smoothstep(3.,2.,d/vBox.z); gl_FragColor=vec4(0.,0.,0.,a*uOn); }', { uOn: on }, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), max);
  const box = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); geo.setAttribute('aBox', box); m.count = 0; m.frustumCulled = false; m.renderOrder = -5; scene.add(m); const o = new THREE.Object3D();
  return { mesh: m, on, set(list) { m.count = list.length; list.forEach(([x, z, w, d, turn = 0, soft = 0.03, k = 0.4, y = 0.0095], i) => { o.position.set(x, y, z); o.rotation.set(0, turn, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); box.setXYZW(i, w, d, soft, k); }); box.needsUpdate = true; m.instanceMatrix.needsUpdate = true; } };
}
