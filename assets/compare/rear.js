/* Compare · what the rear-view mirror shows: the street behind, through the back window. A small scene of its own,
   drawn into a picture that the mirror glass carries. Two cars follow all the way, A on the left in violet-white,
   B on the right in cyan-white: the two cars being compared. In the story of the five rounds the car passes under
   five gantries; each one shrinks behind us and falls over. */

import { THREE, NOISE, PI, clamp, mix } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { patch, span, merge } from './geo.js';

const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
export const LANE = 4.3;

export function buildRear(S, C, { phone = false, signs = [] } = {}) {
  const { glsl, cv, tex, renderer, rnd } = S;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(17, 3, 0.2, 260), W = phone ? 896 : 1536, H = Math.round(W / 3);
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: phone ? 0 : 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const U = { uRoll: { value: 0 }, uA: { value: 13 }, uB: { value: 14 }, uOn: { value: 1 }, uSign: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const add = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
  const HAZE = 'vec3 haze(vec3 d){ float h=max(0.,d.y), s=d.x/max(.2,length(d.xz)); vec3 low=mix(vec3(.030,.034,.060),mix(vec3(.060,.032,.115),vec3(.016,.054,.084),smoothstep(-.5,.5,s)),smoothstep(.0,.30,abs(s))); return low*(exp(-h*8.)*.70+exp(-h*2.2)*.16)+vec3(.0030,.0036,.0078); }';

  add(new THREE.SphereGeometry(200, 32, 16), glsl('varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', HAZE + 'varying vec3 vD; void main(){ gl_FragColor=vec4(haze(normalize(vD)),1.); }', {}, { side: THREE.BackSide, depthTest: false, depthWrite: false }), -10);

  /* wet road: the four headlamps are drawn out into long streaks, the street lamps into shorter ones */
  add(new THREE.PlaneGeometry(60, 230).rotateX(-PI / 2).translate(0, 0, 112), glsl('varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', NOISE + HAZE + `
    uniform float uRoll,uA,uB,uOn; varying vec3 vP;
    float streak(vec3 p,vec3 v,vec3 l,float az,float el){ vec3 r=vec3(v.x,-v.y,v.z), d=normalize(l-p); float a=atan(d.x,d.z)-atan(r.x,r.z), e=atan(d.y,length(d.xz))-atan(r.y,length(r.xz)); return exp(-a*a/(az*az))*(e>0.?exp(-e/(el*1.9)):exp(e/el))*smoothstep(.30,.10,e); }
    void main(){ vec3 v=vP-cameraPosition; float d=length(v); v/=d; vec2 q=vec2(vP.x,vP.z-uRoll), w=vec2(vP.x,vP.z-mod(uRoll,60.)); float g=vn(w*vec2(2.6,11.)), g2=vn(w*vec2(5.,30.)), pud=smoothstep(.42,.62,fbm(q*vec2(.42,.17)+11.)); vec3 vv=normalize(v+vec3((g-.5)*.010,(g2-.5)*.034,0.)*mix(1.,.25,pud));
      vec3 c=vec3(.0042,.0044,.0052)*(.6+.8*fbm(q*vec2(.6,.2)));
      float line=smoothstep(.075,.05,abs(abs(q.x)-1.95))*step(fract(q.y/15.),.4)+smoothstep(.09,.06,abs(abs(q.x)-5.9)); c+=vec3(.030,.031,.035)*line;
      vec3 A=vec3(.74,.60,1.), B=vec3(.52,.86,1.); for(int s=-1;s<=1;s+=2){ float x=float(s)*.68; c+=(A*streak(vP,vv,vec3(-${LANE.toFixed(2)}+x,.66,uA),.0125,.085)+B*streak(vP,vv,vec3(${LANE.toFixed(2)}+x,.72,uB),.0125,.085))*uOn*.62;
        for(int i=0;i<5;i++){ float z=26.*float(i)+10.+mod(uRoll,26.); c+=vec3(1.,.56,.24)*streak(vP,vv,vec3(float(s)*5.7,7.6,z),.015,.060)*.26*exp(-z*.010); } }
      float la=vP.x+${LANE.toFixed(2)}, lb=vP.x-${LANE.toFixed(2)}, za=uA-vP.z, zb=uB-vP.z; c+=(A*exp(-la*la*.38)*smoothstep(0.,2.5,za)*exp(-max(0.,za)*.16)+B*exp(-lb*lb*.38)*smoothstep(0.,2.5,zb)*exp(-max(0.,zb)*.16))*.040*uOn;      // the ground their lamps light
      c+=vec3(.55,.012,.008)*exp(-vP.x*vP.x*.35)*exp(-abs(vP.z-1.5)*.30)*.22;                                              // our own tail lamp
      vec3 r=vec3(v.x,abs(v.y),v.z); c+=haze(r)*(.25+.55*pud)*pow(1.-abs(v.y),4.); c=mix(c,haze(vec3(v.x,0.,v.z)),1.-exp(-d*.011)); gl_FragColor=vec4(c,1.); }`, U), -5);

  /* the two cars: our own skin again, one lower, one taller, a dark shape with a wet edge in the colour of its own light */
  const body = patch(C.skin, span(0, 15, phone ? 24 : 34), span(0.5, 20, phone ? 18 : 26), {}), wheel = new THREE.CylinderGeometry(.34, .34, .24, 28).rotateZ(PI / 2);
  const shape = merge([body, ...[-1.02, -3.74].flatMap((z) => [-1, 1].map((s) => [wheel, M4(s * .80, .34, z)]))]);
  const cars = [[-1, [1, .94, 1], [.74, .60, 1]], [1, [.97, 1.09, .96], [.52, .86, 1]]].map(([s, k, col], i) => {
    const g = new THREE.Group(); g.position.x = s * LANE; scene.add(g); const m = new THREE.Mesh(shape, glsl('varying vec3 vN,vW,vP; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
      `uniform vec3 uC; varying vec3 vN,vW,vP; void main(){ vec3 V=normalize(cameraPosition-vW),N=normalize(vN); float nv=max(0.,dot(N,V)); vec3 R=reflect(-V,N); float top=pow(clamp(R.y,0.,1.),3.); bool pane=vP.y>1.0&&vP.y<1.30&&vP.z<-2.68&&abs(vP.x)<.66-.5*(vP.y-1.);
        vec3 c=vec3(.0032,.0036,.0060)+uC*.105*pow(1.-nv,2.8)*max(0.,N.y+.30)+uC*.011*pow(1.-nv,2.)+vec3(.045,.055,.11)*top*.21; if(pane) c=vec3(.0040,.0048,.0090)+vec3(1.,.62,.30)*.030*smoothstep(.02,.0,abs(fract(vP.x*1.3+vP.y*.8)-.5)); gl_FragColor=vec4(c,1.); }`, { uC: { value: new THREE.Color(...col) } })); m.scale.set(...k); m.frustumCulled = false; g.add(m);
    // headlamps, each car with its own eyes: A two slim lines, B round lamps under a brow of light
    const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(...col).multiplyScalar(9) }), y = i ? .72 : .66, lamps = i
      ? [-1, 1].flatMap((q) => [[new THREE.CircleGeometry(.072, 24), M4(q * .68, y, -4.52, 0, PI)], [new THREE.RingGeometry(.100, .112, 32, 1, PI * .12, PI * .76), M4(q * .68, y, -4.515, 0, PI)]])
      : [-1, 1].flatMap((q) => [[new RoundedBoxGeometry(.34, .030, .02, 2, .009), M4(q * .68, y, -4.52, 0, 0, q * .10)], [new RoundedBoxGeometry(.15, .046, .02, 2, .009), M4(q * .60, y - .062, -4.53)]]);
    const l = new THREE.Mesh(merge(lamps), hot); l.frustumCulled = false; g.add(l); return { g, hot, col: new THREE.Color(...col), y };
  });

  /* glow in the rain: round halos, a flat streak from the lens, and street lamps as soft discs */
  const P = [], K = [], dot = (x, y, z, c, k, size, kind) => { P.push(x, y, z, kind); K.push(c[0] * k, c[1] * k, c[2] * k, size); };
  for (const [i, s] of [[0, -1], [1, 1]]) for (const q of [-1, 1]) { const c = i ? [.52, .86, 1] : [.74, .60, 1], x = s * LANE + q * .68, y = i ? .72 : .66; dot(x, y, i, c, .62, .95, 1); dot(x, y, i, c, .075, 3.0, 1); dot(x, y, i, c, .30, 3.0, 2); }
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { dot(s * 5.7, 7.6, 10 + i * 26, [1, .56, .24], 2.6, .42, 0); dot(s * 5.7, 7.6, 10 + i * 26, [1, .56, .24], .10, 3.2, 3); }
  for (let i = 0; i < (phone ? 26 : 46); i++) { const s = i % 2 ? 1 : -1, c = [[1, .58, .24], [.55, .28, 1], [.18, .72, 1], [.8, .88, 1]][Math.floor(rnd() * 4)]; dot(s * (9.5 + rnd() * 7), 1 + rnd() * rnd() * 14, 24 + rnd() * 170, c, .16 + rnd() * .5, .30 + rnd() * .2, 0); }
  for (const [pick, test, order] of [[(k) => k > .5 && k < 2.5, false, -2], [(k) => k < .5 || k > 2.5, true, 5]]) { const PP = [], KK = []; for (let i = 0; i < P.length; i += 4) if (pick(P[i + 3])) { PP.push(...P.slice(i, i + 4)); KK.push(...K.slice(i, i + 4)); }
  const sg = new THREE.InstancedBufferGeometry(); sg.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1); sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); sg.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(PP), 4)); sg.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(KK), 4)); sg.instanceCount = PP.length / 4;
  add(sg, glsl(`uniform float uRoll,uA,uB,uOn; attribute vec4 aP,aK; varying vec2 vQ; varying vec3 vC; varying float vK; void main(){ vec3 p=aP.xyz; float k=aP.w; bool lamp=k>.5&&k<2.5; if(lamp) p.z=(p.z<.5?uA:uB)-.1; else { p.z=10.+mod(p.z-10.-uRoll*0.+uRoll,208.); }
      vec4 v=viewMatrix*vec4(p,1.); float d=-v.z, s=aK.w*(k<.5?mix(1.,d*.030,.85):1.); vQ=position.xy; vK=k; vC=aK.rgb*(lamp?uOn:exp(-d*.006)*smoothstep(214.,170.,p.z)); v.xy+=position.xy*s*(k>1.5&&k<2.5?vec2(1.,.022):vec2(1.)); gl_Position=projectionMatrix*v; }`,
    'varying vec2 vQ; varying vec3 vC; varying float vK; void main(){ float r=length(vQ); if(r>1.) discard; float a=vK<.5?smoothstep(1.,.72,r)*(.5+.6*r*r):vK<1.5?pow(1.-r,3.2):vK<2.5?pow(1.-abs(vQ.x),2.4)*(1.-vQ.y*vQ.y):pow(1.-r,2.6); gl_FragColor=vec4(vC*a,1.); }', U, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: test }), order); }

  /* the gantry: two posts, a board, and on it the name of what was given up */
  const N = Math.max(1, signs.length), [bc, bx] = cv(1024, 300 * N), board = tex(bc);
  const gate = new THREE.Group(), fall = new THREE.Group(); scene.add(gate); gate.add(fall); gate.visible = false;
  const post = new RoundedBoxGeometry(.17, 3.80, .17, 2, .03), beam = new RoundedBoxGeometry(5.9, .15, .15, 2, .03);
  const steel = glsl('varying vec3 vN,vP; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', 'varying vec3 vN,vP; void main(){ gl_FragColor=vec4(vec3(.050,.054,.068)*(.35+.65*max(0.,-vN.z))+vec3(1.,.56,.24)*.05*max(0.,vN.y),1.); }');
  const frame = new THREE.Mesh(merge([[post, M4(-2.75, 1.90, 0)], [post, M4(2.75, 1.90, 0)], [beam, M4(0, 3.78, 0)], [beam, M4(0, 2.32, .02, 0, 0, 0, [1, .7, .8])]]), steel); frame.frustumCulled = false; fall.add(frame);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 5.3 * 300 / 1024).rotateY(PI), glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    `uniform sampler2D tB; uniform vec4 uSign; varying vec2 vUv; void main(){ vec2 u=vec2(1.-vUv.x,(vUv.y+${(N - 1).toFixed(1)}-uSign.x)/${N.toFixed(1)}); vec3 c=texture2D(tB,u).rgb; vec2 q=(vec2(1.-vUv.x,vUv.y)-.5)*vec2(5.3,1.553); float l=smoothstep(.060,.042,abs(q.x*.26-q.y))*smoothstep(uSign.y,uSign.y-.03,q.x/5.3+.5); c=mix(c,vec3(1.15,.030,.020),l); gl_FragColor=vec4(c*uSign.z,1.); }`, { ...U, tB: { value: board } }, { side: THREE.DoubleSide })); face.position.set(0, 3.06, -.10); face.frustumCulled = false; fall.add(face);
  function drawSigns() {
    bx.clearRect(0, 0, 1024, 300 * N); signs.forEach(([name, tag], i) => { const y = i * 300; bx.fillStyle = '#0e3f8c'; bx.fillRect(0, y, 1024, 300); bx.strokeStyle = '#e8edf7'; bx.lineWidth = 9; bx.beginPath(); bx.roundRect(16, y + 16, 992, 268, 30); bx.stroke(); bx.fillStyle = '#f4f7ff'; bx.textAlign = 'center'; bx.textBaseline = 'middle'; bx.font = '600 124px Inter,"Helvetica Neue",Arial,sans-serif'; bx.fillText(name, 512, y + 132, 900); bx.font = '500 56px Inter,"Helvetica Neue",Arial,sans-serif'; bx.fillStyle = '#bfd0f2'; bx.fillText(tag, 512, y + 232, 900); });
    board.needsUpdate = true;
  }
  drawSigns();

  /* the back window we look through: roof, shelf and pillars as a soft dark frame, a few drops on the glass */
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glsl('varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', NOISE + `varying vec2 vUv; uniform float uFrame; void main(){ vec2 p=vUv*2.-1.; float x=abs(p.x), top=.90-.20*x*x, low=-.88+.05*x, side=1.02-.16*(p.y*.5+.5);
      float a=smoothstep(top-.05,top+.03,p.y)+smoothstep(low+.05,low-.03,p.y)+smoothstep(side-.03,side+.02,x); a=clamp(a,0.,1.)*uFrame; float l=smoothstep(.02,.0,abs(fract(p.y*7.5)-.5)-.0)*.10*uFrame; gl_FragColor=vec4(vec3(.0016,.0016,.0026)*a,max(a,l)); }`, { uFrame: { value: 1 } }, { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); q.frustumCulled = false; q.renderOrder = 20; scene.add(q);

  const look = new THREE.Vector3();
  /* roll: metres driven · near: how close the two cars are, 0…1 · tilt: more sky
     sign: { i: which one, on: how far it is lit, go: 0…1 on its way back down the road, cross: how much of the red line is drawn, fall: 0 stands, 1 lies on the road } */
  function draw({ roll = 0, near = 0, sign = null, tilt = 0, on = 1 }) {
    U.uRoll.value = roll; U.uOn.value = on; const a = mix(16.5, 12.2, near), b = mix(18, 13, near); U.uA.value = a; U.uB.value = b; cars[0].g.position.z = a + 4.6; cars[1].g.position.z = b + 4.6; cars.forEach((c) => c.hot.color.copy(c.col).multiplyScalar(9 * on));
    gate.visible = !!sign && sign.on > 0.01; if (gate.visible) { gate.position.set(0, 0, mix(11.4, 33, sign.go)); fall.rotation.x = 1.50 * Math.pow(sign.fall, 1.7); U.uSign.value.set(sign.i, sign.cross * 1.03, sign.on, 0); }
    cam.position.set(0, 1.42, -.6); look.set(0, 1.42 + tilt * 1.9 - .52, 10); cam.lookAt(look); cam.updateMatrixWorld();
    renderer.setRenderTarget(rt); renderer.setClearColor(0x05060b, 1); renderer.clear(); renderer.render(scene, cam);
  }
  return { rt, draw, drawSigns, scene, cam, prepare(m) { renderer.setRenderTarget(rt); const p = renderer.compileAsync(m, cam, scene); renderer.setRenderTarget(null); return p; } };
}
