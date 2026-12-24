/* The town below her window: a slope with houses, trees and street lamps on it, in true size, all the way down to the water.
   Nothing is loaded for it. A few rules lay it out once; the light on it follows the evening (uDay) and, house by house, uAll. */

import { THREE, NOISE, PI, mix, clamp } from '../lab/kit.js';
import { SKY } from './evening.js';

const SHORE = 9000, SEA = -520, NEAR = 17, WIDE = 0.92, FALL = 1 - Math.exp(-SHORE / 3000);
const roll = (x, d) => Math.min(1, d / 1400) * (26 * Math.sin(x / 1300 + 0.7) + 16 * Math.sin(x / 520 + d / 900)) * (1 - clamp((d - 7600) / 1400));
const land = (x, d) => -9 - 120 * (1 - Math.exp(-d / 180)) + (SEA + 129) * (1 - Math.exp(-d / 3000)) / FALL + roll(x, d);      // height of the ground, d = distance down the slope: steep under the window, gentle by the water
const bend = (x) => 70 * Math.sin(x / 1100) + 42 * Math.sin(x / 430 + 1.3);                                             // the streets are not ruled lines
const STREETS = [420, 740, 1080, 1450, 1870, 2360, 2890, 3460, 4070, 4720, 5410, 6140, 6910, 7720, 8560], GAP = (d) => 250 + d * 0.022;
const N = STREETS.length, f3 = (v) => v.toFixed(3);

