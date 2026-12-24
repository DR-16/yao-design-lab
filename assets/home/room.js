/* The room inside the rings: a tall round shaft of dark brushed metal, warm from the fire at its foot.
   You rise along the wall. Six photographs and four small experiments are set into it like archive windows,
   each beside its own strip of light; near the top eight doubts hang in the air and burn away as you pass,
   and the lid opens onto the night.

   Time w, in chapters:  0 … 10 the windows (each rests in the middle)   10 … 13 the doubts   13 … 14.5 the lid   14.5 … 15.5 out */

import { THREE, PI, clamp, mix, ease, glide, NOISE } from '../lab/kit.js';
import { FLAME, embers } from './lantern.js';

export const LENGTH = 15.5, WINDOWS = 10;
const R = 6.4, STEP = PI / 3, Y0 = 6.2, RISE = 5.8, LID = Y0 + RISE * (WINDOWS - 1) + 27, HOLE = 1.55;
const TINT = FLAME.map((c) => new THREE.Vector3(...c));
const DOUBTS = [['Too young', '太年轻了', 0], ['Impossible', '不可能', 1], ['Not practical', '不现实', 3], ['Maybe one day', '以后再说吧', 2], ['Nobody cares', '没人在乎', 1], ['Unfinished', '没做完', 0], ['What if it fails', '失败了怎么办', 2], ['Someone already did it', '早就有人做过了', 3]];

