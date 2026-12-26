/* YAO FLAME · the shuttlecock, and the fire it draws behind it.

   Real measures (1 unit = 10 cm): 85 mm high, a cork of 26 mm, sixteen goose feathers whose quills stand bare in the lower part, tied
   twice with thread, and whose vanes overlap like tiles higher up. The axis is y; the tip of the cork is at 0 and flies ahead.

   Its fire is three ribbons. In flight they are twisted into one tail along the way it has come. At the end each of them opens
   into one of the three tongues of his mark: every ribbon knows both shapes. */

import { THREE, PI, clamp, mix, NOISE } from '../lab/kit.js';
import { LAMPS, BURN } from './racket.js';

/* lying on a table it rests on the cork and on the rim of its feathers: then its axis rises by LEAN, and the tip of the cork is LOW above the table */
export const LEAN = 0.2734, LOW = 0.0842;
export function shuttleGeometry(fine = true) {
  const p = [], n = [], u = [], ix = [], push = (P, N, a, b, c) => { p.push(...P); n.push(...N); u.push(a, b, c); return p.length / 3 - 1; };
  const sheet = (A, B, f) => { const o = p.length / 3; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) f(i, j); for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const k = o + i * (B + 1) + j; ix.push(k, k + 1, k + B + 1, k + 1, k + B + 2, k + B + 1); } };
  /* cork: half a ball, a short collar, a rounded shoulder */
  const cork = [[0, 0]]; for (let i = 1; i <= 9; i++) { const a = i / 9 * PI / 2; cork.push([Math.sin(a) * 0.129, 0.129 - Math.cos(a) * 0.129]); } cork.push([0.1295, 0.185], [0.1285, 0.225], [0.122, 0.243], [0.108, 0.250], [0.0, 0.250]); const seg = fine ? 40 : 20;
  sheet(cork.length - 1, seg, (i, j) => { const a = j / seg * PI * 2, [r, y] = cork[i], b = cork[Math.max(0, i - 1)], c = cork[Math.min(cork.length - 1, i + 1)], l = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, nr = (c[1] - b[1]) / l, ny = -(c[0] - b[0]) / l; push([Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a) * nr, ny, Math.cos(a) * nr], 0, y, a); });
  /* a quill at angle a: how far out and how high it is at w = 0 … 1 */
  const way = (w) => [0.098 + 0.180 * w + 0.040 * w * w, 0.200 + 0.665 * w], F = 16;
  for (let k = 0; k < F; k++) {
    const a = k / F * PI * 2, er = [Math.sin(a), 0, Math.cos(a)], et = [Math.cos(a), 0, -Math.sin(a)], at = (r, y, t) => [er[0] * r + et[0] * t, y, er[2] * r + et[2] * t];
    const S = fine ? 7 : 4, R = fine ? 6 : 4; sheet(S, R, (i, j) => { const w = i / S * 0.945, b = j / R * PI * 2, q = mix(0.0105, 0.0030, w ** 0.8), [r, y] = way(w), c = Math.cos(b), s = Math.sin(b); push(at(r + c * q, y - c * q * 0.3, s * q), [er[0] * c + et[0] * s, -c * 0.3, er[2] * c + et[2] * s], 1, w, b); });
    /* its vane: from 38 % upwards, wider on one side, the free end cut round; each stands a little turned, so its edge lies over the next */
    const V = fine ? 16 : 7, H = fine ? 6 : 4, tw = 0.30, prof = (w) => { const x = clamp((w - 0.37) / 0.63); return 0.074 * Math.min(1, x / 0.20) ** 0.75 * Math.sqrt(Math.max(0, 1 - Math.max(0, (x - 0.72) / 0.28) ** 2.8)); };
    const spot = (w, q) => { const [r, y] = way(w), W = prof(w) * (q < 0 ? 1.12 : 0.92), t = q * W; return at(r + t * Math.sin(tw) - 0.55 * t * t / 0.074 * 0.35 + 0.0015, y - Math.abs(q) * W * 0.16, t * Math.cos(tw)); };
    sheet(V, H, (i, j) => { const w = mix(0.372, 1.0, 1 - (1 - i / V) ** 1.75), q = j / H * 2 - 1, P = spot(w, q), a1 = spot(Math.min(1, w + 0.02), q), a0 = spot(w - 0.02, q), b1 = spot(w, q + 0.05), b0 = spot(w, q - 0.05), A = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]], B = [b1[0] - b0[0], b1[1] - b0[1], b1[2] - b0[2]]; let N = [B[1] * A[2] - B[2] * A[1], B[2] * A[0] - B[0] * A[2], B[0] * A[1] - B[1] * A[0]]; let l = Math.hypot(...N); if (l < 1e-9) { N = er; l = 1; } const g = (N[0] * er[0] + N[2] * er[2]) < 0 ? -1 : 1; push(P, N.map((x) => x / l * g), 2, w, q); });
  }
  /* two rounds of thread */
  for (const w of [0.20, 0.325]) { const [r, y] = way(w), C = F * (fine ? 4 : 2); sheet(C, 4, (i, j) => { const a = i / C * PI * 2, b = j / 4 * PI * 2, q = 0.0062, bulge = 0.006 + 0.007 * Math.cos(a * F), R = r + bulge; push([Math.sin(a) * (R + Math.cos(b) * q), y + Math.sin(b) * q * 1.5, Math.cos(a) * (R + Math.cos(b) * q)], [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], 3, a, b); }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(u, 3)); g.setIndex(ix); return g;
}