export function town(S, L, { phone = false } = {}) {      // L: the lamps of the room, with uDay (evening 1 … night 0) and uAll (0 … 1: how many houses have their lights on)
  const g = new THREE.Group(); let seed = 20260525; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];

  /* the ground seen from above, painted once: x = across, y = distance (finer close by). r: street, g: light of the lamps, b: green */
  const MAP = `vec2 mapAt(vec2 p){ return vec2(p.x/(-p.y+120.)/${f3(2 * WIDE)}+.5, log(max(-p.y,${f3(NEAR)})/${f3(NEAR)})/${f3(Math.log(SHORE / NEAR))}); }`;
  const map = S.bake(1024, 1024, `float d=${f3(NEAR)}*exp(vUv.y*${f3(Math.log(SHORE / NEAR))}), x=(vUv.x-.5)*${f3(2 * WIDE)}*(d+120.); float be=70.*sin(x/1100.)+42.*sin(x/430.+1.3), st=0., la=0.; float D[${N}]=float[${N}](${STREETS.map(f3).join(',')});
    for(int k=0;k<${N};k++){ float K=float(k), dk=D[k], dd=d-dk-be*min(1.,dk/1400.), w=17.; st=max(st,smoothstep(w+3.+d*.003,w-3.-d*.003,abs(dd))); float G=250.+dk*.022, xx=mod(x-K*97.,G)-G*.5; float r=dot(vec2(xx,dd-14.),vec2(xx,dd-14.)); la+=exp(-r/3400.)*.85+exp(-r/22000.)*.20; }
    float v=fbm(vec2(x*.006,d*.006)+3.)*.6+fbm(vec2(x*.045,d*.045))*.4; c=vec3(st,min(1.,la),v);`, { wrap: THREE.ClampToEdgeWrapping });

  /* light: what is left of the sun lies behind the water, the sky above is violet, and the air grows thicker with distance */
  const LIGHT = `uniform float uDay,uAll; uniform sampler2D tMap; ${MAP}
    vec3 glowAt(vec3 N){ vec3 up=mix(vec3(.105,.078,.225),vec3(.40,.24,.50),uDay), sun=mix(vec3(.30,.120,.25),vec3(1.05,.46,.42),uDay), back=mix(vec3(.050,.040,.120),vec3(.20,.115,.27),uDay);
      return up*(.42+.58*N.y)+sun*(.62*max(0.,-N.z*.86+.22*N.y)+.16*abs(N.x))+back*(.5+.5*N.z); }
    vec3 air(vec3 c,vec3 w){ float d=max(0.,-w.z), k=1.-exp(-d/mix(15000.,13000.,uDay)); return mix(c,mix(vec3(.105,.058,.185),vec3(.46,.195,.35),uDay),k); }
    const vec3 LAMP=vec3(1.,.56,.24);`;

  /* ---------------------------------------------------------------- ground */
  { const J = phone ? 44 : 60, I = phone ? 34 : 46, p = [], ix = []; for (let j = 0; j <= J; j++) { const d = 10 * Math.pow((SHORE + 60) / 10, j / J); for (let i = 0; i <= I; i++) { const x = (i / I * 2 - 1) * WIDE * (d + 160); p.push(x, j === J ? SEA - 6 : land(x, d), -d); } } for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const a = j * (I + 1) + i; ix.push(a, a + 1, a + I + 2, a, a + I + 2, a + I + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals();
    g.add(new THREE.Mesh(q, S.glsl('varying vec3 vW,vN; void main(){ vW=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', NOISE + LIGHT + `varying vec3 vW,vN;
      void main(){ vec3 N=normalize(vN), m=texture2D(tMap,mapAt(vW.xz)).rgb; float fine=smoothstep(2200.,300.,-vW.z), t=vn(vW.xz*.11)*.5+vn(vW.xz*.31)*.5; vec3 a=mix(vec3(.060,.075,.060),vec3(.120,.135,.095),m.b)*(1.-.35*fine+.7*fine*t); a=mix(a,vec3(.17,.14,.18),m.r);
        vec3 c=a*glowAt(N)*1.05+a*LAMP*m.g*mix(2.6,1.7,uDay)+LAMP*m.g*m.r*mix(.16,.08,uDay); gl_FragColor=vec4(air(c,vW),1.); }`, { ...L, tMap: { value: map } }))); }

  /* ---------------------------------------------------------------- houses: walls, a roof that stands over, a chimney */
  const box = [], add = (v, n, part) => { const m = v.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]; for (const k of m) box.push([...v[k], ...n, part]); }, norm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
  for (const s of [-1, 1]) {
    add(s > 0 ? [[-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5]] : [[.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, -.5], [.5, 1, -.5]], [0, 0, s], 0);                      // the two long walls
    add(s > 0 ? [[.5, 0, .5], [.5, 0, -.5], [.5, 1, -.5], [.5, 1, .5]] : [[-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, .5], [-.5, 1, -.5]], [s, 0, 0], 0);                      // the two ends,
    add(s > 0 ? [[.5, 1, .5], [.5, 1, -.5], [.5, 2, 0]] : [[-.5, 1, -.5], [-.5, 1, .5], [-.5, 2, 0]], [s, 0, 0], 0);                                                     // and the triangles under the roof
    const e = 0.60, y0 = 1 - 0.20, r = (x, z, y) => [x, y, z * s]; const top = [r(-.56, e, y0 + .07), r(.56, e, y0 + .07), r(.56, 0, 2.07), r(-.56, 0, 2.07)]; add(s > 0 ? top : top.reverse(), [0, 9, s], 1);      // the roof; 9: its slope depends on the house
    add(s > 0 ? [r(-.56, e, y0), r(.56, e, y0), r(.56, e, y0 + .07), r(-.56, e, y0 + .07)] : [r(.56, e, y0), r(-.56, e, y0), r(-.56, e, y0 + .07), r(.56, e, y0 + .07)], [0, 0, s], 2);      // its edge
    for (const x of [-.56, .56]) { const q = [r(x, e, y0), r(x, 0, 2.0), r(x, 0, 2.07), r(x, e, y0 + .07)]; add(x * s < 0 ? q : q.reverse(), [Math.sign(x), 0, 0], 2); }
  }
  { const [a, b, c, d, y] = [.22, .30, -.05, .06, 2.30]; add([[a, 1.2, d], [b, 1.2, d], [b, y, d], [a, y, d]], [0, 0, 1], 3); add([[b, 1.2, c], [a, 1.2, c], [a, y, c], [b, y, c]], [0, 0, -1], 3); add([[b, 1.2, d], [b, 1.2, c], [b, y, c], [b, y, d]], [1, 0, 0], 3); add([[a, 1.2, c], [a, 1.2, d], [a, y, d], [a, y, c]], [-1, 0, 0], 3); add([[a, y, d], [b, y, d], [b, y, c], [a, y, c]], [0, 1, 0], 3); }
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(box.flatMap((v) => v.slice(0, 3)), 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(box.flatMap((v) => v.slice(3, 6)), 3)); geo.setAttribute('aK', new THREE.Float32BufferAttribute(box.map((v) => v[6]), 1));

  const at = [], size = [], trees = [], lamps = [], taken = []; const free = (x, d, r) => { for (let i = taken.length - 1, n = 0; i >= 0 && n < 260; i--, n++) { const [a, b, c] = taken[i]; if ((a - x) ** 2 + (b - d) ** 2 < (c + r) ** 2) return false; } taken.push([x, d, r]); return true; };
  STREETS.forEach((dk, k) => {
    const far = dk / SHORE, reach = WIDE * 0.86 * (dk + 60), line = (x) => dk + bend(x) * Math.min(1, dk / 1400), G = GAP(dk);
    for (let i = Math.floor(-reach / G) - 1; i * G < reach; i++) { const x = (i + 0.5) * G + k * 97 % G; if (Math.abs(x) < reach) lamps.push([x, line(x) + 14]); }
    const rows = k + 1 < N && STREETS[k + 1] - dk > 480 ? [-72, 78, 235] : [-72, 78];
    for (const off of rows) for (let x = -reach + rnd() * 120; x < reach;) {
      const w = (84 + rnd() * 50) * (1 + far * 0.45), dp = (74 + rnd() * 28) * (1 + far * 0.35), big = dk > 5000 && rnd() < 0.10, h = big ? 105 + rnd() * 70 : 46 + rnd() * 24, d = line(x) + off + (rnd() - 0.5) * 34;
      if (rnd() < 0.84 && d < SHORE - 60 && free(x, d, Math.max(w, dp) * 0.52)) { const turn = rnd() < 0.36, y = Math.min(land(x, d + dp / 2), land(x, d - dp / 2)) - 4; at.push(x, y, -d, Math.atan((bend(x + 20) - bend(x - 20)) / 40) * Math.min(1, dk / 1400) + (rnd() - 0.5) * 0.10 + (turn ? PI / 2 : 0)); size.push(turn ? dp * 1.12 : w, h, turn ? w * 0.86 : dp, rnd()); }
      else { trees.push([x - 30, d]); if (d < 4000) trees.push([x + 34, d + 26]); }
      x += w * (1.02 + rnd() * 0.34) + (rnd() < 0.16 ? 130 : 0); if (rnd() < (dk > 4000 ? 0.45 : 0.75)) trees.push([x - w * 0.52, d + (rnd() - 0.5) * 50 + (off > 0 ? 46 : -46)]); if (dk < 5000 && rnd() < 0.25) trees.push([x - w * 0.2, d + (off > 0 ? 92 : -88)]);
    } });
  geo.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); geo.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(size), 4)); geo.instanceCount = at.length / 4;
  g.add(new THREE.Mesh(geo, S.glsl(`attribute vec4 iP,iS; attribute float aK; varying vec3 vN,vW,vL; varying vec4 vI; varying float vK;
    float hs(float n){ return fract(sin(n*12.9898)*43758.5453); }
    void main(){ float roof=mix(.30,.62,hs(iS.w*91.7))*min(iS.x,iS.z)/iS.y, y=position.y>1.?1.+(position.y-1.)*roof:position.y<1.&&aK>.5?1.-(1.-position.y)*roof:position.y; vec3 p=vec3(position.x,y,position.z)*iS.xyz, n=normal;
      if(normal.y>5.) n=normalize(vec3(0.,iS.z*.5,normal.z*roof*iS.y)); float c=cos(iP.w), s=sin(iP.w); vN=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z); vW=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)+iP.xyz;
      vL=vec3(abs(normal.x)>.5?p.z:p.x,p.y,abs(normal.x)>.5?iS.z:iS.x); vI=vec4(iS.w,iS.y,roof,hs(iS.w*37.1+3.)); vK=aK; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
  NOISE + LIGHT + `varying vec3 vN,vW,vL; varying vec4 vI; varying float vK;
    void main(){ vec3 em=vec3(0.), N=normalize(vN), e=glowAt(N), m=texture2D(tMap,mapAt(vW.xz+N.xz*26.)).rgb, c; float far=length(cameraPosition-vW), id=vI.x*977.;
      if(vK<.5){ float r=vI.w; vec3 a=r<.28?vec3(.70,.62,.58):r<.50?vec3(.66,.52,.54):r<.72?vec3(.54,.48,.64):r<.88?vec3(.40,.44,.58):vec3(.56,.40,.40);
        float up=vL.y/vI.y; c=a*e*(.62+.38*smoothstep(0.,.45,up))*(1.-.45*smoothstep(.72,1.,up)*step(up,1.)); c*=1.-.10*smoothstep(1.6,.5,fwidth(vL.y))*step(fract(vL.y/3.4),.16);
        c+=a*LAMP*m.g*mix(1.5,.85,uDay)*exp(-max(0.,vL.y-6.)/34.);                                                              // the street lamps reach up the walls
        // windows, one family per house; on = this house has its light on
        float on=step(vI.x*.999+.001,uAll), n=max(1.,floor((vL.z-14.)/30.)), cw=(vL.z-14.)/n, fl=(vI.y-6.)/max(1.,floor((vI.y-6.)/27.)); vec2 q=vec2((vL.x+vL.z*.5-7.)/cw,(vL.y-6.)/fl), ci=floor(q), f=(fract(q)-vec2(.5,.52))*vec2(cw,fl), s=vec2(5.6,7.6), aw=vec2(fwidth(vL.x),fwidth(vL.y))*.75+.35;
        float in_=step(0.,q.x)*step(q.x,n)*step(0.,q.y)*step(vL.y,vI.y-3.), w=in_*smoothstep(s.x+aw.x,s.x-aw.x,abs(f.x))*smoothstep(s.y+aw.y,s.y-aw.y,abs(f.y)), h=h21(ci+vec2(id,id*.37+N.x*3.)), lit=step(mix(.62,.16,on),h); w*=min(1.,s.x/aw.x)*min(1.,s.y/aw.y);
        float near=smoothstep(1.2,.35,aw.x), bar=1.-near*(1.-smoothstep(.35,.9,min(abs(f.x),abs(f.y-1.6)))*.85-.15), k=(.55+.60*h21(ci.yx+id))*(.80+.30*smoothstep(-8.,7.,f.y)); vec3 warm=mix(vec3(1.80,.76,.26),vec3(1.75,.98,.46),step(.72,h21(ci+id*1.7)));
        c=mix(c,e*vec3(.30,.30,.36)*bar*(1.-lit),w); em=warm*k*mix(1.18,.94,uDay)*(1.+.40*on)*lit*bar*w; }
      else if(vK<1.5){ float r=fract(vI.w*7.3); vec3 a=r<.46?vec3(.200,.165,.250):r<.74?vec3(.270,.175,.185):vec3(.150,.130,.185); float row=vL.y/2.6, tw=smoothstep(.55,.12,fwidth(row)); a*=.86+.14*h21(vec2(floor(vL.x/22.),id)); a*=1.-tw*.28*smoothstep(.55,1.,fract(row)); c=a*e*1.12; c+=e*vec3(.05,.04,.05)*pow(1.-max(0.,dot(N,normalize(cameraPosition-vW))),3.); }
      else if(vK<2.5) c=e*vec3(.52,.42,.46); else c=e*vec3(.26,.16,.17)*(1.-.3*step(.9,N.y));
      gl_FragColor=vec4(air(c,vW)*(1.-min(1.,em.x))+em*exp(-far/26000.),1.); }`      /* lights reach further through the haze than walls do */, { ...L, tMap: { value: map } })));

  /* ---------------------------------------------------------------- trees and hedges */
  { for (let i = 0; i < (phone ? 60 : 110); i++) { const d = 60 + Math.pow(rnd(), 1.2) * 700, x = (rnd() * 2 - 1) * WIDE * 0.8 * (d + 90); if (STREETS.every((q) => Math.abs(d - q - bend(x) * Math.min(1, q / 1400)) > 30) && free(x, d, 14)) trees.push([x, d, d < 200 ? 0.5 : d < 420 ? 0.75 : 1]); }
    const crown = (detail) => { const p = new THREE.IcosahedronGeometry(1, detail).attributes.position, v = new THREE.Vector3(), at = {}, pos = [], id = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.toArray().map((x) => x.toFixed(3)).join(); if (at[k] === undefined) { let a = 0; for (let j = 1; j < 5; j++) a += Math.sin(v.x * j * 2.3 + j * 1.7) * Math.sin(v.y * j * 2.9 + j) * Math.sin(v.z * j * 2.1 + j * 2.6) / j; at[k] = pos.length / 3; v.multiplyScalar(1 + a * 0.30); pos.push(v.x, v.y, v.z); } id.push(at[k]); }
      const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(id); q.computeVertexNormals(); return q; };
    const leafy = S.glsl(`attribute vec4 iP,iS; varying vec3 vN,vW,vO; varying float vR; void main(){ float t=clamp(position.y*.5+.5,0.,1.), k=mix(1.,1.45*(1.-t*.94),iS.w); vec3 p=position; p.xz*=k; vec3 n=normalize(normal/vec3(1.,mix(1.,1.9,iS.w),1.)+vec3(0.,iS.w*.25,0.)); float c=cos(iP.w), s=sin(iP.w); vO=p*iS.xyz; vR=t; vW=vec3(c*vO.x+s*vO.z,vO.y,-s*vO.x+c*vO.z)+iP.xyz; vN=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      NOISE + LIGHT + `varying vec3 vN,vW,vO; varying float vR; void main(){ float fw=length(fwidth(vO)), f=smoothstep(4.,.8,fw); float t=vn(vO.xy*.34+vO.z*.21)*.55+vn(vO.zy*.71+9.)*.45*f+.22*(1.-f); vec3 N=normalize(normalize(vN)+(t-.5)*vec3(.9,.7,.9)*f), a=mix(vec3(.050,.070,.066),vec3(.115,.140,.105),t)*(.45+.75*vR); vec3 m=texture2D(tMap,mapAt(vW.xz)).rgb; float nv=max(0.,dot(normalize(vN),normalize(cameraPosition-vW))), lf=vn(vO.xy*.50+vO.z*.37)*.6+vn(vO.zy*.95+3.)*.4, al=smoothstep(0.,.16,nv-.06-.42*lf*f-.10*(1.-f)); vec3 c=a*glowAt(N)*1.25+glowAt(vec3(0.,.3,-.95))*pow(1.-nv,3.)*.055+a*LAMP*m.g*1.6*(1.-vR); gl_FragColor=vec4(air(c,vW),al); }`, { ...L, tMap: { value: map } }); leafy.alphaToCoverage = true;
    for (const [detail, from, to] of [[1, 0, 1500], [0, 1500, 1e9]]) { const tp = [], ts = [], q = crown(detail); for (const [x, d, k = 1] of trees) if (d >= from && d < to) { const fir = rnd() < 0.42 && k === 1, s = (fir ? 24 : 27) * (0.75 + rnd() * 0.6) * k; tp.push(x, land(x, d) + s * (fir ? 1.5 : 0.7), -d, rnd() * 6.28); ts.push(s, s * (fir ? 2.1 : 0.95), s, fir ? 1 : 0); }
      q.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(tp), 4)); q.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(ts), 4)); q.instanceCount = tp.length / 4; g.add(new THREE.Mesh(q, leafy)); } }      // the far ones are a few pixels high, twenty triangles do

  /* ---------------------------------------------------------------- street lamps: a point and its halo */
  { const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(lamps.flatMap(([x, d]) => [x, land(x, d) + 42, -d])), 3)); q.instanceCount = lamps.length;
    g.add(new THREE.Mesh(q, S.glsl('attribute vec3 iP; varying vec2 vQ; varying float vD; void main(){ vQ=position.xy; vec4 v=viewMatrix*vec4(iP,1.); float s=max(26.,-v.z*.0040); vD=clamp(26./s,.25,1.); v.xy+=position.xy*s; gl_Position=projectionMatrix*v; }', 'uniform float uDay; varying vec2 vQ; varying float vD; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float k=1.-r; gl_FragColor=vec4(vec3(1.,.62,.30)*(3.2*exp(-r*70.)+.34*exp(-r*7.)*k)*mix(1.,.62,uDay)*(.45+.55*vD),1.); }', L, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); g.children[g.children.length - 1].renderOrder = 1; }

  /* ---------------------------------------------------------------- v4: small paper lanterns leave the town, one after the other.
     uUp = how long they have been rising (0…1 while the reader scrolls, then on by itself) */
  const uUp = { value: 0 }; { const M = phone ? 30 : 46, q = new THREE.InstancedBufferGeometry(), a = [], b = []; for (let i = 0; i < M; i++) { const d = 1700 + Math.pow(rnd(), 0.8) * 6200, x = (rnd() * 1.02 - 0.60) * d; a.push(x, land(x, d) + 50, -d, rnd() * 0.72); b.push(0.055 + rnd() * rnd() * 0.30, (rnd() - 0.35) * 0.10, rnd() * 6.28, 10 + rnd() * 6); }
    q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); q.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(b), 4)); q.instanceCount = M;
    const m = new THREE.Mesh(q, S.glsl(`attribute vec4 iP,iS; uniform float uUp,uTime; ${SKY.slice(0, SKY.indexOf('vec3 skyAt'))} varying vec2 vQ; varying float vK;
      void main(){ vQ=position.xy; float s=clamp((uUp-iP.w)/.95,0.,1.6), d=-iP.z; vec3 p=iP.xyz; p.y+=d*(iS.x+.062)*(1.-exp(-1.9*s))*1.12+d*.0022*sin(uTime*.31+iS.z)*min(1.,s*3.); p.x+=d*iS.y*s+d*.0035*sin(uTime*.23+iS.z*2.)*min(1.,s*3.);
        vec2 k=cameraPosition.xy+(p.xy-cameraPosition.xy)*(-521.-cameraPosition.z)/(p.z-cameraPosition.z); vK=smoothstep(0.,.07,s)*(.86+.14*sin(uTime*(2.1+iS.y*9.)+iS.z*7.))*(1.-.92*hush((k-vec2(0.,13.2))/550.));
        vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*max(iS.w*2.6,-v.z*.0044)*(vK>.002?1.:0.); gl_Position=projectionMatrix*v; }`,
      `varying vec2 vQ; varying float vK; void main(){ vec2 q=vQ*2.6; float y=q.y, w=y<.35?mix(.55,.86,smoothstep(-1.1,.35,y)):.86*sqrt(max(0.,1.-pow((y-.35)/.85,2.))), aa=fwidth(q.x)*1.2+.02, r=dot(vQ,vQ);      // narrow where the flame is, round on top
        float body=smoothstep(aa,-aa,abs(q.x)-w)*smoothstep(-1.1-aa,-1.1+aa,y)*smoothstep(1.2,1.17,y); vec3 c=mix(vec3(1.70,.88,.34),vec3(1.02,.34,.13),smoothstep(-1.,.95,y))*(1.-.16*smoothstep(.5,1.,abs(q.x)/max(w,.05)));
        gl_FragColor=vec4((c*body+vec3(1.,.44,.18)*.22*exp(-r*5.5)*max(0.,1.-r))*vK,body*vK); }`,
      { ...L, uUp }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false })); m.renderOrder = 2; g.add(m); }

  g.children.forEach((m) => { m.frustumCulled = false; }); g.userData = { uUp, houses: geo.instanceCount, trees: trees.length, lamps: lamps.length }; return g;
}
