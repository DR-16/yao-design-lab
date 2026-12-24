/* Lessons in Chemistry · the first room: a laboratory bench at night, 1952.
   1 unit = 10 cm. The bench top is y = 0; the thermometer stands on the axis x = 0, z = 0. */

import { THREE, NOISE, PI, mix, clamp, ease, FG, BG, MIRROR } from '../lab/kit.js';
import { Batch, box, cyl, lathe, ball, tube, bar, curve } from './parts.js';
import { flaskMaterial, flaskProfile, buildRod, thinGlass, steamMaterial, ROD, NECK } from './glass.js';
import { buildSheets, noticeAtlas, formula } from './paper.js';
import { notices } from './notices.js';
import { buildApparatus, apparatusMetals } from './apparatus.js';
import { FLASK, ZERO, LAMP, AIM, ROD_TOP, HAND, PRINT } from './plan.js';


export function buildLab(S, { room, roomB }) {
  const { scene, bake, add, std, phys, glsl, onLayers, cv, tex, rnd, mirrored, phone, U: L } = S;
  const lab = new THREE.Group(); scene.add(lab);

  /* ------------------------------------------------------------- materials */
  const metals = apparatusMetals(S), { nickel, brass } = metals;
  const lacquer = phys({ color: 0x12382a, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.16 }, 1.0);

  /* ------------------------------------------------------------- the bench: soapstone, worn smooth by sleeves */
  const stoneMap = bake(1536, 1536, `
    vec2 p=vUv*vec2(7.,7.); vec2 q=p+1.3*vec2(fbm(p*.6+3.1),fbm(p*.6+9.7));
    float cl=fbm(q*1.1+4.), v=pow(1.-smoothstep(0.,.030,abs(fbm(q*.8+12.)*2.-1.)),2.)*smoothstep(.46,.62,fbm(p*.7+30.)), speck=vn(vUv*900.);
    c=mix(vec3(.0125,.0190,.0165),vec3(.0290,.0390,.0340),cl*cl*1.6); c+=vec3(.055,.070,.060)*v; c*=.88+.24*speck;`);
  const stoneRough = bake(1024, 1024, `
    vec2 p=vUv*vec2(9.,9.); float smear=fbm(vec2(p.x*.7,p.y*2.6)+5.), ringy=0.;
    for(int i=0;i<7;i++){ float f=float(i); vec2 o=vec2(h21(vec2(f,3.)),h21(vec2(f,7.)))*9.; float d=length(p-o); ringy+=smoothstep(.045,.0,abs(d-mix(.28,.6,h21(vec2(f,9.)))))*.5; }
    float scratch=smoothstep(.86,.98,vn(vec2(p.x*3.+p.y*40.,p.y*.8)))*.10;
    float r=.30+.26*smear+.10*clamp(ringy,0.,1.)*vn(p*6.)+scratch; c=vec3(r);`, { colorSpace: THREE.NoColorSpace });
  const stone = mirrored(phys({ map: stoneMap, roughnessMap: stoneRough, roughness: 1, specularIntensity: 0.7 }, 0.22), { base: 0.050, stretch: 1.5 });
  let top, spill; const fronts = [];
  { const g = box(36, 0.42, 12.4, 0.09, 4), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 13 + 0.21, (p.getZ(i) + p.getY(i)) / 13 + 0.37); top = add(g, stone, lab, false, true); top.position.set(-1, -0.21, -0.7); }

  { const f = new Batch(S, lab, { cast: false }), paint = phys({ color: 0x10251a, roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.4 }, 0.35), pull = std({ color: 0xb9a06a, metalness: 1, roughness: 0.36 }, 0.9), Zf = 5.32; f.put(box(36, 9, 0.5, 0.03), paint, [-1, -4.95, Zf - 0.30]);
    for (let i = -3; i <= 3; i++) for (const [y, h] of [[-1.35, 1.5], [-3.65, 2.7], [-6.75, 3.1]]) { const x = 1.40 + i * 4.3; f.put(box(4.0, h, 0.16, 0.05, 3), paint, [x, y, Zf]); if (!S.phone) f.put(lathe([[0, 0], [0.10, 0], [0.08, 0.10], [0.16, 0.20], [0.17, 0.27], [0.10, 0.33], [0, 0.34]], 24), pull, [x, y + (h > 2 ? h * 0.32 : 0), Zf + 0.07], [PI / 2, 0, 0]); } f.flush().forEach((m) => { fronts.push(m); }); }
  /* light that has gone through the flask, and the glow of the liquid, on the stone */
  const caustic = glsl('varying vec2 vQ; void main(){ vQ=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', NOISE + `
    uniform float uTime,uHeat,uOn; uniform vec3 uWarm; varying vec2 vQ;
    void main(){ vec2 d=normalize(vec2(-1.,.52)); float u=dot(vQ,d), v=dot(vQ,vec2(-d.y,d.x)), t=uTime*(.25+.9*uHeat);
      float wob=(vn(vec2(u*1.6-t*.7,v*1.6+t*.3))-.5)*.34+(vn(vec2(u*3.8+t*.9,v*3.8-t))-.5)*.10*(.4+uHeat); float uu=u+wob*.8, vv=v+wob*.55;
      float w=mix(1.02,.10,smoothstep(.55,2.75,uu)), edge=exp(-pow((abs(vv)-w*.86)/(.045+.10*w),2.))*smoothstep(.5,1.6,uu)*smoothstep(3.05,2.5,uu);                    // two bright edges run together …
      float beam=exp(-pow(vv/(.05+.16*abs(uu-2.75)),2.))*smoothstep(1.3,2.6,uu)*exp(-max(0.,uu-2.75)*.95);                                                             // … into a point, and open again behind it
      float body=smoothstep(1.15,.5,length(vec2((uu-1.75)/1.75,vv/1.05))), fold=.55+.9*pow(vn(vec2(uu*2.2-t,vv*3.4+t*.5)),2.);
      vec3 c=vec3(.10,.24,.040)*body*fold*.55+vec3(.42,.46,.085)*edge*.55*fold+vec3(.95,.80,.22)*beam*.75;
      float r=length(vQ-vec2(0.,.1)); c=c*uOn*.55+vec3(.03,.13,.03)*exp(-r*r*.16)*.10;
      gl_FragColor=vec4(c,clamp(body*.30,0.,1.)); }`, { uHeat: { value: 0 }, uOn: { value: 1 } }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  { const g = new THREE.PlaneGeometry(13, 9); g.rotateX(-PI / 2); spill = add(g, caustic, lab, false, false); spill.position.set(0, 0.004, 0); spill.renderOrder = 1; }

  const { gauze, flame, flameMesh } = buildApparatus(S, lab, metals);

  /* -------------------------------------------------------- the flask and its thermometer */
  const flask = flaskMaterial(S, { at: FLASK, size: 1, room, level: 0.16, rod: ROD.R, plate: 1, lamp: [LAMP[0], LAMP[1] - FLASK[1], LAMP[2]], bubbles: phone ? 14 : 30, bounces: phone ? 2 : 3 });
  const body = add(new THREE.LatheGeometry(flaskProfile({ fine: phone ? 0.7 : 1 }), phone ? 72 : 128), flask, lab, false, false); body.position.set(...FLASK); body.renderOrder = 4;
  const inner = add(new THREE.CylinderGeometry(NECK.r - 0.03, NECK.r - 0.03, 0.9, 48, 1, true), thinGlass(S, room, { side: THREE.BackSide, k: 0.9 }), lab, false, false); inner.position.set(0, FLASK[1] + NECK.top - 0.47, 0); inner.renderOrder = 3;
  const rod = buildRod(S, { y0: FLASK[1] - 0.44, y1: ROD_TOP, roomA: room, roomB: roomB || room, zero: ZERO, phone }); scene.add(rod.mesh);      // not part of the room: it is what stays when the room changes

  /* what leaves the neck once it is really hot */
  let steamMesh; const steam = steamMaterial(S, 0x9c9468, 4.1); steam.uniforms.uNarrow.value = 0.12;
  { const g = new THREE.PlaneGeometry(2.1, 3.0, 1, 6); g.translate(0, 1.5, 0); steamMesh = add(g, steam, lab, false, false); steamMesh.position.set(0, FLASK[1] + NECK.top - 0.12, -0.02); steamMesh.renderOrder = 6; }

  /* -------------------------------------------------------- the lamp */
  const lampDir = new THREE.Vector3(AIM[0] - LAMP[0], AIM[1] - LAMP[1], AIM[2] - LAMP[2]).normalize(), head = new THREE.Group(); const air = []; head.position.set(...LAMP); head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), lampDir); lab.add(head);
  { const out = lathe([[1.15, -0.53], [1.19, -0.52], [1.20, -0.49], [1.17, -0.45], [0.87, 0.03], [0.53, 0.43], [0.39, 0.73], [0.37, 1.05], [0.30, 1.19], [0.16, 1.22]], 72); add(out, lacquer, head);
    const shade = glsl('varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `uniform vec3 uWarm; uniform float uLevel; varying vec3 vP; void main(){ float d=length(vP-vec3(0.,.02,0.)); vec3 c=mix(vec3(1.,.62,.24),uWarm,.4)*(3.0*exp(-d*2.0)+.30); gl_FragColor=vec4(c*uLevel,1.); }`, {}, { side: THREE.BackSide });
    add(lathe([[1.16, -0.52], [1.13, -0.47], [0.83, 0.01], [0.49, 0.40], [0.34, 0.70], [0.02, 0.74]], 72), shade, head, false, false);
    const hot = glsl('varying vec3 vN,vV; void main(){ vec4 w=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-w.xyz; gl_Position=projectionMatrix*w; }', 'uniform vec3 uWarm; uniform float uLevel; varying vec3 vN,vV; void main(){ float f=max(0.,dot(normalize(vN),normalize(vV))); gl_FragColor=vec4((uWarm*vec3(1.1,1.,.9)*mix(3.2,9.,f*f)+vec3(1.4,.8,.3))*uLevel,1.); }');
    add(ball(0.27, 28, 20), hot, head, false, false).position.y = -0.02; add(cyl(0.12, 0.12, 0.4, 24), brass, head, false, false).position.y = 0.42;
    /* the air in front of it: a soft cone of light, and dust that drifts through */
    const cone = glsl('varying vec3 vN,vV; varying float vD; void main(){ vD=uv.y; vec4 w=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-w.xyz; gl_Position=projectionMatrix*w; }', NOISE + 'uniform vec3 uWarm; uniform float uLevel; varying vec3 vN,vV; varying float vD; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); float d=clamp(vD,0.,1.),a=pow(max(f,1e-4),1.7)*d*sqrt(d)*smoothstep(0.,.12,d)*smoothstep(1.,.90,d); gl_FragColor=vec4(uWarm*uLevel*a*.085,1.); }', {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    { const g = new THREE.CylinderGeometry(1.12, 2.75, 4.5, 64, 1, true); g.translate(0, -2.78, 0); const m = add(g, cone, head, false, false); m.renderOrder = 8; air.push(m); }
    { const N = phone ? 50 : 110, pos = new Float32Array(N * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < N; i++) { const h = rnd(), a = rnd() * PI * 2, r = Math.sqrt(rnd()) * mix(0.9, 2.3, h); pos.set([Math.cos(a) * r, -0.7 - h * 3.9, Math.sin(a) * r], i * 3); } g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const dust = glsl('uniform float uTime; varying float vA; void main(){ float k=position.x*13.+position.z*7.; vec3 p=position+vec3(sin(uTime*.13+k)*.34,sin(uTime*.09+k*1.7)*.30,cos(uTime*.11+k*.6)*.34); vec4 w=modelViewMatrix*vec4(p,1.); float r=length(p.xz)/mix(1.1,2.7,(-p.y-.5)/4.5); vA=smoothstep(1.,.7,r)*smoothstep(-5.,-3.6,p.y)*(.35+.65*fract(k*.37)); gl_Position=projectionMatrix*w; gl_PointSize=clamp(26./-w.z,1.,5.)*(.6+.8*fract(k*.71)); }', 'uniform vec3 uWarm; uniform float uLevel; varying float vA; void main(){ vec2 q=gl_PointCoord-.5; float d=smoothstep(.5,.05,length(q)); gl_FragColor=vec4((uWarm+.15)*uLevel*vA*d*.55,1.); }', {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const m = new THREE.Points(g, dust); m.frustumCulled = false; m.renderOrder = 9; head.add(m); air.push(m); }
    const b = new Batch(S, lab), top = new THREE.Vector3(0, 1.2, 0).applyQuaternion(head.quaternion).add(head.position), t2 = top.clone().addScaledVector(lampDir, -0.55);
    b.put(lathe([[0, 0], [0.88, 0], [0.92, 0.04], [0.90, 0.13], [0.70, 0.24], [0.26, 0.34], [0.13, 0.50], [0, 0.50]], 64), lacquer, [5.35, 0, -2.3]); b.put(cyl(0.07, 0.07, 0.10, 20), nickel, [5.05, 0.31, -1.85]);
    const goose = curve([[5.35, 0.45, -2.3], [5.36, 2.0, -2.32], [5.38, 3.8, -2.36], [5.36, 5.6, -2.40], [t2.x + 0.28, t2.y + 0.42, t2.z - 0.10], [t2.x, t2.y, t2.z], top.toArray()]); b.put(tube(goose, 0.085, 160, 12), nickel); b.flush(); }

  /* -------------------------------------------------------- the notebook */
  const book = new THREE.Group(); book.position.set(2.85, 0, 2.36); book.rotation.y = -0.13; lab.add(book);
  const [nbc] = cv(2048, 1360), nbt = tex(nbc), paper = std({ map: nbt, roughness: 0.86 }, 0.12), PW = 1.98, PD = 2.62;
  { const cover = std({ color: 0x10271d, roughness: 0.62 }, 0.35), edge = std({ color: 0xb9b08f, roughness: 0.9 }, 0.15), b = new Batch(S, book);
    b.put(box(PW * 2 + 0.16, 0.05, PD + 0.14, 0.02), cover, [0, 0.03, 0]);
    const lift = (u) => 0.075 + 0.115 * (1 - Math.exp(-u * 5.5)) * (1 - 0.30 * u * u);                           // paper rises out of the spine and lies down towards the edge
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(PW, PD, 40, 1); g.rotateX(-PI / 2); const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + PW / 2, u = x / PW; p.setX(i, s * x); p.setY(i, lift(u)); uv.setXY(i, s > 0 ? 0.5 + u * 0.5 : 0.5 - u * 0.5, 0.5 - p.getZ(i) / PD); }
      if (s < 0) { const k = g.index.array; for (let i = 0; i < k.length; i += 3) { const q = k[i]; k[i] = k[i + 1]; k[i + 1] = q; } } g.computeVertexNormals(); add(g, paper, book, true, true);
      const sh = new THREE.Shape(); sh.moveTo(0.02, 0.05); for (let i = 0; i <= 20; i++) sh.lineTo(PW * i / 20, lift(i / 20) - 0.004); sh.lineTo(PW, 0.05); const e = new THREE.ExtrudeGeometry(sh, { depth: PD - 0.01, bevelEnabled: false }); e.translate(0, 0, -PD / 2 + 0.005); if (s < 0) e.scale(-1, 1, 1);
      if (s < 0) { const pp = e.attributes.position, nn = e.attributes.normal; for (let i = 0; i < pp.count; i += 3) for (const a of [pp, nn]) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, x, y, z); } }
      b.put(e, edge); }
    b.flush(); }
  const pencil = new THREE.Group(); { const b = new Batch(S, pencil), paint = phys({ color: 0xd08a0c, roughness: 0.42, clearcoat: 0.5 }, 0.6), wood = std({ color: 0xc79a63, roughness: 0.8 }, 0.3), lead = std({ color: 0x17181a, roughness: 0.5 }, 0.5), pink = std({ color: 0xa8584a, roughness: 0.8 }, 0.3), tin = std({ color: 0xb7a06a, metalness: 1, roughness: 0.4 }, 1);
    b.put(cyl(0.038, 0.038, 1.55, 6), paint, [0, 0, 0], [0, 0, PI / 2]); b.put(cyl(0.012, 0.038, 0.16, 12), wood, [-0.855, 0, 0], [0, 0, PI / 2]); b.put(cyl(0.002, 0.012, 0.05, 10), lead, [-0.96, 0, 0], [0, 0, PI / 2]); b.put(cyl(0.040, 0.040, 0.13, 16), tin, [0.83, 0, 0], [0, 0, PI / 2]); b.put(cyl(0.037, 0.037, 0.11, 16), pink, [0.94, 0, 0], [0, 0, PI / 2]); b.flush(); }
  pencil.position.set(1.42, 0.205, 1.225); pencil.rotation.y = 0.045; book.add(pencil);

  const drawBook = () => {
    const g = nbc.getContext('2d'), W = 2048, H = 1360; g.fillStyle = '#e9e1c6'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(58,138,58,.20)'; g.lineWidth = 1.5; for (let x = 0; x <= W; x += 34) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y <= H; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const sp = g.createLinearGradient(W / 2 - 150, 0, W / 2 + 150, 0); sp.addColorStop(0, 'rgba(70,60,30,0)'); sp.addColorStop(0.5, 'rgba(50,42,20,.55)'); sp.addColorStop(1, 'rgba(70,60,30,0)'); g.fillStyle = sp; g.fillRect(W / 2 - 150, 0, 300, H);
    const ink = '#1c2b26', prt = '#2c6a3a', X = 1140; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const label = (s, x, y, z = 34) => { g.fillStyle = prt; g.font = `500 ${z}px ${PRINT}`; g.fillText(s, x, y); }, hand = (s, x, y, z = 74) => { g.fillStyle = ink; g.font = `400 ${z}px ${HAND}`; g.fillText(s, x, y); }, line = (x0, y, x1, w = 2, c = prt) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); };
    /* right page: the entry */
    label('LAB NOTEBOOK', X, 118, 44); g.textAlign = 'right'; label('No. 447', 1960, 118, 44); g.textAlign = 'left'; line(X, 146, 1960, 4);
    label('DATE', X, 236); hand('1952 . 9 . 15', X + 250, 240, 66); line(X, 264, 1960);
    label('SUBJECT', X, 354); hand('alanine', X + 250, 356, 70); line(X, 382, 1960);
    label('TEMP.', X, 500); hand('78 °C', X + 250, 516, 118); line(X, 544, 1960);
    label('DURATION', X, 640); hand('4 h', X + 250, 644, 78); line(X, 670, 1960);
    label('YIELD', X, 770); hand('67.3 %', X + 250, 780, 98); line(X, 808, 1960);
    g.strokeStyle = 'rgba(214,120,4,.85)'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.ellipse(X + 398, 482, 196, 80, -0.05, 0.4, 6.75); g.stroke();                             // the number she circled
    label('RESEARCHER', X, 1132, 44); line(X, 1236, 1960, 5, ink);                                                                                                   // … and the line nobody signed
    /* left page: the curve that ends at 78 */
    const ox = 170, oy = 860, px = (h) => ox + h * 178, py = (T) => oy - (T - 10) * 8.2; g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.moveTo(ox, 210); g.lineTo(ox, oy); g.lineTo(900, oy); g.stroke();
    for (const T of [20, 40, 60, 78]) { line(ox - 14, py(T), ox, 4, ink); hand(String(T), ox - 108, py(T) + 16, 44); } for (let h = 1; h <= 4; h++) { g.beginPath(); g.moveTo(px(h), oy); g.lineTo(px(h), oy + 14); g.stroke(); hand(String(h), px(h) - 12, oy + 66, 44); } hand('°C', ox + 22, 238, 48); hand('h', 902, oy + 60, 48);
    g.setLineDash([16, 14]); line(ox, py(78), 900, 3, 'rgba(214,120,4,.9)'); g.setLineDash([]); g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 60; i++) { const h = i / 15; g.lineTo(px(h), py(20 + 58 * (1 - Math.exp(-h * 1.9))) + Math.sin(i * 1.7) * 1.6); } g.stroke();
    g.fillStyle = ink; for (let i = 0; i <= 8; i++) { const h = i / 2; g.beginPath(); g.arc(px(h), py(20 + 58 * (1 - Math.exp(-h * 1.9))), 9, 0, 7); g.fill(); }
    g.fillStyle = ink; for (const [f, x, y] of [['CH_3', 172, 1180], ['CH', 400, 1180], ['COOH', 580, 1180], ['NH_2', 404, 1306]]) formula(g, f, x, y, 66); g.strokeStyle = ink; g.lineWidth = 5; for (const [a, b, c, d] of [[324, 1158, 388, 1158], [502, 1158, 566, 1158], [428, 1200, 428, 1250]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
    nbt.needsUpdate = true;
  };
  drawBook();
  const [sgc] = cv(512, 128), sgt = tex(sgc), sign = () => { const g = sgc.getContext('2d'); g.clearRect(0, 0, 512, 128); g.fillStyle = '#1c2b26'; g.font = `400 74px ${HAND}`; g.textBaseline = 'alphabetic'; g.fillText('Elizabeth Zott', 14, 88); sgt.needsUpdate = true; }; sign();
  const signed = add(new THREE.PlaneGeometry(0.99, 0.247).rotateX(-PI / 2), std({ map: sgt, transparent: true, roughness: 0.86, depthWrite: false }, 0.1), book, false, true); signed.position.set(1.34, 0.178, 1.00); signed.visible = false; signed.renderOrder = 1;

  /* -------------------------------------------------------- the notices that sweep through */
  const notes = noticeAtlas(S);
  for (let i = phone ? 334 : 591; i > 0; i--) rnd();                 // the bottles on the shelves were chosen by eye with this many throws of the dice before them
  const storm = buildSheets(S, notices(phone), { atlas: notes.texture, lamp: LAMP, dur: 0.62, keep: 2.35 }); lab.add(storm.mesh);

  /* -------------------------------------------------------- behind the bench (layer: BG, can go soft) */
  const back = new THREE.Group(); lab.add(back);
  const FAR = /* glsl */`uniform vec3 uWarm; uniform float uLevel,uLamp;
    vec3 lampOn(vec3 w,vec3 n){ vec3 d=vec3(${LAMP.map((v) => v.toFixed(2)).join(',')})-w; float l2=dot(d,d); vec3 u=d/sqrt(l2); float cone=smoothstep(-.35,.55,dot(-u,vec3(${lampDir.toArray().map((v) => v.toFixed(3)).join(',')}))); return uWarm*uLevel*uLamp*(max(0.,dot(n,u))*.85+.15)*(cone*30.+4.)/(l2+3.); }
    vec3 moon(vec3 w){ float x=w.x+11.5-w.z*.4, y=w.y-6.2; float slat=smoothstep(.18,.46,abs(fract(y*1.35+x*.10)-.5)); float win=smoothstep(4.2,2.9,abs(x))*smoothstep(3.6,2.6,abs(y))*smoothstep(.10,.30,abs(x-.2)); return vec3(.030,.082,.066)*slat*win; }`;
  const FV = 'varying vec3 vW,vN; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }', FI = FV.replace('modelMatrix*vec4', 'modelMatrix*instanceMatrix*vec4').replace('mat3(modelMatrix)', 'mat3(modelMatrix)*mat3(instanceMatrix)');
  const uLamp = { value: 1 }, Z = -6.6;
  { const wall = glsl(FV, NOISE + FAR + `varying vec3 vW,vN; varying vec2 vUv;
      void main(){ vec3 n=vec3(0.,0.,1.); float up=smoothstep(3.04,3.12,vW.y); vec2 t=vec2(vW.x/.76,vW.y/.76); vec2 f=abs(fract(t)-.5); float grout=smoothstep(.485,.465,max(f.x,f.y)); float id=h21(floor(t));
        vec3 tile=vec3(.030,.082,.060)*(.75+.5*id), paint=vec3(.040,.074,.058)*(.80+.24*vn(vW.xy*.6)+.12*vn(vW.xy*1.7+4.)); vec3 base=mix(mix(vec3(.012,.018,.015),tile,grout),paint,up);
        base*=1.-.75*exp(-pow((vW.y-3.08)*9.,2.)); vec3 l=lampOn(vW,n); float gloss=(1.-up)*grout*pow(max(0.,1.-abs(vW.x-3.2+.6*(id-.5))/2.4),3.)*smoothstep(-2.,3.,vW.y)*.10;
        gl_FragColor=vec4(base*(l*1.25+vec3(.050,.085,.068))+l*gloss*.6+moon(vW)*(.35+.65*up),1.); }`, { uLamp }); const m = add(new THREE.PlaneGeometry(70, 30), wall, back, false, false); m.position.set(0, 9, Z); }
  /* shelves of reagent bottles, all of them with the same white label */
  { const board = glsl(FV, NOISE + FAR + `varying vec3 vW,vN; varying vec2 vUv; void main(){ float g=vn(vec2(vW.x*.8,vW.z*9.+vW.y*7.))*.6+.4*vn(vec2(vW.x*2.6,vW.z*31.+vW.y*21.)); vec3 b=mix(vec3(.050,.026,.013),vec3(.105,.058,.028),g); gl_FragColor=vec4(b*(lampOn(vW,vN)*1.3+vec3(.030,.052,.042)+moon(vW)*1.5),1.); }`, { uLamp });
    const ROWS = [4.05, 6.65, 9.25], BS = 0.74; for (const y of ROWS) { add(box(28.6, 0.20, 1.9, 0.03), board, back, false, false).position.set(-8.2, y - 0.10, Z + 1.0); }
    const shapes = [
      { p: [[0, 0], [.50, 0], [.54, .05], [.54, 1.42], [.50, 1.58], [.24, 1.74], [.20, 1.80], [.20, 2.04], [.25, 2.08], [.25, 2.13], [.14, 2.15], [.14, 2.17], [.27, 2.25], [.28, 2.42], [.20, 2.52], [0, 2.54]], lab: [.38, 1.12], cap: 2.14 },
      { p: [[0, 0], [.36, 0], [.40, .04], [.40, 1.18], [.34, 1.34], [.17, 1.46], [.16, 1.72], [.20, 1.76], [.12, 1.78], [.12, 1.80], [.21, 1.88], [.21, 2.02], [0, 2.08]], lab: [.30, .92], cap: 1.77 },
      { p: [[0, 0], [.66, 0], [.70, .06], [.70, 1.10], [.60, 1.36], [.26, 1.56], [.24, 1.84], [.30, 1.88], [.18, 1.90], [.18, 1.92], [.32, 2.02], [.32, 2.18], [0, 2.26]], lab: [.26, .92], cap: 1.89 },
      { p: [[0, 0], [.78, 0], [.80, .05], [.30, 1.40], [.24, 1.52], [.24, 1.94], [.28, 1.97], [.28, 2.02], [.21, 2.02], [.21, 2.28], [.16, 2.42], [0, 2.44]], lab: [9, 9], cap: 2.03 },
    ], tints = [[.55, .20, .030], [.50, .17, .022], [.10, .34, .20], [.20, .42, .34], [.42, .46, .40], [.60, .26, .04]], bins = shapes.map(() => []);
    for (const y of ROWS) { let x = -19, run = 0, k = 0, t = tints[0]; while (x < 4.7) { if (run <= 0) { run = 1 + Math.floor(rnd() * 4); k = Math.floor(rnd() * 3.35); t = tints[Math.floor(rnd() * 6)]; if (rnd() < 0.22) x += 0.9; } const w = [1.22, 0.94, 1.56, 1.72][k] * BS; x += w / 2; bins[k].push({ at: [x, y, Z + 0.85 + rnd() * 0.25, BS * (1.0 + rnd() * 0.06)], t }); x += w / 2; run--; } }
    shapes.forEach((s, k) => { const list = bins[k]; if (!list.length) return; const g = lathe(s.p, phone ? 16 : 26); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => b.t)), 3));
      const m = glsl('attribute vec3 aTint; varying vec3 vN,vW,vP,vT; void main(){ vT=aTint; vP=position; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }', FAR + `uniform float uCap; uniform vec2 uL; varying vec3 vN,vW,vP,vT;
        void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW),P=vec3(${LAMP.map((v) => v.toFixed(2)).join(',')})-vW; float l=length(P); vec3 u=P/l; float f=abs(dot(N,V)); vec3 lamp=uWarm*uLevel*uLamp*22./(l*l+4.);
          float lab0=step(uL.x,vP.y)*step(vP.y,uL.y)*smoothstep(.22,.32,N.z); float through=pow(max(0.,dot(normalize(vec3(-u.x,0.,-u.z+.4)),N)),2.); vec3 c=vT*(lamp*(.10+.55*through+.22*smoothstep(.75,.1,f))+vec3(.030,.055,.045))+lamp*.75*exp(-pow((dot(N,normalize(vec3((u.x<0.?-1.:1.)*max(abs(u.x),.75),0.,.62)))-.985)/.012,2.))*smoothstep(.06,.30,vP.y)*smoothstep(uCap,uCap-.55,vP.y)*(1.-lab0)+lamp*.16*pow(max(0.,dot(N,normalize(u+V))),60.)*step(uL.y,vP.y)+vec3(.06,.16,.13)*moon(vW)*8.*(pow(max(0.,dot(N,normalize(vec3(-.8,.2,.5)))),10.)+.12);
          float lab=step(uL.x,vP.y)*step(vP.y,uL.y)*smoothstep(.22,.32,N.z), lv=(vP.y-uL.x)/(uL.y-uL.x), ink=step(.62,lv)*step(lv,.76)*step(abs(vP.x),.26)+step(.40,lv)*step(lv,.44)*step(abs(vP.x),.30)+step(.26,lv)*step(lv,.30)*step(abs(vP.x),.22)+step(.955,lv)*.6+step(lv,.045)*.6;
          c=mix(c,mix(vec3(.72,.70,.56),vec3(.05,.10,.07),clamp(ink,0.,1.)*.75)*(lamp*(max(0.,dot(N,u))*.7+.12)+vec3(.030,.048,.040)+moon(vW)),lab); c=mix(c,vT*.25*(lamp*.4+vec3(.03,.05,.04))+lamp*.8*pow(max(0.,dot(N,normalize(u+V))),30.),step(uCap,vP.y)*.8); gl_FragColor=vec4(c,1.); }`, { uLamp, uCap: { value: s.cap }, uL: { value: new THREE.Vector2(...s.lab) } });
      const im = new THREE.InstancedMesh(g, m, list.length), o = new THREE.Object3D(); list.forEach((b, i) => { o.position.set(b.at[0], b.at[1], b.at[2]); o.scale.setScalar(b.at[3]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.frustumCulled = false; back.add(im); }); }
  /* her coat, on a hook beside the shelves */
  { const cloth = glsl(FV, NOISE + FAR + `varying vec3 vW,vN; varying vec2 vUv; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 l=lampOn(vW,n)*1.5+uWarm*uLevel*uLamp*.055*(.4+.6*max(0.,dot(n,normalize(vec3(-.8,.1,.55))))); float ao=.45+.55*smoothstep(-.95,.4,vUv.x);
      vec3 c=vec3(.62,.63,.56)*(.94+.10*vn(vW.xy*vec2(9.,3.))); gl_FragColor=vec4(c*(l+vec3(.026,.044,.036)*(.6+.4*n.y)+moon(vW))*ao,1.); }`, { uLamp }, { side: THREE.DoubleSide }), coat = new THREE.Group(); coat.position.set(8.55, 8.55, Z + 0.75); back.add(coat);
    /* a hanging sheet closed into a tube: half width and depth along the length, with folds that grow towards the hem; u.x carries how deep in a fold a point lies */
    const hang = (len, wide, deep, folds, seed, bend = () => 0) => { const NA = phone ? 60 : 110, NV = phone ? 24 : 40, pos = [], uv = [], idx = []; for (let j = 0; j <= NV; j++) { const v = j / NV; for (let i = 0; i <= NA; i++) { const a = i / NA * PI * 2, f = Math.sin(a * folds + seed + Math.sin(v * 3 + seed) * 0.9) * 0.6 + Math.sin(a * (folds * 2 - 1) + seed * 2 + v * 2.2) * 0.4, k = 1 + f * mix(0.03, 0.17, v); pos.push(Math.cos(a) * wide(v) * k + bend(v), -v * len, Math.sin(a) * deep(v) * (k + f * 0.22 * v)); uv.push(f, v); } }
      for (let j = 0; j < NV; j++) for (let i = 0; i < NA; i++) { const p = j * (NA + 1) + i, q = p + NA + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const shoulder = (v) => mix(0.24, 1.52, Math.pow(ease(v, 0, 0.17), 0.8)) + 0.30 * v;
    add(hang(9.3, shoulder, (v) => mix(0.18, 0.50, ease(v, 0, 0.2)) + 0.12 * v, 7, 1.3), cloth, coat, false, false);
    for (const s of [-1, 1]) add(hang(5.9, (v) => mix(0.10, 0.44, ease(v, 0, 0.14)) - 0.10 * v, (v) => mix(0.10, 0.36, ease(v, 0, 0.14)), 4, 2.2 + s, (v) => s * (0.18 * v + 0.10 * Math.sin(v * PI))), cloth, coat, false, false).position.set(s * 1.36, -1.08, 0.16);
    const b = new Batch(S, coat, { cast: false, recv: false }), seam = std({ color: 0x3c4038, roughness: 0.9 }, 0.1); for (let i = 0; i < 4; i++) b.put(cyl(0.075, 0.075, 0.04, 16), seam, [0.17, -2.5 - i * 1.35, 0.62 + i * 0.035], [PI / 2, 0, 0]); b.put(bar([0.02, -1.4, 0.56], [0.03, -9.2, 0.72], 0.014, 6), seam); b.put(bar([0, 0.28, -0.45], [0, 0.10, 0.30], 0.05, 10), brass); b.put(ball(0.09, 14, 10), brass, [0, 0.14, 0.32]);
    for (const s of [-1, 1]) { const l = new THREE.Shape(); l.moveTo(0.05 * s, -1.45); l.lineTo(0.62 * s, -0.62); l.lineTo(0.42 * s, -0.10); l.lineTo(0.10 * s, -0.02); l.closePath(); const g = new THREE.ShapeGeometry(l); g.translate(0, 0, 0.50); add(g, cloth, coat, false, false); } b.flush(); }
  onLayers(lab, FG, MIRROR); onLayers(back, BG, MIRROR); onLayers(rod.mesh, FG, MIRROR); onLayers(top, FG); onLayers(spill, FG); fronts.forEach((m) => onLayers(m, FG));

  return { group: lab, back, air, signed, steam, steamMesh, gauze, flameMesh, storm, notes, flask, flaskMesh: body, inner, rod, flame, caustic, uLamp, book, pencil, drawBook() { drawBook(); sign(); }, head, stone };
}
