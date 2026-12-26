/* Stock Agent · five pens, one sheet. One take.

   1 unit = 1 cm. The recorder stands at the back of a long table by the window; its paper runs over the nose, falls onto the
   table and comes towards you: under a cutting wheel, under two stamps, under a reading lens, into a computer.
   Scrolling feeds the paper and nothing else moves it. Everything on the sheet belongs to a place s along it (paper.js),
   everything on the table to a place z; the pens are at z = 0.

   The page owns the list of acts (their names and lengths); the camera, the light and the feed hang on it:
     title      the machine in the morning light, five fresh lines
     five       down to the pens
     pen1…pen5  from one to the next; a slat of light goes with them
     gap        the fourth pen lifts, the others go on, the paper under it stays white
     ride       along with that gap, over the nose, down to the table
     cut        the lines end, the wheel comes down, the sheet becomes two strips
     one, two   two stamps, twice: for the first company, for the second
     lens       the same spot in everyday words and, under the glass, in figures
     screen     the strips run into a computer and come up as the product
   Then e = 0…1: back to the machine. The pens are up, the sheet is white, one stamp. */

import { createStage, THREE, PI, clamp, mix, ease, glide } from '../lab/kit.js';
import { createLook, DUSK } from './look.js';
import { buildRecorder, penX, SHEET, PITCH } from './recorder.js';
import { createPaper, ribbon, way_, pLid, pRod, LIFT, LANES, RISE, LID, ROD } from './paper.js';
import { createRoom } from './desk.js';
import { buildCutter, buildStamps, buildLens, buildLaptop, buildRod, GLASS, WHEEL, LAPTOP, RAISED } from './tools.js';
import { createPrint, uvOf } from './print.js';

/* where things stand (z), and which piece of the sheet belongs to them (s) */
const CUT = 57, STAMP = 90, READ = 108, pOf = (z) => way_.pAt(z), pCut = pOf(CUT), pStamp = pOf(STAMP), pRead = pOf(READ), pRise = pOf(RISE);
const EDGE = 4, ONE = 25, TWO = 57, HEAD = 8, PLAIN = 93, PAGE = 113, PRINT = 25.9 / LAPTOP.sw, LONG = LAPTOP.sh * PRINT, TALL = 938 / 742;              // the first cut; the places for the stamps (the second one beside the gap); the names of the strips; the sentence; the page that goes into the computer: printed a little smaller, so that it fits between the holes; one screen of it; so much taller than the screen it is (page.jpg)
const SPOT = [-6.2, -10.0], lie = 0.05, APART = 1.15, DIES = [-5.8, 9.7];                    // the figures for the reading glass, seen from the sentence; how high the paper lies; how far the strips move aside; the two stamps
const TOUCH = EDGE + pCut, FIRST = ONE + pStamp, SECOND = TWO + pStamp, LENS = PLAIN + pRead, pTop = pLid + 0.83, LAST = PAGE + LONG * TALL + pTop, CLOSE = LAST + 8, pClose = pOf(38), END = CLOSE - pClose;

/* a smooth way through keys [[time, value | [values]], …]: stops where two keys say the same, never swings beyond them */
function through(keys) {
  const n = keys.length, T = keys.map((k) => k[0]), V = keys.map((k) => [].concat(k[1])), m = V[0].length, D = V.map(() => new Array(m).fill(0));
  for (let c = 0; c < m; c++) { const s = []; for (let i = 0; i < n - 1; i++) s.push((V[i + 1][c] - V[i][c]) / Math.max(1e-6, T[i + 1] - T[i]));
    for (let i = 1; i < n - 1; i++) { const a = s[i - 1], b = s[i], h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i]; if (a * b > 0) { const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; D[i][c] = (w1 + w2) / (w1 / a + w2 / b); } } }
  const out = new Array(m);
  return (t) => { let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = Math.max(1e-6, T[i + 1] - T[i]), u = clamp((t - T[i]) / h), a = (1 + 2 * u) * (1 - u) * (1 - u), b = u * (1 - u) * (1 - u) * h, c = u * u * (3 - 2 * u), d = u * u * (u - 1) * h; for (let k = 0; k < m; k++) out[k] = V[i][k] * a + D[i][k] * b + V[i + 1][k] * c + D[i + 1][k] * d; return m > 1 ? out : out[0]; };
}

export const ACTS = [['title', 42], ['toFive', 104], ['five', 80], ['to1', 42], ['pen1', 54], ['to2', 30], ['pen2', 54], ['to3', 30], ['pen3', 54], ['to4', 30], ['pen4', 54], ['to5', 30], ['pen5', 74], ['toGap', 52], ['gap', 180], ['ride', 116], ['cut', 156], ['one', 104], ['feed', 50], ['two', 110], ['toLens', 104], ['lens', 134], ['toScreen', 126], ['screen', 146]];

