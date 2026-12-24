/* AIve · an evening in a room that lives inside your computer.

   Units: 1 = 10 cm. x right, y up, z towards us. Far wall z = -14 (the window she looks at, a town and a bay below it), near wall z = 33
   (the window we leave by), garden z = 35 … 150, ground y = -9. She sits at (2.7, 4.7, -6.1), her back to us; no face anywhere.

   One axis, one take. The camera only ever moves along z:
     t   lan     slowly closer, while five lanterns (five versions) rise from her hands; each of them changes something:
                 v1 the clouds move on, v2 her lamp and the lantern change colour, v2.2 the phone lights up line by line,
                 v3 the houses of the town turn their lights on, v4 small lanterns leave the town
         lean    over her shoulder, until the phone faces us
         phone   it rests; the page lays the real interface over the display
         out     straight back: shoulder, room, window, garden
         night   behind a boy on the path, looking up at the one lit window
     e   once more back: the evening is the picture on a laptop, on a table, its network cable unplugged

   Shapes and their light come from the forge (forged.js): every vertex knows how much of each lamp reaches it.
   Here we only decide the colour and strength of the lamps, so evening can turn to night and her lamp can follow her mood. */

import { createStage, THREE, SURFACE, NOISE, PI, clamp, mix, ease, glide, FG, BG } from '../lab/kit.js';
import { unpack, lamps, surface, hairMesh, breath, BREATH } from './forged.js';
import { sky, curtain, lantern, pile, growth, phone as makePhone } from './evening.js';
import { town } from './town.js';

export const MARKS = { lan: [0.0872, 0.4360], lean: [0.4360, 0.5233], phone: [0.5233, 0.7558], out: [0.7558, 0.9244] };
const V = '?v=4';                                                                      // raise it when a file from the forge changes (the page preloads room.bin with the same number)
/* How the camera is paced. Close to her head and in the window frame the picture changes much faster than elsewhere for the same way
   travelled, so the change was measured frame by frame; the tables turn even steps of "how much changes" into steps of distance. */
const PACE_IN = [0, 0.044, 0.093, 0.140, 0.183, 0.222, 0.256, 0.288, 0.318, 0.349, 0.379, 0.413, 0.454, 0.507, 0.570, 0.635, 0.700, 0.766, 0.842, 0.924, 1];
const PACE_OUT = [0, 0.098, 0.181, 0.254, 0.312, 0.348, 0.383, 0.424, 0.477, 0.545, 0.610, 0.663, 0.720, 0.772, 0.799, 0.821, 0.846, 0.873, 0.906, 0.947, 1];
const pace = (a, p) => { const x = clamp(p) * 20, i = Math.min(19, Math.floor(x)), f = x - i, y = (k) => a[Math.max(0, Math.min(20, k))], m0 = (y(i + 1) - y(i - 1)) / 2, m1 = (y(i + 2) - y(i)) / 2, g = f * f, h = g * f; return clamp((2 * h - 3 * g + 1) * y(i) + (h - 2 * g + f) * m0 + (3 * g - 2 * h) * y(i + 1) + (h - g) * m1); };
const soft = (x, a, b, s) => { const q = clamp((x - a) / (b - a)), v = 1 / (1 - s); return q < s ? v * q * q / (2 * s) : q > 1 - s ? 1 - v * (1 - q) * (1 - q) / (2 * s) : v * (q - s / 2); };      // even speed, gentle start and stop
const TAN = (deg) => Math.tan(deg * PI / 360), rest = () => new Promise((r) => setTimeout(r));

