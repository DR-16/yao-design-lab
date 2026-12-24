/* Compare · the car. Everything here is cut from one skin (body.js) or stands on it.
   Used by the page (scene.js) and, on its own, by the home page (object.js). */

import { THREE, PI, clamp, mix, V2 } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Skin, patch, lines, span, outline, even, rim, carry, merge, build } from './geo.js';
import { NET, AXLE } from './body.js';
import { LAMPS } from './world.js';

const { abs, max, min, pow, hypot, sin, cos } = Math;
const soft = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const box = (p, q, n) => pow(pow(abs(p), n) + pow(abs(q), n), 1 / n) - 1;       // a rectangle with round corners, -1 in the middle, 0 on its edge
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));

/* ------------------------------------------------- where things are, on the skin */
/* the lamp band across the tail: half height and middle, in ring units (1 ring ≈ 10 cm here) */
export const BAND = { end: 4.86, half: (u) => 0.46 * (1 - pow(clamp((abs(u) - 3.1) / 1.76), 2.4)), mid: (u) => 8.52 + 0.16 * pow(clamp((abs(u) - 2.6) / 2.2), 2) };
const REG = {
  band: (u, v) => abs(v - BAND.mid(u)) / max(1e-4, BAND.half(u)) - 1,
  rear: (u, v) => box(u / (3.22 - 0.05 * (v - 15.6)), (v - 15.58) / 1.31, 8),
  side: (u, v) => { const a = 5.42 + 0.50 * pow(clamp((v - 14.2) / 2.6), 1.6), b = 10.86; return box((u - (a + b) / 2) / ((b - a) / 2), (v - 15.50) / 1.27, 9); },
  front: (u, v) => box((15 - abs(u)) / 3.62, (v - 15.60) / 1.36, 9),
  plate: (u, v) => box(u / 1.06, (v - 4.02) / 0.80, 7),
  under: (u, v) => { const w = 2.92 - 0.10 * soft(v, 1.2, 2.8); return max(abs(u) / w - 1, (v - (2.95 - 1.25 * pow(clamp((abs(u) - 1.9) / 1.1), 2))) / 2); },
  vent: (u, v) => box((abs(u) - 3.40 + 0.05 * (v - 3.4)) / 0.150, (v - 3.45) / 1.12, 5),
};

