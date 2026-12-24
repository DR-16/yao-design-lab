/* The lantern: three rings of cut metal with a fire of four colours inside.
   The words are holes; whatever light they let through lands on the floor and turns with the rings.
   Units: the rings have radius 1.75. The fire sits at the origin; the floor is at y = FLOOR. */

import { THREE, PI, clamp, mix, ease, FG, MIRROR, NOISE } from '../lab/kit.js';

export const RING = { r: 1.75, h: 0.80, gap: 0.075 }, FLOOR = -2.9;
export const FLAME = [[0.86, 0.13, 0.95], [1.0, 0.47, 0.045], [0.10, 0.30, 1.0], [1.0, 0.115, 0.06]];      // violet, yellow, blue, red (linear)

/* smooth 3D noise that tiles, four independent channels */
function noise3D(n = 32) {
  const g = new Float32Array(n * n * n * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cell = (m) => { const a = new Float32Array(m * m * m); for (let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
  const oct = [4, 8, 16].map((m) => [m, [cell(m), cell(m), cell(m), cell(m)]]), f = (t) => t * t * (3 - 2 * t);
  let k = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) {
    let v = 0, a = 0.57;
    for (const [m, ch] of oct) {
      const A = ch[c], px = x / n * m, py = y / n * m, pz = z / n * m, X = px | 0, Y = py | 0, Z = pz | 0, u = f(px - X), w = f(py - Y), q = f(pz - Z);
      const at = (i, j, l) => A[((l % m) * m + (j % m)) * m + (i % m)];
      v += a * mix(mix(mix(at(X, Y, Z), at(X + 1, Y, Z), u), mix(at(X, Y + 1, Z), at(X + 1, Y + 1, Z), u), w), mix(mix(at(X, Y, Z + 1), at(X + 1, Y, Z + 1), u), mix(at(X, Y + 1, Z + 1), at(X + 1, Y + 1, Z + 1), u), w), q); a *= 0.5;
    }
    g[k++] = v;
  }
  const b = new Uint8Array(g.length); for (let i = 0; i < b.length; i++) b[i] = clamp(g[i]) * 255;
  const t = new THREE.Data3DTexture(b, n, n, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

/* the four colours, one for each quarter of the circle */
const COLOR = /* glsl */`
    uniform vec3 uCols[4]; uniform float uTurn,uSplit;
    vec3 hue(float a){ a=(a+uTurn)/1.5707963; vec3 c=vec3(0.); float w=0.; for(int i=0;i<4;i++){ float d=abs(mod(a-float(i)+2.,4.)-2.); float k=pow(max(0.,1.-d*.80),1.4); c+=uCols[i]*k; w+=k; } return c/max(w,1e-3); }`;

/* a bed of embers, a disc of radius r */
export function embers(S, r, u = { uCols: { value: FLAME.map((c) => new THREE.Vector3(...c)) }, uTurn: { value: 0 }, uSplit: { value: 0.6 }, uFlick: { value: 1 } }) {
  const disc = new THREE.CircleGeometry(r, 72); disc.rotateX(-PI / 2);
  const m = new THREE.Mesh(disc, S.glsl('varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', NOISE + COLOR +
    `uniform float uFlick,uTime; varying vec3 vP;
     void main(){ float r=length(vP.xz); vec2 p=vP.xz*4.2+.35*vec2(fbm(vP.xz*2.),fbm(vP.zx*2.+5.)); vec2 g=floor(p),f=fract(p); float d1=9.,d2=9.; vec2 id=vec2(0.);
       for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y), q=o+vec2(h21(g+o),h21(g+o+7.3))-f; float d=dot(q,q); if(d<d1){ d2=d1; d1=d; id=g+o; } else if(d<d2) d2=d; }
       float live=smoothstep(.25,.75,fbm(vP.xz*1.7+uTime*.03)), crack=(1.-smoothstep(.0,.04+.34*live*live,sqrt(d2)-sqrt(d1)))*(.05+1.05*live*live), breathe=.65+.35*sin(uTime*(.6+h21(id)*.9)+h21(id+3.)*6.3), hot=pow(h21(id+1.7),2.2)*(.35+1.5*live);
       vec3 base=mix(vec3(1.,.27,.035),hue(atan(vP.x,vP.z)),.22), col=mix(vec3(.030,.010,.006),vec3(.34,.105,.024),(1.-uSplit)*(.55+.45*live))*(.6+.8*fbm(p*3.));
       col+=base*crack*(1.1+1.4*breathe)+base*hot*breathe*.75; gl_FragColor=vec4(col*uFlick*(1.2-.62*r/${r.toFixed(3)}),1.); }`, u));
  m.layers.enable(FG); return m;
}

export function buildLantern(S, { words = ['WHO I AM', 'WHY THIS LAB EXISTS', 'FIRE AHEAD'] } = {}) {
  const { scene, add, phys, glsl, cv, tex, onLayers, phone } = S;
  const group = new THREE.Group(); scene.add(group);

  /* what the whole lantern shares */
  const L = {
    split: { value: 0 },                               // 0 one fire … 1 four fires
    fuel: { value: 1 },                                // how high it burns
    flick: { value: 1 },                               // brightness, trembling
    lean: { value: new THREE.Vector2() },              // the wind of the pointer
    turn: { value: 0 },                                // slow turn of the four colours
    rot: { value: new THREE.Vector3() },               // how far each ring has turned
    lift: { value: new THREE.Vector3() },              // how far each ring has moved up or down
    noise: { value: noise3D(phone ? 24 : 32) },
    masks: { value: [] },
    cols: { value: FLAME.map((c) => new THREE.Vector3(...c)) },
  };

  /* ------------------------------------------------------------ the words */
  const TW = phone ? 2048 : 4096, TH = TW / 16;         // 2πr : h ≈ 13.7 : 1
  const cvs = words.map(() => cv(TW, TH)), masks = cvs.map(([c]) => { const t = tex(c, false); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; });
  L.masks.value = masks;
  function drawWords() {
    cvs.forEach(([, g], i) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, TW, TH); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left';
      g.font = `800 ${TH * 0.70}px "Big Shoulders Stencil Display","Big Shoulders Stencil","Big Shoulders Display","Oswald",Impact,sans-serif`;
      if ('letterSpacing' in g) g.letterSpacing = `${TH * 0.035}px`;
      const w = g.measureText(words[i]).width, sep = TH * 1.5, n = Math.max(1, Math.round(TW / (w + sep))), unit = TW / n;
      for (let k = 0; k < n; k++) {
        const x = k * unit + (unit - w) / 2; g.fillText(words[i], x, TH * 0.535);
        const cx = k * unit, r = TH * 0.085; for (const q of [cx, cx + TW]) { g.beginPath(); g.moveTo(q, TH * 0.5 - r * 1.7); g.quadraticCurveTo(q + r * 1.5, TH * 0.5 + r * 0.4, q, TH * 0.5 + r * 1.3); g.quadraticCurveTo(q - r * 1.5, TH * 0.5 + r * 0.4, q, TH * 0.5 - r * 1.7); g.fill(); }   // a small flame between the words
      }
      masks[i].needsUpdate = true;
    });
  }
  drawWords();

  /* ------------------------------------------------------------- the rings */
  const shared = { uCols: L.cols, uTurn: L.turn, uSplit: L.split, uFlick: L.flick };
  const rings = words.map((_, i) => {
    const g = new THREE.Group(), y = (1 - i) * (RING.h + RING.gap); group.add(g); g.userData.y = y;
    const seg = phone ? 96 : 180, geo = new THREE.CylinderGeometry(RING.r, RING.r, RING.h, seg, 1, true), geoIn = new THREE.CylinderGeometry(RING.r - 0.05, RING.r - 0.05, RING.h + RING.gap * 1.02, seg, 1, true);
    // outside: dark brushed metal; close to a letter it catches the light coming out of it
    const out = phys({ color: 0xa89c93, metalness: 0.88, roughness: 0.36, alphaMap: masks[i], alphaTest: 0.5, side: THREE.FrontSide }, 1.15);
    out.alphaToCoverage = true;
    out.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, shared);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRing;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRing=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRing; uniform float uFlick;' + NOISE + COLOR)
        .replace('#include <alphamap_fragment>', 'float hole=texture2D(alphaMap,vAlphaMapUv).g;')
        .replace('#include <alphatest_fragment>', 'float metal=clamp((.5-hole)/max(fwidth(hole),1e-4)+.5,0.,1.); if(metal<=0.) discard;')      // how much of this pixel is metal: the edges of the letters are cut finer than a pixel
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float a=atan(vRing.x,vRing.z); roughnessFactor*=.74+.52*vn(vec2(a*2.,vRing.y*60.)); }')
        .replace('#include <opaque_fragment>', `
          float halo=textureLod(alphaMap,vAlphaMapUv,3.2).g*.55+textureLod(alphaMap,vAlphaMapUv,5.2).g*.75;
          outgoingLight+=hue(atan(vRing.x,vRing.z)+uTurn*0.)*halo*halo*uFlick*.55;
          #include <opaque_fragment>
          gl_FragColor.a=metal;`);
    };
    add(geo, out, g, false, false);
    // inside: lit by the fire itself
    add(geoIn, glsl('varying vec2 vUv; varying vec3 vP,vW; void main(){ vUv=uv; vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      NOISE + COLOR + `uniform sampler2D tMask; uniform float uFlick,uTime; varying vec2 vUv; varying vec3 vP,vW;
       void main(){ float an=atan(vW.x,vW.z), am=abs(an), h=vW.y+.15, near=exp(-h*h/1.7);
         float grain=.80+.40*vn(vec2(vP.y*46.,am*2.)), wave=.80+.34*vn(vec2(am*2.6+uTime*.35,h*1.4-uTime*.9));     // brushed metal, firelight moving over it
         vec3 c=mix(vec3(1.,.36,.075),hue(an),.26+.30*uSplit)*(.035+.50*near)*grain*wave*uFlick;
         c+=vec3(1.,.50,.16)*pow(near,3.)*.10*uFlick; float back=.5+.5*cos(an-atan(-cameraPosition.x,-cameraPosition.z)); c*=mix(1.,.10+1.25*pow(back,14.),smoothstep(.80,1.12,vW.y)*(1.-uSplit)); gl_FragColor=vec4(c,1.); }`,
      { ...shared, tMask: { value: masks[i] } }, { side: THREE.BackSide }), g, false, false);
    // the rims, so the metal has a thickness
    const rim = glsl('varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      COLOR + 'uniform float uFlick; varying vec3 vW; void main(){ gl_FragColor=vec4(mix(vec3(1.,.55,.22),hue(atan(vW.x,vW.z)),.4)*uFlick*.62+vec3(.03,.028,.035),1.); }', shared);
    for (const s of [1, -1]) { const r = add(new THREE.RingGeometry(RING.r - 0.05, RING.r, seg, 1), rim, g, false, false); r.rotation.x = -s * PI / 2; r.position.y = s * RING.h / 2; }
    return g;
  });

  // the bed of embers that closes the bottom
  const bed = embers(S, RING.r - 0.06, shared); bed.position.y = -(RING.h * 1.5 + RING.gap) + 0.02; group.add(bed);

  /* -------------------------------------------------------------- the fire */
  const FR = 1.62, F0 = -1.24, F1 = 3.9, STEPS = phone ? 24 : 44;
  const body = new THREE.CylinderGeometry(FR, FR, F1 - F0, 40, 1, false); body.translate(0, (F0 + F1) / 2, 0);
  const fire = new THREE.Mesh(body, glsl(
    'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    `precision highp sampler3D; uniform sampler3D tN; uniform vec3 uCols[4]; uniform float uTime,uSplit,uFuel,uFlick,uTurn; uniform vec2 uLean; varying vec3 vW;
     float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
     void main(){
       vec3 ro=cameraPosition, rd=normalize(vW-ro);
       // where the ray enters and leaves the cylinder
       float a=dot(rd.xz,rd.xz), b=dot(ro.xz,rd.xz), c=dot(ro.xz,ro.xz)-${(FR * FR).toFixed(4)}, D=b*b-a*c; if(D<0.) discard; D=sqrt(D);
       float t0=(-b-D)/a, t1=(-b+D)/a, y0=((${F0.toFixed(3)})-ro.y)/rd.y, y1=(${F1.toFixed(3)}-ro.y)/rd.y;
       t0=max(t0,min(y0,y1)); t1=min(t1,max(y0,y1)); t0=max(t0,0.); if(t1<=t0) discard;
       float dt=(t1-t0)/${STEPS}., t=t0+dt*h21(gl_FragCoord.xy+fract(uTime)*61.); vec3 sum=vec3(0.);
       for(int i=0;i<${STEPS};i++){
         vec3 p=ro+rd*t; t+=dt; float H=${(F1 - F0).toFixed(3)}*mix(.60,.86,1.-uSplit)*uFuel, h=(p.y-(${F0.toFixed(3)}))/H; if(h>1.12) continue;
         vec3 q=vec3(p.xz*.30,p.y*.17-uTime*.46).xzy; vec4 n=texture(tN,q); vec4 m=texture(tN,q*vec3(2.7,2.3,2.7)+vec3(0.,-uTime*.33,0.));
         vec2 w=(n.xy-.5)*(.20+1.90*h)+(m.xy-.5)*(.10+.62*h); p.xz+=w-uLean*h*h*.9;
         float r1=mix(.74,.40,uSplit);
         for(int k=0;k<4;k++){
           float an=float(k)*1.5707963-uTurn; vec2 o=vec2(sin(an),cos(an))*(.27+.62*uSplit); float grow=mix(.80+.20*sin(uTime*1.7+float(k)*2.1),1.,.35);
           float hh=h/grow, R=r1*pow(max(0.,1.-hh),.62)*smoothstep(-.02,.16,hh)*(1.+.25*uSplit); if(R<.004) continue;
           float d=1.-length(p.xz-o)/R; d+=(m.z-.5)*(.35+1.15*hh)+(n.w-.5)*.45; float f=smoothstep(.0,.34,d)*(.55+.9*m.w); if(f<=0.) continue;
           float core=smoothstep(.45,1.15,d)*(1.-hh*.75);
           float skin=max(smoothstep(.62,.06,d),smoothstep(.50,.92,hh)); vec3 own=mix(vec3(1.,.37,.040),uCols[k],mix(skin*skin*.85,1.,uSplit)), col=own*(1.15+.35*hh)+vec3(1.,.36,.06)*core*.9+vec3(1.,.66,.28)*core*core*.6;      // together they burn gold, with their own colours at the tips
           sum+=col*f*(1.-hh*.45)*mix(.62,1.05,uSplit);                        // where four flames overlap they would burn out to white
         }
       }
       sum*=dt*1.35*uFlick; sum/=1.+max(sum.r,max(sum.g,sum.b))*mix(.52,.16,uSplit); gl_FragColor=vec4(sum,1.);      // bright, but never so bright that the colour is gone
     }`,
    { tN: L.noise, uCols: L.cols, uSplit: L.split, uFuel: L.fuel, uFlick: L.flick, uTurn: L.turn, uLean: L.lean },
    { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide }));
  fire.renderOrder = 5; group.add(fire);

  /* sparks */
  const NS = phone ? 60 : 140, sp = new Float32Array(NS * 4); for (let i = 0; i < NS * 4; i++) sp[i] = S.rnd();
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NS * 3), 3)); sg.setAttribute('aS', new THREE.BufferAttribute(sp, 4));
  const sparks = new THREE.Points(sg, glsl(
    `attribute vec4 aS; uniform float uTime,uFuel; uniform vec2 uLean; varying float vA; varying float vK;
     void main(){ float t=fract(aS.x+uTime*(.07+.10*aS.y)); float a=aS.z*6.283+uTime*.5+t*5.*(aS.w-.5), r=.25+.75*aS.y*(.4+t*1.4);
       vec3 p=vec3(sin(a)*r,-.2+t*5.2,cos(a)*r); p.x+=sin(uTime*1.3+aS.w*40.)*.18*t; p.xz+=uLean*t*2.; vA=smoothstep(0.,.08,t)*pow(1.-t,1.6)*uFuel; vK=aS.z*4.;
       vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(26.*(.35+aS.w)/-v.z,1.,7.)*${phone ? '1.4' : '1.3'}; }`,
    `uniform vec3 uCols[4]; varying float vA,vK; void main(){ float d=length(gl_PointCoord-.5); vec3 c=mix(uCols[int(vK)],vec3(1.,.7,.35),.55); gl_FragColor=vec4(c*smoothstep(.5,.05,d)*vA*3.2,1.); }`,
    { uCols: L.cols, uFuel: L.fuel, uLean: L.lean }, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sparks.frustumCulled = false; sparks.renderOrder = 6; group.add(sparks);

  /* ---------------------- the light it throws, for any surface around it:
     follow the ray from the fire to the point, look up which ring it passes and whether there is a hole */
  const THROW = COLOR + /* glsl */`
    uniform sampler2D tM0,tM1,tM2; uniform vec3 uRot,uLift; uniform float uFlick;
    vec3 thrown(vec3 P, vec3 N){
      float rho=length(P.xz); vec3 d=vec3(0.,.05,0.)-P; float D2=dot(d,d), nl=max(0.,dot(N,d)/sqrt(D2)); if(nl<=0.) return vec3(0.);
      float th=atan(P.x,P.z), yc=.05+(P.y-.05)*(${RING.r.toFixed(3)}/max(rho,.01)), lit=1., lod=clamp(log2(rho)*.9-.2,0.,5.);
      lit*=smoothstep(-1.310,-1.295,yc);                                        // the bottom is closed but for a slit
      if(rho>${RING.r.toFixed(3)}) for(int i=0;i<3;i++){
        float y=(1.-float(i))*${(RING.h + RING.gap).toFixed(4)}+uLift[i], v=(yc-y)/${RING.h.toFixed(3)}+.5, e=.012+.010*rho*.12;
        float inside=smoothstep(-e,e,v)*smoothstep(1.+e,1.-e,v); if(inside<=0.) continue;
        vec2 uv=vec2(fract((th-uRot[i])/6.2831853+.5+.25),1.-clamp(v,0.,1.));   // words are turned over, so they read from outside
        float hole=i==0?textureLod(tM0,uv,lod).g:i==1?textureLod(tM1,uv,lod).g:textureLod(tM2,uv,lod).g; lit*=mix(1.,hole,inside);
      }
      vec3 c=mix(vec3(1.,.50,.18),hue(th),.18+.50*smoothstep(1.5,7.,rho)); return c*lit*nl/D2*uFlick;
    }`;
  const throwU = { ...shared, tM0: { value: masks[0] }, tM1: { value: masks[1] }, tM2: { value: masks[2] }, uRot: L.rot, uLift: L.lift };

  onLayers(group, FG, MIRROR);
  let clock = 0;
  return {
    group, rings, fire, sparks, L, THROW, throwU, drawWords,
    /* dt seconds; turn[] = extra turn of each ring; wind = pointer */
    tick(dt, { spin = 1 } = {}) {
      clock += dt; const f = 1 + 0.09 * Math.sin(clock * 9.1) * Math.sin(clock * 5.3 + 1.7) + 0.07 * Math.sin(clock * 3.1) + 0.05 * Math.sin(clock * 17.3);
      L.flick.value = f * mix(0.35, 1, L.fuel.value); L.turn.value += dt * 0.10;
      [0.10, -0.066, 0.05].forEach((v, i) => { rings[i].rotation.y += dt * v * spin; });
      rings.forEach((g, i) => { g.position.y = g.userData.y + L.lift.value.getComponent(i); L.rot.value.setComponent(i, g.rotation.y); });
      return f;
    },
  };
}
