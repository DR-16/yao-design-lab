/* Whiskey on Vinyl · the bar, in real 3D.

   Units: 1 = 10 cm. The origin is the centre of the record; y = 0 is the top of the bar.
   Floor y = -11 (a 110 cm bar). Eye level y = 5.6 (166 cm). Guests stand on the +z side.

   Camera, driven by the page's scroll (t = 0…1):
     walk   straight ahead at eye level, always above the counter, stops short of the turntable
     rise   up and over until it looks straight down (90°) at the whole record
     side   the frame slides (lens shift, the camera stays right above) to make room for the text
   Then the page goes on below (e = 0…1, to the very end): the needle is up, the lights go
   down, and the camera leaves the way it came in. One room, one take.
   The seven chapters are the seven tracks: the needle moves inward as you scroll. */

import { createStage, THREE, SURFACE, NOISE, PI, clamp, mix, ease, glide, V2, FG, BG, MIRROR } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildTurntable } from './turntable.js';

const EYE = 5.6, FLOOR = -11;

/* lamp colour for a colour temperature, as the eye sees it in a dim room (linear rgb) */
function kelvin(k, out) {
  const s = [[1800, 1, 0.335, 0.070], [2200, 1, 0.450, 0.150], [2700, 1, 0.590, 0.290]];
  const [a, b] = k <= 2200 ? [s[0], s[1]] : [s[1], s[2]];
  const u = clamp((k - a[0]) / (b[0] - a[0]));
  return out.setRGB(mix(a[1], b[1], u), mix(a[2], b[2], u), mix(a[3], b[3], u));
}