export async function createEvening(canvas, { phone = false, still = false, assets = '', marks = MARKS, paint = null, onLantern = null, onPhone = null, later = true } = {}) {
  const roomFile = unpack(assets + 'room.bin' + V);                                       // starts downloading before anything else happens
  const S = createStage(canvas, { phone, still, assets, fov: 35, near: 0.3, far: 20000, exposure: 1.0, bloom: 0.30, vignette: 0.50, blacks: [0.010, 0.005, 0.018], clear: 0x120a20, shadows: false });
  const { scene, camera, renderer, glsl, add, std, cv, tex, picture, environment, light, view } = S;
  const { geo, info } = await roomFile; await rest();
  const L = { ...lamps(), uDay: { value: 1 }, uAll: { value: 0 }, uDrift: { value: 0 }, uHush: { value: new THREE.Vector4() }, uHushK: { value: 0 } }, C = L.uC.value, P = L.uP.value;
  P[0].set(14.7, 9.6, -7.4); P[1].set(3, 16, -24); P[2].copy(P[1]); P[4].set(...info.phone.c); P[5].set(-3, 34, 16); P[6].set(-10.5, 14, 3);
  environment((panel) => { panel(0xffb27a, 6, 2, 2, 5, 1, -3); panel(0xc77bd8, 1.6, 7, 5, 0, 2, -9); panel(0xf6a58e, 1.4, 7, 1.4, 0, -0.2, -8.9); panel(0x7a55b0, 0.5, 14, 14, 0, 10, 0.01); }, 0x1a0f2a);
  light(new THREE.HemisphereLight(0x8a68b8, 0x3a1c30, 0.5));

  /* ------------------------------------------------------------ the room */
  const evening = new THREE.Group(), room = new THREE.Group(); scene.add(evening); evening.add(room); const mesh = {};
  const put = (n, look = {}, part = geo[n]) => { const m = new THREE.Mesh(part.geo, surface(S, L, part, { noise: NOISE, ...look })); m.frustumCulled = false; room.add(m); return (mesh[n] = m); };
  const WOOD = (k) => `float g1=fbm(vec2(dot(vO,vec3(.30,.05,.30)),dot(vO,vec3(.0,2.6,3.1)))*${k}); a*=.72+.56*g1; a=mix(a,a*vec3(1.05,.93,.86),g1);`;
  const hers = { value: new THREE.Vector4(2.7, 8.7, -6.1, 0) };                            // her breath: where, and how deep right now

  /* her hoodie: a short pile. The cuffs are knitted: vT.x goes around, vT.y is 1…1.9 along the ribs, more than 2 on the rolled edge, below 0 on the sleeve before them */
  const FLEECE = { sheen: [0.50, 1, 0.84, 0.90], breath: hers, body: `vec3 fo=vO.xyz*mat3(.80,.36,-.48,-.60,.48,-.64,0.,.80,.60); float fw_=length(fwidth(vO)), f1=smoothstep(.030,.008,fw_), f2=smoothstep(.012,.003,fw_);
    float fz=(vn(fo.xy*13.)+vn(fo.zy*17.+5.))*.30+(vn(fo.xz*41.+2.)+vn(fo.yx*47.))*.20*f1+(vn(fo.xy*118.)+vn(fo.zx*131.))*.16*f2; a*=.90+.17*fz; h=fz*.022; k=1.;
    float rb=smoothstep(0.,.9,vT.y)*(1.-smoothstep(1.90,2.02,vT.y)), rf=vT.x*30., rw=fwidth(rf), sp=6.2832*fw_/max(rw,1e-4), rib=.5+.5*cos(rf)*smoothstep(2.2,.6,rw)*smoothstep(.030,.044,sp);
    float al=(vT.y-1.)*21., stv=abs(fract(al+abs(fract(rf/6.2832)-.5)*.9)-.5)*2., kn=step(1.001,vT.y)*(1.-smoothstep(1.86,1.89,vT.y)), st=smoothstep(.95,.25,stv)*f1*smoothstep(.5,.12,fwidth(al));
    a*=1.-rb*(.30*pow(1.-rib,1.4)+.10*(1.-st)*f1*kn); h+=rb*(rib*.020+st*.006*kn); float ga=smoothstep(-.42,-.02,vT.y)*(1.-smoothstep(-.02,.0,vT.y)); h+=ga*.050*vn(fo.xy*5.5+3.);` };
  /* her hands: vT is the place on the nail (1 = its outline), further down come the folds over the knuckle */
  const SKIN = { sheen: [0.34, 1, 0.52, 0.42], gloss: [0.02, 18], breath: hers, body: `vec2 q=vT; float m=pow(pow(abs(q.x),2.8)+pow(abs(q.y),2.8),.35714), fw_=max(.06,fwidth(m)*1.5), nl=smoothstep(1.+fw_,1.-fw_,m), fold=exp(-pow((m-1.10)/.10,2.))*smoothstep(.75,-.1,q.y), tip=nl*smoothstep(.70,.86,q.y+.10*q.x*q.x), moon=nl*smoothstep(-.52,-.78,q.y-.34*q.x*q.x);
    float cr=0.; for(int i=0;i<4;i++){ float y0=-2.05-.36*float(i); cr+=exp(-pow((q.y-y0-.10*sin(q.x*2.6+float(i)*2.1))/.080,2.))*(i==1?1.:.55); } cr*=smoothstep(1.4,.4,abs(q.x));
    float po=(vn(vO.xy*31.+vO.z*17.)+vn(vO.zy*37.+9.))*.5; a*=.965+.07*po; a*=1.-.13*fold-.09*cr; a=mix(a,mix(a,vec3(.94,.56,.57),.55),nl); a=mix(a,vec3(.94,.80,.77),moon*.16+tip*.42); h=nl*.0035-fold*.0035-cr*.004; k=1.;`,
    after: 'vec3 Rn=reflect(-V,B); c+=smoothstep(.985,.86,m)*(vec3(1.,.86,.80)*pow(max(0.,dot(Rn,normalize(vec3(.55,.55,.62)))),30.)*.26+vec3(.86,.74,1.)*pow(max(0.,dot(Rn,normalize(vec3(-.35,.72,.60)))),14.)*.09);' };
  const LOCKS = { sheen: [0.10, 1, 0.75, 0.9], breath: hers, uniforms: { uMid: { value: new THREE.Vector3(...info.head) } }, noise: NOISE + 'uniform vec3 uMid;\n', body: 'float an=atan(vO.x-uMid.x,vO.z-uMid.z), ln=vn(vec2(an*38.+vO.y*.35,vO.y*.4))*.5+vn(vec2(an*105.+vO.y*.6,vO.y*.7))*.5; a=mix(vec3(.066,.034,.050),vec3(.185,.088,.105),smoothstep(11.,6.,vO.y))*(.35+2.3*ln*ln)*1.7;' };
  put('hoodie', FLEECE); put('cuffs', FLEECE); put('hands', SKIN); put('haircore', LOCKS); put('head', { ...LOCKS, body: LOCKS.body + 'a=mix(vec3(.60,.35,.31),a,smoothstep(11.2,11.7,vO.y));' });
  put('sheet', { sheen: [0.15, 1, 1, 1], body: 'a*=.97+.05*fbm(vO.xz*2.);' }); put('duvet', { sheen: [0.40, 1, 0.9, 0.95], body: 'float st=smoothstep(.42,.5,abs(fract(vT.x*1.15)-.5)); a=mix(a,vec3(.93,.84,.85),st*.38);' });
  put('pillow1', { sheen: [0.25, 1, 1, 1] }); put('pillow2', { sheen: [0.45, 1, 0.9, 1], body: 'vec2 d=vT*vec2(7.,9.); d.x+=.5*mod(floor(d.y),2.); vec2 f=fract(d)-.5; a=mix(a,vec3(.93,.84,.90),smoothstep(.15,.11,length(f))*.55);' });
  put('throw', { sheen: [0.55, 1, 0.75, 1], side: THREE.DoubleSide, body: 'vec2 kn=vec2(vT.x*4.6,vT.y*5.6); float col=fract(kn.x)-.5; float v=fract(kn.y+abs(col)*1.1); float st=sqrt(max(0.,1.-pow(abs(v-.5)*2.,2.)))*smoothstep(.5,.40,abs(col))*smoothstep(0.,.09,abs(col)); float fa=smoothstep(.9,.25,max(fwidth(kn.x),fwidth(kn.y))); st=mix(.62,st,fa); a*=.55+.62*st; h=st*.09*fa; k=1.;' });
  put('rabbit', { sheen: [0.7, 1, 0.92, 0.9], body: 'a*=.86+.10*vT.x;' });
  const fur = new THREE.Mesh(pile(S, L, geo.rabbit, {}, { per: phone ? 2 : 5 }), surface(S, L, geo.rabbit, { side: THREE.DoubleSide, sheen: [0.75, 1, 0.92, 0.9], body: 'a*=mix(.74,1.14,vT.x);' })); fur.frustumCulled = false; room.add(fur); const blades = fur.geometry.attributes.position.count / 3;
  put('bedframe', { gloss: [0.05, 30], body: WOOD('1.0') }); put('boards', { gloss: [0.05, 30], body: WOOD('1.0') }); put('stand', { gloss: [0.05, 30], body: WOOD('1.2') }); put('shelf', { gloss: [0.04, 30], body: WOOD('1.0') });
  put('wall', { body: 'a*=.955+.09*fbm(vO.xy*.55);' }); put('sides'); put('nearwall'); put('trim', { gloss: [0.03, 24] });
  put('floor', { gloss: [0.05, 26], body: 'float row=floor(vO.x/1.4); float g1=fbm(vec2(vO.z*.16+row*7.3,vO.x*3.2)); a*=(.70+.55*g1)*(.86+.28*h21(vec2(row,floor((vO.z+row*5.3)/13.)))); a*=smoothstep(0.,.03,abs(fract(vO.x/1.4)-.5)*2.);' });
  put('knob', { gloss: [0.35, 14], albedo: [0.62, 0.42, 0.26] }); put('lampbase', { gloss: [0.10, 50], sheen: [0.15, 1, 0.9, 1] }); put('books', { body: 'float bd=smoothstep(.02,.0,abs(fract(vO.y*.9+vC.r*3.)-.18)); a=mix(a,vec3(.75,.62,.45),bd*.45);' }); put('pot', { gloss: [0.06, 30] }); put('stems');
  put('leaves', { side: THREE.DoubleSide, gloss: [0.10, 16], sheen: [0.2, 0.8, 1, 0.8] }); put('rug', { sheen: [0.5, 1, 0.9, 0.95], body: 'float br=vT.x*2.1; float tw=fract(vT.y*vT.x*.9+floor(br)*.37); a=mix(a,mix(vec3(.80,.66,.72),vec3(.52,.36,.56),step(.5,fract(floor(br)*.5))),.8)*(.72+.34*sin(fract(br)*3.1416))*(.86+.2*tw);' }); put('slippers', { sheen: [0.8, 1, 0.85, 0.9] }); put('frame', { gloss: [0.05, 20], body: WOOD('1.4') });
  const hair = hairMesh(S, L, info.hair, { middle: info.head, breath: hers, ...(phone ? { more: 2, width: 0.030 } : {}) }); room.add(hair); await rest();

  /* his own poster hangs on her wall; it takes its light from the wall behind it. The lamp is orange and his violet is violet, so half of the lamp's colour is left out */
  function onWall(w, h, [x, y, z], n, material) {
    const g = new THREE.PlaneGeometry(w, h, n, n), p = g.attributes.position, src = geo.wall.geo, q = src.attributes.position.array, A = src.attributes.aL0.array, B = src.attributes.aL1.array, l0 = new Uint8Array(p.count * 4), l1 = new Uint8Array(p.count * 4), s = new Float32Array(8);
    for (let i = 0; i < p.count; i++) { const X = p.getX(i) + x, Y = p.getY(i) + y; let W = 0; s.fill(0); for (let j = 0; j < q.length / 3; j++) { const d = (q[j * 3] - X) ** 2 + (q[j * 3 + 1] - Y) ** 2; if (d > 2.6) continue; const k = 1 / (d + 0.05); W += k; for (let c = 0; c < 4; c++) { s[c] += A[j * 4 + c] * k; s[c + 4] += B[j * 4 + c] * k; } } for (let c = 0; c < 4; c++) { l0[i * 4 + c] = s[c] / W; l1[i * 4 + c] = s[c + 4] / W; } }
    g.setAttribute('aL0', new THREE.BufferAttribute(l0, 4, true)); g.setAttribute('aL1', new THREE.BufferAttribute(l1, 4, true)); g.translate(x, y, z); const m = new THREE.Mesh(g, surface(S, L, { geo: g, s: geo.wall.s, al: [1, 1, 1] }, material)); m.frustumCulled = false; room.add(m); return m;
  }
  onWall(5.5, 5.5, [16.9, 18.3, -13.86], 6, { body: 'a=texture2D(tMap,vT).rgb;', after: 'c=mix(c,a*dot(E,vec3(.34,.46,.20))*vec3(1.10,1.02,1.12),.66);', noise: 'uniform sampler2D tMap;\n', uniforms: { tMap: { value: picture('cover.jpg') } } });

  /* ------------------------------------------- lamp shade, bulbs, their wire */
  room.add(new THREE.Mesh(geo.shade.geo, glsl('varying vec2 vT; varying vec3 vN,vV; void main(){ vT=uv; vec4 w=modelMatrix*vec4(position,1.); vN=normal; vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', NOISE + `uniform vec3 uC[8]; varying vec2 vT; varying vec3 vN,vV;
    void main(){ float nv=abs(dot(normalize(vN),normalize(vV))); float g=.40+.62*exp(-pow((vT.y-.40)/.34,2.)); float th=vn(vec2(vT.x*620.,vT.y*9.))*.5+vn(vec2(vT.x*40.,vT.y*190.))*.5; g*=.86+.22*th; g*=.72+.28*nv; float rim=smoothstep(.035,.0,vT.y)+smoothstep(.965,1.,vT.y); vec3 c=uC[0]*g*.40; c=mix(c,c*c*.8+c*.25,.35); gl_FragColor=vec4(c*(1.-.45*rim),1.); }`, L, { side: THREE.DoubleSide })));
  { const pts = info.bulbs.map(([x, y, z]) => new THREE.Vector3(x, y + 0.17, z - 0.05)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 5, 0.022, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.055, 0.028, 0.06) }), room, false, false); }
  { const b = new THREE.SphereGeometry(0.075, 10, 8); b.scale(1, 1.45, 1); S.instances(b, glsl('varying float vK; uniform float uTime; void main(){ float i=float(gl_InstanceID); vK=.80+.20*sin(uTime*(.7+fract(i*.37))+i*2.4); gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }', 'uniform vec3 uC[8]; varying float vK; void main(){ gl_FragColor=vec4(uC[3]*vK*3.1+.35,1.); }', L), info.bulbs.map((q) => [...q, 1]), room); }

  /* ------------------------------------------- the windows, their curtains, the world */
  const below = town(S, L, { phone }), uUp = below.userData.uUp; evening.add(sky(S, L), below);
  const DARK = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.10, 0.05, 0.07) });
  const drapes = [curtain(S, L, { x0: -7.2, x1: -3.4, y0: 5.5, y1: 24.2, z: -12.35, folds: 6, seed: 1 }), curtain(S, L, { x0: 13.7, x1: 10.0, y0: 5.5, y1: 24.2, z: -12.35, folds: 5, seed: 4 })]; drapes.forEach((d) => room.add(d));
  const rod = (x, len, y, z) => { const r = add(new THREE.CylinderGeometry(0.09, 0.09, len, 10), DARK, room, false, false); r.rotation.z = PI / 2; r.position.set(x, y, z); }; rod(3, 24.4, 24.35, -12.35); rod(1, 31, 24.35, 32.0);
  const veil = [curtain(S, L, { x0: -13.2, x1: -5.6, y0: 1.2, y1: 24.2, z: 32.0, folds: 9, seed: 2, tint: [0.95, 0.80, 0.80], dense: 0.15 }), curtain(S, L, { x0: 15.2, x1: 7.6, y0: 1.2, y1: 24.2, z: 32.0, folds: 9, seed: 5.5, tint: [0.95, 0.80, 0.80], dense: 0.15 })]; veil.forEach((d) => { d.material.uniforms.uBack.value = 0.5; room.add(d); });

  /* --------------------------------------------------------------- lanterns: where they hang at the end, on wide and on upright screens, each on its cord */
  const TINT = [[1, 0.64, 0.42], [1, 0.50, 0.54], [1, 0.58, 0.66], [1, 0.70, 0.44], [0.90, 0.62, 0.92]], hang = (a) => a.map((q) => new THREE.Vector3(...q)), CEIL = 26.5;
  const REST = hang([[-16, 20.0, -8], [-9.5, 21.8, -3], [-1.5, 20.9, 1.5], [10.5, 21.8, -2], [20.8, 20.0, -6.5]]), REST_TALL = hang([[-5.8, 17.6, -8], [-2.6, 20.6, -3], [2.2, 18.6, 1.5], [6.6, 20.8, -2], [10.4, 17.9, -5]]);
  const lan = TINT.map((c) => { const g = lantern(S, c, phone); g.visible = false; evening.add(g); return g; }), FROM = new THREE.Vector3(info.phone.c[0] - 0.4, info.phone.c[1] + 0.9, info.phone.c[2] + 0.2);
  const cords = lan.map(() => { const m = add(new THREE.CylinderGeometry(0.018, 0.018, 1, 5), DARK, evening, false, false); m.visible = false; return m; });

  /* ------------------------------------------------------------------ phone */
  const UW = 320, [pc, pg] = cv(640, 1388), screen = tex(pc), f = info.phone, ph = makePhone(S, screen), UH = UW * ph.userData.sh / ph.userData.sw; pc.height = Math.round(640 * UH / UW); room.add(ph);
  { const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...f.r), new THREE.Vector3(...f.u), new THREE.Vector3(...f.n)); ph.quaternion.setFromRotationMatrix(m); ph.position.set(...f.c); }
  pg.fillStyle = '#0d0710'; pg.fillRect(0, 0, 640, 1500); function repaint() { pg.setTransform(2, 0, 0, 2, 0, 0); if (paint) paint(pg, UW, UH); screen.needsUpdate = true; S.touch(); }
  repaint();
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => new THREE.Vector3(x * ph.userData.sw / 2, y * ph.userData.sh / 2, ph.userData.z));

  /* What stays sharp while the rest goes out of focus: the phone, her hands, the cuffs (they dissolve into the soft sleeve).
     She sits between us and the phone for a while, so she is also there as a mere shape that hides what is behind her. */
  const ghost = glsl(`${BREATH} void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(breathe((modelMatrix*vec4(position,1.)).xyz),1.); }`, 'void main(){ gl_FragColor=vec4(0.); }', { uBr: hers }, { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 60 });
  const mask = ['hoodie', 'haircore', 'head'].map((n) => new THREE.Mesh(geo[n].geo, ghost)); { const m = hair.material.clone(); const u = hair.material.uniforms; m.uniforms = { ...u, uFar: { value: 1 }, uW: { value: u.uW.value * 0.8 } }; m.colorWrite = false; const g = hair.geometry.clone(); g.setDrawRange(0, g.drawRange.start); g.instanceCount = hair.userData.strands; mask.push(new THREE.Mesh(g, m)); }
  mask.forEach((m) => { m.renderOrder = -5; m.visible = false; m.frustumCulled = false; room.add(m); });
  const sharp = new THREE.Group(); room.add(sharp); let near = [ph, mesh.hands, sharp, ...mask];

  /* Compile a group and carry it over to the graphics card piece by piece, unseen, so that it can appear later without a hitch.
     The card prepares every material once more for each kind of target it is drawn into; on phones the soft background and the picture
     on the laptop are smoothed less than the main picture, so there everything is shown to those two kinds as well. */
  const speck = (samples) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }), main = speck(4), others = phone ? [speck(0), speck(2)] : [], eye = new THREE.PerspectiveCamera(); eye.layers.enableAll();
  async function settle(list, compiled = false, into = main) { if (!compiled) await S.prepare(list); const give = breath(); for (const o of list.isObject3D ? [...list.children] : list) { const v = o.visible; o.visible = true; renderer.setRenderTarget(into); renderer.render(o, eye); renderer.setRenderTarget(null); o.visible = v; await S.drawn(); await give(6); } }
  const indoors = () => [...room.children, ...below.children, ...evening.children.filter((o) => o !== room && o !== below && o !== outside)];

  /* ------------------------------------------- her hands and cuffs for the close look, finer than the ones in the first picture */
  async function buildPaws() {
    const n = await unpack(assets + 'paws.bin' + V), hold = new THREE.Group(), make = (k, look) => { const m = new THREE.Mesh(n.geo[k].geo, surface(S, L, n.geo[k], { noise: NOISE, ...look })); m.frustumCulled = false; hold.add(m); return m; };
    const FADE = { ...FLEECE, after: 'gl_FragColor=vec4(c,smoothstep(1.85,1.20,distance(vW,uP[4]))); return;' }, cuffs = make('cuffs', FLEECE), hands = make('hands', SKIN), fade = ['cuffs', 'sleeves'].map((k) => { const m = make(k, FADE); m.material.transparent = true; m.renderOrder = 3; return m; });
    await settle(hold); const on = closeUp; layer(false); for (const k of ['cuffs', 'hands']) { room.remove(mesh[k]); mesh[k].geometry.dispose(); } room.add(cuffs, hands); mesh.cuffs = cuffs; mesh.hands = hands; sharp.add(...fade); near = [ph, hands, sharp, ...mask]; layer(on); ready.paws = true; S.touch();
  }

  /* ------------------------------------------- the garden, the front of the house, the boy.
     They are fetched after the first picture stands, and are ready long before anyone can scroll that far. */
  const N = { ...lamps(), uDay: L.uDay }, NC = N.uC.value; N.uP.value[0].set(1, 13.5, 33); N.uP.value[1].set(-520, 620, 580); N.uP.value[6].set(1, 13, 33);
  const outside = new THREE.Group(); outside.visible = false; evening.add(outside); const out = {}, hairs = [hair], his = { value: new THREE.Vector4(0, 0, 0, 0) }; let boy = [];
  async function buildGarden() {
    const n = await unpack(assets + 'night.bin' + V), put2 = (k, look = {}) => { const m = new THREE.Mesh(n.geo[k].geo, surface(S, N, n.geo[k], { noise: NOISE, ...look })); m.frustumCulled = false; outside.add(m); return (out[k] = m); }; his.value.set(n.info.boy[0], n.info.boy[1] + 11.6, n.info.boy[2], 0); await rest();
    put2('front', { body: 'float bq=vO.y/1.15, bw=max(.07,fwidth(bq)*1.3), bd=fract(bq); a*=.90+.14*vn(vec2(vO.x*.35,floor(bq)*7.1)); a*=1.-.50*(.07/bw)*(1.-smoothstep(0.,bw,min(bd,1.-bd)));' });
    const EDGE = { breath: his, after: 'c+=uC[0]*vec3(1.,.82,.72)*pow(1.-nv,2.2)*.010; c=min(c,vec3(.98,.80,.76));' }; for (const k of ['casing', 'box', 'plinth', 'vine', 'trunk', 'stalks']) put2(k); for (const k of ['boyneck', 'boyhead', 'boyhands', 'soles', 'shoes', 'boycap']) put2(k, EDGE); put2('paper', { ...EDGE, side: THREE.DoubleSide }); for (const k of ['casing', 'box']) out[k].material.uniforms.uS0.value.x *= 0.42; put2('leavesOpen', { gloss: [0.05, 20] });
    put2('cores', { body: 'float lf=vn(vO.xy*3.1+vO.z)*.6+vn(vO.zy*4.3)*.4; a*=.30+1.1*lf*lf;' });
    put2('roof', { body: 'float rw=floor(vO.y*.9); a*=.75+.5*h21(vec2(floor(vO.x*.7+rw*.5),rw));' }); put2('ground', { body: 'a*=.70+.6*fbm(vO.xz*.35);' }); put2('stones', { body: 'a*=.80+.35*fbm(vO.xz*.9);' });
    put2('boyhoodie', { sheen: [0.6, 0.9, 0.8, 1], ...EDGE }); put2('boypants', { sheen: [0.22, 0.8, 0.8, 1], ...EDGE, body: 'a*=.88+.24*vn(vec2(dot(vO.xz,vec2(9.,5.)),vO.y*3.));' });
    const pick = (q, f) => { const ids = []; for (let i = 0; i < q.N; i++) if (f(q.P[i * 4], q.P[i * 4 + 1], q.P[i * 4 + 2])) ids.push(i); const c = (a, A) => { const r = new A(ids.length * 4); ids.forEach((j, i) => { for (let k = 0; k < 4; k++) r[i * 4 + k] = a[j * 4 + k]; }); return r; }; return { N: ids.length, P: c(q.P, Float32Array), D: c(q.D, Float32Array), L: c(q.L, Uint8Array), s: q.s }; };
    const byWindow = (x, y, z) => x > -19 && x < 15 && z < 38.6 && y > -8, lv = n.info.leaf; n.info.near = pick(lv, byWindow); n.info.leaf = pick(lv, (x, y, z) => !byWindow(x, y, z));
    for (const [k, from, kind] of [['leaf', 'leaf', 'leaf'], ['near', 'near', 'near'], ['flowers', 'flowers', 'flower'], ['grass', 'grass', 'grass']]) outside.add((out[k] = growth(S, N, n.info[from], kind))); for (const k of ['leaf', 'near', 'flowers']) out[k].material.uniforms.uS0.value.x *= 0.45;      // near: the ones we pass right by, folded along the middle
    const bh = hairMesh(S, N, n.info.hair, { middle: n.info.boyhead, breath: his, air: 0.045, width: 0.024, more: phone ? 2 : 3, few: 1, spread: 0.05, color: [0.045, 0.026, 0.038], tip: [0.075, 0.042, 0.055] }); bh.userData.far(1); outside.add(bh); hairs.push(bh); boy = ['paper', 'boyneck', 'boyhead', 'boyhands', 'soles', 'shoes', 'boycap', 'boyhoodie', 'boypants', 'stalks'].map((k) => out[k]).concat(bh);
    await settle(outside); ready.garden = true;
  }

  /* ------------------------------------------- the table with the laptop */
  const K = lamps(), KC = K.uC.value; K.uP.value[0].set(0, 1.2, 0); K.uP.value[1].set(-5.6, 5, 0.6); K.uP.value[6].set(0, 2, 2);
  const desk = new THREE.Group(); desk.visible = false; scene.add(desk); let lap = null, eve = null, net = null;
  const inner = new THREE.PerspectiveCamera(); inner.layers.set(FG);
  const sizeEve = () => { const q = renderer.getSize(new THREE.Vector2()), px = renderer.getPixelRatio(), rw = Math.min(phone ? 2048 : 2560, Math.round(px * Math.max(q.x, q.y * 1.6))); if (eve.width === rw) return false; eve.setSize(rw, Math.round(rw / 1.6)); return true; };      // the picture on the laptop, as sharp as the screen it is seen on
  function letters() {                                         // what stands on the keys: one small picture for all of them. rows: the letters, how wide the first key is, how wide the row
    const w = 1024, h = 400, [c, g] = cv(w, h), z = [-0.800, -0.690, -0.505, -0.320, -0.135, 0.050]; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [['··············', 1, 14], ['`1234567890-=', 1, 14.5], [' QWERTYUIOP[]\\', 1.5, 14.5], [" ASDFGHJKL;'", 1.75, 14.5], [' ZXCVBNM,./', 2.25, 14.5]].forEach(([row, first, all], j) => { let x = 0; g.font = `500 ${j ? 27 : 20}px Helvetica Neue, Arial, sans-serif`; [...row].forEach((q, i) => { const k = i ? 1 : first; g.fillText(q, (x + k / 2) / all * w, ((z[j] + z[j + 1]) / 2 + 0.80) / 1.035 * h); x += k; }); });
    return tex(c, false);
  }
  async function buildDesk() {
    S.later(true); const wood = S.bake(phone ? 1024 : 2048, phone ? 1024 : 2048, SURFACE.walnut); S.later(false); const give = breath(); await S.baked(() => give(4));
    const d = await unpack(assets + 'desk.bin' + V), put3 = (k, look = {}) => { const m = new THREE.Mesh(d.geo[k].geo, surface(S, K, d.geo[k], { noise: NOISE, ...look })); m.frustumCulled = false; desk.add(m); return m; }; await rest();
    const GRAIN = { noise: NOISE + 'uniform sampler2D tWood;\n', uniforms: { tWood: { value: wood } } }, PLANK = 'float pk=floor((vO.z+3.6)/2.9), jo=abs(fract((vO.z+3.6)/2.9)-.5)*2.; a=texture2D(tWood,vec2(vO.x*.085+pk*.37,vO.z*.085+pk*.21)).rgb; a=mix(vec3(.300,.196,.150),a*vec3(1.95,2.15,2.35),.62)*(.92+.16*h21(vec2(pk,3.))); a*=1.-.55*smoothstep(1.-.012,1.,jo);';
    put3('table', { ...GRAIN, body: PLANK, gloss: [0.07, 22], sheen: [0.06, 1, 1, 1] }); put3('edge', { ...GRAIN, body: PLANK }); put3('backwall', { body: 'a*=.95+.10*fbm(vO.xy*.7);' });
    // the trackpad is a hair-thin line in the metal; the notch to open the lid is a shallow dent in the front edge
    put3('base', { gloss: [0.12, 26], sheen: [0.10, 1, 1, 1], body: 'vec2 pd=abs(vO.xz-vec2(0.,.660))-vec2(.60,.325); float rr=length(max(pd,0.))+min(max(pd.x,pd.y),0.)-.035, lw=.0035+fwidth(rr), up=smoothstep(.6,.95,N.y); a*=1.-.42*up*smoothstep(lw,0.,abs(rr)); a*=1.+.05*up*step(rr,0.); a*=.97+.05*vn(vO.xz*140.); a*=1.-.45*smoothstep(1.050,1.075,vO.z)*smoothstep(.31,.27,abs(vO.x))*smoothstep(.12,.17,vO.y);' });
    put3('lid', { gloss: [0.12, 26] }); put3('keys', { gloss: [0.07, 20], sheen: [0.30, 1, 0.84, 1], noise: NOISE + 'uniform sampler2D tKeys;\n', uniforms: { tKeys: { value: letters() } }, body: 'float le=texture2D(tKeys,vec2((vO.x+1.335)/2.67,1.-(vO.z+.80)/1.035)).a*step(.9,N.y); a=mix(a,vec3(.62,.54,.66),le*.62);' }); put3('bezel', { gloss: [0.03, 60] }); put3('hinge');
    net = new THREE.Group(); const cord = [put3('cable', { sheen: [0.25, 1, 1, 1], gloss: [0.07, 30] }), put3('boot', { gloss: [0.05, 30] }), put3('plug', { gloss: [0.5, 60], sheen: [0.7, 1, 1, 1], body: 'a*=.75;' }), put3('latch', { gloss: [0.4, 60], sheen: [0.6, 1, 1, 1] }), put3('pins', { gloss: [0.9, 30] })];
    const vase = new THREE.Vector3(...d.info.vase); { const p = d.geo.stalk.geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.60) p.setXYZ(i, vase.x + (p.getX(i) - vase.x) * 1.26 + 0.012, p.getY(i), vase.z + (p.getZ(i) - vase.z) * 1.26); }      // water shows the stems a little wider and shifted
    put3('stalk', { gloss: [0.05, 20] }); put3('leafs', { side: THREE.DoubleSide, gloss: [0.06, 16] });
    const s = d.info.screen; eve = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: phone ? 2 : 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: S.aniso });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), glsl('varying vec2 vT; varying vec3 vW; void main(){ vT=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', 'uniform sampler2D tE; uniform float uK; varying vec2 vT; varying vec3 vW; void main(){ vec3 c=texture2D(tE,vT).rgb*(1.+.30*uK); vec3 V=normalize(cameraPosition-vW); float g=smoothstep(.42,.60,vT.x*.6+vT.y*.5)*smoothstep(.95,.60,vT.x*.6+vT.y*.5); c+=vec3(.05,.035,.06)*g*uK*.35; gl_FragColor=vec4(c,1.); }', { tE: { value: eve.texture }, uK: { value: 0 } }));
    face.frustumCulled = false; const n = new THREE.Vector3(...s.n), u = new THREE.Vector3(...s.u), r = new THREE.Vector3().crossVectors(u, n); face.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, n)); face.position.set(...s.c); desk.add(face);
    // the glass with his flowers: a thick foot, water to a third, and the lit screen in its side
    put3('blooms', { side: THREE.DoubleSide, sheen: [0.55, 1, 0.8, 0.82], body: 'a=mix(a*vec3(1.02,.72,.68),a*1.08+.05,smoothstep(.0,.85,vT.x)); a*=.80+.28*vT.y; a*=.93+.10*vn(vec2(vT.x*3.,vT.y*40.+atan(vO.x,vO.z)*9.));' });
    const prof = [[0, 0.05], [0.24, 0.05], [0.275, 0.028], [0.285, 0.0], [0.30, 0.0], [0.33, 0.045], [0.322, 0.20], [0.30, 0.45], [0.258, 0.78], [0.262, 0.90], [0.282, 0.985], [0.276, 0.995], [0.268, 0.985]].map(([x, y]) => new THREE.Vector2(x, y));
    const GLASS = (extra) => glsl('varying vec3 vN,vV; varying float vY; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=mat3(modelMatrix)*normal; vV=cameraPosition-w.xyz; vY=position.y; gl_Position=projectionMatrix*viewMatrix*w; }', `uniform vec3 uC[8]; varying vec3 vN,vV; varying float vY; void main(){ vec3 N=normalize(vN),V=normalize(vV); if(dot(N,V)<0.) N=-N; float nv=dot(N,V), f=pow(1.-nv,2.4); vec3 R=reflect(-V,N);
      float scr=smoothstep(.62,.80,-R.x)*smoothstep(-.02,.10,R.y)*smoothstep(.60,.46,R.y)*smoothstep(-.75,-.35,R.z), win=pow(max(0.,dot(R,normalize(vec3(-.72,.62,.10)))),70.); ${extra} }`, K, { transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 56), GLASS('vec3 c=uC[0]*(.10*f+.050*scr)+uC[1]*(.075*f+.62*win)+uC[2]*.16*f; float foot=smoothstep(.065,.03,vY), lip=smoothstep(.972,.99,vY), wa=smoothstep(.606,.594,vY); c+=foot*(uC[0]*.030+uC[1]*.012)+lip*(uC[0]*.07+uC[1]*.05); c+=wa*(uC[0]*.008+uC[1]*.005)*(1.+f); gl_FragColor=vec4(c,.03+.42*f+.18*foot+.30*lip+.06*wa+.10*scr);')); glass.position.copy(vase); glass.renderOrder = 6;
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.283, 48).rotateX(-PI / 2).translate(0, 0.60, 0), GLASS('float e=pow(1.-nv,3.); gl_FragColor=vec4(uC[0]*(.030+.16*e)+uC[1]*(.012+.06*e)+uC[2]*.10*e,.16+.40*e);')); water.position.copy(vase); water.renderOrder = 5; desk.add(water, glass);
    lap = { face, c: new THREE.Vector3(...s.c), n, w: s.w, h: s.h }; const was = evening.visible; await settle(desk); net.add(...cord); desk.add(net); evening.visible = was; sizeEve(); renderer.setRenderTarget(eve); renderer.clear(); renderer.setRenderTarget(null); await settle(room, true); if (others[1]) await settle([...indoors(), ...outside.children], true, others[1]); ready.desk = true;
  }
  const ready = { paws: false, garden: false, desk: false }; let gate = 0.44;              // on a slow line the camera waits in the room until the garden has arrived

  /* ----------------------------------------------------------------- camera
     Distances are measured from just behind the phone (Z0) and change by equal ratios, so coming close and leaving feel steady. */
  const Z0 = -9.0, dist = (a, b, s) => a * Math.pow(b / a, s), pos = new THREE.Vector3(), at = new THREE.Vector3(), tmp = new THREE.Vector3(), PC = new THREE.Vector3(...f.c), PN = new THREE.Vector3(...f.n), PU = new THREE.Vector3(...f.u);
  const pose = { p: new THREE.Vector3(), a: new THREE.Vector3(), fov: 35, sx: 0, sy: 0, k: 0 }, lean = [0, 0], leanTo = [0, 0];                    // lean: with a mouse the camera gives way a few centimetres, so near things move against far ones
  function shot(now) {                                        // where the camera is inside the evening
    const { t, aspect } = now, tall = aspect < 1.05, M = marks;
    const wide = tall ? mix(50, 56, clamp((0.62 - aspect) / 0.2)) : 2 * Math.atan(TAN(35) * Math.max(1, 1.6 / aspect)) * 180 / PI;
    let near_ = glide(t, 0.0, M.lan[1]), close = pace(PACE_IN, soft(t, ...M.lean, 0.24)), back = Math.min(gate, clamp((t - M.out[0]) / (M.out[1] - M.out[0])));
    if (still) { near_ = 0; close = t > (M.lean[0] + M.lean[1]) / 2 ? 1 : 0; back = t > (M.out[0] + M.out[1]) / 2 ? 1 : 0; }
    // A: the room   B: the phone   N: the night
    const zA = mix(tall ? 31 : 29, tall ? 26 : 21.5, near_), D = 4.75, uw = tall ? Math.min(0.86 * now.W, 400) : now.H < 520 ? 240 : Math.max(322, 0.356 * now.H), uh = uw * ph.userData.sh / ph.userData.sw, phoneFov = 2 * Math.atan(ph.userData.sw * now.H / uw / 2 / D) * 180 / PI, bz = PC.z + PN.z * D, by = PC.y + PN.y * D;
    const dA = zA - Z0, dB = bz - Z0, dN = (tall ? 128 : 150) - Z0 + (still ? 0 : 5 * ease(t, M.out[1], 1)), s = close * (1 - back);
    const linger = (p) => p - 0.50 / (2 * PI) * (Math.sin(2 * PI * (p - 0.545)) - Math.sin(-2 * PI * 0.545));      // leaving: it slows down once, where the whole room with its five lanterns is in view
    const d = back > 0 ? dist(dB, dN, still ? 1 : pace(PACE_OUT, linger(soft(back, 0, 1, 0.20)))) : dist(dA, dB, close), k = back > 0 ? 1 - ease(Math.log(d / dB), 0, Math.log(30 / dB)) : close;      // k: how much we belong to the phone
    const o = back > 0 ? ease(Math.log(d), Math.log(52), Math.log(dN)) : 0;                                                                    // o: how much we belong to the night
    const xA = tall ? 2.6 : mix(0, 1.4, near_), xN = tall ? -5 : -18, yN = 4;
    const near1 = ease(k, 0, 0.55), side = (tall ? 1.2 : 2.6) * Math.sin(PI * clamp(k)), look = Math.pow(near1, 0.8), over = back > 0 ? 3.4 * ease(d, 60, 86) * (1 - ease(d, 92, 128)) : 0;      // over: well above the boy's head when we pass him
    pose.p.set(mix(mix(xA, xN, o), PC.x, near1) + side, mix(mix(13.2, yN, o), by, k) + 0.9 * Math.sin(PI * clamp(k)) + over, Z0 + d); { const w = 1 - ease(k, 0.15, 0.85); pose.p.x += 0.60 * w * lean[0]; pose.p.y += 0.28 * w * lean[1]; }
    pose.a.set(mix(mix(xA, xN, o), PC.x, look), mix(mix(12.7, yN, o), PC.y, look), mix(-16, PC.z, look));
    pose.fov = mix(mix(wide, tall ? 46 : wide, o), phoneFov, k);                                                    // uw: how wide the display is on the visitor's screen, never so small that it cannot be read; in a low window its lower end runs out of the picture
    pose.sx = mix(mix(tall ? 0 : -0.03, tall ? 0 : 0.02, o), tall ? 0 : -0.19, k); pose.sy = mix(mix(tall ? -0.14 - 0.055 * ease(aspect, 0.48, 0.57) * (1 - ease(aspect, 0.62, 0.72)) : 0, tall ? -0.21 : -0.20, o), tall ? 0.40 - uh / 2 / now.H : Math.min(0, 0.5 - (now.H < 520 ? 56 : 78) / now.H - uh / 2 / now.H), k);
    pose.k = k; pose.o = o; pose.s = s; pose.d = d; pose.back = back; pose.tall = tall; pose.narrow = tall && uw > 0.72 * now.W; return pose;
  }

  /* ------------------------------------------------------------------ frame */
  const set = (arr, i, r, g, b, k) => arr[i].setRGB(r * k, g * k, b * k), MOODS = { calm: [1, 0.50, 0.26, 1], play: [1, 0.36, 0.46, 1.05], cold: [0.36, 0.50, 1, 0.72], hurt: [0.62, 0.36, 0.72, 0.55] };
  let mood = 'calm', closeUp = false, skip = 0, tail = 0, free = 0.5, quietBox = null; const lampNow = [...MOODS.calm], ray = new THREE.Vector3();
  const layer = (on) => { if (on === closeUp) return; closeUp = on; evening.traverse((o) => o.layers.set(on ? BG : FG)); near.forEach((n) => n.traverse((o) => o.layers.set(FG))); mask.forEach((m) => { m.visible = on; }); sharp.visible = on; };      // the cuffs are then in both pictures: sharp at the hand, dissolving into the soft sleeve
  sharp.visible = false;
  const lens = (cam, q, aspect, full) => {                      // the same lens as view(), as an explicit frustum; full: the whole laptop picture around it
    const n = 0.3, h = Math.tan(q.fov * PI / 360) * n, w = h * aspect, cx = 2 * w * q.sx, cy = -2 * h * q.sy, W = full ? Math.max(w, h * full) : w, H = full ? Math.max(h, w / full) : h;
    cam.projectionMatrix.makePerspective(cx - W, cx + W, cy + H, cy - H, n, 20000); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.position.copy(q.p); cam.up.set(0, 1, 0); cam.lookAt(q.a); cam.updateMatrixWorld(); };
  const hush = (q, W, H, e) => {                                // no stars behind the words of the night: their box on the page, carried over to the sky
    const k = quietBox ? ease(q.o, 0.90, 1) * (1 - ease(e, 0.04, 0.16)) : 0; L.uHushK.value = k; if (k <= 0) return; const v = Math.tan(q.fov * PI / 360), z = q.p.z + 521, X = (x) => (q.p.x + ((x / W + q.sx) * 2 - 1) * v * W / H * z) / 550, Y = (y) => (q.p.y + (1 - (y / H + q.sy) * 2) * v * z - 13.2) / 550, [x0, y0, x1, y1] = quietBox;
    L.uHush.value.set((X(x0) + X(x1)) / 2, (Y(y0) + Y(y1)) / 2, (X(x1) - X(x0)) / 2, (Y(y0) - Y(y1)) / 2); };

  const ctl = S.run((dt, now) => {
    const { t, aspect, W, H } = now; if (ready.garden && gate < 1) { gate = still ? 1 : Math.min(1, gate + Math.max(dt, 0.001) * 0.45); if (t > marks.out[0]) S.touch(); else gate = 1; } const e = gate < 1 ? 0 : now.e; if (!still) { const p = 1 - Math.exp(-dt * 2.4); let d = 0; for (const i of [0, 1]) { const x = leanTo[i] - lean[i]; lean[i] += x * p; d = Math.max(d, Math.abs(x)); } if (d > 0.004 && pose.k < 0.98) S.touch(); }
    const q = shot(now), M = marks, px = S.renderer.getPixelRatio();
    const lc = (t - M.lan[0]) / (M.lan[1] - M.lan[0]) * 5; let on = 0, up = 0;                                                       // lc: 0 … 5, one per lantern

    /* evening → night, the clouds, the lights of the town, her lamp */
    const day = still ? (q.back > 0.5 ? 0 : 1) : (1 - 0.17 * ease(lc, 0.05, 1) - 0.21 * ease(lc, 1, 5)) * (1 - ease(t, M.phone[0], M.out[0] + 0.085)); L.uDay.value = day;
    L.uDrift.value = still ? 0 : 0.085 * ease(lc, -0.1, 1.05) + 0.10 * t; L.uAll.value = still ? +(lc >= 3) : ease(lc, 3.12, 3.74); uUp.value = still ? 1.4 * +(lc >= 4) : Math.max(0, (lc - 4.10) * 0.95);
    hers.value.w = still ? 0 : 0.062 * Math.sin(now.clock * 1.35 + 0.35 * Math.sin(now.clock * 1.35)); his.value.w = still ? 0 : 0.050 * Math.sin(now.clock * 1.55 + 1);
    const goal = lc > 1.0 && lc < 2.0 ? (lc < 1.16 ? MOODS.calm : lc < 1.46 ? MOODS.play : lc < 1.80 ? MOODS.cold : MOODS.calm) : MOODS[mood], pull = still ? 1 : 1 - Math.exp(-dt * 2.6); let moving = 0;
    for (let i = 0; i < 4; i++) { const d = goal[i] - lampNow[i]; lampNow[i] += d * pull; moving = Math.max(moving, Math.abs(d)); }
    const by = ease(q.k, 0.5, 1), pulse = still ? 0 : [2.30, 2.56].reduce((s, c) => s + Math.exp(-(((lc - c) / 0.045) ** 2)), 0);      // by: close to the phone her lamp and the display reach further into the soft dark; pulse: a line has just arrived
    set(C, 0, lampNow[0], lampNow[1], lampNow[2], 4.6 * lampNow[3] * mix(1, 2.1, by));
    set(C, 1, mix(0.17, 0.30, day), mix(0.13, 0.20, day), mix(0.46, 0.62, day), mix(0.42, 1.30, day)); set(C, 2, mix(0.62, 1, day), mix(0.20, 0.42, day), mix(0.40, 0.34, day), mix(0.55, 2.1, day));
    set(C, 3, 1, 0.60, 0.32, 1.35); set(C, 4, 1, 0.50, 0.74, mix(2.4, 7.0, ease(q.k, 0.3, 1)) * (1 + 2.6 * pulse)); set(C, 5, 0.16, 0.10, 0.24, mix(0.46, 0.40, day) * mix(1, 2.1, by));

    /* five thoughts rise from the phone as paper lanterns: small, then large beside her, then up under the ceiling */
    const view_ = Math.tan(q.fov * PI / 360), stageD = 23, sx = q.tall ? 0.5 : 0.205, sy = q.tall ? 0.315 : 0.455, R = q.tall ? Math.min(0.40 * aspect, 0.235) : H < 520 ? 0.30 : Math.min(0.215, 0.145 * aspect);
    tmp.set(q.p.x + (sx - 0.5 + q.sx) * 2 * view_ * aspect * stageD, q.p.y - (sy - 0.5 + q.sy) * 2 * view_ * stageD, q.p.z - stageD); let show = null;
    lan.forEach((g, i) => {
      const c = lc - i, r = still ? +(c > 0) : ease(c, -0.02, 0.25), l = still ? +(c >= 1) : ease(c, 0.93, 1.20), cord = cords[i], ud = g.userData; g.visible = r > 0.002; cord.visible = l > 0.985; if (!g.visible) return;
      const bob = still ? 0 : Math.sin(now.clock * 0.7 + i * 1.9), big = R * 2 * view_ * stageD, rise = Math.pow(r, 0.62), drift = Math.pow(r, 1.8);                 // up beside her first, then over to the free wall
      pos.set(mix(FROM.x, tmp.x, drift), mix(FROM.y, tmp.y, rise) + Math.sin(r * PI) * 1.4, mix(FROM.z, tmp.z, r)); pos.lerp((q.tall ? REST_TALL : REST)[i], l); pos.y += bob * mix(0.10, 0.05, l) * r + Math.sin(l * PI) * 1.2; pos.x += 0.10 * Math.sin(now.clock * 0.43 + i) * r * (still ? 0 : 1);
      const size = mix(mix(0.10, big, Math.pow(r, 1.35)), 1.4, l); g.position.copy(pos); g.scale.setScalar(size); g.rotation.set(0.03 * bob, 0.25 * Math.sin(now.clock * 0.2 + i * 2) * (still ? 0 : 1), 0.04 * bob);
      const tail = ease(r, 0.55, 1) * (1 - ease(l, 0, 0.35)); ud.mid.visible = ud.tiny.visible = tail > 0.03; ud.mid.scale.setScalar(0.17 * tail + 1e-4); ud.tiny.scale.setScalar(0.085 * tail + 1e-4); ud.u.uGlow.value = mix(0.75, 1, r); if (cord.visible) { const y0 = pos.y + size * 0.9; cord.position.set(pos.x, (CEIL + y0) / 2, pos.z); cord.scale.y = CEIL - y0; }
      if (i === 1) { const m = 0.85 * (1 - l); ud.u.uTint.value.setRGB(mix(TINT[1][0], lampNow[0], m), mix(TINT[1][1], lampNow[1] + 0.12, m), mix(TINT[1][2], lampNow[2] + 0.12, m)); }      // v2: the lantern has her mood too
      const here = r * (1 - l); on = Math.max(on, here); up += l; if (here > 0.02) { const k = still ? 1 : ease(c, 0.15, 0.26) * (1 - ease(c, 0.90, 0.98)); if (!show || here > show.here) { ray.copy(pos); show = { i, k, c, here, p: ray.clone(), size, tint: ud.u.uTint.value }; } }
    });
    { const a = show ? show.tint : lan[0].userData.u.uTint.value, k = 0.52 * on; set(C, 6, a.r, a.g * 0.92, a.b * 0.86, 1); if (show) { P[6].copy(show.p); L.uMv.value.set(show.size * show.size, still ? 0 : 1.5 * on, q.tall ? 0.25 * k : k * Math.pow(on, 3)); } else L.uMv.value.set(0, 0, 0); set(C, 7, 1, 0.58, 0.46, 0.115 * up); }      // what it sheds on its way (worked out) and at its place beside her (from the forge)

    /* wind: a breath of air in the room, more of it at the open window */
    const air = still ? 0.3 : 0.42 + 0.22 * Math.sin(now.clock * 0.31) + 0.12 * Math.sin(now.clock * 0.83 + 2); drapes.forEach((d) => { d.material.uniforms.uWind.value = air * 0.7; }); veil.forEach((d) => { d.material.uniforms.uWind.value = air * 1.6; d.visible = q.back > 0.2 || e > 0; });
    outside.visible = ready.garden && q.back > 0 && q.p.z > 24; { const z = q.p.z; hair.userData.far(z > 90 ? 2 : z > 17 ? 1 : 0); lan.forEach((g) => g.userData.far(z > 60)); fur.visible = z < 118 && q.k < 0.8; fur.geometry.setDrawRange(0, 3 * Math.round(blades * (1 - (phone ? 0.3 : 0.6) * ease(z, 45, 95)))); if (ready.garden) { boy.forEach((m) => { m.visible = z > 73; }); for (const k of ['ground', 'grass', 'stones']) out[k].visible = z > 78; } for (const k of ['rug', 'slippers', 'duvet', 'cuffs', 'hands', 'books', 'leaves', 'stems', 'pot', 'shelf', 'floor', 'knob']) mesh[k].visible = z < 95; }
    if (outside.visible) { set(NC, 0, lampNow[0], mix(0.56, lampNow[1], 0.4), mix(0.38, lampNow[2], 0.4), 17.0); set(NC, 1, 0.46, 0.42, 0.86, 0.34); set(NC, 2, 0.24, 0.16, 0.42, mix(0.50, 1.1, day)); set(NC, 3, 0.13, 0.07, 0.17, 0.34); }
    hush(q, W, H, e);

    /* the table */
    const table = e > 0 && ready.desk; desk.visible = table;
    if (table) {
      layer(false); const fresh = sizeEve(), rh = eve.height;
      lens(inner, q, aspect, 1.6); const a = still ? +(e > 0.35) : glide(e, 0.0, q.tall ? 0.90 : 0.80);
      if (fresh || now.moved !== 0 || a < 0.02 || skip++ % (a > 0.99 ? 6 : 3) === 0) { evening.visible = true; desk.visible = false; hairs.forEach((h) => { h.material.uniforms.uPix.value = 2 / rh; }); renderer.setRenderTarget(eve); renderer.setClearColor(0x120a20, 1); renderer.clear(); renderer.render(scene, inner); renderer.setRenderTarget(null); desk.visible = true; }
      evening.visible = false; net.scale.x = q.tall ? -1 : 1; net.position.set(q.tall ? -2.45 : 0, 0, q.tall ? 0.75 : 0);                       // upright screens show less of the table: the plug comes closer, and the cable leaves on the other side, away from the words
      const lit = ease(a, 0.05, 0.8); set(KC, 0, 0.62, 0.36, 0.74, mix(1.55, 7.6, lit)); set(KC, 1, 1, 0.56, 0.32, 6.6 * lit); set(KC, 2, 0.42, 0.26, 0.55, 0.75 * lit); set(KC, 3, 0.12, 0.07, 0.17, 0.35);
      // from exactly in front of the display to the whole table
      const fv = q.tall ? 40 : 32, th = Math.tan(fv * PI / 360), d0 = aspect >= 1.6 ? lap.w / (2 * th * aspect) : lap.h / (2 * th), top = Math.max(0.40, Math.min(0.74, free)), fw = Math.min(0.75, (0.925 - top) / (0.80 * aspect)), d1 = q.tall ? 3.12 / (fw * 2 * th * aspect) : 7.75 * Math.max(1, 1.45 / aspect);
      const dd = dist(d0, d1, a), r = ease(a, 0.10, 1); at.copy(lap.c).lerp(tmp.set(q.tall ? 0.05 : 0.10, q.tall ? 0.8 : 0.98, 0.15), r); pos.copy(lap.n).lerp(tmp.set(q.tall ? -0.27 : -0.06, 0.30, 0.95), r).normalize(); camera.position.copy(at).addScaledVector(pos, dd); camera.position.x += 0.20 * r * lean[0]; camera.position.y += 0.08 * r * lean[1]; camera.up.set(0, 1, 0); camera.fov = fv; camera.lookAt(at); lap.face.material.uniforms.uK.value = r;
      view((q.tall ? -0.045 : -0.152) * r, (q.tall ? 0.5 - (top + 0.925) / 2 : -0.085) * r + (q.tall ? tail : 0));
      if (onLantern) onLantern(null); if (onPhone) onPhone(null);
      return { glow: mix(0.30, 0.24, r), every: 2, quiet: still };
    }
    evening.visible = true; hairs.forEach((h) => { h.material.uniforms.uPix.value = 2 / (H * px); });
    camera.fov = q.fov; camera.position.copy(q.p); camera.up.set(0, 1, 0); camera.lookAt(q.a); view(q.sx, q.sy);

    /* on the way to the phone the lens lets go of the world, then of the room, at last of her */
    const haze = ease(q.k, 0.20, 0.84); layer(haze > 0.004); if (closeUp) { mask.forEach((m) => { m.visible = q.k < 0.70; }); if (q.narrow) { const s = -1.25 * ease(q.k, 0.92, 1); for (const m of [mesh.hands, sharp]) m.position.copy(PU).multiplyScalar(s); } else for (const m of [mesh.hands, sharp]) m.position.set(0, 0, 0); } else mesh.hands.position.set(0, 0, 0);      // narrow screens: the phone fills the width, her thumbs move down out of the picture
    ph.userData.frame.envMapIntensity = mix(1.1, 2.6, ease(q.k, 0.50, 0.86));                       // small in the picture, a bright thin rim would only flicker
    if (onPhone) { if (q.k > 0.9) { const c4 = corners.map((c) => { tmp.copy(c); ph.localToWorld(tmp); tmp.project(camera); return [(tmp.x * 0.5 + 0.5) * W, (0.5 - tmp.y * 0.5) * H]; }); onPhone({ c: c4, k: ease(q.k, 0.955, 0.995), rest: q.k > 0.9995 }); } else onPhone(null); }
    if (onLantern) { if (show && show.k > 0.001) { tmp.copy(show.p).project(camera); onLantern({ i: show.i, k: show.k, c: still ? 1 : show.c, x: (tmp.x * 0.5 + 0.5) * W, y: (0.5 - tmp.y * 0.5) * H, r: show.size / (2 * view_ * (q.p.z - show.p.z)) * H }); } else onLantern(null); }
    return { glow: 0.30, back: closeUp, blur: haze * 1.7, every: q.k > 0.99 ? 3 : 2, quiet: still || (q.k > 0.9995 && moving < 0.004) };
  }, {
    follow: 4,
    fonts() { repaint(); },
    warmUp(on) { lan.forEach((g) => { g.visible = on; }); cords[0].visible = on; if (on) { layer(true); layer(false); } },
  });

  /* what comes after the first picture. Someone who opens the page far down gets the night first, and the picture appears standing still */
  const start = ctl.start.bind(ctl), warm = ctl.warm.bind(ctl), seek = ctl.set.bind(ctl); let first = 0, firstE = 0; ctl.set = (t, e = 0) => { first = t; firstE = e; seek(t, e); };
  const step = async (what, make) => { if (!ready[what]) try { await make(); } catch (err) { console.warn('AIve: a part of the evening could not be loaded', err); } };
  ctl.warm = async () => { if (first > marks.out[0]) { await step('garden', buildGarden); if (ready.garden) gate = 1; if (firstE > 0) await step('desk', buildDesk); } await warm(); };
  ctl.start = () => { start(); if (later) (async () => { await new Promise((r) => setTimeout(r, 250)); await step('paws', buildPaws); if (others[0]) await settle(indoors(), true, others[0]); await step('garden', buildGarden); await step('desk', buildDesk); })(); };
  ctl.build = async () => { await buildPaws(); await buildGarden(); await buildDesk(); gate = 1; };          // for tests: everything at once
  ctl.tail = (k, f) => { if (k !== tail || f !== free) { tail = k; free = f; S.touch(); } };                          // upright screens: f = where the closing words end (share of the height), k = how far the page has scrolled on since; the picture goes with it
  ctl.hush = (box) => { quietBox = box; S.touch(); };                                                                // where the words of the night stand on the screen: [left, top, right, bottom]
  ctl.lean = (x, y) => { leanTo[0] = clamp(x, -1, 1); leanTo[1] = clamp(y, -1, 1); if (!still && pose.k < 0.98) S.touch(); };                 // the mouse, -1 … 1 from the middle of the window
  ctl.repaint = repaint; ctl.mood = (m) => { mood = m; S.touch(); }; ctl.size = { UW, UH };
  return ctl;
}