export function shuttleMaterial(U, uniforms = {}) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uEmber: { value: 0 }, ...uniforms },
    vertexShader: 'attribute vec3 aK; varying vec3 vW,vN,vK,vP; void main(){ vK=aK; vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: NOISE + LAMPS + /* glsl */`uniform float uEmber; varying vec3 vW,vN,vK,vP;
      void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N; vec3 c; float px=length(fwidth(vP)), k=vK.x;
        if(k<.5){ float y=vK.y; vec3 dye=vec3(.80,.775,.72)*(.93+.10*vn(vec2(vK.z*9.,y*80.))); float band=smoothstep(.0035+px,.0035-px,abs(y-.212)-.0085); dye=mix(dye,vec3(.62,.075,.018),band); dye*=mix(1.,.72,smoothstep(.0,.05,y-.232)); float nv=clamp(dot(N,V),0.,1.); c=dye*daylight(vW,N,.25)+mirror(vW,reflect(-V,N),.42)*(.035+.5*pow(1.-nv,5.)); }
        else if(k<1.5||k>2.5){ vec3 dye=k>2.5?vec3(.74,.72,.68):vec3(.80,.745,.63); c=dye*daylight(vW,N,.35)+mirror(vW,reflect(-V,N),.35)*.06; }
        else { /* a vane: barbs that run out from the quill, a few split; light comes through it */
          float w=vK.y, q=vK.z, barb=w*150.-abs(q)*17.*sign(1.), a=abs(fract(barb)-.5)*2., fine=1.-smoothstep(.25,.9,fwidth(barb)); float gap=smoothstep(.72,.97,vn(vec2(floor(barb*.23),q>0.?3.:9.)))*smoothstep(.35,1.,abs(q))*fine;
          vec3 dye=vec3(.86,.845,.80)*(1.-.24*a*fine)*(.94+.10*vn(vec2(w*13.,q*2.))); vec3 L=daylight(vW,N,.30), B=daylight(vW,-N,.30); c=dye*(L*.80+B*.52); c*=1.-.35*gap; c*=mix(1.,.80,smoothstep(.10,.0,abs(q))*.6); c*=1.-.26*smoothstep(.45,1.,q)-.10*smoothstep(-.7,-1.,q); c*=.80+.20*smoothstep(.36,.62,w); c+=pow(1.-clamp(dot(N,V),0.,1.),4.)*uSky*.6; }
        c+=vec3(1.,.27,.035)*uEmber*smoothstep(.35,.95,vP.y)*(.35+.9*vn(vP.xz*26.+vP.y*9.));
        gl_FragColor=vec4(c,1.); }` });
}

/* ------------------------------------------------------------------- the fire
   the three tongues of his mark, traced once along their outlines (racket.js has them as curves) and cut into 48 slices from the lower tip to the
   upper one. Four numbers for each cut: its middle, and half its width. In thousandths of the whole mark, x to the right, y up, its lower middle at 0 */
const TONGUES = [
  [-196,185,0,0,-207,201,5,4,-217,218,10,6,-226,235,15,9,-234,253,20,11,-240,272,25,13,-244,290,31,14,-247,310,37,15,-248,329,43,15,-247,348,49,15,-245,367,56,15,-242,386,62,13,-237,405,69,12,-231,423,75,10,-224,441,81,7,-216,458,86,5,-206,475,91,2,-196,492,95,0,-184,508,99,-3,-172,524,102,-5,-159,539,104,-7,-145,554,106,-9,-131,568,108,-10,-117,582,109,-11,-102,596,109,-12,-88,610,110,-12,-73,624,109,-12,-58,638,109,-12,-44,652,108,-11,-30,667,107,-9,-16,682,105,-8,-3,697,103,-6,9,713,100,-4,20,729,96,-1,30,746,92,2,39,763,86,4,46,781,80,7,52,799,74,9,57,817,67,11,60,836,60,12,62,855,52,13,62,874,45,13,61,892,37,13,59,911,30,12,55,930,23,10,49,948,17,8,41,966,11,6,33,983,6,3,24,1000,0,0],
  [-95,92,0,0,-102,106,5,2,-108,120,10,4,-114,135,15,6,-118,151,20,7,-120,167,25,8,-121,183,30,8,-121,199,35,8,-120,215,39,7,-116,231,44,6,-112,246,48,5,-107,262,52,3,-101,277,56,1,-94,291,59,-1,-86,305,62,-3,-77,319,65,-5,-67,332,68,-7,-57,345,70,-9,-46,358,71,-10,-34,370,73,-12,-23,382,74,-13,-11,394,75,-14,2,405,75,-15,14,416,75,-16,27,427,76,-16,39,438,76,-16,52,450,75,-16,64,461,75,-16,77,472,74,-16,89,484,73,-15,101,496,72,-14,112,508,71,-13,123,520,69,-11,134,533,67,-10,143,546,64,-8,153,560,61,-6,161,574,58,-4,169,588,54,-3,175,603,49,-1,181,618,45,1,186,633,40,2,189,648,35,3,192,664,30,4,193,680,26,4,193,696,21,4,192,713,16,3,190,728,11,2,188,744,6,1,184,759,0,0],
  [-16,0,0,0,-18,13,6,1,-20,26,12,2,-21,39,18,3,-20,53,24,3,-18,66,30,2,-14,78,36,0,-9,91,42,-2,-3,103,47,-5,3,115,52,-7,10,126,57,-10,18,138,61,-12,26,149,64,-15,35,160,67,-17,45,171,70,-19,54,181,72,-21,65,191,74,-23,75,201,76,-24,86,211,77,-26,97,221,78,-27,108,230,79,-27,119,240,80,-28,130,249,80,-28,140,259,80,-28,151,269,80,-28,162,279,80,-27,172,289,79,-26,182,300,78,-25,192,311,76,-23,201,322,74,-22,210,333,72,-20,218,344,69,-18,226,356,66,-15,234,368,63,-13,240,380,59,-11,247,393,56,-9,252,406,52,-7,258,419,48,-5,262,432,44,-4,266,445,39,-2,269,459,35,-1,272,472,31,0,274,486,27,0,275,500,23,1,276,514,19,1,276,528,14,1,275,542,10,1,274,556,5,1,272,569,0,0]];

export const TRAIL = 48;                              // how many places of the way it remembers
export function buildFireTail(S, { phone = false } = {}) {
  const N = TRAIL, M = phone ? 8 : 12, T = TONGUES.map((t) => Array.from({ length: N + 1 }, (_, i) => t.slice(i * 4, i * 4 + 4).map((x) => x / 1000))), way = new Float32Array(N * 4), tex = new THREE.DataTexture(way, N, 1, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter;
  const p = [], a = [], ix = []; T.forEach((t, k) => { const o = p.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { p.push(i / N, j / M * 2 - 1, k); a.push(...t[i]); } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = o + i * (M + 1) + j; ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(a, 4)); g.setIndex(ix);
  const U = { tWay: { value: tex }, uT: { value: 0 }, uOpen: { value: 0 }, uAt: { value: new THREE.Vector3() }, uBig: { value: 1 }, uWide: { value: 0.3 }, uPower: { value: 1 }, uFaceX: { value: new THREE.Vector3(1, 0, 0) }, uFaceY: { value: new THREE.Vector3(0, 1, 0) }, uFade: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: NOISE + /* glsl */`attribute vec4 aM; uniform sampler2D tWay; uniform float uT,uOpen,uBig,uWide; uniform vec3 uAt,uFaceX,uFaceY; varying vec3 vU; varying float vOpen,vThin,vAge; varying vec2 vM;
      vec4 at(float i){ return texelFetch(tWay,ivec2(int(clamp(i,0.,${(N - 1).toFixed(1)})),0),0); }
      void main(){ float u=position.x, v=position.y, k=position.z; float f=u*${(N - 1).toFixed(1)}, i=floor(f); vec4 A=at(i), B=at(i+1.); vec3 w=mix(A.xyz,B.xyz,f-i), d=at(i+1.).xyz-at(i-1.).xyz; d=length(d)>1e-5?normalize(d):vec3(0.,1.,0.);
        /* in flight: three ribbons twisted round the way it has come, thin at the end */
        vec3 V=normalize(cameraPosition-w), s=normalize(cross(d,V)), n=cross(s,d); float turn=u*7.+k*2.0944-uT*5., thick=uWide*pow(1.-u,.7)*smoothstep(0.,.05,u); vec3 o=(s*cos(turn)+n*sin(turn))*uWide*(.25+1.1*u)*smoothstep(0.,.10,u); o+=s*(vn(vec2(u*9.-uT*4.,k*7.))-.5)*uWide*2.6*u; vec3 flight=w+o+s*v*thick;
        /* open: the tongue of the mark, a little hollow towards us, breathing */
        float sway=sin(uT*1.7+u*3.2)*.012*u+sin(uT*3.1+u*6.)*.006*u; vec2 q=aM.xy+aM.zw*v*1.09; q.x+=sway*1.6; float lick=(vn(vec2(u*7.-uT*1.5,k*5.+v*2.))-.5)*.035*abs(v)*smoothstep(.0,.2,u)*smoothstep(.0,.03,length(aM.zw)); q+=normalize(aM.zw+1e-5)*lick*sign(v);
        float z=length(aM.zw)*(1.-v*v)*.85+(k-1.)*-.05+.10*sin(u*2.6+k)*.5; vec3 mark=uAt+uBig*(uFaceX*q.x+uFaceY*q.y+cross(uFaceX,uFaceY)*z);
        float open=clamp(uOpen*1.6-u*.6,0.,1.); open=open*open*(3.-2.*open); vec3 P=mix(flight,mark,open); vU=vec3(u,v,k); vOpen=open; vThin=thick; vAge=A.w; vM=q; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader: NOISE + BURN + /* glsl */`uniform float uT,uPower,uFade; varying vec3 vU; varying float vOpen,vThin,vAge; varying vec2 vM;
      void main(){ float u=vU.x, v=vU.y, k=vU.z; 
        float a=vn(vec2(v*2.2+k*9.,u*5.-uT*5.5)), b=vn(vec2(v*5.+k*3.,u*13.-uT*9.)); float body=pow(max(0.,1.-v*v),1.6), rag=smoothstep(.10+.55*u,.42+.55*u,a*.62+b*.5), i=body*(.22+1.25*a*b*1.8)*pow(1.-u,1.25)*smoothstep(0.,.03,u)*mix(1.,rag,smoothstep(.05,.5,u)); vec3 tail=burn(i*2.1*uPower)*vAge;
        /* the mark: his colours, orange above, red below. Inside each tongue sheets of light climb, folded like in any flame: bright where they are seen from the edge; hot at the root, thin and red at the tip */
        float t=clamp((vM.y-.06)*1.02-(vM.x)*.30+.10,0.,1.), w1=vn(vec2(v*2.1+k*11.+.8*sin(u*3.+k),u*1.9-uT*.62)), w2=vn(vec2(v*4.6+k*5.+w1*2.4,u*4.1-uT*1.45)), w3=vn(vec2(v*10.+k*3.+w2*2.8,u*8.5-uT*2.7));
        float s1=1.-abs(2.*w1-1.), s2=1.-abs(2.*w2-1.), s3=1.-abs(2.*w3-1.); s1=pow(s1,6.); s2=pow(s2,5.); s3=pow(s3,4.);
        float av=abs(v)*1.09, lick=(w2-.5)*.20+(w3-.5)*.14, in_=1.-av+lick*smoothstep(.05,.35,u)*.55, edge=smoothstep(-.02,.10,in_), rim=exp(-max(in_,0.)*max(in_,0.)*90.);
        float hot=mix(1.35,.62,smoothstep(.0,.95,u)), heat=(.40+1.15*s1+.80*s2*s1+.55*s2+.35*s3*s2+.42*rim)*hot; vec3 low=vec3(.95,.040,.010), high=vec3(1.,.235,.016), base=mix(low,high,t);
        vec3 mark=(base*heat*1.75+vec3(1.,.55,.10)*pow(max(heat-.62,0.),1.6)*(.45+.85*t)*1.35)*uPower; float solid=edge*clamp(.62+.5*heat,0.,.97);
        gl_FragColor=vec4(mix(tail,mark*edge,vOpen),mix(clamp(i*.35,0.,.6)*vAge*min(1.,uPower),solid,vOpen))*uFade; }` }));
  m.frustumCulled = false; m.renderOrder = 20; S.scene.add(m); return { mesh: m, U, way, tex };
}