export function buildRoom(S, { photos = [], phone = false, still = false } = {}) {
  const { camera, glsl, phys, std, add, tex, light, view, rnd } = S;
  const group = new THREE.Group();
  const at = (a, r, y = 0) => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
  const place = (o, a, r, y) => { o.position.copy(at(a, r, y)); o.rotation.y = a + PI; return o; };         // stands on the wall, faces the middle

  /* where everything hangs: [angle, height, half width, half height] */
  const win = Array.from({ length: WINDOWS }, (_, i) => { const p = photos[i], wide = p && p.ratio > 1; const h = i < 6 ? (wide ? 1.24 : 1.78) : 1.62; return { a: i * STEP, y: Y0 + i * RISE, w: i < 6 ? h * (p ? p.ratio : 0.75) : 1.62, h, hue: i % 4 }; });
  const lampA = (i) => win[i].a - 1.95 / R;                 // the strip of light between a window and its words

  /* ------------------------------------------------------------- the wall */
  const near = { p: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, c: { value: [0, 1, 2].map(() => new THREE.Vector3()) } };
  const wallU = { uWin: { value: win.map((w) => new THREE.Vector4(w.a, w.y, w.w, w.h)) }, uLamp: near.p, uLampC: near.c, uHeat: { value: 1 }, uSky: { value: 0 } };
  const wallGeo = new THREE.CylinderGeometry(R, R, LID, 128, 1, true); wallGeo.translate(0, LID / 2, 0);
  add(wallGeo, glsl('varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', NOISE + /* glsl */`
    uniform vec4 uWin[${WINDOWS}]; uniform vec4 uLamp[3]; uniform vec3 uLampC[3]; uniform float uHeat,uSky,uTime; varying vec3 vP;
    float turn(float a){ return abs(mod(a+3.14159265,6.2831853)-3.14159265); }
    void main(){
      float th=atan(vP.x,vP.z), rim=9.;
      for(int i=0;i<${WINDOWS};i++){ vec4 w=uWin[i]; vec2 q=vec2(turn(th-w.x)*${R.toFixed(2)},abs(vP.y-w.y))-w.zw; float s=max(q.x,q.y); if(s<0.) discard; rim=min(rim,s); }
      vec3 v=normalize(vP-cameraPosition), n=normalize(vec3(-vP.x,0.,-vP.z));
      // scratches run around the room, so every reflection is drawn out and broken, never a clean white band
      float fine=vn(vec2(th*5.,vP.y*190.))*.55+vn(vec2(th*14.,vP.y*520.))*.45, scratch=.72+.56*fine, cloud=fbm(vec2(th*2.2,vP.y*.33)), wear=.55+.9*fbm(vec2(th*7.+4.,vP.y*1.3));
      n=normalize(n+vec3(0.,(fine-.5)*.07,0.));
      vec3 r=reflect(v,n); float s=-2.*dot(vP.xz,r.xz)/max(dot(r.xz,r.xz),1e-4); vec3 hit=vP+r*s; float hth=atan(hit.x,hit.z);
      float fres=.30+.70*pow(1.-max(0.,-dot(v,n)),4.);
      vec3 c=vec3(.0125,.0132,.0168)*(.55+.95*cloud)*scratch;
      for(int i=0;i<4;i++){                                                                                                              // tall cool lights somewhere behind you, seen only in the metal
        float k=float(i), x=turn(hth-(k*1.68+.75)), w=.050+.055*fract(k*.37+.2)+.05*cloud; c+=vec3(.55,.62,.84)*(.105+.050*sin(k*2.1))*exp(-x*x/(w*w))*scratch*wear*(.35+.65*smoothstep(.30,.62,fbm(vec2(k*3.,vP.y*.42))))*fres*2.4;
      }
      for(int i=0;i<3;i++){
        vec4 l=uLamp[i]; float dx=turn(th-l.x)*${R.toFixed(2)}, dy=max(0.,abs(vP.y-l.y)-l.z);
        c+=uLampC[i]*l.w*(.026/(.11+dx*dx*.62+dy*dy*.60))*scratch*(.45+.55*wear);                                                         // light that grazes the metal around the strip
        float hx=turn(hth-l.x), hy=max(0.,abs(hit.y-l.y)-l.z*1.15), wide=.028+.050*cloud;                                                // the strip mirrored in the wall across the room
        c+=uLampC[i]*l.w*fres*(exp(-hx*hx/(wide*wide))*.40+exp(-hx*hx/.12)*.050)*exp(-hy*hy*.35)*scratch*wear;
                                                     // the strip itself, let into the wall
      }
      float low=exp(-vP.y/3.6), lick=.35+1.1*fbm(vec2(th*3.,vP.y*.55-uTime*.9)); c+=vec3(1.,.40,.12)*low*uHeat*fres*lick*scratch*.55;         // firelight from below
      c+=vec3(1.,.46,.18)*exp(-vP.y/5.)*uHeat*(.006+.010*wear)*scratch;
      float up=smoothstep(${(LID - 24).toFixed(1)},${LID.toFixed(1)},vP.y); c+=vec3(.50,.62,1.)*(.004+.036*up*up)*uSky*scratch*(.45+.8*wear)*(.5+fres);        // the night from above
      float pa=turn(mod(th+.3047+.2618,.5235988)-.2618)*${R.toFixed(2)}, py=abs(mod(vP.y+${(RISE / 2 - Y0).toFixed(3)}+${RISE.toFixed(2)}*.5,${RISE.toFixed(2)})-${RISE.toFixed(2)}*.5);
      float seam=min(pa,py); c*=1.-.72*smoothstep(.030,.010,seam); c*=1.+.9*smoothstep(.050,.034,seam)*smoothstep(.026,.034,seam);        // plates: a dark gap and the edge that catches light
      for(int i=0;i<3;i++){ vec4 l=uLamp[i]; float dx=turn(th-l.x)*6.4, dy=max(0.,abs(vP.y-l.y)-l.z); c+=mix(uLampC[i],vec3(1.),.25)*l.w*2.6*smoothstep(.024,.014,dx)*smoothstep(.02,.0,dy); }
      c+=vec3(.62,.64,.72)*smoothstep(.036,.016,rim)*(.05+.22*uLamp[0].w*exp(-(vP.y-uLamp[0].y)*(vP.y-uLamp[0].y)*.148))*scratch;            // the hairline frame of a window
      c=mix(vec3(.010,.010,.014),c,clamp(rim/max(fwidth(rim),1e-5),0.,1.)); gl_FragColor=vec4(c,1.);
    }`, wallU, { side: THREE.BackSide }), group, false, false);

  /* --------------------------------------------------- windows into the wall */
  const deepMat = glsl('varying vec3 vQ,vW; void main(){ vQ=position; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    `uniform vec3 uTint; uniform float uOn,uDeep; varying vec3 vQ,vW; void main(){ if(dot(vW.xz,vW.xz)<${(R * R + 0.02).toFixed(3)}) discard; float k=clamp(-vQ.z/uDeep,0.,1.), side=clamp(.5+vQ.x*.28,0.,1.); gl_FragColor=vec4(vec3(.012,.012,.016)*(1.4-k)+uTint*uOn*.060*(1.-k*.75)*(.35+.9*side),1.); }`, { uTint: { value: new THREE.Vector3(1, 1, 1) }, uOn: { value: 0 }, uDeep: { value: 1 } }, { side: THREE.BackSide });
  const photoMat = (map, tint) => glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    'uniform sampler2D tMap; uniform float uOn,uHas; uniform vec3 uTint; varying vec2 vUv; void main(){ vec3 c=texture2D(tMap,vUv).rgb; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,.90)*.80; vec2 q=vUv-.5; c*=1.-dot(q,q)*.55; c+=uTint*.05*smoothstep(.45,.0,1.-vUv.x); gl_FragColor=vec4(mix(vec3(.012),c,uHas)*(.05+.95*uOn),1.); }',
    { tMap: { value: map }, uOn: { value: 0 }, uHas: { value: 0 }, uTint: { value: tint } });
  const niches = win.map((w, i) => {
    const g = place(new THREE.Group(), w.a, Math.sqrt(R * R - w.w * w.w) + 0.02, w.y), deep = i < 6 ? 0.42 : 2.3; group.add(g);       // local +z looks into the room
    const box = new THREE.BoxGeometry(w.w * 2 + 0.04, w.h * 2 + 0.04, deep); box.translate(0, 0, -deep / 2 + 0.05);
    const m = deepMat.clone(); m.uniforms.uTint.value = new THREE.Vector3().copy(TINT[w.hue]); m.uniforms.uDeep.value = deep; add(box, m, g, false, false);
    const n = { g, w, wall: m, photo: null, thing: null, on: 0 };
    if (i < 6 && photos[i]) {
      const blank = new THREE.DataTexture(new Uint8Array([20, 20, 26, 255]), 1, 1); blank.needsUpdate = true;
      const p = photoMat(blank, m.uniforms.uTint.value); n.photo = p; add(new THREE.PlaneGeometry(w.w * 2, w.h * 2), p, g, false, false).position.z = -0.18;
      new THREE.TextureLoader().load(photos[i].url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = S.aniso; p.uniforms.tMap.value = t; p.uniforms.uHas.value = 1; S.renderer.initTexture(t); S.touch(); });
    }
    return n;
  });

  /* ------------------------------------------- four small experiments (windows 7 to 10) */
  const glassU = () => ({ uTint: { value: new THREE.Vector3(0.8, 0.88, 1) }, uK: { value: 1 } });
  const glass = (u = glassU()) => glsl('varying vec3 vN,vV; varying float vY; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-p.xyz); vY=position.y; gl_Position=projectionMatrix*p; }',
    `uniform vec3 uTint; uniform float uK; varying vec3 vN,vV; varying float vY; void main(){ vec3 n=normalize(vN); float f=1.-abs(dot(n,normalize(vV))); float edge=pow(f,3.2), streak=pow(max(0.,dot(n,normalize(vec3(-.62,.34,.70)))),70.)+.6*pow(max(0.,dot(n,normalize(vec3(.74,.12,.66)))),120.);
       gl_FragColor=vec4((uTint*edge*.85+vec3(1.,.97,.92)*streak*1.6+uTint*.012)*uK,1.); }`, u, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const flameMat = (c, k = 1) => glsl('varying vec2 vUv; void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); vec2 s=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz)); p.xy+=position.xy*s; gl_Position=projectionMatrix*p; }',      // always faces you, always upright
    NOISE + 'uniform vec3 uC; uniform float uTime,uK,uSeed; varying vec2 vUv; void main(){ vec2 q=vUv; float h=q.y; float sway=(fbm(vec2(uSeed*7.,h*1.6-uTime*1.15))-.5)*.62*h; float x=(q.x-.5+sway)*2.; float w=.50*pow(max(0.,1.-h),.62)*smoothstep(-.02,.20,h); float n=fbm(vec2(q.x*3.2+uSeed*3.,h*2.4-uTime*1.7)); float d=1.-abs(x)/max(w,.001); d+=(n-.5)*(.5+1.3*h); float f=smoothstep(.02,.55,d)*smoothstep(1.,.72,h); float core=smoothstep(.55,1.25,d)*(1.-h*.8); gl_FragColor=vec4((uC*1.25+vec3(1.,.42,.10)*core*1.2+vec3(1.,.78,.45)*core*core*1.3)*f*uK,1.); }',
    { uC: { value: c }, uK: { value: k }, uSeed: { value: rnd() } }, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const flame = (parent, c, w, h, x, y, z, k = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), flameMat(c, k)); m.scale.set(w, h, 1); m.position.set(x, y, z); m.renderOrder = 6; parent.add(m); return m; };
  const V = TINT, lathe = (pts, seg = 64) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(60), seg);
  const steel = phys({ color: 0x9a96a0, metalness: 1, roughness: 0.30, clearcoat: 0.3 }, 1.0), dark = std({ color: 0x17161b, roughness: 0.6, metalness: 0.2 }, 0.6);
  const things = [
    /* ideas are usually invisible: a glass bulb you hardly see, until a flame stands in it */
    (g) => {
      const u = glassU(), bulb = new THREE.Group(); g.add(bulb); bulb.position.y = 0.18;
      add(lathe([[0.02, 1.12], [0.42, 1.03], [0.78, 0.68], [0.84, 0.26], [0.62, -0.18], [0.36, -0.50], [0.30, -0.74]]), glass(u), bulb, false, false);
      const cap = add(new THREE.CylinderGeometry(0.31, 0.27, 0.42, 48), steel, bulb, false, false); cap.position.y = -0.95; for (let k = 0; k < 4; k++) { const r = add(new THREE.TorusGeometry(0.315 - k * 0.008, 0.026, 8, 48), steel, bulb, false, false); r.rotation.x = PI / 2 + 0.05; r.position.y = -0.82 - k * 0.09; }
      add(new THREE.CylinderGeometry(0.10, 0.06, 0.10, 24), dark, bulb, false, false).position.y = -1.20;
      const f = [flame(bulb, V[1], 0.62, 1.12, 0, -0.50, 0, 0), flame(bulb, V[0], 0.44, 0.84, -0.10, -0.48, 0.04, 0), flame(bulb, V[2], 0.40, 0.72, 0.13, -0.46, 0.05, 0)];
      return (k) => { const on = ease(k, 0.30, 0.52); u.uK.value = 0.22 + 0.95 * on; f.forEach((m, i) => { m.material.uniforms.uK.value = on * [1.3, 0.7, 0.6][i]; }); bulb.rotation.y = k * 0.8; };
    },
    /* projects tell a different story: the same ring, version after version, until it is round */
    (g) => {
      const row = [3, 4, 5, 7, 12, 96].map((n, i) => {
        const h = new THREE.Group(), r = 0.60, m = i < 5 ? std({ color: [0x8a8494, 0x958f9c, 0xa29ba4, 0xaea6ab, 0xbab2b0][i], roughness: 0.62 - i * 0.07, metalness: 0.35 + i * 0.12, side: THREE.DoubleSide, flatShading: true }, 0.8) : steel;
        const o = add(new THREE.CylinderGeometry(r, r, 0.34, n, 1, true), m, h, false, false), q = add(new THREE.CylinderGeometry(r - 0.05, r - 0.05, 0.34, n, 1, true), i < 5 ? m : phys({ color: 0x9a96a0, metalness: 1, roughness: 0.3, side: THREE.BackSide }, 1), h, false, false); o.rotation.y = q.rotation.y = PI / n;
        for (const s of [1, -1]) { const e = add(new THREE.RingGeometry(r - 0.05, r, n, 1), m, h, false, false); e.rotation.x = -s * PI / 2; e.rotation.z = PI / n + PI / 2; e.position.y = s * 0.17; e.material.side = THREE.DoubleSide; }
        const t = i / 5; h.position.set(mix(-0.92, 0.62, t), mix(0.86, -0.62, t), mix(-1.15, 0.05, t)); h.rotation.set(0.42, 0, mix(0.35, 0, t)); h.scale.setScalar(mix(0.72, 1.12, t)); g.add(h); return h;
      });
      const f = flame(row[5], V[1], 0.62, 0.80, 0, -0.12, 0, 1);
      return (k, dt) => { row.forEach((h, i) => { const s = ease(k, 0.10 + i * 0.05, 0.24 + i * 0.05); h.visible = s > 0.01; h.scale.setScalar(mix(0.72, 1.12, i / 5) * s); h.rotateY(dt * (0.10 + i * 0.05)); }); f.material.uniforms.uK.value = ease(k, 0.42, 0.60) * 1.2; };
    },
    /* different worlds can meet here: badminton, business, AI, photography, design, storytelling */
    (g) => {
      const cork = std({ color: 0xe6dccb, roughness: 0.8 }, 0.5), feather = std({ color: 0xf2f0ea, roughness: 0.75, side: THREE.DoubleSide }, 0.6), gold = phys({ color: 0xd9a53a, metalness: 1, roughness: 0.28 }, 1), ink = std({ color: 0x15161c, roughness: 0.45 }, 0.8), paper = std({ color: 0xe9e2d2, roughness: 0.9 }, 0.5), red = std({ color: 0xa3281c, roughness: 0.55 }, 0.6), wood = std({ color: 0xd8a868, roughness: 0.7 }, 0.5);
      const M = (geo, mat, p, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const m = add(geo, mat, p, false, false); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); return m; };
      const shuttle = new THREE.Group(); M(new THREE.SphereGeometry(0.15, 24, 16), cork, shuttle, 0, -0.30); M(new THREE.CylinderGeometry(0.15, 0.15, 0.10, 24), red, shuttle, 0, -0.24);
      for (let k = 0; k < 14; k++) { const a = k / 14 * PI * 2, q = new THREE.PlaneGeometry(0.105, 0.50, 1, 1), p = new THREE.Group(); q.translate(0, 0.29, 0); const f = add(q, feather, p, false, false); f.position.z = 0.13; f.rotation.x = 0.42; p.rotation.y = a; p.position.y = -0.20; shuttle.add(p); } M(new THREE.TorusGeometry(0.21, 0.008, 6, 40), red, shuttle, 0, 0.0, 0, PI / 2);
      const coin = new THREE.Group(); M(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 56), gold, coin, 0, 0, 0, PI / 2); M(new THREE.TorusGeometry(0.235, 0.014, 8, 56), gold, coin, 0, 0, 0.026); M(new THREE.TorusGeometry(0.235, 0.014, 8, 56), gold, coin, 0, 0, -0.026); for (const s of [1, -1]) M(new THREE.BoxGeometry(0.045, 0.25, 0.012), gold, coin, 0, 0, s * 0.03);
      const chip = new THREE.Group(); M(new THREE.BoxGeometry(0.44, 0.44, 0.06), ink, chip); M(new THREE.BoxGeometry(0.20, 0.20, 0.075), steel, chip); for (let k = 0; k < 6; k++) for (const s of [1, -1]) { M(new THREE.BoxGeometry(0.028, 0.08, 0.018), gold, chip, -0.175 + k * 0.07, s * 0.25); M(new THREE.BoxGeometry(0.08, 0.028, 0.018), gold, chip, s * 0.25, -0.175 + k * 0.07); }
      const lens = new THREE.Group(); [[0.24, 0.20, 0], [0.22, 0.10, 0.14], [0.25, 0.06, 0.20]].forEach(([r, h, z]) => M(new THREE.CylinderGeometry(r, r, h, 48, 1, true), std({ color: 0x18181d, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }, 1), lens, 0, 0, z, PI / 2)); M(new THREE.SphereGeometry(0.30, 40, 20, 0, PI * 2, 0, 0.78), phys({ color: 0x1a1038, roughness: 0.04, clearcoat: 1, metalness: 0.2, iridescence: 1 }, 1.6), lens, 0, 0, -0.06, PI / 2); M(new THREE.TorusGeometry(0.245, 0.007, 6, 56), gold, lens, 0, 0, 0.232);
      const pencil = new THREE.Group(); M(new THREE.CylinderGeometry(0.052, 0.052, 0.62, 6), std({ color: 0xe0a020, roughness: 0.4, flatShading: true }, 0.7), pencil); M(new THREE.ConeGeometry(0.052, 0.15, 24), wood, pencil, 0, -0.385, 0, PI); M(new THREE.ConeGeometry(0.018, 0.05, 16), ink, pencil, 0, -0.437, 0, PI); M(new THREE.CylinderGeometry(0.054, 0.054, 0.07, 24), steel, pencil, 0, 0.34); M(new THREE.CylinderGeometry(0.050, 0.050, 0.06, 24), red, pencil, 0, 0.40);
      const book = new THREE.Group(); for (const s of [1, -1]) { const b = new THREE.Group(); M(new THREE.BoxGeometry(0.30, 0.42, 0.045), paper, b, s * 0.155, 0, 0.01); M(new THREE.BoxGeometry(0.33, 0.46, 0.016), red, b, s * 0.165, 0, -0.022); b.rotation.y = -s * 0.42; book.add(b); }
      const all = [shuttle, coin, chip, lens, pencil, book], hub = flame(g, V[1], 0.52, 0.86, 0, -0.42, -0.35, 1.1); all.forEach((o) => { o.scale.setScalar(1.32); g.add(o); }); let turnAll = 0;
      return (k, dt) => { const come = ease(k, 0.10, 0.46); turnAll += dt * 0.32; all.forEach((o, i) => { const a = i / 6 * PI * 2 + turnAll + (1 - come) * 1.6, r = mix(3.2, 0.98, come); o.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.86, -0.42 + 0.22 * Math.sin(a * 2 + i)); o.rotateY(dt * (0.5 + 0.1 * i)); o.rotateX(dt * 0.22); o.visible = come > 0.02; }); hub.material.uniforms.uK.value = come * 1.1; };
    },
    /* an ongoing experiment: a flask, a small fire, and always one more bubble */
    (g) => {
      const u = glassU(), b = new THREE.Group(); g.add(b); b.position.y = -0.12;
      add(lathe([[0.01, -0.98], [0.62, -0.98], [0.86, -0.90], [0.88, -0.78], [0.62, -0.20], [0.30, 0.42], [0.255, 0.62], [0.25, 1.02], [0.33, 1.12]]), glass(u), b, false, false);
      const f = [flame(b, V[1], 0.86, 1.34, 0.02, -0.96, 0, 1.2), flame(b, V[0], 0.56, 0.92, -0.26, -0.95, 0.10, 0.8), flame(b, V[2], 0.54, 0.86, 0.28, -0.95, 0.10, 0.8), flame(b, V[3], 0.50, 0.80, 0.02, -0.95, 0.20, 0.7)];
      const n = 16, pts = new THREE.BufferGeometry(), p = new Float32Array(n * 3); pts.setAttribute('position', new THREE.BufferAttribute(p, 3)); const sd = Array.from({ length: n }, () => [rnd(), rnd(), rnd()]);
      const bub = new THREE.Points(pts, new THREE.PointsMaterial({ color: 0xffe2b0, size: 0.045, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); bub.frustumCulled = false; b.add(bub); let c = 0;
      return (k, dt) => { c += dt; const on = ease(k, 0.12, 0.40); u.uK.value = 0.35 + 0.8 * on; f.forEach((m, i) => { m.material.uniforms.uK.value = [1.2, 0.8, 0.8, 0.7][i] * on; }); for (let i = 0; i < n; i++) { const [a, e, s] = sd[i], t = (a + c * (0.10 + 0.08 * s)) % 1, y = -0.9 + t * 2.7, w = mix(0.62, 0.16, clamp((y + 0.9) / 1.4)); p[i * 3] = Math.sin(e * 40 + t * 7) * w * 0.6; p[i * 3 + 1] = y; p[i * 3 + 2] = Math.cos(e * 40 + t * 5) * w * 0.5; } pts.attributes.position.needsUpdate = true; bub.material.opacity = on * 0.9; };
    },
  ];
  things.forEach((make, k) => { const n = niches[6 + k], g = new THREE.Group(); g.position.z = -0.95; n.g.add(g); n.thing = g; n.play = make(g); });
  const key = light(new THREE.SpotLight(0xfff0dd, 0, 0, 0.9, 1, 2)), soft = light(new THREE.PointLight(0xffb070, 0, 8, 1.6)); key.visible = soft.visible = false;

  /* ------------------------------------------------- the fire at the foot, sparks */
  const bed = embers(S, R); bed.position.y = 0.02; group.add(bed);
  const pyre = [[1, 0, 0, 3.6, 5.4], [0, -1.5, 0.6, 2.6, 3.9], [2, 1.5, 0.5, 2.6, 3.9], [3, 0.2, 1.5, 2.6, 3.6], [1, -0.8, -1.2, 2.4, 3.4], [3, 1.1, -1.2, 2.4, 3.4]].map(([c, x, z, w, h]) => flame(group, V[c], w * 0.8, h * 0.5, x, -0.25, z, 0.9));
  const NS = phone ? 90 : 200, sp = new Float32Array(NS * 4); for (let i = 0; i < sp.length; i++) sp[i] = rnd();
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3)); sg.setAttribute('aS', new THREE.BufferAttribute(sp, 4));
  const spark = new THREE.Points(sg, glsl(`attribute vec4 aS; uniform float uTime,uEye,uK; uniform vec2 uCalm; varying float vA; varying float vK;
      void main(){ float span=16., y=mod(aS.x*span+uTime*(.5+1.1*aS.y)-uEye,span)-span*.5; float a=aS.z*6.283+sin(uTime*.4+aS.w*20.)*.5, r=.9+4.6*sqrt(aS.w); vec3 p=vec3(sin(a)*r,uEye+y,cos(a)*r);
        vA=smoothstep(-8.,-4.5,y)*smoothstep(8.,3.,y)*(.35+.65*sin(uTime*(3.+aS.y*4.)+aS.x*50.)*.5+.35)*uK; vK=aS.z*4.; vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(34.*(.3+aS.y)/-v.z,1.,9.); vec2 q=gl_Position.xy/gl_Position.w; vA*=1.-uCalm.x*smoothstep(.04,.13,q.x)-uCalm.y*smoothstep(-.02,-.14,q.y); }`,
    'uniform vec3 uCols[4]; varying float vA,vK; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(uCols[int(vK)],vec3(1.,.66,.30),.62)*smoothstep(.5,.0,d)*vA*2.6,1.); }',
    { uEye: { value: 0 }, uK: { value: 1 }, uCalm: { value: new THREE.Vector2() }, uCols: { value: V } }, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  spark.frustumCulled = false; spark.renderOrder = 7; group.add(spark);

  /* ------------------------------------------------------------ the doubts */
  const D0 = Y0 + RISE * (WINDOWS - 1) + 3.2, FW = 1400, FH = 220, BURN = { t0: 10.45, gap: 0.27 };
  const doubts = DOUBTS.map(([en, cn, hue], i) => {
    const c = Object.assign(document.createElement('canvas'), { width: FW, height: FH }), x = c.getContext('2d', { willReadFrequently: true }), t = tex(c), W = phone ? 4.3 : 6.2, H = W * FH / FW, u = { tMap: { value: t }, uBurn: { value: 0 }, uShow: { value: 0 }, uC: { value: new THREE.Vector3().copy(TINT[hue]).lerp(new THREE.Vector3(1, 1, 1), 0.34) } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H, 1, 1), glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      NOISE + 'uniform sampler2D tMap; uniform float uBurn,uShow; uniform vec3 uC; varying vec2 vUv; void main(){ float a=texture2D(tMap,vUv).r; float n=fbm(vUv*vec2(26.,5.))*.62+vn(vUv*vec2(90.,16.))*.14+vUv.x*.26; float d=n-uBurn*1.16; if(d<0.||a*uShow<.01) discard; float hot=smoothstep(.13,.0,d)*step(.002,uBurn), char_=smoothstep(.30,.10,d)*step(.002,uBurn); vec3 c=uC*.92*(1.-.85*char_)+vec3(1.,.36,.05)*hot*7.; gl_FragColor=vec4(c*a*uShow,a*uShow); }', u, { transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    const y = D0 + 3.1 + i * 1.56, a = (WINDOWS - 1) * STEP + (phone ? 0.12 + i * 0.044 + (i % 2 ? -0.05 : 0.05) : 0.27 + i * 0.13 + (i % 2 ? -0.28 : 0.28)), r = phone ? 4.6 : 3.9 + (i % 3) * 0.5; place(m, a, r, y); m.renderOrder = 4; group.add(m);
    const n = phone ? 50 : 110, gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); gs.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    const ash = new THREE.Points(gs, glsl('attribute vec4 aS; uniform float uBurn; varying float vA; void main(){ float t=(uBurn*1.16-aS.z)*1.5; vA=t>0.?smoothstep(0.,.05,t)*pow(max(0.,1.-t),1.5):0.; vec3 p=position+vec3(sin(aS.w*50.+t*6.)*.35*t,t*(1.6+1.8*aS.w),t*(.3+aS.w)); vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(46.*(.4+aS.w)/-v.z,1.,10.)*step(.001,vA); }',
      'uniform vec3 uC; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(vec3(1.,.42,.08),uC,.25)*smoothstep(.5,.0,d)*vA*5.,1.); }', { uBurn: u.uBurn, uC: u.uC }, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); ash.frustumCulled = false; ash.renderOrder = 5; m.add(ash);
    return { en, cn, m, u, x, t, ash, gs, n, W, H, y, i };
  });
  const h21 = (x, y) => { let a = (x * 123.34) % 1, b = (y * 456.21) % 1; const d = a * (a + 45.32) + b * (b + 45.32); a += d; b += d; return (a * b) % 1; };
  function drawDoubts() {
    const zh = document.body.classList.contains('lang-cn');
    doubts.forEach((d) => {
      d.x.fillStyle = '#000'; d.x.fillRect(0, 0, FW, FH); d.x.fillStyle = '#fff'; d.x.textAlign = 'center'; d.x.textBaseline = 'middle'; d.x.font = zh ? '500 138px "Noto Serif SC", "Songti SC", serif' : 'italic 168px "Instrument Serif", Georgia, serif'; d.x.fillText(zh ? d.cn : d.en, FW / 2, FH * 0.52, FW * 0.96); d.t.needsUpdate = true;
      const px = d.x.getImageData(0, 0, FW, FH).data, p = d.gs.attributes.position, s = d.gs.attributes.aS; let k = 0, guard = 0;
      while (k < d.n && guard++ < 6000) { const X = rnd() * FW | 0, Y = rnd() * FH | 0; if (px[(Y * FW + X) * 4] < 128) continue; p.setXYZ(k, (X / FW - 0.5) * d.W, (0.5 - Y / FH) * d.H, 0); s.setXYZW(k, rnd(), rnd(), 0.30 + 0.26 * X / FW + 0.24 * (h21(X, Y) - 0.5), rnd()); k++; }
      p.needsUpdate = s.needsUpdate = true;
    });
  }
  drawDoubts();

  /* ------------------------------------------------------ the lid and the night */
  const lid = new THREE.RingGeometry(HOLE, R, 128, 1); lid.rotateX(PI / 2); const lidU = { uK: { value: 0 } };
  add(lid, glsl('varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', NOISE + `uniform float uK; varying vec3 vP;
    void main(){ float r=length(vP.xz), a=atan(vP.x,vP.z); float turned=vn(vec2(cos(a),sin(a))*42.+9.)*.6+vn(vec2(cos(a),sin(a))*120.+31.)*.4; float pa=abs(mod(a+.3047+.2618,.5235988)-.2618)*r, seam=min(pa,min(abs(r-2.35),abs(r-4.55))); float edge=exp(-(r-${HOLE.toFixed(2)})*1.25);
      float fan=pow(max(.001,.5+.5*cos(a+2.2+turned*.25)),2.5)*.62;                                                 // turned metal always shows a bow tie of light
      vec3 c=vec3(.030,.033,.046)*(.4+turned)*(.35+fan)+vec3(.62,.72,1.)*edge*(.10+.55*fan)*(.5+.7*turned); c*=1.-.72*smoothstep(.030,.012,seam); c*=1.+.9*smoothstep(.055,.036,seam)*smoothstep(.026,.036,seam); c+=vec3(1.,.40,.12)*.012*fan;
      c+=vec3(.85,.92,1.)*smoothstep(.05,.0,r-${HOLE.toFixed(2)})*.35; gl_FragColor=vec4(c*uK,1.); }`, lidU, { side: THREE.DoubleSide }), group, false, false).position.y = LID;
  const collar = new THREE.CylinderGeometry(HOLE, HOLE, 1.5, 96, 1, true); add(collar, glsl('varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', NOISE + 'uniform float uK; varying vec3 vP; void main(){ float h=vP.y/1.5+.5; float a=atan(vP.x,vP.z); float b=.7+.6*vn(vec2(vP.y*60.,cos(a)*3.+4.)); gl_FragColor=vec4((vec3(.42,.52,.95)*(.05+.95*h*h)*b*.9+vec3(1.,.5,.2)*.05*(1.-h))*uK,1.); }', lidU, { side: THREE.BackSide }), group, false, false).position.y = LID + 0.75;
  const sky = new THREE.CircleGeometry(60, 48); sky.rotateX(PI / 2); const skyU = { uK: { value: 0 }, uOut: { value: 0 } };
  add(sky, glsl('varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', NOISE + `uniform float uTime,uK,uOut; varying vec3 vP;
    void main(){ vec2 p=vP.xz; vec3 c=mix(vec3(.006,.010,.034),vec3(.034,.016,.050),fbm(p*.11+3.)); c+=vec3(.20,.28,.62)*exp(-dot(p,p)*.010)*.10; vec2 g=floor(p*1.15), f=fract(p*1.15)-.5; float s=h21(g), tw=.6+.4*sin(uTime*(1.+3.*h21(g+3.))+s*40.); vec2 o=vec2(h21(g+1.7),h21(g+9.1))*.7-.35;
      c+=vec3(.95,.97,1.)*smoothstep(.10,.0,length(f-o))*step(.62,s)*tw*(.6+3.2*pow(h21(g+5.),6.)); c+=vec3(1.,.40,.11)*uOut*.20*exp(-dot(p,p)*.004); gl_FragColor=vec4(c*uK,1.); }`, skyU, {}), group, false, false).position.y = LID + 34;

  group.traverse((o) => { o.layers.set(0); });

  /* ----------------------------------------------------------------- camera
     pose = [angle, distance behind the middle, height, tilt, slide x, slide y, lens] */
  const board = (i, stacked) => { const w = win[clamp(i, 0, WINDOWS - 1)]; return stacked ? [w.a, 5.1, w.y - 0.05, 0, 0, 0.185, 46] : [w.a, 1.9, w.y, 0, 0.205, 0, 36]; };
  const blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  function pose(w, stacked) {
    const intro = [win[0].a - 0.9, 3.0, 5.2, -0.42, 0, 0, stacked ? 58 : 46];
    if (w < 0.5) return blend(intro, board(0, stacked), glide(w, 0.0, 0.36));
    if (w < WINDOWS - 0.3) { const m = Math.round(w), k = glide(w, m - 0.26, m + 0.26), f = w - Math.floor(w) - 0.5, p = blend(board(m - 1, stacked), board(m, stacked), k); p[0] += f * 0.10; p[2] += f * 0.30; return p; }
    const last = board(WINDOWS - 1, stacked); last[0] += 0.02; last[2] += 0.06;
    const climb = (q) => [last[0] + 0.05 + q * (stacked ? 0.45 : 1.35), stacked ? 5.0 : 3.6, mix(last[2] + 1.6, D0 + 13.6, q), mix(0.10, 0.34, ease(q, 0, 0.5)), 0, 0, stacked ? 58 : 46];
    if (w < 13) return blend(last, climb(clamp((w - 10.15) / 2.75)), glide(w, WINDOWS - 0.24, WINDOWS + 0.42));
    const top = [last[0] + (stacked ? 0.85 : 1.75), 0, LID - (stacked ? 14.5 : 11.2), PI / 2, 0, stacked ? 0.09 : 0, stacked ? 50 : 42], p = blend(climb(1), top, glide(w, 12.86, 13.75));
    p[2] += ease(w, 14.45, 15.5) ** 2 * 26; p[6] += ease(w, 14.5, 15.5) * 22; return p;
  }

  const wind = new THREE.Vector2(), aim = new THREE.Vector2(), mouth = new THREE.Vector3(0, LID, 0), order = win.map((_, i) => i), e = new THREE.Euler(0, 0, 0, 'YXZ');
  let heat = 1;
  return {
    group, lights: [key, soft], LENGTH,
    point(x, y) { aim.set(x, y); },
    fonts: drawDoubts,
    step(dt, now) {
      const w = now.t * LENGTH, p = pose(w, now.stacked); wind.lerp(aim, 1 - Math.exp(-dt * 2.6)); const live = still || now.stacked ? 0 : 1 - ease(w, 12.8, 13.6);
      const a = p[0] - wind.x * 0.030 * live; camera.position.copy(at(a + PI, p[1], p[2] + wind.y * 0.16 * live)); e.set(p[3], a + PI, 0); camera.quaternion.setFromEuler(e); camera.fov = p[6]; view(p[4], p[5]);
      const eye = camera.position.y; heat = 0.94 + 0.10 * Math.sin(now.clock * 8.7) * Math.sin(now.clock * 5.1 + 1.3) + 0.06 * Math.sin(now.clock * 2.9);
      wallU.uHeat.value = heat; wallU.uSky.value = ease(w, 9.6, 12.6); lidU.uK.value = ease(w, 11.4, 13.2); skyU.uK.value = ease(w, 11.0, 13.0); skyU.uOut.value = ease(w, 14.7, 15.5);
      bed.visible = eye < 16; { const k = 0.34 * heat * (1 - ease(w, 0.16, 0.36)); pyre.forEach((m) => { m.visible = k > 0.003; m.material.uniforms.uK.value = k; }); }
      spark.material.uniforms.uEye.value = eye; { const calm = ease(w, 0.15, 0.35) * (1 - ease(w, 9.8, 10.4)); spark.material.uniforms.uCalm.value.set(now.stacked ? 0 : calm, now.stacked ? calm : 0); } spark.material.uniforms.uK.value = mix(1, 0.45, ease(w, 1, 6)) * (1 - ease(w, 13, 13.8));

      /* the three strips nearest to you light the metal */
      order.sort((i, j) => Math.abs(win[i].y - eye) - Math.abs(win[j].y - eye));
      for (let k = 0; k < 3; k++) { const i = order[k], q = win[i], on = ease(5.2 - Math.abs(q.y - eye), 0, 3.4); near.p.value[k].set(lampA(i), q.y, q.h + 0.55, on * 0.9); near.c.value[k].copy(TINT[q.hue]); }
      niches.forEach((n, i) => {
        const far = Math.abs(n.w.y - eye); n.g.visible = far < 8; if (!n.g.visible) return;
        const on = ease(far, 5.0, 1.4); n.wall.uniforms.uOn.value = on; if (n.photo) n.photo.uniforms.uOn.value = on;
        if (n.play) n.play(clamp(w - i), dt, now.clock);
      });
      const j = clamp(Math.round(w - 0.5), 6, 9), n = niches[j], q = win[j], show = ease(Math.abs(q.y - eye), 4.5, 1.0) * ease(w, 5.7, 6.1) * (1 - ease(w, 9.9, 10.3));
      key.intensity = 26 * show; key.position.copy(at(q.a + 0.10, R - 2.4, q.y + 2.9)); key.target.position.copy(at(q.a, R + 1.0, q.y - 0.2)); key.target.updateMatrixWorld(); soft.intensity = 3.2 * show * heat; soft.position.copy(at(q.a, R + 0.9, q.y - 0.5));

      doubts.forEach((d) => {
        const t = BURN.t0 + d.i * BURN.gap; d.u.uShow.value = ease(w, t - 0.62, t - 0.30); d.u.uBurn.value = clamp((w - t) / 0.42); d.m.visible = d.u.uShow.value > 0.001 && d.u.uBurn.value < 1;
        d.m.position.y = d.y + Math.sin(now.clock * 0.6 + d.i * 1.9) * 0.05;
      });
      return { mirror: 0, shadow: false, glow: 0.34, every: 2, rays: { at: mouth, k: 0.42 * ease(w, 12.8, 13.6), reach: 0.6 }, dim: 1 };
    },
  };
}
