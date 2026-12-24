/* DR Gesture Core · the deep space around it: four coloured clouds, 1200 stars, three tilted arcs and a
   floor of faint lines. The clouds are painted once (one per colour channel), so at run time the whole
   sky costs one look into a picture, and each cloud can be lit on its own.
   The arcs have a past: they began as circles inside circles, flat on the screen (bend = 0), and were
   cut open and tilted (bend = 1). */

import { THREE, PI } from '../lab/kit.js';

export const FLOOR = -2.72;
const AZ = 2.0, EL = 1.12;                                 // the painted part of the sky: ±115° to the sides, ±64° up and down

const CLOUD = /* glsl */`
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float v3(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*v3(p); p=p*2.04+vec3(17.3,31.1,5.7); a*=.52; } return s/.95; }
vec3 aim(float az,float el){ az=radians(az); el=radians(el); return vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)); }
float cloud(vec3 d,vec3 c,float wide,float seed){
  vec3 q=d*3.1+seed, w=vec3(fb(q),fb(q+9.2),fb(q+4.7))-.5; float a=acos(clamp(dot(normalize(d+w*.30),c),-1.,1.))/wide;
  float soft=exp(-a*a*1.5), body=fb(d*4.3+w*2.4+seed*1.7), veil=fb(d*11.+w*3.6-seed);
  float lane=smoothstep(.36,.60,fb(d*5.2-w*3.1+seed*.6+40.));                                      // dark dust in front of the light
  return soft*(.16+1.25*pow(smoothstep(.30,.82,body),1.5)*(.62+.76*veil))*mix(.42,1.,lane);
}`;

