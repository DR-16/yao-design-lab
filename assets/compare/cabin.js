/* Compare · the inside of the car. Left is always car A's violet, right is always car B's cyan, as in the product.
   Seats, dashboard and doors are skins too, so leather bends the light the way leather does. */

import { THREE, PI, clamp, mix, V2 } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Skin, patch, lines, span, outline, even, rim, carry, bridge, merge, build } from './geo.js';
import { LAMPS } from './world.js';
import { mirrorParts } from './mirror.js';

const { abs, max, min, pow, sin, cos, sign } = Math;
const soft = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));

export const SEAT = { x: 0.368, z: -1.98, y: 0.44, tilt: 0.30 }, MIRROR_AT = new THREE.Vector3(0, 1.158, -2.70), SCREEN = { at: new THREE.Vector3(0, 0.905, -2.585), w: 0.352, h: 0.176, tilt: -0.10 }, WHEEL = { at: new THREE.Vector3(-0.368, 0.902, -2.42), tilt: 0.40 }, DIALS = new THREE.Vector3(-0.368, 0.966, -2.588);

export function buildCabin(S, C, { phone = false, street = null } = {}) {
  const { add: put, std, phys, glsl, cv, tex, bake } = S;
  const g = new THREE.Group(); C.car.add(g);
  const add = (geo, mat, parent = g, cast = false, recv = true) => put(geo, mat, parent, cast, recv);
  const n = (k) => max(2, Math.round(k * (phone ? 0.7 : 1))), skin = C.skin, REG = C.REG;

  /* leather: a fine grain, baked as slopes so that it melts away with distance */
  const grain = bake(512, 512, `
    vec3 hh; for(int k=0;k<3;k++){ vec2 p=(vUv+vec2(k==1?.0016:0.,k==2?.0016:0.))*46.; float d1=9.,d2=9.; vec2 id=floor(p); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 q=id+vec2(x,y), w=mod(q,46.); vec2 o=q+.5+.8*(vec2(h21(w+3.),h21(w+19.))-.5)-p; float d=length(o); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
      float h=smoothstep(.02,.34,d2-d1); if(k==0) hh.x=h; else if(k==1) hh.y=h; else hh.z=h; }
    c=normalize(vec3(hh.x-hh.y,hh.x-hh.z,.55))*.5+.5;`, { colorSpace: THREE.NoColorSpace, wrap: THREE.RepeatWrapping });
  const M = {
    leather: phys({ color: 0x17171c, roughness: 0.52, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x6a6a80) }, 0.55),
    soft: std({ color: 0x0f1014, roughness: 0.74 }, 0.45),
    roof: std({ color: 0x26272e, roughness: 0.96 }, 0.35), lining: std({ color: 0x0c0d12, roughness: 1 }, 0.45),
    black: std({ color: 0x08090c, roughness: 0.55 }, 0.6),
    gloss: phys({ color: 0x040507, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05 }, 0.9),
    metal: std({ color: 0xa6a9b2, metalness: 1, roughness: 0.28 }, 1.1),
    dusk: std({ color: 0x4c4e57, metalness: 1, roughness: 0.36 }, 1.0),
    satin: std({ color: 0x0b0c11, roughness: 0.58, metalness: 0.3 }, 0.7),
    spoke: std({ color: 0x0a0b0f, roughness: 0.62 }, 0.5),
    frame: std({ color: 0x23242a, metalness: 0.7, roughness: 0.52 }, 0.8),
    thread: std({ color: 0xffcb66, roughness: 0.6, emissive: 0x3a2708, emissiveIntensity: 0.6 }, 0.6),
  };

  /* Everything soft in here gets two things in its shader. Its grain, laid on in metres, so that a pore is a millimetre and a half on the seats as on the dashboard.
     And what comes in from the street: the glow of both sides on whatever is near the windscreen, and two warm pools of light from every pair of lamps we pass,
     which slide from the dashboard over the seats to the back. gleam = how much of that it shows, pores = how deep the grain is, fine = tiles per metre */
  const inner = (m, gleam, pores, fine) => {
    const U = { uGleam: { value: gleam }, uPores: { value: pores }, uFine: { value: fine }, tGrain: { value: grain } };
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, street || { uRoll: { value: 0 }, uLampK: { value: 0 } }, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn;').replace('#include <project_vertex>', '#include <project_vertex>\nvIn=(modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn; uniform float uGleam,uPores,uFine; uniform sampler2D tGrain;' + LAMPS)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 g=inverseTransformDirection(normal,viewMatrix), a=abs(g); bool flat_=a.y>a.x&&a.y>a.z, front=a.z>a.x; vec2 q=flat_?vIn.xz:front?vIn.xy:vIn.zy, sl=(texture2D(tGrain,q*uFine).xy*2.-1.)*uPores;
          g=normalize(g+(flat_||front?vec3(1.,0.,0.):vec3(0.,0.,1.))*sl.x+(flat_?vec3(0.,0.,1.):vec3(0.,1.,0.))*sl.y); normal=normalize((viewMatrix*vec4(g,0.)).xyz); }`)
        .replace('#include <opaque_fragment>', `{ vec3 wN=inverseTransformDirection(normal,viewMatrix), wV=normalize(cameraPosition-vIn); float dz=lampDz(vIn.z*1.9-4.), band=exp(-dz*dz*.85), back=smoothstep(-2.50,-2.20,vIn.z); vec3 warm=vec3(1.,.56,.24)*band, sum=vec3(0.);
          for(int i=-1;i<=1;i+=2){ float s=float(i); vec3 L=normalize(vec3(s*.62-vIn.x*.3,.58,mix(-.52,.62,back))), H=normalize(L+wV); sum+=warm*smoothstep(-.40,.45,s*vIn.x)*(max(0.,dot(wN,L))*.013+pow(max(0.,dot(wN,H)),16.)*.060); }
          sum+=mix(vec3(.34,.13,.72),vec3(.06,.40,.62),smoothstep(-.5,.5,vIn.x))*(max(0.,wN.y)*.010+pow(1.-clamp(dot(wN,wV),0.,1.),2.5)*.030)*smoothstep(-2.50,-3.10,vIn.z); outgoingLight+=sum*uGleam; }
        #include <opaque_fragment>`); };
    return m;
  };
  inner(M.leather, 1, .34, 13); inner(M.soft, 1, .26, 11); inner(M.lining, .6, .22, 20);

  /* ------------------------------------------------------------------ seats
     half a cross-section from the middle of the back round to the middle of the cushion */
  const ring = (y, w, zb, d, b) => [[0, y, zb], [w * .40, y, zb - .002], [w * .72, y, zb - .012], [w * .955, y, zb - .046], [w * 1.0, y, zb - .100], [w * .90, y, zb - d - b], [w * .64, y, zb - d - b * .62], [w * .32, y, zb - d + .004], [0, y, zb - d + .006]];
  const backrest = new Skin([
    ring(-.02, .205, -.010, .135, .030), ring(.03, .218, .002, .140, .046), ring(.13, .228, .012, .142, .058), ring(.25, .236, .018, .138, .060), ring(.36, .240, .016, .128, .054), ring(.44, .232, .008, .114, .040), ring(.505, .205, -.004, .098, .022), ring(.548, .160, -.016, .082, .010), ring(.572, .105, -.030, .066, .003), ring(.580, .050, -.042, .054, 0),
    Array.from({ length: 9 }, (_, i) => [0, .582, mix(-.052, -.086, i / 8)]) ]);
  const head_ = (y, w, zb, d, r) => [[0, y, zb], [w * .42, y, zb - .001], [w * .78, y, zb - .005], [w * .985, y, zb - .022], [w * 1.0, y, zb - d * .52], [w * .93, y, zb - d + r * .2], [w * .66, y, zb - d - r], [w * .33, y, zb - d - r * .6], [0, y, zb - d - r * .45]];
  const pillow = new Skin([
    head_(-.006, .070, -.020, .048, 0), head_(.000, .112, -.008, .072, .003), head_(.016, .134, .001, .090, .008), head_(.052, .142, .005, .098, .014), head_(.098, .143, .003, .096, .015), head_(.136, .137, -.004, .084, .010), head_(.156, .118, -.014, .068, .004), head_(.165, .076, -.026, .050, 0),
    Array.from({ length: 9 }, (_, i) => [0, .1675, mix(-.034, -.066, i / 8)]) ]);
  const cap_ = (u, v) => { const x = u / 2.62, y = (v - 3.55) / 2.42; return pow(pow(abs(x), 5) + pow(abs(y), 5), 0.2) - 1; };
  const seam = (u, v) => { const x = u / 2.62, y = (v - 4.05) / 3.15; return pow(pow(abs(x), 5) + pow(abs(y), 5), 0.2) - 1; };        // the stitched panel on the back
  const metric = (u, v, p) => [abs(p.x) > .2 ? p.z : p.x, p.y];
  const words = [0, 1].map(() => { const [c] = cv(phone ? 768 : 1280, phone ? 768 : 1280); return tex(c); });
  const seats = new THREE.Group(); g.add(seats);
  const thread = () => new THREE.CylinderGeometry(0.00072, 0.00072, 0.0058, 4, 1, true);                              // one stitch; it is never more than two pixels wide
  {
    const us = lines([0, 2, n(9)], [2, 3.6, n(12)], [3.6, 8, n(16)]), vs = lines([0, 1, n(3)], [1, 7, n(20)], [7, 10, n(14)]);
    const back = patch(backrest, us, vs, { metric });
    const head = patch(pillow, span(0, 8, n(26)), span(0, 8, n(20)), { metric });
    const post = new THREE.CylinderGeometry(0.0058, 0.0058, 0.09, 14), collar = new THREE.CylinderGeometry(0.011, 0.012, 0.010, 18);
    const cushion = new RoundedBoxGeometry(0.47, 0.17, 0.52, 5, 0.06);
    // stitches: short threads lying along the seam, two rows
    const run = even(backrest, outline(seam, 0, 4.05, 300, 4, 5), 0.0092), st = thread(), list = [], o3 = new THREE.Object3D(), P = new THREE.Vector3(), T = new THREE.Vector3(), O = { p: new THREE.Vector3(), n: new THREE.Vector3() }, O2 = { p: new THREE.Vector3(), n: new THREE.Vector3() };
    const cord = (r) => span(0, 7, 7).map((i) => { const a = PI - i / 7 * PI; return [cos(a) * -r, -0.0004 + sin(a) * r * 1.15]; }), pipe = rim(backrest, run, cord(0.0026)), run2 = even(pillow, outline(cap_, 0, 3.55, 240, 4, 4), 0.0092), pipe2 = rim(pillow, run2, cord(0.0022));
    const rest = M4(0, 0.600, -0.012, -0.10), sew = (sk, line_, vm, ks, m) => { for (const k of ks) line_.forEach(([u, v], i) => { const f = ([a, b]) => [a * k, vm + (b - vm) * k], [u0, v0] = f([u, v]), [u1, v1] = f(line_[(i + 1) % line_.length]); sk.at(u0, v0, O, .0005); sk.at(u1, v1, O2, .0005); T.subVectors(O2.p, O.p).normalize(); o3.position.copy(O.p); o3.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), T); o3.updateMatrix(); list.push(m ? m.clone().multiply(o3.matrix) : o3.matrix.clone()); }); };
    sew(backrest, run, 4.05, [0.970, 1.034], null); sew(pillow, run2, 3.55, [0.952], rest);
    const word = patch(backrest, span(-2.2, 2.2, n(20)), span(2.2, 7.4, n(18)), { mirror: false, off: 0.0009 });
    { const p = word.attributes.position, uv = word.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.372 + 0.5, (p.getY(i) - 0.330) / 0.372 + 0.5); }
    for (const s of [-1, 1]) {
      const seat = new THREE.Group(); seat.position.set(s * SEAT.x, SEAT.y, SEAT.z - 0.10); seat.rotation.x = SEAT.tilt; seats.add(seat);
      add(merge([back, pipe, [head, rest], [pipe2, rest], [cushion, M4(0, -0.10, -0.30, -SEAT.tilt - 0.10)]]), M.leather, seat, true);
      add(merge([-1, 1].flatMap((k) => [[post, M4(k * 0.052, 0.592, -0.058)], [collar, M4(k * 0.052, 0.578, -0.058)]])), M.metal, seat);
      const im = new THREE.InstancedMesh(st, M.thread, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; seat.add(im);
      add(word, std({ map: words[s < 0 ? 0 : 1], bumpMap: words[s < 0 ? 0 : 1], bumpScale: 1.6, transparent: true, roughness: 0.62, emissive: 0xffffff, emissiveMap: words[s < 0 ? 0 : 1], emissiveIntensity: 0.16, polygonOffset: true, polygonOffsetFactor: -2 }, 0.5), seat, false, true).renderOrder = 3;
    }
    // the small seats behind, seen over the shelf
    const rear = merge([-1, 1].flatMap((s) => [[back, M4(s * 0.33, 0.50, -1.115, 0.42, PI, 0, [1.12, .92, .9])], [head, M4(s * 0.33, 0.965, -0.985, 0.10, PI, 0, [1.0, .62, .8])]]));
    add(rear, M.leather, g, true);
  }
  /* the words, stitched in gold thread; on an upright phone the seats never fit the picture, there the page says it */
  function drawWords(cn, on = true) {
    const T = [[cn ? '准.' : 'Accurate.', ['temperature: 0', 'JSON schema', cn ? '不编造' : 'no made-up specs']], [cn ? '免费.' : 'Free.', ['$0 / mo', cn ? '不绑卡' : 'no credit card', cn ? '自带 Groq key' : 'bring your own Groq key']]];
    T.forEach(([big, small], k) => {
      const c = words[k].image, x = c.getContext('2d'), N = c.width, s = N / 1000; x.clearRect(0, 0, N, N); words[k].needsUpdate = true; if (!on) return; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      const px = cn ? 330 : 210; x.font = `italic 700 ${px * s}px Fraunces,"Noto Serif SC","Songti SC",Georgia,serif`; x.fillStyle = '#ffcb66'; x.save(); if (cn) { x.transform(1, 0, -0.10, 1, 0.10 * 470 * s, 0); } x.translate(N / 2, (cn ? 470 : 440) * s); x.scale(1, 1.08); x.fillText(big, 0, 0, 900 * s); x.restore();
      // satin stitch: slanted threads inside the letters
      x.globalCompositeOperation = 'source-atop'; x.lineWidth = 2.2 * s; for (let i = -1000; i < 1400; i += 7) { x.strokeStyle = i % 14 ? 'rgba(255,232,176,.55)' : 'rgba(150,98,22,.50)'; x.beginPath(); x.moveTo(i * s, 0); x.lineTo((i + 300) * s, 520 * s); x.stroke(); } x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#f3ead6'; small.forEach((t, i) => { const mono = /^[\x20-\x7e]+$/.test(t); x.font = `500 ${(mono ? 66 : 72) * s}px "JetBrains Mono","PingFang SC","Noto Sans SC",Menlo,monospace`; x.save(); x.translate(N / 2, (606 + i * 112) * s); x.scale(0.88, 1.12); x.fillText(t, 0, 0, 930 * s); x.restore(); });
      words[k].needsUpdate = true;
    });
  }


  /* -------------------------------------------------------------- dashboard
     one soft body from the windscreen to the knees; a strip of light is let into it, violet on the left, cyan on the right */
  const DASH = (() => {
    const xs = [0, .12, .24, .36, .48, .60, .70, .80, .90, 1.0], rows = [[.955, -3.24], [.968, -3.08], [.972, -2.94], [.966, -2.80], [.950, -2.705], [.930, -2.668], [.905, -2.662], [.880, -2.668], [.862, -2.660], [.842, -2.628], [.800, -2.612], [.730, -2.632], [.620, -2.69], [.480, -2.74], [.360, -2.76]];
    return new Skin(rows.map(([y, z], k) => xs.map((x) => { const q = x / .8; return [x, y - .014 * q * q * (k < 5 ? 1 : .6), z + .105 * pow(q, 2.7) * soft(k, -.5, 4)]; })), { closeTop: false, flip: true });
  })();
  const line = (sk, us, v, off, w, extra = {}) => { const P = [], N = []; for (const u of us) { const o = sk.at(u, typeof v === 'function' ? v(u) : v, undefined, off); P.push(o.p); N.push(o.n); } return carry(P, N, [[-w / 2, 0], [0, w * .28], [w / 2, 0]], { closed: false, ...extra }); };
  /* light strips take their colour from the side of the car they are on */
  const strip = glsl('varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    `uniform float uAmb; varying vec2 vUv; varying vec3 vP; void main(){ float e=1.-abs(vUv.y*2.-1.); float s=smoothstep(-.10,.10,vP.x); vec3 v=mix(vec3(.62,.13,1.),vec3(.26,.14,1.),smoothstep(-.75,-.05,vP.x)), c=mix(vec3(.08,.22,1.),vec3(.0,.62,.95),smoothstep(.05,.70,vP.x));
      gl_FragColor=vec4((mix(v,c,s)*1.7+.03)*smoothstep(0.,.5,e)*uAmb,1.); }`, { uAmb: { value: 1 } }, { side: THREE.DoubleSide });
  {
    const us = span(0, 7.55, n(30));
    add(merge([patch(DASH, us, lines([0, 3, n(6)], [3, 6.35, n(16)]), {}), patch(DASH, us, lines([7.75, 14, n(20)]), {})]), M.soft);
    add(patch(DASH, us, span(6.2, 7.9, n(5)), { off: -0.009 }), M.satin);                                                             // the recessed band the light lies in
    add(line(DASH, span(-7.5, 7.5, n(80)), 7.62, -0.004, 0.0048), strip, g, false, false);
    add(line(DASH, span(-7.5, 7.5, n(80)), 6.42, 0.0006, 0.0030), M.dusk, g, false, false);
    // air vents near the doors: long slots with thin blades
    const blade = new RoundedBoxGeometry(0.150, 0.0022, 0.016, 2, 0.001), vane = [];
    for (const [x, w] of [[-0.655, .5], [0.655, .5]]) { const u = x / .1105 * .92, o = DASH.at(u, 6.98, undefined, 0.002); for (const k of [-1, 0, 1]) vane.push([blade, M4(o.p.x, o.p.y + k * 0.0062 - .002, o.p.z, 0.05, Math.atan2(o.n.x, o.n.z), 0, [w, 1, 1])]); }
    add(merge(vane), M.metal, g, false, false);
    // stitching along the edge of the pad
    const st = thread(), run = even(DASH, span(-7.4, 7.4, 200).map((u) => [u, 4.55]), 0.0092, false), im = new THREE.InstancedMesh(st, M.thread, run.length), o3 = new THREE.Object3D(), T = new THREE.Vector3();
    run.forEach(([u, v], i) => { const a = DASH.at(u, v, undefined, .0008), [u1, v1] = run[min(run.length - 1, i + 1)], b = DASH.at(u1, v1, undefined, .0008); T.subVectors(b.p, a.p); if (T.lengthSq() < 1e-9) T.set(1, 0, 0); T.normalize(); o3.position.copy(a.p); o3.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), T); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); }); im.frustumCulled = false; g.add(im);
  }

  /* ------------------------------------------------------------ centre screen */
  const screen = new THREE.Group(); screen.position.copy(SCREEN.at); screen.rotation.x = SCREEN.tilt; g.add(screen);
  const glassOn = glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',          // when it is on, the product's own two colours stand in its corners; on top of them a picture (screens.js), or the page's own words
    `uniform float uOn,uUI; uniform sampler2D tUI; varying vec2 vUv; void main(){ vec2 p=vUv-.5; vec3 c=vec3(.0022,.0022,.0060)+vec3(.0075,.0070,.020)*(1.-vUv.y); c+=vec3(.105,.060,.31)*exp(-dot((p-vec2(-.42,.30))*vec2(1.7,1.5),(p-vec2(-.42,.30))*vec2(1.7,1.5))*5.)*.30+vec3(.016,.095,.21)*exp(-dot((p-vec2(.42,-.30))*vec2(1.7,1.5),(p-vec2(.42,-.30))*vec2(1.7,1.5))*5.)*.34;
      if(uUI>.001){ vec4 t=texture2D(tUI,vUv); c=mix(c,t.rgb*.92,t.a*uUI); } gl_FragColor=vec4(mix(vec3(.0016,.0017,.0024),c,uOn),1.); }`, { uOn: { value: 0 }, tUI: { value: null }, uUI: { value: 0 } });
  const [face2, pen] = cv(phone ? 1024 : 1536, phone ? 512 : 768), picture = glassOn.uniforms.tUI.value = tex(face2); let shown = null;
  /* key says what the picture is; draw(pen) gets a sheet of 1024 × 512 and is only asked when the key is a new one */
  function paint(key, draw) {
    if (key === shown) return; shown = key; const k = face2.width / 1024; pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, face2.width, face2.height); pen.setTransform(k, 0, 0, k, 0, 0); pen.globalAlpha = 1; pen.textBaseline = 'alphabetic'; pen.save(); draw(pen); pen.restore(); picture.needsUpdate = true;
  }
  {
    add(new RoundedBoxGeometry(SCREEN.w + 0.0090, SCREEN.h + 0.0095, 0.012, 4, 0.0042), M.black, screen).position.set(0, 0, -0.0062);
    add(new RoundedBoxGeometry(SCREEN.w + 0.0125, SCREEN.h + 0.0130, 0.010, 4, 0.0049), M.frame, screen).position.set(0, 0, -0.0090);
    add(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), glassOn, screen, false, false).position.z = 0.0004;
    add(new RoundedBoxGeometry(0.16, 0.10, 0.05, 3, 0.015), M.black, screen).position.set(0, -0.03, -0.040);
  }

  /* ------------------------------------------------------------ steering wheel */
  const wheel = new THREE.Group(); wheel.position.copy(WHEEL.at); wheel.rotation.x = -WHEEL.tilt; g.add(wheel);
  {
    const R = 0.180, pts = span(0, 63, 63).map((i) => { const a = i / 64 * PI * 2, x = sin(a) * R, y = cos(a) * R * .985; return new THREE.Vector3(x, y < -0.142 ? -0.142 + (y + .142) * .25 : y, 0); });
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal'), rimG = new THREE.TubeGeometry(curve, n(110), 0.0158, n(14), true);
    { const p = rimG.attributes.position, nn = rimG.attributes.normal; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getY(i)), thumb = Math.exp(-pow((abs(a) - .95) / .22, 2)) * .0030; p.setXYZ(i, p.getX(i) + nn.getX(i) * thumb, p.getY(i) + nn.getY(i) * thumb, p.getZ(i) + nn.getZ(i) * (thumb - .0012)); } const t = rimG.attributes.uv; for (let i = 0; i < t.count; i++) t.setX(i, t.getX(i) * 11); }
    add(rimG, M.leather, wheel);
    const spoke = (w0, w1, l0, l1, bow) => { const q = new THREE.Shape(); q.moveTo(l0, -w0 / 2); q.quadraticCurveTo(mix(l0, l1, .6), -w1 / 2 - bow, l1, -w1 / 2); q.lineTo(l1, w1 / 2); q.quadraticCurveTo(mix(l0, l1, .6), w1 / 2 + bow * .3, l0, w0 / 2); q.closePath(); return new THREE.ExtrudeGeometry(q, { depth: 0.010, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 10 }); };
    const side = spoke(0.060, 0.034, 0.045, 0.170, -0.006), foot = spoke(0.052, 0.036, 0.040, 0.140, -0.004);
    add(merge([[side, M4(0, 0.002, -0.028)], [side, M4(0, 0.002, -0.018, 0, PI, 0)], [foot, M4(0, 0, -0.026, 0, 0, -PI / 2)]]), M.spoke, wheel);
    const blade = spoke(0.0045, 0.0030, 0.060, 0.140, 0); add(merge([[blade, M4(0, -0.020, -0.0150, 0, 0, .02, [1, 1, .45])], [blade, M4(0, -0.020, -0.0105, 0, PI, .02, [1, 1, .45])]]), M.frame, wheel);
    const pad = (() => { const K = n(72), rs = [[1, -.030], [1, -.006], [.988, -.0005], [.955, .0042], [.88, .0078], [.70, .0105], [.42, .0122], [0, .0128]], pos = [], ix = []; for (const [k, z] of rs) for (let i = 0; i < K; i++) { const a = i / K * PI * 2, c = cos(a), q = sin(a), y = sign(q) * pow(abs(q), .52) * .053; pos.push(sign(c) * pow(abs(c), .52) * .064 * k * (1 + .10 * (y / .053)), y * k, z); } for (let j = 0; j < rs.length - 1; j++) for (let i = 0; i < K; i++) { const a = j * K + i, b = j * K + (i + 1) % K; ix.push(a, b, a + K, b, b + K, a + K); } return build(pos, null, null, ix); })();
    add(pad, M.soft, wheel).position.z = -0.004; const col = new THREE.CylinderGeometry(0.034, 0.042, 0.16, 28); col.rotateX(PI / 2); add(col, M.black, wheel).position.z = -0.105;
    const key = new RoundedBoxGeometry(0.0085, 0.0050, 0.0030, 2, 0.0012), keys = []; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) keys.push([key, M4(s * (0.088 + (i % 2) * 0.017), i < 2 ? 0.012 : -0.001, -0.0095)]);
    add(merge(keys), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.030, 0.032, 0.045) }), wheel, false, false);
    const stalk = new THREE.CapsuleGeometry(0.0062, 0.075, 4, 12); add(merge([[stalk, M4(-0.098, 0.028, -0.082, 0.1, 0, 1.25)], [stalk, M4(0.098, 0.028, -0.082, 0.1, 0, -1.25)]]), M.black, wheel);
  }

  /* ---------------------------------------------------------------- two dials
     temperature (0…2, stands at 0) and dollars a month (0…20, stands at 0) */
  const dials = new THREE.Group(); dials.position.copy(DIALS); dials.rotation.x = -0.16; g.add(dials); const needles = [], faces = [];
  {
    const cowl = []; for (const [k, z] of [[1.00, -.075], [1.00, .010], [1.012, .024], [1.06, .028], [1.10, .018], [1.12, -.020], [1.12, -.080]]) { const r = []; for (let i = 0; i < n(80); i++) { const a = i / n(80) * PI * 2, c = cos(a), q = sin(a), x = sign(c) * pow(abs(c), .62) * .150 * k, y = sign(q) * pow(abs(q), .72) * .067 * k; r.push(new THREE.Vector3(x, y + (q > 0 ? .006 * k : 0), z + (q > 0 ? .022 * q * q * soft(z, -.02, .02) : 0))); } cowl.push(r); }
    add(merge(cowl.slice(1).map((r, i) => bridge(cowl[i], r, { flip: false }))), inner(std({ color: 0x0f1014, roughness: 0.74, side: THREE.DoubleSide }, 0.45), .4, .26, 11), dials);
    { const r = cowl[0], pos = [0, 0, -0.048], ix = []; r.forEach((q) => pos.push(q.x, q.y, -0.048)); r.forEach((_, i) => ix.push(0, i + 1, (i + 1) % r.length + 1)); add(build(pos, null, null, ix), new THREE.MeshBasicMaterial({ color: 0x020204, side: THREE.DoubleSide }), dials, false, false); }
    const ringG = new THREE.LatheGeometry(V2([[0.0590, 0], [0.0590, 0.013], [0.0572, 0.0150], [0.0548, 0.0135], [0.0540, 0.0100], [0.0535, 0]]), n(96)); ringG.rotateX(PI / 2);
    for (const [i, x] of [[0, -0.070], [1, 0.070]]) {
      const d = new THREE.Group(); d.position.set(x, 0.002, -0.040); dials.add(d); add(ringG, M.metal, d);
      const [c] = cv(phone ? 512 : 1024, phone ? 512 : 1024), t = tex(c); faces.push(t);
      add(new THREE.CircleGeometry(0.0545, n(72)), glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', 'uniform sampler2D tT; uniform float uOn; varying vec2 vUv; void main(){ vec3 c=texture2D(tT,vUv).rgb; gl_FragColor=vec4(vec3(.0035,.0038,.0060)+c*c*1.15*uOn,1.); }', { tT: { value: t }, uOn: { value: 1 } }), d, false, false).position.z = 0.0010;
      const nd = new THREE.Group(); nd.position.z = 0.0062; d.add(nd); const q = new THREE.Shape(); q.moveTo(-0.0011, -0.012); q.lineTo(0.0011, -0.012); q.lineTo(0.00055, 0.0412); q.lineTo(-0.00055, 0.0412); q.closePath();
      add(new THREE.ExtrudeGeometry(q, { depth: 0.0008, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.35, 0.36) }), nd, false, false);
      const cap = new THREE.CylinderGeometry(0.0078, 0.0084, 0.0050, 32); cap.rotateX(PI / 2); add(cap, new THREE.MeshBasicMaterial({ color: 0x0b0c12 }), d, false, false).position.z = 0.0072; const collar = new THREE.TorusGeometry(0.0080, 0.0005, 8, 40); add(collar, M.metal, d, false, false).position.z = 0.0096; needles.push(nd);
    }
  }
  const SWEEP = 2.30;                                                             // a dial opens 2 × 2.30 rad; 0 is at the lower left
  function drawDials() {
    [{ max: 2, step: .5, mid: 'temperature', f: (v) => (v % 1 ? v.toFixed(1) : String(v)) }, { max: 20, step: 5, mid: '$ / mo', f: String }].forEach((D, k) => {
      const c = faces[k].image, x = c.getContext('2d'), N = c.width, s = N / 1000; x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.save(); x.translate(N / 2, N / 2); x.scale(s, s); x.lineCap = 'butt'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const a = (v) => -SWEEP + v / D.max * SWEEP * 2, tick = (v, r0, r1, w, col) => { const q = a(v); x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(sin(q) * r0, -cos(q) * r0); x.lineTo(sin(q) * r1, -cos(q) * r1); x.stroke(); };
      x.strokeStyle = 'rgba(255,203,102,.30)'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 452, -PI / 2 - SWEEP, -PI / 2 + SWEEP); x.stroke();
      for (let v = 0; v <= D.max + 1e-6; v += D.step / 5) tick(v, 418, 446, 4, 'rgba(225,230,245,.55)'); for (let v = 0; v <= D.max + 1e-6; v += D.step) { tick(v, 392, 448, 10, v === 0 ? '#ffcb66' : '#eef1fb'); const q = a(v) + (v === 0 ? -.36 : v === D.max ? .36 : 0); x.fillStyle = v === 0 ? '#ffcb66' : '#dfe4f5';      // the numbers at both ends step aside: the needle must not lie on the 0 it is there to show
        x.font = `500 ${v === 0 ? 92 : 68}px Inter,"Helvetica Neue",sans-serif`; x.fillText(D.f(v), sin(q) * 322, -cos(q) * 322); }
      x.fillStyle = '#c9cfe6'; x.font = '500 60px "JetBrains Mono",Menlo,monospace'; x.fillText(D.mid, 0, -168); x.restore(); faces[k].needsUpdate = true;
    });
  }
  drawDials();
  const setDials = (a, b) => { needles[0].rotation.z = SWEEP - a / 2 * SWEEP * 2; needles[1].rotation.z = SWEEP - b / 20 * SWEEP * 2; };
  setDials(0, 0);

  /* --------------------------------------------------- console between the seats */
  {
    const tub = new RoundedBoxGeometry(0.236, 0.44, 0.86, 5, 0.035), lid = new RoundedBoxGeometry(0.196, 0.062, 0.300, 6, 0.028), top = new RoundedBoxGeometry(0.176, 0.010, 0.420, 4, 0.0049);
    add(merge([[tub, M4(0, 0.375, -2.32)], [new RoundedBoxGeometry(0.230, 0.30, 0.20, 5, 0.035), M4(0, 0.44, -2.62, 0.35)]]), M.soft); add(merge([[lid, M4(0, 0.632, -2.045)]]), M.leather); add(top, M.gloss).position.set(0, 0.598, -2.455);
    const knob = new THREE.CylinderGeometry(0.021, 0.022, 0.020, 40), cup = new THREE.TorusGeometry(0.036, 0.0022, 10, 48); cup.rotateX(PI / 2);
    add(merge([[knob, M4(0.036, 0.612, -2.40)], [new RoundedBoxGeometry(0.022, 0.050, 0.030, 4, 0.010), M4(-0.038, 0.624, -2.42, -0.25)], [cup, M4(-0.042, 0.604, -2.545)], [cup, M4(0.042, 0.604, -2.545)]]), M.dusk);
    // what the back seats see of it: two vents and a line of light
    add(new RoundedBoxGeometry(0.176, 0.090, 0.012, 3, 0.005), M.gloss).position.set(0, 0.522, -1.890); const v = new RoundedBoxGeometry(0.066, 0.0018, 0.012, 2, 0.0008), vs = []; for (const s of [-1, 1]) for (let k = 0; k < 5; k++) vs.push([v, M4(s * 0.040, 0.502 + k * 0.0098, -1.884, 0.35)]); add(merge(vs), M.metal, g, false, false);
    add(new RoundedBoxGeometry(0.168, 0.0028, 0.004, 2, 0.0012), strip, g, false, false).position.set(0, 0.478, -1.8835);
  }

  /* ------------------------------------------------------------------- doors */
  {
    const bulge = (u, v) => { const arm = Math.exp(-pow((v - 8.25) / .62, 2)) * soft(u, 6.7, 7.2) * soft(-u, -10.3, -9.6); return -0.058 - 0.052 * arm - 0.016 * soft(v, 9.4, 12.6) + 0.010 * Math.exp(-pow((v - 10.15) / .16, 2)); };
    add(patch(skin, span(4.6, 11.6, n(36)), span(1.5, 14.4, n(48)), { push: bulge, inside: true, metric: (u, v, p) => [p.z, p.y] }), M.leather);
    const door = (v, w, k = 0) => { const P = [], N = []; for (const u of span(6.9, 11.1, n(50))) { const o = skin.at(u, v, undefined, bulge(u, v) - 0.0012 - k); P.push(o.p); N.push(o.n.negate()); } return carry(P, N, [[-w / 2, 0], [0, w * .3], [w / 2, 0]], { closed: false, mirror: true }); };
    add(door(10.15, 0.0046), strip, g, false, false); add(door(12.75, 0.0030), M.dusk, g, false, false);
    const pull = new THREE.CapsuleGeometry(0.0075, 0.16, 5, 14); for (const s of [-1, 1]) { const o = skin.at(8.1, 8.9, undefined, -0.13); const m = add(pull, M.dusk); m.position.set(s * o.p.x, o.p.y + .02, o.p.z); m.rotation.x = PI / 2 - .05; }
  }

  /* ----------------------------------------------- roof lining, pillars, visors, shelf */
  const lamps = new THREE.MeshBasicMaterial(), setLamps = (k) => lamps.color.setRGB(0.55 * k, 0.46 * k, 0.34 * k); setLamps(1);
  {
    const keep = (u, v) => min(REG.rear(u, v), REG.side(u, v), REG.front(u, v)) + 0.030;
    add(patch(skin, lines([0, 3, n(14)], [3, 6.4, n(24)], [6.4, 10.2, n(12)], [10.2, 12.4, n(16)], [12.4, 15, n(8)]), lines([13.6, 14.6, n(8)], [14.6, 16.4, n(8)], [16.4, 17.4, n(9)], [17.4, 20, n(8)]), { keep, off: -0.046, inside: true }), M.lining);
    const reveal = (f, uc, vc, ru, mirror) => { const a = outline(f, uc, vc, 120, ru, 3), b = outline((u, v) => f(u, v) + 0.030, uc, vc, 120, ru, 3), P = (l, off) => l.map(([u, v]) => skin.at(u, v, undefined, off).p), A = P(a, -0.013), Bq = P(b, -0.0465), G = [bridge(A, Bq)]; if (mirror) { const m = (l) => l.map((p) => new THREE.Vector3(-p.x, p.y, p.z)); G.push(bridge(m(A), m(Bq))); } return G; };
    add(merge([...reveal(REG.rear, 0, 15.58, 5), ...reveal(REG.side, 8.3, 15.5, 5, true), ...reveal(REG.front, 15, 15.6, 6)]), std({ color: 0x07080b, roughness: 1, side: THREE.DoubleSide }, 0.30));      // matt: it faces the cars behind, anything smoother would throw their light back at us
    const visor = new RoundedBoxGeometry(0.40, 0.014, 0.150, 4, 0.0068); add(merge([-1, 1].map((s) => [visor, M4(s * 0.300, 1.262, -2.515, 0.33, 0, s * -0.055)])), M.roof);
    // reading lamps over the middle; they go out when we leave
    add(new RoundedBoxGeometry(0.120, 0.018, 0.150, 4, 0.0085), M.black).position.set(0, 1.290, -2.36); const lens = new RoundedBoxGeometry(0.036, 0.004, 0.050, 3, 0.0018); add(merge([-1, 1].map((s) => [lens, M4(s * 0.028, 1.2805, -2.36)])), lamps, g, false, false);
    // the shelf under the back window, with a loudspeaker on each side
    const shelf = new THREE.PlaneGeometry(1.36, 0.50, 2, 2); shelf.rotateX(-PI / 2); add(shelf, M.soft).position.set(0, 0.975, -0.80);
    const grille = new THREE.CylinderGeometry(0.078, 0.082, 0.007, 44); add(merge([-1, 1].map((s) => [grille, M4(s * 0.40, 0.979, -0.80)])), M.black);
    add(new THREE.BoxGeometry(1.5, 0.02, 2.4), M.black).position.set(0, 0.20, -2.1);
    add(new THREE.BoxGeometry(1.62, 0.80, 0.02), M.black, g, true).position.set(0, 0.565, -0.70);                                    // the wall between boot and cabin: no light comes in through the lamps
  }

  /* ------------------------------------------------------- the rear-view mirror */
  const mirror = new THREE.Group(); mirror.position.copy(MIRROR_AT); g.add(mirror); const parts = mirrorParts(n(120)), seen = { tM: { value: null }, uLit: { value: 0 }, uDim: { value: 0 } };
  {
    add(parts.shell, M.gloss, mirror);
    add(parts.edge, glsl('varying vec3 vP; varying vec3 vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',     // the bevel catches the two cars' light
      'uniform float uLit; varying vec3 vP,vN; void main(){ vec3 c=mix(vec3(.60,.44,1.),vec3(.36,.78,1.),smoothstep(-.06,.06,vP.x)); float a=.10+.55*pow(max(0.,normalize(vN).y*.5+.5),3.)+.9*exp(-pow((abs(vP.x)-.118)/.022,2.))*step(0.,vP.y); gl_FragColor=vec4(c*a*(.35+.65*uLit)*.62,1.); }', { uLit: seen.uLit }), mirror, false, false);
    add(parts.face, glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      `uniform sampler2D tM; uniform float uDim; varying vec2 vUv; void main(){ vec3 c=texture2D(tM,vec2(1.-vUv.x,vUv.y)).rgb; vec2 q=vUv-.5; float mid=max(smoothstep(.285,.165,abs(q.x))*smoothstep(.52,.34,abs(q.y)),smoothstep(.44,.29,abs(q.x))*smoothstep(.030,.125,q.y));
        c*=mix(1.,.08,mid*uDim); c=c*vec3(.93,.96,1.)+vec3(.0016,.0018,.0032); c+=vec3(.012,.013,.022)*smoothstep(.10,.0,abs(q.x*.62+q.y*.28-.20)); gl_FragColor=vec4(c,1.); }`, seen), mirror, false, false);
    const arm = new RoundedBoxGeometry(0.030, 0.052, 0.050, 4, 0.010); add(arm, new THREE.MeshBasicMaterial({ color: 0x030305 }), mirror).position.set(0, 0.052, -0.052);
  }

  return { g, drawWords, drawDials, setDials, setLamps, paint, screen, mirror, seen, on: glassOn.uniforms.uOn, ui: glassOn.uniforms.uUI };
}