/* detail: how fine the surfaces are cut · plain: without rain and without an inside, for the small one on the home page */
export function buildCar(S, { phone = false, plain = false, detail = phone ? 0.7 : 1, street = { uRoll: { value: 0 }, uLampK: { value: 0 } } } = {}) {
  const { add: put, std, phys, glsl, cv, tex, bake } = S;
  const car = new THREE.Group(), shell = new THREE.Group(); car.add(shell);
  const add = (geo, mat, parent = shell, cast = false, recv = true) => put(geo, mat, parent, cast, recv);                     // only the skin and the seats throw shadows worth drawing
  const skin = new Skin(NET), n = (k) => max(2, Math.round(k * detail));
  const at = (u, v, off = 0) => skin.at(u, v, undefined, off).p;
  const uAt = (x, v) => { let a = 0, b = 5; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (at(m, v).x < abs(x)) a = m; else b = m; } return x < 0 ? -a : a; };      // where on the tail a given x lies

  /* -------------------------------------------------------------- materials */
  const M = {
    paint: phys({ color: 0x0a0d18, metalness: 0.72, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03 }, 1),
    black: std({ color: 0x040507, roughness: 0.66 }, 0.35),                                       // raw plastic
    gloss: phys({ color: 0x030406, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06 }, 0.8),      // piano black
    seal: std({ color: 0x050507, roughness: 0.42 }, 0.7),
    rubber: std({ color: 0x08080a, roughness: 0.82 }, 0.16),
    chrome: std({ color: 0x9a9da6, metalness: 1, roughness: 0.20 }, 1.2),
    alloy: std({ color: 0x3a3d45, metalness: 1, roughness: 0.30, side: THREE.DoubleSide }, 1.15),
    disc: std({ color: 0x77797f, metalness: 1, roughness: 0.38 }, 0.9),
    dark: new THREE.MeshBasicMaterial({ color: 0x020203 }),
    lit: glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',      // light guides
      'uniform float uTail; varying vec2 vUv; void main(){ float d=abs(vUv.y*2.-1.); gl_FragColor=vec4(mix(vec3(2.7,.20,.085),vec3(1.5,.020,.012),smoothstep(.2,1.,d))*uTail,1.); }', { uTail: { value: 1 } }, { side: THREE.DoubleSide }),
  };
  const tail = M.lit.uniforms.uTail;

  /* the paint: water beads on the lacquer, panel gaps, the red of its own lamp, and the street lamps sliding over it */
  const beads = plain ? null : bake(1024, 1024, `
    vec2 s=vec2(0.); for(int L=0;L<2;L++){ float k=L==0?13.:29.; vec2 q=vUv*k, id=floor(q); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=id+vec2(x,y), w=mod(c,k); float r=h21(w+float(L)*31.+2.); if(r>(L==0?.62:.80)) continue;
      vec2 o=c+.5+.7*(vec2(h21(w+9.+float(L)),h21(w+17.))-.5)-q; float R=(.10+.26*r*r)*(L==0?1.15:.9), d=length(o)/R; if(d<1.) s-=normalize(o+1e-5)*pow(d,1.6)*.95; } }
    c=vec3(s*.5+.5,1.);`, { colorSpace: THREE.NoColorSpace, wrap: THREE.RepeatWrapping });
  if (beads) { beads.channel = 1; beads.repeat.set(4.2, 4.2); M.paint.clearcoatNormalMap = beads; M.paint.clearcoatNormalScale = new THREE.Vector2(0.55, 0.55); }
  M.paint.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, street, { uTail: tail });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSk; varying vec3 vWp,vCp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSk=uv; vCp=transformed; vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSk; varying vec3 vWp,vCp; uniform float uTail;' + LAMPS + `
      float gap(float g,float w){ float px=length(fwidth(vCp)), d=abs(g)/max(1e-6,length(vec2(dFdx(g),dFdy(g)))), k=w/px; return clamp(k,.0,1.)*smoothstep(max(k,1.)*.5+.7,max(k,1.)*.5-.4,d); }
      float bx(vec2 p,float n){ p=pow(abs(p),vec2(n)); return pow(p.x+p.y,1./n)-1.; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float U=abs(vSk.x), Vv=vSk.y;                                              // every gap is worked out everywhere and masked afterwards: slopes taken inside an if draw false lines
        float lid=gap(bx(vec2(U/mix(2.70,3.12,smoothstep(8.,13.6,Vv)),(Vv-11.5)/4.92),11.),.0042), door=gap(bx(vec2((U-8.36)/1.30,(Vv-7.7)/6.42),9.),.0042), wing=gap(Vv-6.12-.18*smoothstep(4.4,5.6,U),.0036), flap=gap(length(vec2((vSk.x-5.62)*.40,(Vv-9.75)*.62)*.8)-.150,.0030);
        float cut=max(max(lid*step(Vv,15.)*step(U,5.),door*step(6.4,U)*step(U,10.2)),max(wing*step(4.2,U)*step(U,6.2)*step(Vv,8.),flap*step(4.,vSk.x)*step(vSk.x,7.)));
        diffuseColor.rgb*=1.-cut; roughnessFactor=mix(roughnessFactor,1.,cut);`)
      .replace('#include <opaque_fragment>', `
        { vec3 wN=inverseTransformDirection(clearcoatNormal,viewMatrix), bN=inverseTransformDirection(normal,viewMatrix), wV=normalize(cameraPosition-vWp); float nv=clamp(dot(wN,wV),0.,1.);
          vec3 l=lampsIn(vWp,reflect(-wV,wN),.018)*(.04+.96*pow(1.-nv,5.))*2.6+lampsIn(vWp,reflect(-wV,bN),.16)*(.05+.30*pow(1.-nv,4.))*1.1;
          vec2 q=vec2(vCp.y-.905,vCp.z+.085); float r=length(q)+.018; vec3 toL=vec3(0.,-q)/r; float red=max(0.,dot(bN,toL)+.10)/(r*r*150.+1.)*smoothstep(1.02,.62,abs(vCp.x))*step(-.5,vCp.z);
          outgoingLight+=l+vec3(1.,.020,.012)*red*uTail*.115; outgoingLight*=(1.-cut)*mix(.25,1.,smoothstep(.14,.46,vCp.y)); }
        #include <opaque_fragment>`);
  };

  /* ------------------------------------------------------------- body panels */
  const arch = (p) => min(hypot(p.z - AXLE.rear, p.y - 0.352), hypot(p.z - AXLE.front, p.y - 0.352)) - 0.386;
  const keep = (u, v, p) => {
    let k = min(REG.band(u, v) * 0.4, REG.plate(u, v), REG.under(u, v), REG.vent(u, v) * 0.3, REG.rear(u, v), REG.side(u, v), REG.front(u, v));
    if (p.y < 0.86 && abs(p.x) > 0.55) k = min(k, arch(p) * 3); return k;
  };
  const metric = (u, v, p) => [abs(p.x) > 0.82 ? p.z : p.x, p.y > 1.0 ? p.z : p.y];
  /* in pieces, each as fine as its edges need; they overlap by a hair, lie on the same skin and so never show a joint */
  const sheet = (us, vs) => patch(skin, us, vs, { keep, metric });
  const body = add(merge([
    sheet(lines([0, 1.4, n(16)], [1.4, 3, n(11)], [3, 5.06, n(32)]), lines([0, 3.2, n(16)], [3.2, 4.9, n(18)], [4.9, 8.0, n(15)], [8.0, 9.5, n(15)])),              // tail
    sheet(lines([0, 3, n(18)], [3, 5.2, n(20)]), lines([9.4, 12.4, n(20)], [12.4, 14.1, n(6)], [14.1, 17.1, n(26)], [17.1, 20, n(9)])),                         // boot lid, back window, roof
    sheet(lines([5, 7.4, n(26)], [7.4, 10.4, n(13)], [10.4, 13.05, n(24)]), lines([0, 8, n(34)], [8, 14.1, n(17)])),                                           // side
    sheet(lines([5.1, 6.4, n(12)], [6.4, 10.3, n(14)], [10.3, 11.5, n(12)]), lines([14, 17.1, n(24)], [17.1, 20, n(8)])),                                      // side windows
    sheet(lines([11.4, 12.4, n(8)], [12.4, 15, n(9)]), lines([14, 17.1, n(22)], [17.1, 20, n(8)])), sheet(lines([13, 15, n(9)]), lines([0, 14.1, n(26)])),       // windscreen, nose
  ]), M.paint, shell, true);

  /* the openings, as lines on the skin; every one gets a turned-in edge or a seal */
  const L = {
    band: even(skin, outline(REG.band, 0, 8.52, 400, 5.4, 1.4), 0.018 / detail), rear: even(skin, outline(REG.rear, 0, 15.58, 240, 5, 3), 0.024 / detail), side: even(skin, outline(REG.side, 8.3, 15.5, 240, 5, 3), 0.028 / detail),
    front: even(skin, outline(REG.front, 15, 15.6, 300, 6, 3), 0.030 / detail), plate: even(skin, outline(REG.plate, 0, 4.02, 200, 2, 2), 0.014 / detail),
    under: even(skin, outline(REG.under, 0, 0.3, 260, 4, 4), 0.022 / detail), vent: even(skin, outline(REG.vent, 3.40, 3.45, 120, 1, 2), 0.013 / detail),
  };
  /* the line of a wheel arch on the skin: for every angle, the point whose side view lies on the circle */
  const archLine = (z0, u0, from, to, k) => { let u = u0, v = 7; const out = []; for (const a of span(from, to, k)) {
    const z = z0 + cos(a) * 0.386, y = 0.352 + sin(a) * 0.386;
    for (let i = 0; i < 14; i++) { const e = 0.01, p = at(u, v), pu = at(u + e, v), pv = at(u, v + e), a1 = (pu.z - p.z) / e, b1 = (pv.z - p.z) / e, a2 = (pu.y - p.y) / e, b2 = (pv.y - p.y) / e, dz = z - p.z, dy = y - p.y, det = a1 * b2 - b1 * a2; u += clamp((dz * b2 - b1 * dy) / det, -.5, .5); v = max(0, v + clamp((a1 * dy - dz * a2) / det, -1, 1)); }
    out.push([u, v]); } return out; };
  L.arches = [archLine(AXLE.rear, 6.6, 3.60, -0.44, n(64)), archLine(AXLE.front, 11.9, 3.60, -0.46, n(64))];
  const turned = (d) => [[0.0004, 0], [-0.0014, -0.0005], [-0.0026, -0.0018], [-0.0031, -0.0042], [-0.0031, -d]];
  add(merge([rim(skin, L.band, turned(0.022)), rim(skin, L.plate, turned(0.034)), rim(skin, L.under, turned(0.03)), rim(skin, L.vent, turned(0.04), { mirror: true }),
    ...L.arches.map((l) => rim(skin, l, [[0.026, -0.0002], [0.017, 0.0022], [0.008, 0.0048], [0.002, 0.0052], [-0.0025, 0.0030], [-0.0040, -0.002], [-0.0042, -0.012], [-0.0042, -0.045]], { closed: false, side: -1, mirror: true }))]), M.paint);
  const trim = [[0.0035, 0.0002], [0.0025, 0.0022], [-0.006, 0.0026], [-0.0135, 0.0004], [-0.0150, -0.004], [-0.0150, -0.016]];
  add(merge([rim(skin, L.rear, trim), rim(skin, L.front, trim), rim(skin, L.side, trim, { mirror: true })]), M.seal);

  /* --------------------------------------------------------------- tail lamp
     one line of light over the whole width; at the ends it folds back under itself and closes in a point */
  const lamp = new THREE.Group(), guides = []; shell.add(lamp);
  {
    const top = (u) => BAND.mid(u) + 0.60 * BAND.half(u), low = (u) => BAND.mid(u) - 0.62 * BAND.half(u), IN = 2.30, END = 4.70;
    const strip = (us2, f, off, w) => { const P = [], N = []; for (const u of us2) { const o = skin.at(u, f(u), undefined, off); P.push(o.p); N.push(o.n); } return carry(P, N, [[-w / 2, 0], [-w / 4, .0008], [w / 4, .0008], [w / 2, 0]], { closed: false }); };
    const line = strip(span(-END, END, n(120)), top, -0.012, 0.0085);
    const fold = (s) => strip(span(IN, END, n(44)).map((u) => u * s), low, -0.012, 0.0060);
    guides.push(line, fold(1), fold(-1));
    // what the light falls on: black housing with fine upright blades inside the fold
    const fl = lines([0, 3, n(18)], [3, 4.9, n(30)]);
    add(patch(skin, fl, span(7.9, 9.2, n(12)), { keep: (u, v) => -REG.band(u, v) + 0.12, off: -0.021 }), glsl(
      'varying vec2 vS; varying vec3 vN,vW; void main(){ vS=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
      `uniform float uTail; varying vec2 vS; varying vec3 vN,vW;
       void main(){ float u=abs(vS.x), h=.46*(1.-pow(clamp((u-3.1)/1.76,0.,1.),2.4)), m=8.52+.16*pow(clamp((u-2.6)/2.2,0.,1.),2.);
         float a=abs(vS.y-m-.60*h), b=abs(vS.y-m+.62*h), in_=smoothstep(2.18,2.42,u);
         float g=exp(-a*13.)*.30+exp(-b*17.)*.22*in_, blade=pow(.5+.5*cos(u*70.),3.), zone=in_*smoothstep(.02,.10,m+.60*h-vS.y)*smoothstep(.02,.10,vS.y-m+.62*h);
         vec3 c=vec3(.0022,.0018,.0024)+vec3(1.,.022,.012)*(g+zone*(.030+.20*blade*(.35+exp(-a*4.)+exp(-b*5.))))*uTail;
         gl_FragColor=vec4(c,1.); }`, { uTail: tail }), lamp, false, false);
  }

  /* the name, lit, in the middle of the band: drawn as single strokes like bent light guides */
  {
    const W = phone ? 1024 : 2048, H = W / 16, [c, g] = cv(W, H), k = H / 100; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.lineWidth = 9 * k; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#fff';
    const T = 16 * k, B = 84 * k, m = 50 * k, w = 104 * k, gap = 76 * k, r = 20 * k; let x = (W - (7 * w + 6 * gap)) / 2;
    const pen = (f) => { g.beginPath(); f(x); g.stroke(); x += w + gap; };
    const tub = (x0, open) => { g.moveTo(x0 + w, T); g.lineTo(x0 + r, T); g.quadraticCurveTo(x0, T, x0, T + r); g.lineTo(x0, B - r); g.quadraticCurveTo(x0, B, x0 + r, B); g.lineTo(x0 + w, B); if (!open) { /* closed below */ } };
    pen((a) => tub(a, 1));
    pen((a) => { g.moveTo(a + r, T); g.lineTo(a + w - r, T); g.quadraticCurveTo(a + w, T, a + w, T + r); g.lineTo(a + w, B - r); g.quadraticCurveTo(a + w, B, a + w - r, B); g.lineTo(a + r, B); g.quadraticCurveTo(a, B, a, B - r); g.lineTo(a, T + r); g.quadraticCurveTo(a, T, a + r, T); });
    pen((a) => { g.moveTo(a, B); g.lineTo(a, T); g.lineTo(a + w / 2, B - 22 * k); g.lineTo(a + w, T); g.lineTo(a + w, B); });
    pen((a) => { g.moveTo(a, B); g.lineTo(a, T); g.lineTo(a + w - r, T); g.quadraticCurveTo(a + w, T, a + w, T + r); g.lineTo(a + w, m + 8 * k - r * .4); g.quadraticCurveTo(a + w, m + 10 * k, a + w - r, m + 10 * k); g.lineTo(a, m + 10 * k); });
    pen((a) => { g.moveTo(a, B); g.lineTo(a + w / 2, T); g.lineTo(a + w, B); g.moveTo(a + 21 * k, m + 14 * k); g.lineTo(a + w - 21 * k, m + 14 * k); });
    pen((a) => { g.moveTo(a, B); g.lineTo(a, T); g.lineTo(a + w - r, T); g.quadraticCurveTo(a + w, T, a + w, T + r); g.lineTo(a + w, m - r * .2); g.quadraticCurveTo(a + w, m + 6 * k, a + w - r, m + 6 * k); g.lineTo(a, m + 6 * k); g.moveTo(a + w * .52, m + 6 * k); g.lineTo(a + w, B); });
    pen((a) => { g.moveTo(a + w, T); g.lineTo(a, T); g.lineTo(a, B); g.lineTo(a + w, B); g.moveTo(a, m); g.lineTo(a + w * .86, m); });
    const wide = 0.62, tall = wide / 16, y0 = 0.8685, cols = n(24), pos = [], nor = [], uv = [], idx = [];
    const vAt = (y) => { let a = 7.5, b = 9.6; for (let i = 0; i < 24; i++) { const q = (a + b) / 2; if (at(0, q).y < y) a = q; else b = q; } return a; };
    for (let j = 0; j <= 2; j++) for (let i = 0; i <= cols; i++) { const x1 = (i / cols - .5) * wide, v = vAt(y0 + (j / 2 - .5) * tall), o = skin.at(uAt(x1, v), v, undefined, -0.013); pos.push(o.p.x, o.p.y, o.p.z); nor.push(o.n.x, o.n.y, o.n.z); uv.push(i / cols, j / 2); }
    for (let j = 0; j < 2; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    add(build(pos, nor, uv, idx), glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      'uniform sampler2D tT; uniform float uTail; varying vec2 vUv; void main(){ float a=texture2D(tT,vUv).r; gl_FragColor=vec4(mix(vec3(1.3,.030,.016),vec3(2.6,.34,.20),smoothstep(.5,1.,a))*a*uTail*.92,1.); }',
      { tT: { value: tex(c, false) }, uTail: tail }, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), lamp, false, false);
  }


  /* ------------------------------------------------- number plate and its niche */
  const plateTex = (() => { const [c] = cv(1024, 326); return tex(c); })();
  function drawPlate() {
    const g = plateTex.image.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 326); gr.addColorStop(0, '#f2f0e0'); gr.addColorStop(1, '#dcd8bc'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 326);
    g.strokeStyle = '#23221d'; g.lineWidth = 7; g.beginPath(); g.roundRect(16, 16, 992, 294, 26); g.stroke();
    g.fillStyle = '#1b1a17'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 148px "JetBrains Mono","SF Mono",Menlo,monospace'; if ('letterSpacing' in g) g.letterSpacing = '-4px';
    g.fillText('DR · YAO LAB', 512, 172, 930); if ('letterSpacing' in g) g.letterSpacing = '0px';
    for (const x of [150, 874]) for (const y of [44, 282]) { g.fillStyle = '#8f8b78'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = '#55524690'; g.fillRect(x - 8, y - 1.5, 16, 3); }
    plateTex.needsUpdate = true;
  }
  drawPlate();
  const LIT = 'varying vec2 vUv; varying vec3 vP,vN; void main(){ vUv=uv; vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
  {
    add(patch(skin, span(0, 1.3, n(20)), span(3, 5, n(20)), { keep: (u, v) => -REG.plate(u, v) + 0.10, off: -0.036 }), glsl(LIT,
      'varying vec3 vP,vN; void main(){ float up=smoothstep(.40,.60,vP.y), a=exp(-pow((abs(vP.x)-.13)/.10,2.)); gl_FragColor=vec4(vec3(.004,.0042,.005)+vec3(.9,.95,1.)*(.10*a*up*up+.012*up),1.); }'), shell, false, false);
    const plate = new THREE.Group(); plate.position.set(0, 0.498, -0.016); plate.rotation.x = -0.05; shell.add(plate);
    add(new RoundedBoxGeometry(0.456, 0.156, 0.010, 3, 0.005), M.black, plate, false, false).position.z = -0.006;
    add(new THREE.PlaneGeometry(0.44, 0.14), glsl(LIT, `uniform sampler2D tT; varying vec2 vUv; void main(){ vec3 c=texture2D(tT,vUv).rgb; float a=exp(-pow((abs(vUv.x-.5)-.27)/.20,2.));
      gl_FragColor=vec4(c*vec3(.96,.98,1.)*(.17+.46*smoothstep(-.15,1.1,vUv.y)*(.55+.6*a)),1.); }`, { tT: { value: plateTex } }), plate, false, false);
    const white = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.4, 3.7) });
    const bulb = new RoundedBoxGeometry(0.052, 0.006, 0.010, 2, 0.003); add(merge([-1, 1].map((q) => [bulb, M4(q * 0.125, 0.586, -0.026)])), white, shell, false, false);
  }

  /* --------------------------------------------- under the bumper: diffuser, pipes, vents */
  {
    const ramp = new THREE.PlaneGeometry(1.56, 0.80, 1, 1); ramp.rotateX(-PI / 2); ramp.rotateX(-0.27);
    const fin = new THREE.Shape(); fin.moveTo(-0.03, 0.365); fin.lineTo(-0.045, 0.205); fin.quadraticCurveTo(-0.05, 0.168, -0.10, 0.160); fin.lineTo(-0.74, 0.125); fin.lineTo(-0.74, 0.16); fin.closePath();
    const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.006, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 2 }); fg.rotateY(-PI / 2); fg.scale(1, 1, -1);          // the drawing's x runs along the car
    const fins = (plain ? [] : [-0.30, -0.18, -0.06, 0.06, 0.18, 0.30]).map((x) => [fg, M4(x + 0.003, 0, 0, 0, 0, 0, [1, 1, -1])]);
    const back = patch(skin, span(0, 3.1, n(24)), span(0, 3.2, n(10)), { keep: (u, v) => -REG.under(u, v) + 0.04, off: -0.034 });
    add(merge([back, [ramp, M4(0, 0.232, -0.47)], ...fins, [new THREE.BoxGeometry(1.50, 0.07, 3.5), M4(0, 0.160, -2.65)],
      ...[-1, 1].map((s) => [new RoundedBoxGeometry(0.05, 0.05, 1.95, 2, 0.012), M4(s * 0.862, 0.158, -2.38)])]), M.black);
    // two flat pipes in dark steel
    const pipe = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; };
    const ps = pipe(0.082, 0.037, 0.026); ps.holes.push(new THREE.Path(pipe(0.0755, 0.0305, 0.021).getPoints(10)));
    const pg = new THREE.ExtrudeGeometry(ps, { depth: 0.24, curveSegments: 12, bevelEnabled: true, bevelSize: 0.0018, bevelThickness: 0.0025, bevelSegments: 3 });
    add(merge([-1, 1].map((s) => [pg, M4(s * 0.50, 0.268, -0.262)])), M.alloy);
    // slits at the corners with a red reflector standing in them, and the fog lamp in the middle
    add(merge([patch(skin, span(3.1, 3.8, n(8)), span(2.2, 4.7, n(16)), { keep: (u, v) => -REG.vent(u, v) + 0.2, off: -0.045 }), ...[-1, 1].map((q) => [new THREE.PlaneGeometry(0.15, 0.06), M4(q * 0.50, 0.268, -0.16)])]), M.dark, shell, false, false);
    const P = [], N = []; for (const v of span(2.62, 4.28, 12)) { const o = skin.at(3.40 - 0.05 * (v - 3.4), v, undefined, -0.014); P.push(o.p); N.push(o.n); }
    guides.push(carry(P, N, [[-0.0045, 0], [0, 0.0012], [0.0045, 0]], { closed: false, mirror: true }), [new RoundedBoxGeometry(0.014, 0.075, 0.012, 2, 0.004), M4(0, 0.29, -0.052)]);
  }

  /* ---------------------------------------------------------------- wheels */
  const wheels = { at: [], parts: [], turn: 0 };
  {
    const R = AXLE.r, w = 0.147, prof = [];
    const half = [[0.252, w - 0.022], [0.268, w - 0.008], [0.292, w], [0.314, w - 0.002], [0.333, w - 0.012], [0.3445, w - 0.028], [R - 0.0006, w - 0.047], [R, 0.092], [R, 0.086], [R - 0.008, 0.085], [R - 0.008, 0.075], [R, 0.074], [R, 0.032], [R - 0.008, 0.031], [R - 0.008, 0.019], [R, 0.018]];
    for (const [r, x] of half) prof.push([r, -x]); for (const [r, x] of [...half].reverse()) prof.push([r, x]);
    const seg = n(56), tyre = new THREE.LatheGeometry(V2(prof), seg); tyre.rotateZ(-PI / 2);
    const barrel = new THREE.LatheGeometry(V2([[0.232, -0.12], [0.232, 0.06], [0.240, 0.108], [0.2475, 0.120], [0.2545, 0.1235], [0.2585, 0.1215], [0.2575, 0.1150], [0.2500, 0.1050]]), seg); barrel.rotateZ(-PI / 2);
    // five pairs of slim spokes, drawn flat, given thickness, then dished
    const sp = new THREE.Shape(); sp.moveTo(-0.017, 0.045); sp.lineTo(-0.0095, 0.150); sp.lineTo(-0.0125, 0.246); sp.lineTo(0.0125, 0.246); sp.lineTo(0.0095, 0.150); sp.lineTo(0.017, 0.045); sp.closePath();
    const sg = new THREE.ExtrudeGeometry(sp, { depth: 0.020, bevelEnabled: true, bevelSize: 0.0035, bevelThickness: 0.0045, bevelSegments: 3, steps: 1, curveSegments: 4 });
    { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const r = hypot(p.getX(i), p.getY(i)); p.setZ(i, p.getZ(i) + 0.070 + 0.034 * pow(r / 0.25, 2)); } sg.computeVertexNormals(); }
    const spokes = []; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) spokes.push([sg, new THREE.Matrix4().makeRotationY(PI / 2).multiply(new THREE.Matrix4().makeRotationZ(i / 5 * PI * 2 + s * 0.17)).multiply(new THREE.Matrix4().makeRotationZ(0))]);
    const hub = new THREE.CylinderGeometry(0.066, 0.072, 0.050, 40); hub.rotateZ(-PI / 2); const cap = new THREE.CylinderGeometry(0.030, 0.034, 0.012, 32); cap.rotateZ(-PI / 2); const nut = new THREE.CylinderGeometry(0.0095, 0.0105, 0.018, 6); nut.rotateZ(-PI / 2);
    const rimG = merge([barrel, ...spokes, [hub, M4(0.082, 0, 0)], [cap, M4(0.110, 0, 0)], ...span(0, 4, 4).map((i) => [nut, M4(0.110, sin(i / 5 * PI * 2 + .3) * 0.049, cos(i / 5 * PI * 2 + .3) * 0.049)])]);
    const disc = new THREE.LatheGeometry(V2([[0.10, -0.006], [0.196, -0.006], [0.198, -0.004], [0.198, 0.028], [0.196, 0.030], [0.100, 0.030], [0.095, 0.018]]), seg); disc.rotateZ(-PI / 2);
    // caliper: dull gold, the same gold as the words inside
    const cs = new THREE.Shape(); cs.absarc(0, 0, 0.214, 0.42, 1.46, false); cs.absarc(0, 0, 0.128, 1.40, 0.48, true); cs.closePath();
    const cal = new THREE.ExtrudeGeometry(cs, { depth: 0.062, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 10 }); cal.rotateY(PI / 2); cal.translate(-0.018, 0, 0);
    const gold = std({ color: 0x9c7a35, metalness: 0.6, roughness: 0.42 }, 0.9), bark = plain ? null : (() => {                    // tread, as height: four grooves running round, blocks between them cut at a slant (across the tyre = up in this picture)
      const [c, g] = cv(64, 512); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 512); g.strokeStyle = '#000'; g.lineWidth = 5; for (const [y0, y1, d] of [[96, 178, 22], [190, 250, -14], [262, 322, 14], [334, 416, -22]]) for (const x of [-32, 0, 32, 64]) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x + d, y1); g.stroke(); } g.fillStyle = '#000'; for (const y of [178, 250, 322]) g.fillRect(0, y, 64, 12); const t = tex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 1); return t; })();
    if (bark) { M.rubber.bumpMap = bark; M.rubber.bumpScale = 2.4; }
    for (const [z, k] of [[AXLE.rear, 1], [AXLE.front, 0.88]]) for (const s of [-1, 1]) wheels.at.push({ x: s * (k === 1 ? 0.792 : 0.800), z, s, k });
    for (const [g, m] of [[tyre, M.rubber], [rimG, M.alloy], [disc, M.disc]]) { const im = new THREE.InstancedMesh(g, m, 4); im.receiveShadow = true; im.frustumCulled = false; shell.add(im); wheels.parts.push(im); }
    add(merge(wheels.at.map(({ x, z, s, k }) => [cal, M4(x, R, z, 0, s > 0 ? 0 : PI, 0, [k, 1, s > 0 ? 1 : -1])])), gold);
    const o = new THREE.Object3D(); o.rotation.order = 'YXZ';
    wheels.roll = (a) => { wheels.at.forEach(({ x, z, s, k }, i) => { o.position.set(x, R, z); o.rotation.set(s > 0 ? -a : a, s > 0 ? 0 : PI, 0); o.scale.set(k, 1, 1); o.updateMatrix(); wheels.parts.forEach((p) => p.setMatrixAt(i, o.matrix)); }); wheels.parts.forEach((p) => { p.instanceMatrix.needsUpdate = true; }); };
    wheels.roll(0.4);
    // the dark inside of the wheel arches
    const liner = new THREE.CylinderGeometry(0.392, 0.392, 0.36, n(40), 1, true, -PI * 0.62, PI * 1.24); liner.rotateZ(PI / 2); liner.rotateX(-PI / 2);
    const wall = new THREE.CircleGeometry(0.40, 32); const well = new THREE.MeshBasicMaterial({ color: 0x010102, side: THREE.DoubleSide });
    add(merge(wheels.at.flatMap(({ z, s }) => [[liner, M4(s * 0.745, R, z)], [wall, M4(s * 0.60, R, z, 0, s * PI / 2, 0)]])), well, shell, false, false);
  }

  /* --------------------------------------------- door mirrors, aerial, third brake light */
  {
    const seg = n(32), ring = n(18), pos = [], uv = [], idx = [], P = (a, e) => Math.sign(a) * pow(abs(a), e);
    for (let j = 0; j <= ring; j++) for (let i = 0; i <= seg; i++) { const f = (j / ring - .5) * PI, t = i / seg * PI * 2; let x = P(cos(f), .7) * P(cos(t), .75) * 0.108, y = P(sin(f), .8) * 0.066, z = P(cos(f), .7) * P(sin(t), .85) * 0.085; z = z > 0.022 ? 0.022 + (z - 0.022) * 0.10 : z; y *= 1 - 0.25 * (z < 0 ? -z / 0.085 : 0) ** 2; x -= 0.010 * (y / 0.066); pos.push(x, y, z); uv.push(i / seg, j / ring); }
    for (let j = 0; j < ring; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const cup = build(pos, null, uv, idx), stalk = new RoundedBoxGeometry(0.13, 0.026, 0.06, 3, 0.010);
    const face = new THREE.Shape(); face.moveTo(-0.070, -0.046); face.quadraticCurveTo(-0.088, -0.046, -0.088, -0.026); face.lineTo(-0.090, 0.030); face.quadraticCurveTo(-0.090, 0.050, -0.070, 0.051); face.lineTo(0.060, 0.047); face.quadraticCurveTo(0.082, 0.046, 0.083, 0.024); face.lineTo(0.082, -0.022); face.quadraticCurveTo(0.080, -0.044, 0.060, -0.045); face.closePath();
    const fg = new THREE.ShapeGeometry(face, 10);
    const both = (geo, m) => merge([-1, 1].map((q) => [geo, M4(q * 1.005, 1.016, -2.76, 0, q * -0.10, 0, [q, 1, 1]).multiply(m)]));
    add(both(cup, new THREE.Matrix4()), M.gloss); add(both(stalk, M4(-0.120, -0.052, -0.022, 0, 0, 0.30)), M.black);
    add(both(fg, M4(0, 0, 0.0330)), glsl('varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `varying vec3 vP; void main(){ float x=abs(vP.x)-1.005, y=vP.y-1.016, h=smoothstep(-.05,.05,y), l=exp(-pow((y+.004)/.010,2.)); vec3 c=vP.x<0.?vec3(.62,.40,1.):vec3(.30,.72,1.);      // they show the two cars behind
      gl_FragColor=vec4(mix(vec3(.010,.011,.017),vec3(.020,.024,.046),h)+c*(.05*h+.16*l*exp(-pow((x+.015)/.045,2.))),1.); }`), shell, false, false);
    // the aerial: a small solid fin, lens-shaped in plan, thin at the top
    const fin = [], fi = [], F = 18; for (let j = 0; j <= 8; j++) { const h = j / 8, zr = mix(0.022, 0.004, h), zf = mix(-0.125, -0.014, pow(h, 0.62)), w = 0.0135 * (1 - 0.74 * h) * (j === 8 ? 0.4 : 1); for (let i = 0; i < F; i++) { const t = i / F * PI * 2; fin.push(cos(t) * w, 0.046 * sin(h * PI / 2), (zr + zf) / 2 + sin(t) * (zr - zf) / 2); } }
    for (let j = 0; j < 8; j++) for (let i = 0; i < F; i++) { const a = j * F + i, b = j * F + (i + 1) % F; fi.push(a, a + F, b, b, a + F, b + F); } fin.push(0, 0.0465, -0.004); for (let i = 0; i < F; i++) fi.push(8 * F + i, 9 * F, 8 * F + (i + 1) % F);
    const q = skin.at(0, 18.6); add(build(fin, null, null, fi), M.gloss).position.set(0, q.p.y - 0.004, q.p.z);
    const P3 = [], N3 = []; for (const u of span(-0.62, 0.62, 16)) { const o = skin.at(u, 16.72, undefined, -0.030); P3.push(o.p); N3.push(o.n); }
    guides.push(carry(P3, N3, [[-0.0035, 0], [0.0035, 0]], { closed: false }));
    add(merge(guides), M.lit, lamp, false, false);
  }

  if (plain) {                                                                    // no inside to look into, so the windows are simply dark
    const pane = (us, vs, f) => patch(skin, us, vs, { keep: (u, v) => -f(u, v) + 0.02, off: -0.007 }), v = span(14.1, 17.1, n(20));
    add(merge([pane(span(0, 3.4, n(16)), v, REG.rear), pane(span(5.2, 11, n(20)), v, REG.side), pane(span(11.2, 15, n(16)), v, REG.front)]), M.gloss);
  }
  return { car, shell, lamp, skin, M, at, REG, tail, wheels, drawPlate };
}