export function createSky(S, { stars = 1200, phone = false } = {}) {
  const { renderer } = S, group = new THREE.Group(), num = (v) => ({ value: v });
  const U = { uClouds: num(new THREE.Vector4(1, 1, 1, 1)), uStars: num(1), uArcs: num(1), uGrid: num(1), uPool: num(new THREE.Color(0, 0, 0)), uTime: S.U.time, uFar: num(7.5), uRes: num(new THREE.Vector2(1, 1)), uQuiet: num(new THREE.Vector4(-2, -1.9, 1, 0)) };

  /* ---------------------------------------------------------------- clouds */
  const w = phone ? 1024 : 2048, h = w * 0.56 | 0, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
  async function paint() {                                 // without holding up the page: compile first, then one draw
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: CLOUD + /* glsl */`varying vec2 vUv; void main(){ float az=(vUv.x*2.-1.)*${AZ.toFixed(2)},el=(vUv.y*2.-1.)*${EL.toFixed(2)}; vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
        gl_FragColor=vec4(cloud(d,aim(-24.,-7.),.46,1.),cloud(d,aim(25.,9.),.40,13.),cloud(d,aim(5.,-15.),.46,27.),cloud(d,aim(-13.,17.),.34,41.)); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q);
    renderer.setRenderTarget(rt); const ready = renderer.compileAsync(sc, cam); renderer.setRenderTarget(null); await ready;
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(was); m.dispose(); q.geometry.dispose();
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { ...U, tSky: num(rt.texture) },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: /* glsl */`uniform sampler2D tSky; uniform vec4 uClouds; varying vec3 vD;
      void main(){ vec3 d=normalize(vD); vec2 u=vec2(atan(d.x,-d.z)/${AZ.toFixed(2)},asin(clamp(d.y,-1.,1.))/${EL.toFixed(2)})*.5+.5; vec4 k=texture2D(tSky,u)*uClouds*smoothstep(1.02,.90,abs(u.x*2.-1.));
        k*=mix(.16,1.,smoothstep(-.34,.02,d.y));                                                        // under the horizon only a trace
        vec3 c=mix(vec3(.0022,.0042,.0110),vec3(.0010,.0018,.0048),d.y*.5+.5);
        c+=vec3(.000,.030,.150)*k.x+vec3(.000,.078,.046)*k.y+vec3(.050,.003,.120)*k.z+vec3(.008,.030,.140)*k.w;
        c+=(vec3(.10,.16,.26)*k.x*k.x*.35+vec3(.12,.30,.22)*k.y*k.y*.25+vec3(.26,.10,.34)*k.z*k.z*.30+vec3(.12,.18,.30)*k.w*k.w*.35)*.42;    // paler where a cloud is thick
        gl_FragColor=vec4(c,1.); }` }));
  dome.frustumCulled = false; dome.renderOrder = -50; group.add(dome);

  /* ----------------------------------------------------------------- stars */
  {
    const p = [], a = [];
    for (let i = 0; i < stars; i++) {
      const az = (S.rnd() * 2 - 1) * AZ, y = S.rnd() * 1.72 - 0.84, r = Math.sqrt(1 - y * y), m = S.rnd();
      p.push(Math.sin(az) * r * 50, y * 50, -Math.cos(az) * r * 50); a.push(0.06 + 0.94 * Math.pow(m, 6), S.rnd(), S.rnd());
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aStar', new THREE.Float32BufferAttribute(a, 3));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: /* glsl */`attribute vec3 aStar; uniform float uTime,uStars; uniform vec2 uRes; varying vec3 vC;
        void main(){ gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.)).xyww; float b=aStar.x;
          vec3 c=mix(vec3(.62,.78,1.),vec3(1.,.90,.72),smoothstep(.45,.95,aStar.y)); float tw=1.-.28*b*(.5+.5*sin(uTime*(.7+aStar.z*1.9)+aStar.z*47.));
          vC=c*(.30+2.1*b*b)*tw*uStars*mix(.25,1.,smoothstep(-.34,.02,normalize(position).y)); gl_PointSize=(1.7+3.6*b)*uRes.y/1000.*1.30; }`,
      fragmentShader: 'varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(vC*(exp(-r*5.5)+.05*(1.-r)),1.); }' }));
    m.frustumCulled = false; m.renderOrder = -40; group.add(m);
  }

  /* ------------------------------------------------------------------ arcs: [radius, how much of the circle, tilt, where it starts, speed, brightness, radius of the flat circle it was] */
  const Z = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), glide = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const arcs = [[2.75, 0.62, 0.50, 2.70, 0.060, 0.34, 1.62], [3.95, 0.72, 0.98, -2.05, -0.040, 0.26, 1.98], [5.6, 0.50, -1.29, -0.14, 0.026, 0.22, 2.34]].map(([r, part, tilt, from, speed, k, flat], i) => {
    const n = phone ? 150 : 260, p = [], q = [], s = [], idx = [];
    for (let j = 0; j <= n; j++) for (const side of [-1, 1]) { const a = j / n * PI * 2, b = a + 0.01; p.push(Math.cos(a), Math.sin(a), 0); q.push(Math.cos(b), Math.sin(b), 0); s.push(side, j / n); }
    for (let j = 0; j < n; j++) { const o = j * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aNext', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 2)); g.setIndex(idx);
    const own = { uK: num(k), uPh: num(i * 2.09), uPart: num(part), uBend: num(1) };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...own }, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: /* glsl */`attribute vec3 aNext; attribute vec2 aS; uniform vec2 uRes; varying vec3 vQ; varying float vX;
        void main(){ vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.),b=projectionMatrix*modelViewMatrix*vec4(aNext,1.); vec2 d=(b.xy/b.w-a.xy/a.w)*uRes; d=normalize(d+1e-6); float w=max(1.6,uRes.y*.0019);
          a.xy+=vec2(-d.y,d.x)*aS.x*w/uRes*2.*a.w; gl_Position=a; vQ=vec3(aS,-(modelViewMatrix*vec4(position,1.)).z); vX=a.x/a.w; }`,
      fragmentShader: /* glsl */`uniform float uK,uPh,uTime,uArcs,uFar,uPart,uBend; uniform vec4 uQuiet; varying vec3 vQ; varying float vX;
        void main(){ float cut=mix(1.,uPart,uBend),x=vQ.y/cut; if(x>1.) discard; float line=smoothstep(1.,.15,abs(vQ.x));
          float arc=smoothstep(0.,.34,x)*smoothstep(1.,.80,x)*(.72+.28*sin(uTime*.35+uPh))+exp(-pow((x-.80)*26.,2.))*1.6;                 // an arc fades at both ends and has a bright head
          arc*=smoothstep(uFar*.42,uFar*.86,vQ.z);
          gl_FragColor=vec4(vec3(.02,.62,.82)*line*mix(1.15*.34,arc*uK,uBend)*uArcs*mix(uQuiet.z,1.,smoothstep(uQuiet.x,uQuiet.y,vX)),1.); }` }));
    m.frustumCulled = false; m.renderOrder = -30; group.add(m); return { m, own, r, flat, tilt, speed, turn: from, delay: i * 0.11 };
  });
  /* bend: 0 three flat circles facing you, 1 three arcs, each in a plane of its own */
  function bend(k, camera) {
    for (const a of arcs) {
      const x = glide((k * 1.22 - a.delay)); a.own.uBend.value = x; a.m.scale.setScalar(a.flat + (a.r - a.flat) * x);
      q1.set(Math.sin(a.tilt / 2), 0, 0, Math.cos(a.tilt / 2)); q2.setFromAxisAngle(Z, a.turn); q1.multiply(q2); q2.premultiply(camera.quaternion); a.m.quaternion.slerpQuaternions(q2, q1, x);
    }
  }

  /* ----------------------------------------------------------------- floor: thin lines, and the light the form throws on them */
  {
    const g = new THREE.PlaneGeometry(46, 46); g.rotateX(-PI / 2);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`uniform vec3 uPool; uniform float uGrid; varying vec3 vW;
        float net(vec2 p,float s,float w){ vec2 q=p/s,f=fwidth(q),a=abs(fract(q-.5)-.5)/max(f,1e-5); vec2 l=1.-smoothstep(vec2(w),vec2(w+1.),a); l*=clamp(.35/max(f,1e-4)*.9,0.,1.); return max(l.x,l.y); }
        void main(){ float r=length(vW.xz),far=exp(-r*r*.0125),near=exp(-r*r*.085); float g=net(vW.xz,.78,.20)+.12*net(vW.xz,.195,.05)*near;
          vec3 c=(vec3(.003,.090,.120)*g*far*.26+uPool*(g*.15*near+.060*near+.020*exp(-r*r*.028)))*smoothstep(2.4,6.2,distance(vW,cameraPosition));
          gl_FragColor=vec4(c*uGrid,1.); }` }));
    m.position.y = FLOOR; m.frustumCulled = false; m.renderOrder = -20; group.add(m);
  }

  return { group, U, paint, bend, tick(dt) { for (const a of arcs) a.turn += dt * a.speed; } };          // each arc slides along its own circle, so it never turns edge-on and cuts through the picture
}