export function createStock(canvas, { phone = false, still = false, assets = '', acts = ACTS, free = () => canvas.clientHeight, onHud = null, debug = null } = {}) {      // free: how high the space for the words is; on a phone the picture is higher, it reaches behind the bars of the browser
  const S = createStage(canvas, { phone, still, assets, budget: phone ? clamp(innerWidth * innerHeight * 2.6, 1.3e6, 2.6e6) : 2.6e6, fov: 28, near: 1, far: 900, exposure: 1.0, bloom: 0.10, glowFrom: 1.6, vignette: 0.20, blacks: [0.0006, 0.0008, 0.0010], clear: 0xd9dcdd, shadows: false, smooth: 0 });
  const { scene, camera } = S, L = createLook(S, { phone }), { W, G } = L, D = debug || {};

  /* without motion every act is one picture: a journey belongs to the act before it, then to the one after it */
  const VIEW = { title: 0.5, five: 0.6, gap: 0.96, cut: 0.42, one: 0.8, two: 0.8, lens: 0.85, screen: 0.85 }, frozen = (t) => { let i = acts.findIndex(([k]) => t < when[k][1]); if (i < 0) i = acts.length - 1; const [k] = acts[i]; if (k === 'pen5') return at(k, 0.8); if (k in VIEW || /^pen/.test(k)) return at(k, VIEW[k] ?? 0.6); const n = acts[t < at(k, 0.5) || i === acts.length - 1 ? i - 1 : i + 1][0]; return at(n, n === 'pen5' ? 0.8 : VIEW[n] ?? 0.6); };
  /* the acts as times, 0…1 */
  const total = acts.reduce((s, a) => s + a[1], 0), when = {}; { let x = 0; for (const [k, n] of acts) when[k] = [x / total, (x += n) / total]; }
  const at = (k, f = 0) => mix(when[k][0], when[k][1], f);

  /* what metal, enamel, glass and wet ink see: a tall window on the left with its bars, a pale ceiling, the room behind you */
  S.environment((panel) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) panel(0xeaf3ff, 9.5, 2.5, 2.1, -8.5, 1.1 + j * 2.35, -3.4 + i * 2.75);
    panel(0xdfe9f4, 0.95, 18, 14, 0, 11, 0.01); panel(0xcfdae4, 0.75, 16, 9, 0, 3, -10); panel(0xd9d3c8, 0.55, 18, 16, 0, -6, 0.02);
    panel(0xb9b6ae, 0.42, 9, 9, 10, 3, 1); panel(0xa9adb0, 0.30, 14, 9, 0, 3, 11); panel(0xffffff, 1.7, 2.2, 6.5, 8.5, 4.2, 6.5);
  }, 0x23272b, 0.02);
  G.tRoom.value = scene.environment;

  /* ------------------------------------------------------------- materials */
  const clear = (fs, u = {}, extra = {}) => L.glsl(/* glsl */`varying vec3 vP,vN,vO,vC; void main(){ vO=position; vec4 p=vec4(position,1.); vec3 n=normal; vC=vec3(1.);
    #ifdef USE_INSTANCING
      p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vC=instanceColor;
    #endif
    vec4 w=modelMatrix*p; vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`, 'varying vec3 vP,vN,vO,vC; ' + fs, u, extra);
  /* glass is only seen by what it reflects; the front of the machine carries two slim streaks from a door somewhere behind you */
  const glassy = (front) => clear(/* glsl */`uniform float uFront; void main(){ vec3 V=normalize(cameraPosition-vP),N=normalize(vN); float nv=abs(dot(N,V)), f=.04+.96*pow(1.-nv,mix(4.,5.,uFront)); vec3 R=reflect(-V,N); float a=R.x/max(R.z,.2)+R.y*.55;
      vec3 c=room(R,.04)*f*1.15+vec3(.05,.065,.062)*pow(1.-nv,2.)*(1.-uFront)+uFront*(vec3(.010,.014,.013)+vec3(.80,.88,1.)*(smoothstep(.045,.030,abs(a-.60))+.6*smoothstep(.016,.007,abs(a-.70)))*(.075+f*1.2)); gl_FragColor=vec4(film(c,0.).rgb,.045+f*.55); }`, { uFront: { value: front } }, { ...L.CLEAR });
  const plates = [], print = createPrint(S), shown = { tPage: { value: null }, uUp: { value: 2 } };
  const M = {
    enamel: L.solid({ color: 0x23282a, rough: 0.50, coat: 0.7, coatRough: 0.24, dim: 1 }), black: L.solid({ color: 0x17191a, rough: 0.42, coat: 0.8, coatRough: 0.14 }),
    steel: L.solid({ color: 0xc4c8ca, metal: 1, rough: 0.26, brush: 1, dim: 1 }), knob: L.solid({ color: 0xd2d6d8, metal: 1, rough: 0.22, brush: 4, env: 1.1 }), spun: L.solid({ color: 0xc9cdcf, metal: 1, rough: 0.24, brush: 5 }),
    brass: L.solid({ color: 0xe0c084, metal: 1, rough: 0.25, dim: 1 }), alu: L.solid({ color: 0xc6c5c1, metal: 1, rough: 0.48, env: 1.1 }), pad: L.solid({ color: 0xb8b7b3, metal: 1, rough: 0.5 }), keys: L.solid({ color: 0x1b1d1f, rough: 0.62 }),
    case: L.solid({ color: 0xe2e4e0, rough: 0.62, dim: 2 }), rubber: L.solid({ color: 0x101112, rough: 0.8 }), mark: L.solid({ color: 0xd8dad6, rough: 0.6 }), ink: L.solid({ rough: 0.34, coat: 1, coatRough: 0.08 }),
    plate: (map, i) => (plates[i] = L.solid({ map, metal: 1, rough: 0.30, brush: 1, env: 1.15 })),
    glass: glassy(1), bottle: glassy(0),
    liquid: clear(/* glsl */`void main(){ vec3 V=normalize(cameraPosition-vP),N=normalize(vN); float nv=abs(dot(N,V)); vec3 T=pow(vC+.004,vec3(.32+1.05*nv)); float through=.35+.65*smoothstep(-.8,.9,N.x*.7-N.z*.2); vec3 c=T*room(vec3(0.,.3,1.),1.)*(.45+.75*through); c+=room(reflect(-V,N),.05)*(.02+.4*pow(1.-nv,5.)); gl_FragColor=film(c,lens(length(cameraPosition-vP))); }`),
  };
  /* under the reading glass: the ray is bent as by a thin lens, more at the rim, and finds the figures printed below the sentence; when the sentence itself runs through under the glass, that is what you see */
  const under = { tPro: { value: print.pro }, uFeed: { value: 0 }, uHead: { value: new THREE.Matrix3() }, uSpot: { value: new THREE.Vector4() }, uAside: { value: APART }, uWords: { value: null }, uWordsT: { value: null } };
  M.reading = clear(/* glsl */`uniform sampler2D tPro,tPrint; uniform float uFeed,uAside; uniform mat3 uHead; uniform vec4 uSpot,uWords,uWordsT;
    float grid(vec2 p, vec2 w, float n){ vec2 a=p+.5*w, b=p-.5*w, i=(floor(a)+min(fract(a)*n,1.)-floor(b)-min(fract(b)*n,1.))/(n*w); return 1.-(1.-i.x)*(1.-i.y); }
    void main(){ vec3 V=normalize(cameraPosition-vP),N=normalize(vN),A=uHead[1]; vec2 q=vO.xz/${GLASS.r.toFixed(2)}; float r=length(q), rim=pow(r,6.); vec3 d=-V; float down=-dot(d,A); vec3 slope=(d+A*down)/down; vec3 push=(uHead[0]*q.x+uHead[2]*q.y)*(.40+.075*rim); vec3 col=vec3(0.); vec3 where_=vP;
      for(int i=0;i<3;i++){ vec3 e=-A+slope-push*(1.+(float(i)-1.)*.011*(.2+r*r)); vec3 X=vP+e*((vP.y-.06)/max(.05,-e.y)); if(i==1) where_=X; vec2 s=vec2(X.x+uAside,uFeed-(X.z+${(pRead - READ).toFixed(3)})); vec2 a=(s-uSpot.xy)/uSpot.zw*.5+.5; float t=(max(abs(a.x-.5),abs(a.y-.5))<.5)?textureLod(tPro,a,.4).r:0.; vec2 b=(s-uWords.xy)/uWords.zw; if(max(abs(b.x),abs(b.y))<1.) t=max(t,textureLod(tPrint,mix(uWordsT.xy,uWordsT.zw,b*.5+.5),1.).r); col[i]=t; }
      vec2 s=vec2(where_.x+uAside,uFeed-(where_.z+${(pRead - READ).toFixed(3)})); vec2 w=max(fwidth(s),vec2(.004)); float k=max(grid(s/.5,w/.5,34.)*.62,grid(s/2.5,w/2.5,96.));
      vec3 paper=vec3(.880,.862,.806); paper=mix(paper,paper*vec3(.40,.74,.63),k); float off=abs(where_.x); if(off>15.2||off<uAside) paper=vec3(.39,.32,.24); vec3 dye=mix(paper,vec3(.018,.024,.030),col*.95);
      float sunny=window_(where_)*open_(where_,vec3(0.,1.,0.))*gather(where_); vec3 c=dye*(uSunC*uSun.y*sunny+room(vec3(0.,1.,0.),1.)*(.78+.16*(1.-r)));
      c*=mix(1.,.42,smoothstep(.90,1.,r)); c+=vec3(.02,.05,.045)*smoothstep(.80,1.,r)*.5; float nv=max(dot(N,V),0.), f=.04+.96*pow(1.-nv,5.); vec3 R=reflect(-V,N); c+=room(R,.02)*f*.9; vec3 N2=normalize(mix(A,N,-1.)); c+=room(reflect(-V,normalize(A*2.-N)),.04)*.035;
      gl_FragColor=film(c,lens(length(cameraPosition-where_))); }`, under);
  M.screen = clear(/* glsl */`uniform sampler2D tPage; uniform float uUp; void main(){ vec3 V=normalize(cameraPosition-vP),N=normalize(vN); vec2 u=vec2(vO.x/${LAPTOP.sw.toFixed(1)}+.5,vO.y/${LAPTOP.sh.toFixed(1)}+.5); float v=1.-u.y+uUp; vec3 c=v<${TALL.toFixed(4)}?texture2D(tPage,vec2(u.x,1.-v/${TALL.toFixed(4)})).rgb:vec3(.896,.871,.799);
      float nv=max(dot(N,V),0.); c=pow(c,vec3(1.55))*1.45; c+=room(reflect(-V,N),.06)*(.008+.4*pow(1.-nv,5.)); gl_FragColor=film(c,lens(length(cameraPosition-vP))); }`, shown);

  /* --------------------------------------------------------------- the table */
  const rec = buildRecorder(S, M, { fine: phone ? 0.7 : 1 }); W.add(rec.group); L.casts(rec.group); for (const m of [...rec.pens, rec.pane]) m.layers.disable(3); rec.group.traverse((o) => { if (o.name === 'bottles' || o.name === 'liquids') o.layers.disable(3); });
  const paper = createPaper(S, L, { phone }), P = paper.U; 
  const room = createRoom(S, L, { phone });

  /* once the wheel has been there, the sheet is two strips: right behind it they rise and lean apart, then they lie side by side, and at the end of the table they come together again and go up */
  const cut = { front: -1 }, hump = (p, a, b) => { const u = clamp((p - a) / (b - a)); return Math.sin(u * PI) ** 2 * (1 - 0.35 * Math.cos(u * PI)); };
  function bend(p, x, side, q, a) {
    const open = p > pCut ? ease(cut.front - p, 0, 16) : 0, near = ease(p, pRise - 4, pRod - 6); if (open <= 0 && near <= 0) return;
    const first = hump(p, pCut - 0.6, pStamp - 6.5), w = 14 - Math.abs(x), R = open * 0.40 * first, H = open * 2.3 * first, X = mix(open * APART * ease(p, pCut, pCut + 13), 0.21, near);
    q.x = side * (14 + X - w * (1 - (1 - Math.cos(R)) * 1.4 * w / 14)); q.y += H + Math.sin(R) * w * (0.28 + 0.72 * w / 14);
    const arc = 0.5 * Math.sin(w / 14 * PI) * hump(p, pRise + 4, pRod - 1); q.y -= Math.cos(a) * arc; q.z += Math.sin(a) * arc;      // hanging free, a strip is a little hollow
  }
  const rows = [], put = (a, b, d) => { for (let p = a; p < b - 1e-6; p += d) rows.push(p); }; put(-12.8, 5, 1.6); put(5, 31, phone ? 0.62 : 0.42); put(31, pCut - 1, 2.6); put(pCut - 1, pStamp - 5, phone ? 1.4 : 0.9); put(pStamp - 5, pRise - 5, 2.6); put(pRise - 5, pRod - 3, phone ? 2 : 1.35); put(pRod - 3, pRod + 2.4, 0.2); put(pRod + 2.4, pLid + 1.6, 1.2); rows.push(pLid + 1.6);
  const sheet = ribbon(W, paper.mat, { rows, columns: phone ? 6 : 9, bend }); sheet.halves.forEach((h) => L.casts(h.mesh));

  /* what stands further down the table is built and made ready after the first picture is there (furnish, below) */
  const further = new THREE.Group(); let made = false, cutter = null, stamps = null, glass = null, laptop = null; const pause = () => new Promise((ok) => setTimeout(ok, 16));
  const pieces = [
    () => { cutter = buildCutter(M); cutter.group.position.z = CUT; further.add(cutter.group); }, () => { stamps = buildStamps(M, { at: DIES }); stamps.group.position.z = STAMP; further.add(stamps.group); },
    () => { glass = buildLens(M); further.add(glass.group); }, () => { further.add(buildRod(M, ROD).group); laptop = buildLaptop(M, { lean: LID.lean }); laptop.group.position.z = LID.z; further.add(laptop.group); },
  ];

  /* what is printed on the sheet: a tile of print.js, middle x, middle s, width, height, colour, turned by, by which hand (paper.js) */
  const marks = [], mark = (tile, x, s, w, h, hex, turn = 0, hand = 1) => { const i = marks.length; P.uMark.value[i].set(x, s, w / 2, h / 2); P.uMarkT.value[i].copy(uvOf(tile)); const c = new THREE.Color(hex); P.uMarkC.value[i].set(c.r, c.g, c.b, 0); P.uMarkR.value[i].set(Math.cos(turn), Math.sin(turn), hand, 0); marks.push(i); return Object.assign((k, wet = 0) => { P.uMarkC.value[i].w = k; P.uMarkR.value[i].w = wet; }, { at: P.uMark.value[i], from: P.uMarkT.value[i] }); };
  const GREEN = '#07433d', VIOLET = '#432a78', GREY = '#262a30', [d1, d2] = [DIES[0] + APART, DIES[1] - APART];                    // the strips have moved aside a little; on the sheet the stamps are a little further in
  const mMissing = mark('missing', -1.2, 52.4, 2.7, 2.16, VIOLET, 0.03);                                    // the first mark belongs to the fourth line and goes with it (paper.js)
  const m1 = mark('business', d1, ONE, 7.9, 5.06, GREEN, 0.022), m2 = mark('price', d2, ONE, 7.9, 5.06, GREY, -0.016), m3 = mark('business', d1, TWO, 7.9, 5.06, GREEN, -0.014), m4 = mark('none', d2, TWO, 7.9, 5.06, VIOLET, 0.02);
  const mEnd = mark('end', 0, END, 19, 8.33, VIOLET, -0.022), mPlain = mark('plain', -6.5, PLAIN, 11.2, 8.47, '#16191d', 0, 0), n1 = mark('meadow', d1 - 1.03, ONE - 3.5, 5.85, 1.2, GREY, 0, -1), n2 = mark('orchard', d1 - 1.03, TWO - 3.5, 5.85, 1.2, GREY, 0, -1);
  const h1 = mark('left', -5.7, HEAD, 6.4, 1.786, GREEN, 0, -2), h2 = mark('right', 8.1, HEAD, 6.4, 1.786, GREY, 0, -2); for (const m of [mPlain, n1, n2, h1, h2]) m(1);
  under.uSpot.value.set(SPOT[0], PLAIN + SPOT[1], phone ? 2.28 : 2.5, phone ? 2.28 : 2.5); under.uWords.value = mPlain.at; under.uWordsT.value = mPlain.from; M.reading.uniforms.tPrint = P.tPrint;
  P.uPage.value.set(PAGE, LONG * TALL, LAPTOP.sw * PRINT, 1); P.uLane.value.set(pCut - LANES.from, pCut - LANES.till);

  /* ------------------------------------------------------------ the feed */
  const feed = through([[0, 0], [at('title', 1), 3], [at('five'), 9], [at('five', 1), 12.5], [at('pen1'), 14.6], [at('pen1', 1), 19], [at('pen2'), 20.6], [at('pen2', 1), 25], [at('pen3'), 26.8], [at('pen3', 1), 31.4], [at('pen4'), 33.4], [at('pen4', 1), 38], [at('pen5'), 40.2], [at('pen5', 1), 46], [at('gap', 0.03), 47.5], [at('gap', 0.70), 55.3], [at('gap', 1), 55.9], [at('cut', 0.06), TOUCH], [at('cut', 0.52), TOUCH + 21], [at('one', 0.15), FIRST], [at('one', 0.5), FIRST + 0.02], [at('one', 1), FIRST + 2.2], [at('two', 0.12), SECOND], [at('two', 0.45), SECOND + 0.02], [at('two', 1), SECOND + 2], [at('lens', 0), LENS - 0.7], [at('lens', 1), LENS + 0.3], [at('toScreen', 0.80), PAGE + 2 + pTop], [at('screen', 0.22), LAST], [1, LAST]]);

  /* ----------------------------------------------------------- the camera
     a pose = [x, y, z it looks at, distance, degrees to the right, degrees up, lens, slide x, slide y, focus, blur] */
  const wide = [
    [at('title'), [2.5, 8, 2, 121, -27, 21, 28, -0.21, 0, 119, 0.85, 0.075]], [at('title', 1), [2.5, 8, 2, 118, -26.4, 21, 28, -0.21, 0, 116, 0.85, 0.075]],
    [at('five'), [0.6, 9.4, -3.5, 60, -14, 20, 29, -0.205, 0, 60, 0.45]], [at('five', 1), [0.8, 9.3, -3.4, 57, -12, 19.5, 29, -0.205, 0, 57, 0.45]],
    [at('pen1'), [-7.9, 8.6, 0.6, 26.5, -13, 27, 32, 0, 0.05, 27, 0.9, 0.12]], [at('pen1', 1), [-7.8, 8.6, 0.6, 25.8, -15, 27, 32, 0, 0.05, 26.4, 0.9, 0.12]],
    [at('pen2'), [-4.4, 8.6, 0.6, 26.5, -13, 27, 32, 0, 0.05, 27, 0.9, 0.12]], [at('pen2', 1), [-4.3, 8.6, 0.6, 25.8, -15, 27, 32, 0, 0.05, 26.4, 0.9, 0.12]],
    [at('pen3'), [0.5, 8.6, 0.6, 26.5, -13, 27, 32, 0, 0.05, 27, 0.9, 0.12]], [at('pen3', 1), [0.7, 8.6, 0.6, 25.8, -15, 27, 32, 0, 0.05, 26.4, 0.9, 0.12]],
    [at('pen4'), [5.8, 8.6, 0.6, 26.5, -15, 27, 32, 0, 0.05, 27, 0.9, 0.12]], [at('pen4', 1), [5.8, 8.6, 0.6, 25.8, -17, 27, 32, 0, 0.05, 26.4, 0.9, 0.12]],
    [at('pen5'), [9.0, 8.6, 0.6, 26.5, -17, 27, 32, 0, 0.05, 27, 0.9, 0.12]], [at('pen5', 1), [9.2, 8.6, 0.6, 25.8, -19, 27, 32, 0, 0.05, 26.4, 0.9, 0.12]],
    [at('gap', 0.03), [6.4, 9.2, 0.8, 21, -27, 20, 32, 0, 0.11, 21, 1.2, 0.10]], [at('gap', 0.34), [6.3, 9.2, 1.2, 21.5, -26, 21, 32, 0, 0.11, 21.5, 1.2, 0.10]], [at('gap', 0.84), [6.1, 8.5, 3.6, 27.5, -23, 27, 32, 0, 0.125, 27, 1.2, 0.10]], [at('gap', 1), [6.1, 8.5, 3.7, 27.8, -22.5, 27.4, 32, 0, 0.125, 27.3, 1.2, 0.10]],
    [at('ride', 0.55), [2.0, 3.6, 28, 52, -13, 36, 31, -0.15, 0, 51, 0.9, 0.02]],
    [at('cut', 0.02), [0.4, 1.2, CUT - 3.5, 47, -15, 38, 31, -0.19, 0, 46, 1, 0.02]], [at('cut', 0.5), [0.4, 1.2, CUT + 2.5, 47, -13, 36, 31, -0.19, 0, 46, 1, 0.02]],
    [at('one', 0.0), [1.0, 1.4, STAMP + 3.4, 52, -11, 40, 30, -0.186, 0, 51.5, 0.9, 0.09]], [at('two', 1), [1.0, 1.4, STAMP + 3.8, 50, -9, 41, 30, -0.186, 0, 49.5, 0.9, 0.09]],
    [at('lens', 0.02), [-3.4, 1.6, READ + 5.4, 50, -9, 46, 30, -0.185, 0, 52, 1, 0.10]], [at('lens', 1), [-3.4, 1.6, READ + 5.8, 48, -6, 47, 30, -0.185, 0, 50, 1, 0.10]],
    [at('toScreen', 0.52), [-6, 8, 150, 84, -30, 33, 30, -0.13, 0, 84, 0.9, 0.02]],
    [at('screen', 0.0), [1.2, 15.6, LID.z + 1, 86, -20, 13.5, 30, -0.205, 0, 84.5, 1, 0.09]], [at('screen', 0.45), [1.2, 16.2, LID.z + 1, 76, -15, 14, 30, -0.222, 0, 74.5, 1, 0.09]], [1, [1.2, 16.2, LID.z + 1, 74, -14, 14, 30, -0.222, 0, 72.5, 1, 0.09]],
  ];
  /* an upright screen has its own shots: the paper runs down the picture, towards you and into the words */
  const tall = [
    [at('title'), [4.4, 4, 13, 178, -13, 27, 34, 0, 0.018, 172, 0.7, 0.09]], [at('title', 1), [4.4, 4, 13, 174, -12.5, 27, 34, 0, 0.018, 168, 0.7, 0.09]],
    [at('five'), [0.6, 9.2, 0.5, 104, -13, 21, 34, 0, 0.15, 103, 1.1, 0.06]], [at('five', 1), [0.6, 9.2, 0.5, 100, -12, 20.5, 34, 0, 0.15, 99, 1.1, 0.06]],
    ...[[-8.5, -14], [-4.3, -14], [0.6, -15], [5.9, -16], [9.7, -17]].flatMap(([x, az], i) => [[at('pen' + (i + 1)), [x, 9.6, -1.2, 36, az, 16, 34, 0, 0.155, 38, 1.9, 0.10]], [at('pen' + (i + 1), 1), [x + 0.1, 9.6, -1.2, 35, az - 1.5, 16, 34, 0, 0.155, 37, 1.9, 0.10]]]),
    [at('gap', 0.03), [6.2, 9.7, 0.6, 38, -27, 15, 34, 0, 0.15, 38, 1.6, 0.08]], [at('gap', 0.34), [6.2, 9.4, 1.0, 39, -25, 17, 34, 0, 0.15, 39, 1.6, 0.08]], [at('gap', 0.84), [6.0, 8.6, 3.2, 50, -20, 27, 34, 0, 0.15, 50, 1.2, 0.08]], [at('gap', 1), [6.0, 8.6, 3.3, 51, -19.5, 27.4, 34, 0, 0.15, 51, 1.2, 0.08]],
    [at('ride', 0.55), [1.0, 3.4, 30, 92, -9, 40, 34, 0, 0.10, 91, 0.8, 0.05]],
    [at('cut', 0.02), [0.8, 1.2, CUT - 5, 93, -10, 42, 34, 0, 0.15, 92, 0.9, 0.05]], [at('cut', 0.46), [0.8, 1.2, CUT + 0.5, 95, -9, 41, 34, 0, 0.15, 94, 0.9, 0.05]],
    [at('cut', 0.74), [0.6, 2, 78, 112, -8, 43, 34, 0, 0.13, 112, 0.8, 0.04]],
    [at('one', 0.0), [1.25, 1.4, STAMP + 5.9, 88, -6, 45, 34, 0, 0.088, 87, 0.8, 0.07]], [at('two', 1), [1.25, 1.4, STAMP + 6.3, 86, -5, 46, 34, 0, 0.088, 85, 0.8, 0.07]],
    [at('lens', 0.02), [-6.2, 1.6, READ + 4.8, 64, -6, 48, 34, 0, 0.15, 66, 0.9, 0.09]], [at('lens', 1), [-6.2, 1.6, READ + 5.2, 61, -4, 49, 34, 0, 0.15, 63, 0.9, 0.09]],
    [at('toScreen', 0.52), [-3, 8, 150, 132, -24, 37, 34, 0, 0.10, 132, 0.7, 0.05]],
    [at('screen', 0.0), [0.4, 15.5, LID.z + 3, 144, -17, 15, 34, 0, 0.17, 142, 0.9, 0.07]], [1, [0.4, 15.5, LID.z + 3, 137, -13, 15, 34, 0, 0.17, 135, 0.9, 0.07]],
  ];
  const line = (list) => through(list.map(([t, p]) => [t, [...p.slice(0, 3), Math.log(p[3]), ...p.slice(4, 9), Math.log(p[9]), p[10], p[11] ?? 0.02]])), wideAt = line(wide), tallAt = line(tall);
  const ending = (list, rest) => line([[0, list[list.length - 1][1]], ...rest]), wideEnd = ending(wide, [[0.42, [-6, 8, 96, 182, -27, 30, 29, -0.12, 0, 182, 0.8, 0.03]], [1, [3, 4, 21, 148, -26, 27, 28, -0.215, 0, 145, 0.8, 0.10]]]), tallEnd = ending(tall, [[0.42, [-4, 6, 92, 250, -20, 36, 34, 0, 0.06, 250, 0.7, 0.04]], [1, [4.4, 4, 22, 196, -14, 30, 34, 0, 0.135, 192, 0.7, 0.10]]]);
  /* the lists above are made for 1.6 : 1 and for a phone; a window of another shape stands a little nearer or further away */
  const fit_ = (p, upright, { aspect, W: w, H: h }, first, t, e) => {
    const k = upright ? Math.pow(0.462 / aspect, 0.72) : aspect < 1.6 ? Math.pow(1.6 / aspect, 0.8) : 1; p[3] += Math.log(k); p[9] += Math.log(k); if (upright) { const read = ease(t, at('toLens', 0.5), at('lens')) * (1 - ease(t, at('toScreen'), at('toScreen', 0.5))), broad = read * clamp((aspect - 0.75) / 0.15), up = clamp((740 - h) / 1400, 0, 0.08), far = 0.1 * first * clamp((650 - h) / 90) + 0.26 * broad; p[3] += far; p[9] += far; p[8] += (1 - first) * up + 0.07 * broad + read * (0.055 - up / 2) * clamp((800 - h) / 50); }      // the reading glass keeps clear of the words: a little higher while the browser shows its bars; higher and further away in a window as wide as it is high (broad)
    /* on a phone on its side the captions stand beside the buttons, not in the middle: the close-ups go with them (the measures of .low in the page) */
    else if (h <= 560 && e <= 0) p[7] -= (w > 720 ? 145 : 29) / w * (w > 720 ? ease(t, at('to1', 0.2), at('pen1')) : ease(t, at('to2'), at('pen2'))) * (1 - ease(t, at('gap', 1), at('ride', 0.5)));
    return p;
  };
  /* on an upright screen the title stands above the machine: the upper edge of the machine keeps clear of it, whatever the size of the screen (the same measures as in the page) */
  const under_ = ({ W: w, H: h }) => ((w < 600 ? Math.min(84, h * 0.134) : 110) + Math.min(clamp(w * 0.154, 52, 104), h * 0.092) * 0.98 + clamp(w * 0.053, 19, 32) * 1.95 + 12) / h;

  /* where the sun stands: it climbs while you look at the gap, so that the shadow of the lifted pen falls onto the white under it, and comes round to the front for the computer */
  const sunAt = through([[0, [-0.80, 0.52, -0.22]], [at('pen5', 1), [-0.79, 0.54, -0.23]], [at('gap', 0.1), [-0.62, 0.72, -0.20]], [at('gap', 1), [-0.60, 0.74, -0.18]], [at('ride', 0.7), [-0.78, 0.55, -0.22]], [at('lens', 1), [-0.78, 0.55, -0.20]], [at('toScreen', 0.6), [-0.66, 0.56, 0.40]], [1, [-0.64, 0.57, 0.42]]]);
  /* where its light falls: [middle, start, width, depth of a pane on the table; the slat between two blinds, on the paper: middle, half width, softness, how much] */
  const sunny = through([
    [0, [6, -20, 44, 62, 0, 30, 6, 0]], [at('five'), [2, -14, 44, 62, 0, 30, 6, 0]], [at('five', 1), [2, -14, 44, 62, -10, 9, 3, 0.4]],
    ...[0, 1, 2, 3, 4].flatMap((i) => [[at('pen' + (i + 1)), [1, -14, 44, 62, penX(i) + 0.3, 3.1, 1.5, 0.82]], [at('pen' + (i + 1), 1), [1, -14, 44, 62, penX(i) + 0.3, 3.1, 1.5, 0.82]]]),
    [at('gap'), [0, -14, 44, 62, penX(3) + 1.3, 4.0, 1.5, 0.72]], [at('gap', 1), [0, -14, 44, 62, penX(3) + 1.3, 4.4, 1.8, 0.66]], [at('ride', 0.6), [14, -22, 44, 62, 10, 40, 8, 0]],
    [at('cut'), [50, -24, 46, 62, 10, 40, 8, 0]], [at('two', 1), [66, -26, 46, 62, 10, 40, 8, 0]], [at('lens'), [84, -34, 46, 62, 10, 40, 8, 0]], [at('toScreen', 0.6), [177, -30, 48, 64, 10, 40, 8, 0]], [1, [179, -30, 48, 64, 10, 40, 8, 0]],
  ]);

  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), v = new THREE.Vector3(), c3 = new THREE.Vector3();
  /* On a phone the canvas is higher than what can be seen while the bars of the browser are there. The picture is composed for the part that can always be seen, where the words are too; it goes on below */
  let high = 0; addEventListener('resize', () => { high = 0; }); const seen_ = ({ W: w, H: all }) => { high = high || free(); const h = Math.min(high || all, all); return { W: w, H: h, aspect: w / h, all }; };
  function view(x, y, { W: w, H: h, all }) { camera.aspect = w / h; camera.setViewOffset(w, h, x * w, y * h, w, all); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
  function stand(p, first, room_) {
    const [x, y, z, ld, az, el, fov, sx, sy, lf, blur, spare] = p, d = Math.exp(ld), a = (az + lean.x * 1.5 * (lean.k ?? 1)) * PI / 180, e = (el + lean.y * 0.8) * PI / 180; aim.set(x, y, z); eye.set(x + Math.sin(a) * Math.cos(e) * d, y + Math.sin(e) * d, z + Math.cos(a) * Math.cos(e) * d);
    camera.fov = fov; camera.near = Math.max(0.5, d * 0.05); camera.far = 1200; camera.up.set(0, 1, 0); camera.position.copy(eye); camera.lookAt(aim); G.uLens.value.set(Math.exp(lf), blur, spare ?? 0.02, 0); view(sx, first > 0 ? 0 : sy, room_);
    if (first > 0) { c3.set(23, 20.4, -17).project(camera); view(sx, mix(sy, (1 - c3.y) / 2 * room_.all / room_.H - under_(room_), first), room_); } return d;
  }
  /* What is behind the two names in the top corners of the page? A picture that moves cannot be asked without holding up the page (look.js), so meanwhile the shapes answer: a few looks
     through each name, and about how bright the thing is that they meet. The machine, the heads and the knobs of the stamps are solids of planes [x, y, z, how far out]: two sides, back, bottom, top, front, and where an edge is well rounded one more */
  const box_ = (x0, x1, z0, y0, y1, ...more) => [[-1, 0, 0, -x0], [1, 0, 0, x1], [0, 0, -1, -z0], [0, -1, 0, -y0], [0, 1, 0, y1], ...more], ray = new THREE.Vector3(), hit = { far: 0, side: 0 };
  const headBox = box_(-18.4, 27.4, -21, 10.45, 20.4, [0, 0.3505, 1, -4.75], [0, 1, -1, 38.7], [0, 0.816, 0.578, 9.19], [0, -0.578, 0.816, -14.1], [-1, 1, 0, 37.9], [1, 1, 0, 46.9], [1, 0, -1, 47.5], [0.707, 0.234, 0.668, 15.5]), neckBox = box_(-18.4, 27.4, -21, 8, 10.6, [0, 0, 1, -12.4]), bodyBox = box_(-18.4, 27.4, -21, 0, 8, [0, 0, 1, 9.4], [0, 1, 1, 15.7]), dieBoxes = DIES.flatMap((x) => [[3.3, 1.9, 0, 2.6], [1.35, 1.35, 12.3, 14.1]].map(([w, d, y0, y1]) => box_(x - w, x + w, STAMP - d, RAISED + y0, RAISED + y1, [0, 0, 1, STAMP + d])));
  function meets(solid) {
    let a = 0, b = 1e9; for (let i = 0; i < solid.length; i++) { const [x, y, z, out] = solid[i], n = x * ray.x + y * ray.y + z * ray.z, h = out - x * eye.x - y * eye.y - z * eye.z; if (n < 0) { if (h / n > a) { a = h / n; hit.side = i; } } else if (n > 0) b = Math.min(b, h / n); else if (h < 0) return false; }
    hit.far = a; return a > 0 && a < b;
  }
  function tone() {
    const x = (s) => Math.abs(eye.x + ray.x * s), y = (s) => eye.y + ray.y * s, z = (s) => eye.z + ray.z * s, down = (h) => { const s = (h - eye.y) / ray.y; return s > 0 ? s : 1e9; };
    { const s = (ROD.z - eye.z) / ray.z; if (s > 0 && x(s) < 15 && y(s) > 0 && y(s) < ROD.y) return 0.72; }      // the strips that hang over the rod at the computer
    if (cut.front > pStamp && dieBoxes.some(meets)) return 0.03;
    if (meets(headBox)) {
      if (hit.side !== 5 || x(hit.far) > 15.6 || y(hit.far) < 13.05 || y(hit.far) > 18.5) return 0.02;      // enamel
      const s = (-14.2 - eye.z) / ray.z, near = (eye.x + ray.x * s) / PITCH; if (y(s) > 12.95 && y(s) < 15.6 && Math.abs(near) < 2.3 && Math.abs(near - Math.round(near)) < 0.24) return 0.08;      // behind the glass front: a bottle of ink,
      return z(down(12.95)) > -18.2 ? 0.5 : 0.10;      // the bright floor of the case, or its back
    }
    if (meets(neckBox)) return 0.02;      // where the paper comes out
    if (meets(bodyBox)) return x(hit.far) > 14 ? 0.03 : hit.side === 4 ? 0.74 : 0.55;      // enamel; the sheet on the deck and over the nose
    const s = down(0); if (z(s) < -56) return 0.65;      // the wall
    return z(s) < 9 || x(s) > 15 ? 0.5 : cut.front > pStamp && x(s) < APART && z(s) > CUT + 14 && z(s) < RISE ? 0.05 : 0.76;      // the table; between the two strips; the sheet
  }
  /* [darkest, brightest, how much of it is dark] of a place [left, top, right, bottom], 0…1 of the screen */
  function behind([l, t, r, b]) { const q = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { ray.set(mix(l, r, i / 8) * 2 - 1, 1 - mix(t, b, j / 2) * 2, 0.5).unproject(camera).sub(eye); q.push(tone()); } q.sort((x, y) => x - y); return [q[1], q[25], q.filter((x) => x < DUSK).length / 27]; }
  /* as long as the shapes say the same as when the picture was asked, the answer of the picture stands */
  let names = null;
  const watch = (rects, fn) => { const mine = names = { rects, fn, was: null }; L.watch(rects, (seen) => { mine.was = rects.map(behind); fn(seen); }); };
  const tell = () => { const q = names.rects.map(behind); if (names.was && q.every((a, i) => a.every((x, j) => Math.abs(x - names.was[i][j]) < 0.12))) return; names.was = null; names.fn(q); };
  function pen(i, x, up) {
    const m = rec.pose(i, x, up); P.uTip.value[i].copy(v.copy(rec.tipLocal).applyMatrix4(m)); P.uTip.value[i].w = Math.max(0, v.y - SHEET); P.uTop.value[i].copy(v.copy(rec.topLocal).applyMatrix4(m)); P.uRoot.value[i].copy(v.copy(rec.rootLocal).applyMatrix4(m)); P.uRoot.value[i].w = 0.6;
  }
  const press = (t, t0, t1) => { const u = (t - t0) / (t1 - t0); return u <= 0 || u >= 1 ? 1 : u < 0.42 ? 1 - ease(u, 0, 0.40) : u < 0.56 ? 0 : ease(u, 0.56, 1); };      // 1 up … 0 on the paper
  let lit = false, drawn_ = false, bent = -2, wet = 2.4, run = null, opening = still ? 1 : 0, live = false; const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  /* a hand that holds still is never quite still: a hundredth of a centimetre */
  const tremble = (i, c) => 0.010 * Math.sin(c * (5.1 + i * 0.63) + i * 2.4) * Math.sin(c * (1.7 + i * 0.29) + i) + 0.005 * Math.sin(c * (13.3 + i * 1.1) + i * 5);

  const ctl = S.run((dt, now) => {
    /* the film (t) and the way back (e) follow the scroll each for itself; after a jump across the end of the film, with the keys Home and End, they would contradict each other. Added up they are one way */
    const way = now.t + now.e, t = still && !debug ? frozen(now.t) : D.t ?? Math.min(1, way), e = still && !debug ? (now.e < 0.5 ? 0 : 1) : D.e ?? Math.max(0, way - 1), room_ = seen_(now), upright = now.stacked, first = upright && e <= 0 ? 1 - ease(t, at('toFive', 0.05), at('toFive', 0.95)) : 0; live = !still && e <= 0 && t > at('toFive', 0.5) && t < at('ride', 0.35);
    /* on opening the machine writes the last few centimetres by itself; after that only scrolling moves the paper */
    if (opening < 1) opening = debug || t > at('toFive', 0.5) ? 1 : Math.min(1, opening + dt / 4.2); const own = 1 - (1 - opening) ** 3, F = D.feed ?? (feed(t) + 8 * glide(e, 0, 0.8) - 6.5 * (1 - own));
    const fed = run === null ? 0 : Math.abs(F - run); run = F; wet = still ? 1.6 : clamp(wet + fed * 1.4 - dt * 0.16 * Math.max(0, wet - 0.45), 0.45, 2.5);      // fresh ink shines; left alone it dries from the far end
    const near_ = still ? 0 : 1 - Math.exp(-dt * 4); lean.x += (lean.tx - lean.x) * near_; lean.y += (lean.ty - lean.y) * near_; const leaning = Math.abs(lean.tx - lean.x) + Math.abs(lean.ty - lean.y) > 0.002;
    lean.k = 1 - ease(t, at('ride', 0), at('ride', 1)) * 0.5; const d = stand(D.pose ? [...D.pose.slice(0, 3), Math.log(D.pose[3]), ...D.pose.slice(4, 9), Math.log(D.pose[9] ?? D.pose[3]), D.pose[10] ?? 1, D.pose[11] ?? 0.02] : fit_(upright ? (e > 0 ? tallEnd(Math.min(1, e)) : tallAt(t)) : (e > 0 ? wideEnd(Math.min(1, e)) : wideAt(t)), upright, room_, first, t, e), first, room_); if (names && (now.active || leaning)) tell();

    /* the light */
    const back = glide(e, 0.12, 0.6); { const a = D.sun || sunAt(t); v.set(a[0], a[1], a[2]); if (back > 0) { const b = sunAt(0); v.lerp(c3.set(b[0], b[1], b[2]), back); } G.uSun.value.copy(v).normalize(); } G.uSunC.value.set(...(D.sunC || [1.75, 1.62, 1.42])); { const s = D.pane || sunny(t), k = [s[0], s[1], s[2], s[3]], u = G.uSun.value; G.uSlat.value.set((s[4] ?? 0) - SHEET * u.x / u.y, s[5] ?? 9, s[6] ?? 1, s[7] ?? 0); if (upright) k[0] += 20 * (1 - ease(t, at('five'), at('pen1'))) * (e > 0 ? 0 : 1); if (back > 0) { const b = sunny(0); for (let i = 0; i < 4; i++) k[i] = mix(k[i], i ? b[i] : 22, back); } G.uPane.value.fromArray(k); } G.uBars.value.set(1.7, 2.6, 1.7, 1.5); G.uShadeI.value.z = 0.035;
    { const near = d < 30, wide_ = clamp(d * (near ? 1.9 : 0.98), 30, 150); L.aim(aim.x + (near ? 0 : 4), near ? 9 : 5, aim.z + (near ? 1 : 3), wide_, 170); }

    /* the sheet and the pens */
    P.uFeed.value = F; under.uFeed.value = F; for (let i = 0; i < 5; i++) { const gone = F - LIFT[i], up = 0.27 * ease(gone, 0, 1.3); pen(i, paper.at(i, Math.min(F, LIFT[i])) * (1 - 0.8 * ease(gone, 0.5, 5)) + (live ? tremble(i, now.clock) : 0), up); } rec.thumb.rotation.x = F / 1.7;
    for (let i = 0; i < 5; i++) { const k = 'pen' + (i + 1), a = at(k, -0.3), b = at(k, 0.1), c = at(k, 0.95), g = ease(t, a, b) * (1 - ease(t, c, c + (b - a))); plates[i].uniforms.uKind.value.w = 0.62 * Math.max(g, e > 0 ? 0 : 0.8 * ease(t, at('toFive', 0.35), at('toFive', 0.9)) * (1 - ease(t, at('to1', 0.1), at('to1', 0.9))), i === 3 ? 0.5 * ease(t, at('toGap', 0.6), at('gap', 0.05)) * (1 - ease(t, at('gap', 0.95), at('ride', 0.2))) : 0); }
    P.uWet.value = wet; cut.front = F > TOUCH ? pCut + (F - TOUCH) : -1; const key = cut.front < 0 ? -1 : Math.min(cut.front, pRise + 22); if (Math.abs(key - bent) > 0.01) { bent = key; sheet.lay(); }
    further.visible = made && (t > at('five', 0.5) || e > 0);
    if (cutter) cutter.set(ease(F, TOUCH - 5, TOUCH - 0.2), F / WHEEL);
    /* the stamps: down, a moment on the paper, up again; the ink is there from the moment the rubber has touched it */
    const a0 = at('one', 0.14), a1 = at('one', 0.62), b0 = at('two', 0.08), b1 = at('two', 0.56), lag = (a1 - a0) * 0.14; if (stamps) stamps.group.rotation.y = 1.42 * (1 - glide(t, at('cut', 0.66), at('one', 0.08)));
    if (stamps) for (const i of [0, 1]) stamps.set(i, RAISED * Math.min(press(t, a0 + i * lag, a1 + i * lag), press(t, b0 + i * lag, b1 + i * lag)));
    const ink = (m, t0, t1) => { const hit = t0 + 0.42 * (t1 - t0); m(t >= hit || e > 0 ? 1 : 0, Math.exp(-Math.max(0, t - hit) / (0.55 * (t1 - t0)))); }; ink(m1, a0, a1); ink(m2, a0 + lag, a1 + lag); ink(m3, b0, b1); ink(m4, b0 + lag, b1 + lag);
    mMissing(ease(F, 54.6, 55.0), Math.exp(-Math.max(0, F - 54.9) / 1.5)); mEnd(1, 0); P.uSort.value = e > 0.3 ? 0 : ease(t, at('pen1'), at('pen2'));
    /* the lens comes in from the side */
    if (glass) { const k = glide(t, at('toLens', 0.5), at('lens', 0.40)), h = GLASS.y - lie, sx = SPOT[0] - APART, sz = READ - SPOT[1], f = h / Math.max(8, eye.y - lie), x = mix(46, sx + (eye.x - sx) * f, k), z = sz + (eye.z - sz) * f * (e > 0 ? 0 : 1);
      glass.group.position.set(x, 0, z); glass.group.updateMatrixWorld(); under.uHead.value.setFromMatrix4(glass.head.matrixWorld); G.uGlass.value.set(x, GLASS.y, z, GLASS.r); }
    shown.uUp.value = Math.max(0, (LAST - F) / LONG);                                                        // the page comes down the screen as fast as the paper goes in

    /* while only the pens tremble, the shadows of everything else stay as they are; and as long as the tools are being made ready and nobody has scrolled, nothing changes behind the corners of the page: there is the light wall */
    const waits = !made && e <= 0 && t < at('toFive', 0.2);
    if (lit) L.picture(0xd9dcdd, now.active || opening < 1 || leaning || !drawn_, !waits && (now.active || leaning || !drawn_)); drawn_ = lit; if (onHud) onHud({ t, e });
    return { quiet: !live && opening >= 1 && !leaning, every: 3, glow: 0.10 };
  }, { fonts: letters });
  let printed = false;
  function letters() {
    const lang = document.body.classList.contains('lang-en') ? 'en' : 'cn', en = lang === 'en'; rec.letter(lang); if (printed) print.draw(lang);
    P.uMark.value[0].set(en ? -0.75 : -1.2, 52.4, en ? 1.95 : 1.35, en ? 0.894 : 1.08); P.uMarkT.value[0].copy(uvOf(en ? 'absent' : 'missing'));                                                                    // the English word is long and low, the Chinese one square
  }
  letters();

  /* Getting ready, in the order the visitor needs it: the machine, the paper and the light first; the tools further down the table when the first picture is there.
     Every shader is made in the background, and every kind of thing is drawn once, unseen, before anybody needs it */
  const { renderer } = S, { warm, set } = ctl; let goal = 0, ready = null, asked = null, patient = true, timer = 0;
  const ask = (obj, cam, target, host = null) => { renderer.setRenderTarget(target); renderer.compile(obj, cam, host); renderer.setRenderTarget(null); };                 // order the shaders; they are made in the background
  const compile = (obj, cam, target, host = null) => { renderer.setRenderTarget(target); const p = renderer.compileAsync(obj, cam, host); renderer.setRenderTarget(null); return p; };
  /* most things share a few shaders: one of each kind is enough for the rehearsal */
  const kinds = (root, seen) => { const list = new Set(); root.traverse((o) => { const m = o.material; if (!m) return; const k = [m.fragmentShader.length, m.side, m.transparent, o.isInstancedMesh, !!o.instanceColor].join(); if (!seen.has(k)) { seen.add(k); list.add(o); } }); return list; }, met = new Set();
  /* a freshly made shader still costs the card a moment when it is used for the first time. So everything is drawn once, unseen, each thing as soon as its own shader is there, while the others are still being made */
  const made_ = (m) => { const q = renderer.properties.get(m).programs; return !q || [...q.values()].every((p) => !p.isReady || p.isReady()); };
  async function ripen(todo) { const late = performance.now() + 12000; while (todo.length && !renderer.getContext().isContextLost()) { const i = todo.findIndex(([m]) => made_(m)); if (i >= 0 || performance.now() > late) await todo.splice(Math.max(0, i), 1)[0][1](); else await new Promise((ok) => setTimeout(ok, 4)); } }
  const pencil = async () => { L.fq.material = paper.farM; const [w, h] = [paper.far.width, paper.far.height], n = phone ? 6 : 4; paper.far.texture.generateMipmaps = false; paper.far.scissorTest = true;       // the lines for the view from afar, in slices
    for (let i = 0; i < n; i++) { if (i === n - 1) paper.far.texture.generateMipmaps = true; paper.far.scissor.set(0, Math.round(h * i / n), w, Math.ceil(h / n)); const was = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(paper.far); renderer.render(L.fs, L.fcam); renderer.setRenderTarget(null); renderer.autoClear = was; await S.drawn(); } };
  async function furnish(quick = false) {
    const hurry = () => quick || goal > at('toGap'), wait = () => (hurry() ? pause() : S.calm()); for (const make of pieces) { await wait(); make(); }      // between two movements of the reader; at once if he is nearly there
    L.casts(further); if (glass) glass.glass.layers.disable(3); await wait(); printed = true; letters(); renderer.initTexture(print.map); await wait(); renderer.initTexture(print.pro); P.tPrint.value = print.map;
    /* the number goes up when the picture changes: browsers keep the old one for a while */
    const page = new THREE.TextureLoader().loadAsync(assets + 'page.jpg?v=2').then((q) => { q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = S.aniso; shown.tPage.value = P.tPage.value = q; S.touch(); }).catch(() => {}); if (quick) await page;
    W.add(further); further.visible = false; await compile(further, camera, L.full, W); await S.rehearse(further, { world: W, eye: camera, samples: 4, pause: () => (hurry() ? S.drawn() : S.calm()), only: ((some) => (o) => some.has(o))(kinds(further, met)) }); made = true; if (asked) set(...asked); S.touch();
  }
  return Object.assign(ctl, { D, G, W, S, L, rec, at, watch, behind, ready: () => ready,
    lean(x, y) { if (still) return; lean.tx = x; lean.ty = y; S.touch(); },
    /* who jumps ahead of the tools waits for them on the way down to the table, where nothing is missing yet; after four seconds he goes on without them */
    set(t, e) {
      goal = e > 0 ? 1 : t; asked = [t, e]; const door = at('ride', 0.45), early = !made && patient && (e > 0 || t > door);
      if (early && !timer) timer = setTimeout(() => { patient = false; if (!made) set(...asked); }, 4000);
      set(early ? door : t, early ? 0 : e);
    },
    async warm() {
      L.fit(); const top = !debug && goal < at('pen5');                                             // opened in the middle: everything has to be there at once
      ask(W, camera, L.full); for (const m of [L.show.material, paper.farM, ...L.passes.map((p) => p[0])]) { L.fq.material = m; ask(L.fs, L.fcam, L.half); }
      { const depth = new THREE.Group(), g = new THREE.PlaneGeometry(), one = new THREE.InstancedMesh(g, L.blackout, 1); one.setColorAt(0, new THREE.Color()); depth.add(new THREE.Mesh(g, L.blackout), new THREE.InstancedMesh(g, L.blackout, 1), one); ask(depth, L.sunCam, L.shadeT); }
      if (!top) await furnish(true);
      const kit = warm(), own = [...kinds(W, met)], once = (o) => S.rehearse(W, { world: W, eye: camera, samples: 4, only: (q) => q === o }), sheet_ = (o) => o.material === paper.mat;
      await ripen([[paper.farM, pencil], ...own.filter((o) => !sheet_(o)).map((o) => [o.material, () => once(o)]), [L.blackout, () => { L.shade(); return S.drawn(); }], ...L.passes.map(([m, target]) => [m, () => { L.pass(m, target); renderer.setRenderTarget(null); return S.drawn(); }])]);
      await kit; await S.drawn(); for (const o of own.filter(sheet_)) await once(o);                    // the sheet has the longest shader, it is the last to be there
      lit = true; ready = top ? new Promise((ok) => setTimeout(() => ok(furnish()), 250)) : Promise.resolve();
    } });
}