export function createBar(canvas, { cards = [0.355, 0.948], tracks = 7, phone = false, still = false, assets = '', onLight = null } = {}) {
  const S = createStage(canvas, { phone, still, assets });
  const { scene, camera, U, bake, rnd, add, std, phys, envLevel, glsl, onLayers, boxUV, cv, tex, picture, environment, spot, light, mirrored, view } = S;
  const walnut = bake(2048, 2048, SURFACE.walnut), marble = bake(2048, 2048, SURFACE.blackMarble);

  /* -------------------------------------------- what metal and glass reflect */
  environment((panel) => {
    for (const y of [0.6, 2.2, 3.8]) panel(0xffa24d, 3.4, 16, 0.75, 0, y, -9);      // the lit shelves
    panel(0xffd9ac, 11, 1.5, 1.3, 4.6, 7.2, -3.6); panel(0xffd9ac, 6, 1.5, 1.3, -4.6, 7.2, -3.6);   // the two lamps
    panel(0x8a5cd0, 2.0, 3, 5, -9, 3, 2);                                             // plum light of the room
    panel(0xd9b9a6, 0.55, 12, 3, 0, 4, 9);                                            // the room behind you
    panel(0x8a7a92, 0.42, 9, 9, 0, 11, 0.01);                                         // ceiling
  });

  /* ------------------------------------------------------------------ lights */
  const LAMP = [4.4, 7.55, -3.3];
  const key = spot(0xffffff, 330, LAMP, [0.1, 0.3, 0.2], 0.56, { shadow: true, near: 3, far: 16 });
  const side = spot(0xffffff, 95, [-LAMP[0], LAMP[1], LAMP[2]], [0, 0.3, 0.4], 0.60, { penumbra: 1 });
  const plum = spot(0x8f5fe0, 70, [-7.5, 4.8, 4.4], [0, 0.6, 0], 0.75, { penumbra: 1 });
  const front = new THREE.DirectionalLight(0xd8a890, 0.42); front.position.set(-2, 3, 9); light(front);
  const hemi = light(new THREE.HemisphereLight(0x5b4384, 0x1a0c08, 0.55));

  /* --------------------------------------------------- back bar (layer: BG) */
  const back = new THREE.Group(); scene.add(back);
  {
    const Z = -19, BW = 8.7, PITCH = 9.3, BAYS = phone ? 7 : 11, ROWS = [1.1, 4.6, 8.1, 11.6], RH = 3.5;
    const inst = (geo, mat, list) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
      list.forEach((a, i) => { o.position.set(a[0], a[1], a[2]); o.scale.setScalar(a[3] ?? 1); if (a[4]) o.scale.set(...a[4]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.frustumCulled = false; back.add(m); return m;
    };
    const IV = 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';

    // panelled wall around the shelves
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(130, 34), glsl(
      'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      `uniform vec3 uWarm; uniform float uLevel; uniform sampler2D tWood; varying vec3 vW;
       void main(){ vec3 c=texture2D(tWood,vec2(vW.y*.07,vW.x*.07+.41)).rgb;
         float slat=smoothstep(0.,.05,abs(fract(vW.x/3.1)-.5));
         float up=exp(-max(0.,vW.y-15.)*.55), dn=exp(-max(0.,1.-vW.y)*.35);
         gl_FragColor=vec4(c*uWarm*uLevel*(.10+.9*up*step(15.,vW.y)+.35*dn*step(vW.y,1.))*(.55+.45*slat),1.); }`,
      { tWood: { value: walnut } }));
    wall.position.set(0, 6, Z - 0.6); back.add(wall);

    // glowing back of each compartment: hot at the top where the strip is, falling to deep red-brown
    const cells = [], strips = [], boards = [], posts = [];
    for (let b = 0; b < BAYS; b++) {
      const x = (b - (BAYS - 1) / 2) * PITCH;
      for (const y of ROWS) { cells.push([x, y + RH / 2, Z, 1]); strips.push([x, y + RH - 0.24, Z + 0.35, 1]); }
      for (const y of [...ROWS, ROWS[3] + RH]) boards.push([x, y - 0.1, Z + 1.35, 1]);
    }
    for (let b = 0; b <= BAYS; b++) posts.push([(b - BAYS / 2) * PITCH, 8.1, Z + 1.4, 1]);
    inst(new THREE.PlaneGeometry(BW, RH), glsl(IV,
      `uniform vec3 uWarm; uniform float uLevel; varying vec2 vUv; varying vec3 vW;
       void main(){ float v=vUv.y, hot=exp(-(1.-v)*2.3), rim=exp(-(1.-v)*15.);
         vec3 c=mix(vec3(.30,.050,.004),vec3(1.,.36,.05),hot)*(.16+1.05*hot)+vec3(1.,.66,.26)*rim*1.3;
         c*=.62+.38*sin(3.1416*clamp(vUv.x,0.,1.));
         c*=.86+.14*sin(vW.x*1.7+vW.y*3.1);
         gl_FragColor=vec4(c*mix(vec3(1.),uWarm/vec3(1.,.59,.29),.85)*uLevel,1.); }`), cells);
    inst(new THREE.BoxGeometry(BW - 0.2, 0.07, 0.07), glsl(IV,
      'uniform vec3 uWarm; uniform float uLevel; void main(){ gl_FragColor=vec4((uWarm*3.2+vec3(1.2,.75,.3))*1.05*uLevel,1.); }'), strips);
    const dark = glsl(IV, `uniform vec3 uWarm; uniform float uLevel; varying vec3 vW;
       void main(){ gl_FragColor=vec4((vec3(.010,.0055,.0042)+uWarm*.006)*(.5+uLevel),1.); }`);
    inst(new THREE.BoxGeometry(PITCH, 0.22, 2.7), dark, boards);
    inst(new THREE.BoxGeometry(0.42, 14.6, 2.8), dark, posts);

    // bottles: four shapes, stocked in short runs of the same label like a real shelf
    const shapes = [
      { p: [[0, 0], [.37, 0], [.40, .05], [.40, 1.62], [.36, 1.85], [.22, 2.08], [.145, 2.28], [.14, 2.66], [.17, 2.68], [.17, 2.98], [0, 3.0]], lab: [.42, 1.42], cap: 2.62 },
      { p: [[0, 0], [.33, 0], [.36, .05], [.36, 1.90], [.30, 2.10], [.14, 2.30], [.13, 2.80], [.155, 2.82], [.155, 3.10], [0, 3.12]], lab: [.50, 1.50], cap: 2.55 },
      { p: [[0, 0], [.44, 0], [.48, .06], [.46, 1.18], [.38, 1.42], [.17, 1.62], [.16, 1.96], [.21, 1.98], [.21, 2.30], [0, 2.32]], lab: [.30, .98], cap: 1.94 },
      { p: [[0, 0], [.40, 0], [.43, .05], [.38, 1.50], [.24, 1.86], [.145, 2.06], [.14, 2.50], [.18, 2.52], [.18, 2.86], [0, 2.88]], lab: [.36, 1.20], cap: 2.48 },
    ];
    const tints = [[.92, .26, .035], [.62, .17, .028], [1, .42, .08], [.44, .15, .035], [.07, .060, .030], [1, .52, .15]];
    const labels = [[.86, .78, .60], [.90, .85, .74], [.035, .03, .035], [.62, .42, .18], [.42, .05, .03], [.80, .70, .48]];
    const bins = shapes.map(() => []);
    for (let b = 0; b < BAYS; b++) for (const y of ROWS) {
      const x0 = (b - (BAYS - 1) / 2) * PITCH - BW / 2 + 0.55; let x = 0, run = 0, k, t, l;
      while (x < BW - 1.0) {
        if (run <= 0) { run = 2 + Math.floor(rnd() * 3); k = Math.floor(rnd() * 4); t = tints[Math.floor(rnd() * tints.length)]; l = labels[Math.floor(rnd() * labels.length)]; if (rnd() < 0.10) { x += 0.7; } }
        bins[k].push({ at: [x0 + x, y + 0.02, Z + 1.25 + rnd() * 0.12, 0.94 + rnd() * 0.05], t, l });
        x += k === 2 ? 1.06 : 0.92; run--;
      }
    }
    for (const [x0, k, n, t] of [[-9.6, 1, 3, 4], [-6.6, 0, 2, 0], [-4.4, 3, 3, 5], [3.3, 0, 3, 2], [6.4, 2, 2, 1], [8.9, 1, 4, 3], [14.2, 3, 3, 0], [-15.5, 0, 4, 5]])
      for (let i = 0; i < n; i++) bins[k].push({ at: [x0 + i * 0.98, -0.38, Z + 4.9 + rnd() * 0.3, 1.02], t: tints[t], l: labels[(k + t) % 6] });   // the ones in use, on the counter below
    shapes.forEach((s, k) => {
      const list = bins[k]; if (!list.length) return;
      const geo = new THREE.LatheGeometry(V2(s.p), phone ? 14 : 22);
      geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => b.t)), 3));
      geo.setAttribute('aLab', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => b.l)), 3));
      inst(geo, glsl(
        `attribute vec3 aTint,aLab; varying vec3 vN,vV,vP,vTint,vLab;
         void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vP=position; vN=normal; vV=cameraPosition-w.xyz; vTint=aTint; vLab=aLab; gl_Position=projectionMatrix*viewMatrix*w; }`,
        `uniform vec3 uWarm; uniform float uLevel,uCap; uniform vec2 uL; varying vec3 vN,vV,vP,vTint,vLab;
         void main(){ vec3 N=normalize(vN),V=normalize(vV); float f=abs(dot(N,V)), h=vP.y/3.1;
           vec3 glow=mix(vec3(.56,.19,.030),vec3(1.,.58,.20),h*h)*(.35+1.45*h*h);
           vec3 c=vTint*glow*mix(.22,1.,smoothstep(.12,.8,f))+glow*.30*smoothstep(.26,.04,f);
           c+=uWarm*1.3*pow(max(0.,dot(N,normalize(vec3(.42,.62,.66)))),48.);
           float lab=step(uL.x,vP.y)*step(vP.y,uL.y)*smoothstep(.10,.18,N.z);
           float lv=(vP.y-uL.x)/(uL.y-uL.x), ink=step(.60,lv)*step(lv,.74)*step(abs(vP.x),.22)+step(.30,lv)*step(lv,.33)+step(.20,lv)*step(lv,.225);
           vec3 L=mix(vLab,vec3(.10,.06,.04)+vLab*.25,clamp(ink,0.,1.)*.7)*(uWarm*.34+.05)*(.55+.45*N.z);
           c=mix(c,L,lab);
           c=mix(c,vec3(.014,.009,.008)+uWarm*.5*pow(max(0.,dot(N,normalize(vec3(.4,.5,.77)))),24.),step(uCap,vP.y));
           gl_FragColor=vec4(c*uLevel,1.); }`,
        { uCap: { value: s.cap }, uL: { value: new THREE.Vector2(...s.lab) } }), list.map((b) => b.at));
    });

    // the working counter under the shelves, with a row of copper shakers
    const low = new THREE.Mesh(new THREE.BoxGeometry(90, 11, 6), glsl(
      'varying vec3 vW,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }',
      `uniform vec3 uWarm; uniform float uLevel; varying vec3 vW,vN;
       void main(){ float top=step(.5,vN.y), d=-.55-vW.y, rib=sqrt(max(0.,1.-pow(fract(vW.x/.46)*2.-1.,2.)));
         vec3 under=vec3(.34,.15,.07)*uWarm*(exp(-d*.95)*.62+exp(-d*3.4)*.9)*(.35+.65*rib)*step(0.,d);
         vec3 c=vec3(.006,.004,.004)+mix(under,uWarm*vec3(.9,.7,.55)*(.05+.30*exp(-(vW.z+19.)*.55)),top);
         gl_FragColor=vec4(c*uLevel,1.); }`));
    low.position.set(0, -5.9, Z + 3); back.add(low);
    const shaker = new THREE.LatheGeometry(V2([[0, 0], [.34, 0], [.44, 1.25], [.40, 1.3], [.30, 1.62], [.16, 1.72], [.16, 1.95], [0, 1.98]]), 28);
    const sh = [[-12.6], [-11.5], [-1.2], [0.2], [1.5], [12.2], [19.2], [20.3], [-20.6]].map(([x]) => [x, -0.4, Z + 3.2 + rnd() * 0.5, 1]);
    inst(shaker, glsl(
      'varying vec3 vN,vP; void main(){ vN=normal; vP=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }',
      `uniform vec3 uWarm; uniform float uLevel; varying vec3 vN,vP;
       void main(){ vec3 N=normalize(vN); float a=pow(max(0.,dot(N,normalize(vec3(.75,.1,.62)))),14.),b=pow(max(0.,dot(N,normalize(vec3(-.85,.2,.45)))),9.);
         gl_FragColor=vec4((vec3(.10,.035,.014)+vec3(1.,.50,.26)*(a*1.1+b*.6)*uWarm*1.6)*uLevel,1.); }`), sh);
    onLayers(back, BG, MIRROR);
  }

  /* ------------------------------------------------------- the bar you walk to */
  const ARC = 70, R1 = 73.6, R0 = 66.2;           // a gentle curve, centred at z = -70
  const arcAt = (r, a) => [Math.sin(a) * r, -ARC + Math.cos(a) * r];
  {
    const half = 0.64, s = new THREE.Shape();
    s.absarc(0, 0, R1, PI / 2 - half, PI / 2 + half, false); s.absarc(0, 0, R0, PI / 2 + half, PI / 2 - half, true);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, curveSegments: 140, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4 });
    g.rotateX(PI / 2); g.translate(0, -0.06, -ARC);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 13 + 0.36, (p.getZ(i) + p.getY(i)) / 13 + 0.43);
    const stone = mirrored(phys({ map: marble, roughness: 0.46, specularIntensity: 0.55 }, 0.18));      // polished: the shelves and lamps show in it
    add(g, stone, scene, false, true);

    // fluted walnut front, lit from under the lip and from the plinth
    const H = 9.7, fg = new THREE.CylinderGeometry(R1 - 0.9, R1 - 0.9, H, 300, 1, true, -half, half * 2);
    fg.translate(0, -0.42 - H / 2, -ARC);
    add(fg, glsl(
      'varying vec3 vP; varying float vA; void main(){ vP=position; vA=atan(position.x,position.z+70.)*72.7; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      NOISE + `uniform vec3 uWarm; uniform float uLevel; uniform sampler2D tWood; varying vec3 vP; varying float vA;
       void main(){ float ph=fract(vA/.40)*2.-1., rib=sqrt(max(0.,1.-ph*ph));
         vec3 w=mix(vec3(.150,.068,.032),texture2D(tWood,vec2(vP.y*.05+floor(vA/.40)*.37,vA*.11+.43)).rgb,.45)*1.7*(.90+.20*h21(vec2(floor(vA/.40),3.)));
         float d=-.55-vP.y, hi=exp(-d*.46)*1.12+exp(-d*2.4)*1.3, lo=exp(-(vP.y+10.2)*.85)*.9;
         vec3 c=w*uWarm*(hi+lo)*(.16+.84*rib)*1.05+w*vec3(.030,.018,.040);
         gl_FragColor=vec4(c*uLevel,1.); }`, { tWood: { value: walnut } }, { side: THREE.DoubleSide }), scene, false, false);
    const line = (r, y, th, k) => {
      const c = new THREE.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => { const [x, z] = arcAt(r, mix(-half, half, i / 40)); return new THREE.Vector3(x, y, z); }));
      return add(new THREE.TubeGeometry(c, 160, th, 6), glsl('void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        `uniform vec3 uWarm; uniform float uLevel; void main(){ gl_FragColor=vec4((uWarm*2.6+vec3(.9,.55,.2))*${(k * 0.62).toFixed(2)}*uLevel,1.); }`), scene, false, false);
    };
    line(R1 - 0.74, -0.64, 0.045, 1.5); line(R1 - 1.0, -10.25, 0.05, 1.3);
    const kick = new THREE.CylinderGeometry(R1 - 1.6, R1 - 1.6, 0.9, 120, 1, true, -half, half * 2); kick.translate(0, FLOOR + 0.45, -ARC);
    add(kick, new THREE.MeshBasicMaterial({ color: 0x050302, side: THREE.DoubleSide }), scene, false, false);
    const rail = new THREE.CatmullRomCurve3(Array.from({ length: 31 }, (_, i) => { const [x, z] = arcAt(R1 + 0.5, mix(-half, half, i / 30)); return new THREE.Vector3(x, -8.7, z); }));
    add(new THREE.TubeGeometry(rail, 140, 0.13, 10), std({ color: 0xc58a56, metalness: 1, roughness: 0.3 }, 1.3), scene, false, false);

    // floor: dark oak, warm where the plinth light spills on it
    const fl = new THREE.PlaneGeometry(150, 90); fl.rotateX(-PI / 2); fl.translate(0, FLOOR, 26);
    add(fl, glsl('varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', NOISE +
      `uniform vec3 uWarm; uniform float uLevel; uniform sampler2D tWood; varying vec3 vP;
       void main(){ float r=length(vec2(vP.x,vP.z+70.)), d=max(0.,r-72.);
         float row=floor(vP.x/1.5), seam=smoothstep(0.,.04,abs(fract(vP.x/1.5)-.5)*2.-.0)*smoothstep(0.,.012,abs(fract((vP.z+row*3.7)/11.)-.0));
         vec3 w=texture2D(tWood,vec2(vP.z*.045+row*.37,vP.x*.09)).rgb*(.75+.5*h21(vec2(row,floor((vP.z+row*3.7)/11.))));
         float g=(exp(-d*.26)*1.25+exp(-d*.07)*.16)*smoothstep(70.5,72.,r);
         vec3 c=w*seam*(uWarm*g*1.5+vec3(.020,.012,.030));
         gl_FragColor=vec4(c*uLevel,1.); }`, { tWood: { value: walnut } }), scene, false, false);
  }

  /* velvet: dark where you look straight at it, bright at the edges, warm on the side facing the bar */
  const velvet = glsl('varying vec3 vN,vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    `uniform vec3 uWarm; uniform float uLevel; varying vec3 vN,vW;
     void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N;
       float rim=pow(1.-max(0.,dot(N,V)),2.6), bar=max(0.,dot(N,normalize(vec3(0.,.25,-1.))));
       vec3 c=vec3(.060,.013,.070)*(.30+.65*max(0.,N.y)+.35*max(0.,dot(N,normalize(vec3(.2,.5,.8)))))+vec3(.42,.11,.44)*rim*.26+vec3(.40,.10,.20)*uWarm*bar*(.35+rim)*.9;
       gl_FragColor=vec4(c*uLevel,1.); }`, {}, { side: THREE.DoubleSide });
  const brass = std({ color: 0xc08a58, metalness: 1, roughness: 0.32 }, 1.2);
  {
    // stools along the curve; the middle is left open for you
    const seat = new THREE.LatheGeometry(V2([[0, .0], [1.55, 0], [1.78, .12], [1.86, .36], [1.78, .62], [1.5, .76], [0, .80]]), 48);
    for (const a of [-0.345, -0.262, -0.180, 0.180, 0.262, 0.345]) {
      const [x, z] = arcAt(R1 + 4.4, a), g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
      add(seat, velvet, g, false, false).position.y = -4.1;
      add(new THREE.CylinderGeometry(1.62, 1.62, 0.12, 48), brass, g, false, false).position.y = -4.15;
      add(new THREE.CylinderGeometry(0.13, 0.13, 6.6, 16), brass, g, false, false).position.y = -7.5;
      add(new THREE.CylinderGeometry(1.5, 1.7, 0.16, 48), brass, g, false, false).position.y = FLOOR + 0.1;
      const ring = add(new THREE.TorusGeometry(1.2, 0.07, 10, 48), brass, g, false, false); ring.rotation.x = PI / 2; ring.position.y = -8.4;
    }
    // pleated lamps on brass rods, as in render 14
    const shade = new THREE.CylinderGeometry(0.78, 1.22, 1.55, 96, 1, true);
    const shadeMat = (inner) => glsl('varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      `uniform vec3 uWarm; uniform float uLevel; varying vec3 vP;
       void main(){ float a=atan(vP.x,vP.z), pl=.5+.5*cos(a*46.), h=vP.y/1.55+.5;
         float g=${inner ? '1.9' : 'mix(1.05,.42,smoothstep(.05,1.,h))'};
         vec3 c=mix(uWarm*vec3(1.,.72,.55),vec3(1.,.80,.56),${inner ? '.65' : '.25'})*g*(.70+.30*pl);
         gl_FragColor=vec4(c*${inner ? '1.35' : '1.20'}*mix(.55,1.,uLevel),1.); }`, {}, { side: inner ? THREE.BackSide : THREE.FrontSide });
    const outer = shadeMat(false), inner = shadeMat(true);
    const hot = glsl('void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      'uniform vec3 uWarm; uniform float uLevel; void main(){ gl_FragColor=vec4((uWarm*7.+vec3(5.,3.6,2.))*mix(.6,1.,uLevel),1.); }');
    const lamps = new THREE.Group(); scene.add(lamps);
    for (const x of [-13.2, -LAMP[0], LAMP[0], 13.2]) {
      const g = new THREE.Group(); g.position.set(x, LAMP[1] + 0.35, LAMP[2] - (x * x) / 150); lamps.add(g);
      add(shade, outer, g, false, false); add(shade, inner, g, false, false);
      add(new THREE.SphereGeometry(0.26, 20, 14), hot, g, false, false).position.y = -0.2;
      add(new THREE.CylinderGeometry(0.045, 0.045, 14, 10), brass, g, false, false).position.y = 7.7;
      add(new THREE.CylinderGeometry(0.16, 0.24, 0.28, 24), brass, g, false, false).position.y = 0.88;
    }
    onLayers(lamps, FG, MIRROR);
  }

  /* -------------------------------------------------------------- turntable */
  const { deck, record, arm, armAngle, needle, led, drawLabel, copper, PLAY_Y, RIM, RUN, PHI } = buildTurntable(S, { walnut, tracks });
  scene.add(deck);

  /* chapter 2: the record as a clock. Same outlines as the hands on the live site:
     an absinthe spoon for the hour, a cocktail pick with an olive for the minute. */
  const clock = new THREE.Group(); clock.position.y = PLAY_Y; clock.visible = false; deck.add(clock);
  const hour = new THREE.Group(), minute = new THREE.Group(); clock.add(hour, minute);
  const numerals = (() => { const [c] = cv(1024, 1024); return tex(c); })();
  const numMat = new THREE.MeshBasicMaterial({ map: numerals, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  {
    const k = 0.0158, flat = (s, d, y, mat, parent) => {
      const g = new THREE.ExtrudeGeometry(s, { depth: d / k, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.35, bevelSegments: 2, curveSegments: 18 });
      g.rotateX(-PI / 2); g.scale(k, k, k); const m = add(g, mat, parent); m.position.y = y; return m;
    };
    const gold = std({ color: 0xdba468, metalness: 1, roughness: 0.24 }, 1.7), stick = std({ color: 0xcfae83, roughness: 0.6 }, 0.5);
    const leaf = new THREE.Shape(); leaf.moveTo(0, 62); leaf.bezierCurveTo(-5, 58, -7, 52, -7, 47); leaf.bezierCurveTo(-7, 42, -5, 38, -3, 36);
    leaf.lineTo(3, 36); leaf.bezierCurveTo(5, 38, 7, 42, 7, 47); leaf.bezierCurveTo(7, 52, 5, 58, 0, 62);
    const hole = (pts) => { const p = new THREE.Path(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); leaf.holes.push(p); };
    hole([[0, 57], [1.1, 49], [0, 41], [-1.1, 49]]);
    for (const s of [-1, 1]) { hole([[2 * s, 54], [4.8 * s, 52], [4.2 * s, 50], [1.6 * s, 52]]); hole([[2 * s, 48], [4.8 * s, 46], [4.2 * s, 44], [1.6 * s, 46]]); hole([[2 * s, 42], [4.2 * s, 40.5], [3.6 * s, 38.8], [1.6 * s, 40.3]]); }
    flat(leaf, 0.014, 0.10, gold, hour);
    const handle = new THREE.Shape(); handle.moveTo(-1.9, 36.5); handle.lineTo(-1.4, -10); handle.lineTo(1.4, -10); handle.lineTo(1.9, 36.5); handle.closePath();
    flat(handle, 0.016, 0.10, gold, hour);
    const knob = add(new THREE.SphereGeometry(2.9 * k, 20, 14), gold, hour); knob.position.set(0, 0.108, 13 * k);

    const rod = add(new THREE.CylinderGeometry(0.0135, 0.0135, 89 * k, 12), stick, minute); rod.rotation.x = PI / 2; rod.position.set(0, 0.19, -29.5 * k);
    const loop = add(new THREE.TorusGeometry(6.2 * k, 0.012, 10, 40), stick, minute); loop.rotation.x = PI / 2; loop.position.set(0, 0.19, 21.5 * k);
    const point = add(new THREE.ConeGeometry(0.0135, 5 * k, 12), stick, minute); point.rotation.x = -PI / 2; point.position.set(0, 0.19, -76 * k);
    const olive = add(new THREE.SphereGeometry(1, 28, 20), phys({ color: 0x24102f, roughness: 0.22, clearcoat: 1 }, 1.2), minute); olive.scale.set(6 * k, 5.6 * k, 8 * k); olive.position.set(0, 0.19, -55 * k);
    const pin = add(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 24), gold, clock); pin.position.y = 0.215;
    const n = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), numMat); n.rotation.x = -PI / 2; n.position.y = 0.008; clock.add(n);
  }
  function drawNumerals() {
    const g = numerals.image.getContext('2d'); g.clearRect(0, 0, 1024, 1024); g.fillStyle = '#f0c896'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 400 62px "Cormorant Garamond",Georgia,serif';
    ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => { const a = i / 12 * PI * 2; g.fillText(s, 512 + Math.sin(a) * 398, 512 - Math.cos(a) * 398); });
    numerals.needsUpdate = true;
  }
  drawNumerals();
  function tick() { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; minute.rotation.y = -m / 60 * PI * 2; hour.rotation.y = -((d.getHours() % 12) + m / 60) / 12 * PI * 2; }

  /* ------------------------------------------------- things left on the bar */
  const props = new THREE.Group(), menus = new THREE.Group(); scene.add(props); props.add(menus);
  {
    // rocks glass, one big cube, two fingers of whiskey (render 05)
    const drink = new THREE.Group(); drink.position.set(-3.15, 0, 1.25); drink.scale.setScalar(1.12); props.add(drink);
    add(new THREE.LatheGeometry(V2([[0, .157], [.369, .160], [.3785, .40], [0, .40]]), 72), glsl(
      'varying vec3 vN,vW,vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vP=position; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }',
      `uniform vec3 uWarm; uniform float uLevel; varying vec3 vN,vW,vP;
       void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW),R=reflect(-V,N); float nv=max(0.,dot(N,V));
         float far=dot(vP.xz,normalize(vec2(-.80,.60)))/.36, deep=smoothstep(.0,1.,length(vP.xz)/.36);      // light gathers on the side away from the lamp
         float wall=1.-smoothstep(.3,.8,abs(vN.y)), hh=clamp((vP.y-.165)/.235,0.,1.);
         vec3 topC=exp(-vec3(2.1,4.1,8.6)*(1.-.22*deep*deep)*mix(.85,1.25,V.y))*.95+vec3(.95,.33,.035)*smoothstep(.62,1.,deep)*pow(clamp(far,0.,1.),2.)*.55;
         vec3 wallC=exp(-vec3(.95,2.35,5.6)*(.55+1.05*nv))*(.16+.40*hh*hh+.60*pow(clamp(far,0.,1.),2.));                 // light that has gone through whiskey: the longer the way, the redder
         vec3 c=mix(topC,wallC,wall);
         c*=mix(vec3(1.),uWarm/vec3(1.,.59,.29),.7);
         vec3 L1=normalize(vec3(4.4,7.5,-3.3)-vW),L2=normalize(vec3(-4.4,7.5,-3.3)-vW); float F=.03+.97*pow(1.-nv,5.);
         c+=(uWarm+.2)*(1.6*pow(max(0.,dot(R,L1)),260.)+.9*pow(max(0.,dot(R,L2)),260.))+uWarm*1.5*F*smoothstep(.0,.12,R.y)*smoothstep(.6,.3,R.y);
         gl_FragColor=vec4(c*mix(.5,1.,uLevel),mix(.66,.62,wall)+.3*F); }`, {}, { transparent: true, depthWrite: false }), drink, true, false);
    const ice = phone
      ? phys({ color: 0xd9b48e, roughness: 0.3, clearcoat: 1, transparent: true, opacity: 0.55 }, 1.2)
      : phys({ transmission: 0.80, thickness: 0.30, ior: 1.31, roughness: 0.20, color: 0xfff3e6, attenuationColor: new THREE.Color(0xffe9cf), attenuationDistance: 6 }, 1.6);
    const cube = add(new RoundedBoxGeometry(0.44, 0.44, 0.44, 4, 0.05), ice, drink, false, false); cube.position.set(0.02, 0.41, 0.0); cube.rotation.set(0.07, 0.55, 0.05);
    // the glass itself is only ever seen by what it reflects: the shelves, the two lamps, its own rim
    const glass = glsl('varying vec3 vN,vW; varying float vY; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vY=position.y; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }',
      `uniform vec3 uWarm; uniform float uLevel; varying vec3 vN,vW; varying float vY;
       void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N; float nv=dot(N,V); vec3 R=reflect(-V,N);
         float F=min(.04+.96*pow(1.-nv,4.),mix(1.,.22,smoothstep(.35,.85,V.y))); vec3 e=vec3(.022,.016,.026);
         e+=uWarm*2.6*smoothstep(-.02,.10,R.y)*smoothstep(.62,.30,R.y)*smoothstep(.15,-.45,R.z)*(.55+.45*sin(R.y*46.));
         vec3 L1=normalize(vec3(4.4,7.5,-3.3)-vW),L2=normalize(vec3(-4.4,7.5,-3.3)-vW);
         e+=(uWarm+.25)*(26.*pow(max(0.,dot(R,L1)),420.)+16.*pow(max(0.,dot(R,L2)),420.)); e+=vec3(.20,.13,.30)*pow(max(0.,dot(R,normalize(vec3(-.8,.45,.4)))),12.);
         float flat_=smoothstep(.75,.95,abs(vN.y)); vec3 c=(e*F*1.6+uWarm*.10*pow(1.-nv,2.2)*mix(1.,.15,smoothstep(.35,.85,V.y)))*(1.-.9*flat_)+uWarm*.42*smoothstep(.975,.988,vY)*mix(.35,1.,smoothstep(.2,.8,V.y))+vec3(.85,.30,.045)*uLevel*(.05+.22*pow(1.-nv,2.))*smoothstep(.175,.05,vY)*(1.-.75*flat_); gl_FragColor=vec4(c*mix(.5,1.,uLevel),clamp(F*.32,0.,.4)*(1.-flat_)); }`, {},
      { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    add(new THREE.LatheGeometry(V2([[0, 0], [.375, 0], [.40, .03], [.425, .97], [.418, .99], [.400, .985], [.372, .19], [.35, .165], [0, .155]]), 96), glass, drink, false, false);

    // copper jigger
    add(new THREE.LatheGeometry(V2([[.22, 0], [.25, .02], [.115, .60], [.115, .64], [.30, 1.04], [.285, 1.045], [.10, .66], [0, .64]]), 64), copper, props).position.set(-4.35, 0, 0.15);

    // the logo as what it is: a Polaroid
    const card = (w, h, map, x, z, r, y = 0.012, rough = 0.55, parent = props) => {
      const paper = std({ color: 0xe9e2d2, roughness: 0.8 }, 0.25), face = std({ map, roughness: rough }, 0.35);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, h), [paper, paper, face, paper, paper, paper]);
      m.position.set(x, y, z); m.rotation.y = r; m.castShadow = m.receiveShadow = true; parent.add(m); return m;
    };
    card(0.92, 1.11, picture('small/polaroid.jpg'), -3.55, -1.25, 0.32);
    // the three menus, covers up
    card(1.42, 2.11, picture('small/cover-shisha.jpg'), 6.94, 0.42, -0.44, 0.012, 0.55, menus);
    card(1.42, 2.11, picture('small/cover-snacks.jpg'), 6.64, 0.56, -0.24, 0.034, 0.55, menus);
    card(1.42, 2.11, picture('small/cover-drinks.jpg'), 6.32, 0.72, -0.05, 0.056, 0.55, menus);
  }
  onLayers(deck, FG, MIRROR); onLayers(props, FG, MIRROR);

  /* ----------------------------------------------------------------- camera */
  const C = new THREE.Vector3(0, PLAY_Y, 0);         // everything looks at the centre of the record
  const CUT = { walk: [0.011, 0.151], rise: [0.157, 0.2845], side: [0.321, 0.358] };      // between rise and side it simply rests above the record
  let el = 0;                                          // height angle: 0 = level, 90° = straight above
  function pose({ t, e, aspect, stacked, W, H }) {
    const fov = aspect > 1.15 ? 35 : mix(35, 50, clamp((1.15 - aspect) / 0.65)); camera.fov = fov;
    const tan = Math.tan(fov * PI / 360), h = EYE - C.y;
    const zFar = 50, zNear = aspect > 1.15 ? 14.2 : mix(14.2, 15.5, clamp((1.15 - aspect) / 0.65));
    let w = glide(t, ...CUT.walk), r = glide(t, ...CUT.rise), s = glide(t, ...CUT.side);
    if (still) { w = r = s = t > 0.10 ? 1 : 0; if (e > 0.5) w = r = s = 0; }            // reduced motion: two fixed views, no travel
    else if (e > 0) { s *= 1 - glide(e, 0, 0.34); r *= 1 - glide(e, 0.06, 0.60); w *= 1 - 0.86 * glide(e, 0.56, 1); }
    const el0 = Math.atan2(h, zNear);
    // seen from above, the whole turntable fits into what the text card leaves free (same sums as --recX in the page)
    const cardL = W * 0.978 - Math.min(560, Math.max(380, 0.42 * W)), px = Math.min(0.965 * H / 4.9, (cardL - 60) / 4.72), recX = (cardL - 4.72 * px) / 2 + 1.89 * px;
    const tall = stacked ? 3 / Math.min(0.90 * aspect, 0.62) : 0.965 * H / px;   // how much of the bar the last frame shows, top to bottom
    if (r <= 0) { const z = mix(zFar, zNear, w); el = Math.atan2(h, z); camera.position.set(0, EYE, z); }
    else { el = mix(el0, PI / 2, r); const up = mix(h, tall / (2 * tan), r); camera.position.set(0, C.y + up, up / Math.tan(el)); }
    camera.up.set(0, Math.cos(el), -Math.sin(el));    // the guests' side stays at the bottom of the frame all the way up
    camera.lookAt(C);
    view((stacked ? 0 : 0.5 - recX / W) * s, (stacked ? 0.07 : 0) * s + 0.10 * (still ? +(e > 0.5) : glide(e, 0.60, 1)));   // at the very end the bar rises a little, to clear the last button
    return { w, r, s };
  }

  /* ------------------------------------------------------------------ frame */
  const warmC = new THREE.Color(), white = new THREE.Color(1, 1, 1); let spin = 0, lastLight = '';
  return S.run((dt, now) => {
    const { t, e } = now, { w, r } = pose(now);
    const c = clamp((t - cards[0]) / (cards[1] - cards[0])) * tracks;               // which track, and how far into it

    // 9 pm → 2 am, in the chapter about light; then it settles near midnight
    const night = ease(e, 0, 0.45);
    const k = mix(mix(mix(mix(2700, 2200, ease(c, 2.12, 2.42)), 1800, ease(c, 2.55, 2.85)), 2250, ease(c, 3.05, 3.5)), 1950, night);
    const up = mix(0.62, 1, ease(t, 0.0, 0.078)) * mix(1, 0.40, night);                                      // the house lights come up as you walk in
    const dim = mix(1, 0.60, clamp((2700 - k) / 900));
    kelvin(k, U.warm.value); U.level.value = up * dim;
    warmC.copy(U.warm.value).lerp(white, 0.12);
    key.color.copy(warmC); side.color.copy(warmC);
    key.intensity = 345 * mix(0.85, 1, up) * dim; side.intensity = 120 * dim * (1 + 0.9 * r); plum.intensity = 72 * mix(0.6, 1, up); hemi.intensity = 0.55 * mix(0.7, 1, dim); front.intensity = 0.50 * mix(0.75, 1, up) * dim;
    envLevel(mix(0.55, 1, up) * mix(0.7, 1, dim));
    if (onLight) { const inLight = c > 1.98 && c < 3.0, tag = inLight ? (k > 2450 ? '9pm' : k > 2000 ? '12am' : '2am') + '|' + Math.round(k / 10) * 10 : ''; if (tag !== lastLight) { lastLight = tag; onLight(tag); } }

    // the record turns while it plays, and scrolling turns it; in the chapter about stopping, it stops
    const stop = ease(c, 5.02, 5.30) * (1 - ease(c, 5.96, 6.12)), done = ease(t, cards[1] + 0.005, cards[1] + 0.025);
    const idle = mix(3.49, 0.42, r);                                                   // 33⅓ rpm across the room, slower while you read
    spin -= (still ? 0 : dt * idle * (1 - done)) * (1 - stop) + now.moved * 82 * (1 - stop); record.rotation.y = spin;
    led.material.color.setRGB(5, 2.2, 0.7).multiplyScalar(mix(1, 0.05, Math.max(stop, done))); needle.color.setRGB(3.2, 1.25, 0.35).multiplyScalar(mix(1, 0.12, Math.max(stop, done)));

    // the needle: rim → run-out, one band per chapter; lifted at the end, for the next record
    const lift = Math.max(done, stop * 0.55);
    arm.rotation.y = PI / 2 - (PHI - mix(armAngle(mix(RIM, RUN, c / tracks)), 1.02, ease(t, cards[1] + 0.02, 1)));
    arm.rotation.x = mix(0.0075, -0.050, lift);

    const hk = ease(c, 0.98, 1.22) * (1 - ease(c, 1.90, 2.06)); clock.visible = hk > 0.002;
    if (clock.visible) { tick(); hour.scale.setScalar(mix(0.02, 1, hk)); minute.scale.setScalar(mix(0.02, 1, ease(hk, 0.12, 1))); clock.children[2].scale.setScalar(ease(hk, 0, 0.2)); numMat.opacity = 0.42 * hk; }      // the hands grow out of the spindle

    menus.position.x = 4 * r; side.target.position.x = mix(0, 5.2, r); side.position.x = mix(-LAMP[0], 1.5, r);      // out of the way of the text once we look down; the second lamp follows

    const above = el > 1.30;                                                           // looking down: no back bar, no mirror
    return {
      back: !above, blur: ease(w, 0.35, 1),
      mirror: above ? 0 : 1.25 * (1 - ease(el, 1.0, 1.29)), lod: mix(1.2, 2.6, w),
      dim: mix(1, 0.31, ease(e, 0.01, 0.22)) * mix(1, 2.3, ease(e, 0.66, 1)),        // quieter behind the closing text
      quiet: (1 - stop) * (1 - done) < 0.002, every: t < 0.05 ? 5 : 2,
    };
  }, {
    follow: 4,
    fonts() { drawLabel(); drawNumerals(); },
    warmUp(on) { clock.visible = on; },                                                // so its shaders are ready too
  });
}
