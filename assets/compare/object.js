/* Compare, as it stands on the home page: where the drive begins and where it ends. The car from behind on a piece of wet road, its light line on;
   behind it, large, the rear-view mirror, and in the glass the two cars that are being compared, one violet-white, one cyan-white. */
import { THREE, clamp, mix } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildCar } from './car.js';
import { mirrorParts } from './mirror.js';
import { merge } from './geo.js';

const NOISE = 'float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }';

export function build(S, { phone = false } = {}) {
  const C = buildCar(S, { phone, plain: true, detail: phone ? 0.42 : 0.5 }), group = new THREE.Group(), turn = new THREE.Group(), K = 0.475, LONG = 2.26, WIDE = 1.14, TOP = 0.075; group.add(turn);
  C.M.paint.color.setHex(0x27336a); C.M.paint.metalness = 0.55; C.M.paint.clearcoatRoughness = 0.06;                      // lighter than on the page: here a fire is burning, not a street
  const car = new THREE.Group(); car.scale.setScalar(K); C.car.position.set(0, TOP / K, 2.02); car.add(C.car); turn.add(car);
  // small parts of one material become one piece: seven things stand on the home page, and every piece costs a call
  C.car.updateMatrixWorld(true); const back = C.car.matrixWorld.clone().invert();
  for (const m of [C.M.gloss, C.M.black]) { const parts = []; C.shell.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.material === m) parts.push(o); }); const one = merge(parts.map((o) => [o.geometry, back.clone().multiply(o.matrixWorld)])); for (const o of parts) { o.parent.remove(o); o.geometry.dispose(); } S.add(one, m, C.shell, false, true); }

  /* the road: a slab of asphalt with a broken line; the car keeps the light off the road under it, and the wet behind it holds the red of the lamp */
  S.add(new RoundedBoxGeometry(WIDE, TOP, LONG, 3, 0.018), S.std({ color: 0x0d0d11, roughness: 0.42 }, 0.7), turn).position.y = TOP / 2;
  const wet = S.add(new THREE.PlaneGeometry(WIDE - 0.03, LONG - 0.03), S.glsl('varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    `uniform float uTail; varying vec2 vP; ${NOISE} void main(){ float x=abs(vP.x), back=-.965-vP.y; float under=smoothstep(.56,.36,x)*smoothstep(-1.10,-.92,vP.y)*smoothstep(1.20,1.0,vP.y);
       float st=n(vec2(vP.x*26.,1.7))*.6+n(vec2(vP.x*71.,vP.y*5.))*.5, bar=smoothstep(.47,.36,x)*smoothstep(-.03,.045,back)*(exp(-max(0.,back)*11.)*.50+exp(-pow((back-.070)/.040,2.))*.55)*(.40+1.05*st*st)*smoothstep(.160,.105,back);
       float line=smoothstep(.010,.006,abs(x-.512))*step(.46,fract(vP.y*1.30+.2))*.20; gl_FragColor=vec4(vec3(1.,.030,.018)*bar*.55*uTail+vec3(1.,.86,.66)*line,max(under*.90,line)); }`, { uTail: C.tail },
    { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false }), turn, false, false); wet.rotation.x = -Math.PI / 2; wet.position.y = TOP + 0.0015;

  /* the mirror on its stalk, bent over the nose of the car */
  const M = new THREE.Matrix4(), hold = new THREE.Vector3(0, 1.41, -0.50), P = mirrorParts(phone ? 64 : 96), size = 6.5, glass = { uNear: { value: 0 } }, lean = new THREE.Euler(-0.13, 0.16, 0);
  const stalk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, TOP - 0.01, -1.02], [0, 0.52, -1.10], [0, 1.02, -1.08], [0, 1.33, -0.95], [0, 1.41, -0.76]].map((p) => new THREE.Vector3(...p))), phone ? 20 : 34, 0.030, phone ? 8 : 12), foot = new THREE.CylinderGeometry(0.085, 0.095, 0.022, 28);
  const put = new THREE.Matrix4().makeRotationFromEuler(lean).scale(new THREE.Vector3(size, size, size)).setPosition(hold);
  S.add(merge([[P.shell, put], stalk, [foot, M.clone().setPosition(0, TOP + 0.011, -1.02)], [new THREE.SphereGeometry(0.062, 18, 12), M.clone().setPosition(0, 1.41, -0.755)]]), C.M.gloss, turn, true, false);
  const lit = new THREE.Group(); lit.applyMatrix4(put); turn.add(lit);
  S.add(P.edge, S.glsl('varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    'varying vec3 vP,vN; void main(){ vec3 c=mix(vec3(.60,.44,1.),vec3(.36,.78,1.),smoothstep(-.06,.06,vP.x)); float a=.22+.62*pow(max(0.,normalize(vN).y*.5+.5),2.)+.9*exp(-pow((abs(vP.x)-.118)/.022,2.))*step(0.,vP.y); gl_FragColor=vec4(c*a,1.); }'), lit, false, false);
  // what is in the glass moves with the eye, as in a real one: two cars, their lamps in the wet, a street running away between them
  S.add(P.face, S.glsl('varying vec2 vUv; varying vec3 vE; void main(){ vUv=uv; vE=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    `uniform float uTime,uNear; varying vec2 vUv; varying vec3 vE; ${NOISE}
     vec3 lamp(vec2 p,vec2 at,vec3 col,float size){ vec2 q=p-at; float d=length(q); vec3 c=col*(exp(-d*d*2600./(size*size))*7.+exp(-d*15./size)*.60+exp(-d*5.)*.10); c+=col*exp(-pow(q.y*95.,2.))*exp(-abs(q.x)*4.6)*.42;
       float down=at.y-q.y*0.-p.y, run=n(vec2(at.x*40.,p.y*60.+uTime*1.3)); return c+col*exp(-pow((q.x+(run-.5)*.02)*34.,2.))*smoothstep(.055,.13,at.y-p.y)*smoothstep(.40,.15,at.y-p.y)*(.30+.55*run)*.75; }
     void main(){ vec3 E=normalize(vE); vec2 p=(vUv-.5)*vec2(3.,1.)+vec2(E.x*.34,(E.y-.22)*.16); float hz=.03; vec3 side=mix(vec3(.26,.11,.52),vec3(.05,.27,.42),smoothstep(-1.,1.,p.x));
       vec3 c=side*(p.y>hz?.045+.36*exp(-(p.y-hz)*6.5):.05+.13*exp((p.y-hz)*5.));
       for(int i=0;i<6;i++){ float z=1./(1.+float(i)*.72); for(int s=-1;s<=1;s+=2){ vec2 l=vec2(float(s)*(.05+.42*z),hz+.04+.36*z); float d=length(p-l)/(.012+.034*z); c+=vec3(1.,.58,.26)*(smoothstep(1.,.75,d)*(.40+.5*d*d)*1.15+exp(-d*.62)*.10); c+=vec3(1.,.50,.20)*exp(-pow((p.x-l.x)*24.,2.))*smoothstep(hz-.02,hz-.10,p.y)*.055; } }
       float near=mix(1.,1.16,uNear), sway=.018*sin(uTime*.5); vec3 A=vec3(.76,.62,1.), B=vec3(.55,.88,1.);
       for(int k=0;k<2;k++){ float s=k==0?-1.:1.; vec3 col=k==0?A:B; vec2 at=vec2(s*(.80-.05*uNear)+sway*s,hz-(k==0?.115:.10)*near), q=(p-at)/near; float w=.27, up=k==0?.165:.20, roof=up*(1.-smoothstep(.10,.25,abs(q.x))), body=max(smoothstep(.012,-.012,max(abs(q.x)-w,abs(q.y)-.085)),smoothstep(.014,-.014,q.y-.055-roof)*smoothstep(w,w-.02,abs(q.x))*step(-.02,q.y));
         float rimm=exp(-pow((q.y-.055-roof)/.013,2.))*smoothstep(w,.10,abs(q.x))*step(0.,q.y); c=mix(c,vec3(.006,.007,.012)+col*rimm*.20,body); c+=lamp(p,at+vec2(-.165,0.)*near,col,near)+lamp(p,at+vec2(.165,0.)*near,col,near); }
       vec2 e=abs(vUv-.5)*2.; c*=1.-.55*smoothstep(.72,1.02,max(e.x,e.y)); c+=vec3(.05,.05,.075)*smoothstep(.05,.0,abs(p.x*.5+p.y*.5+.36+E.x*.6)-.03)*.35; gl_FragColor=vec4(c,1.); }`, glass), lit, false, false);

  turn.rotation.y = -0.56; let a = 0;
  return { group, tick(dt, k = 0, clock = 0) {                                    // it turns a few degrees while you look; the car touches its brake once, and in the glass the two others come closer
    a += (k - a) * (1 - Math.exp(-dt * 2)); turn.rotation.y = -0.56 + 0.18 * a + 0.04 * Math.sin(clock * 0.35); C.tail.value = 1.0 + 0.55 * clamp(Math.sin(a * Math.PI)); glass.uNear.value = mix(0, 1, a);
  } };
}
