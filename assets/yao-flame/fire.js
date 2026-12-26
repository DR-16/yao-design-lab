/* YAO FLAME · fire.

   A flame is not a cloud: it is a few thin sheets of glowing soot, folded and pulled upwards, with dark air between them.
   So the shader walks through a box behind the racket and looks for one surface in a slowly rising, twice bent noise; what it adds
   up is only how much glowing sheet lies along the way. Where a sheet is seen from its edge it is bright, where it is seen flat it is
   nearly nothing: that gives the tongues, the folds and the gaps by itself. Two sums are kept, one for the fire behind the racket and
   one for the few tongues that pass in front of it. They are worked out in a small picture and coloured in the big one. */

import { THREE, clamp, mix } from '../lab/kit.js';
import { BURN } from './racket.js';

/* smooth noise in space that repeats, four independent channels */
function noise3D(n = 32) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, b = new Uint8Array(n * n * n * 4), f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const oct = [4, 8].map((m) => [m, Array.from({ length: 4 }, () => Float32Array.from({ length: m * m * m }, rnd))]), g = new Float32Array(n * n * n * 4); let k = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) { let v = 0, a = 0.70;
    for (const [m, ch] of oct) { const A = ch[c], px = x / n * m, py = y / n * m, pz = z / n * m, X = px | 0, Y = py | 0, Z = pz | 0, u = f(px - X), w = f(py - Y), q = f(pz - Z), at = (i, j, l) => A[((l % m) * m + (j % m)) * m + (i % m)];
      v += a * mix(mix(mix(at(X, Y, Z), at(X + 1, Y, Z), u), mix(at(X, Y + 1, Z), at(X + 1, Y + 1, Z), u), w), mix(mix(at(X, Y, Z + 1), at(X + 1, Y, Z + 1), u), mix(at(X, Y + 1, Z + 1), at(X + 1, Y + 1, Z + 1), u), w), q); a = 0.30; } g[k++] = v; }
  for (let i = 0; i < b.length; i++) b[i] = clamp(g[i]) * 255;
  const t = new THREE.Data3DTexture(b, n, n, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}


const HIGH = 11.5;                                     // how high the flames can reach (units of 10 cm)
export function createFire(S, { phone = false } = {}) {
  const { scene, renderer } = S, U = { tN: { value: noise3D() }, uT: { value: 0 }, uFuel: { value: 1 }, uFlick: { value: 1 }, uLean: { value: 0 }, uDraft: { value: new THREE.Vector2() } };
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const STEPS = phone ? 30 : 58, inv = { value: new THREE.Matrix4() }, eye = { value: new THREE.Vector3() };
  const walk = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ...U, uInv: inv, uEye: eye },
    vertexShader: 'uniform mat4 uInv; varying vec3 vFar; void main(){ vec4 p=uInv*vec4(position.xy,1.,1.); vFar=p.xyz/p.w; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: /* glsl */`precision highp sampler3D; uniform sampler3D tN; uniform vec3 uEye; uniform vec2 uDraft; uniform float uT,uFuel; varying vec3 vFar;
      float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      /* > 0: inside a flame. heat: how much soot glows there */
      const mat3 TILT=mat3(.80,.10,-.59,-.02,.99,.14,.60,-.10,.79);      // the noise lies askew in the room, so its own grid is never seen
      float flame(vec3 p, out float heat){ float h=p.y/(${HIGH.toFixed(1)}*(.30+.70*uFuel)); vec3 o=p;
        vec4 a=texture(tN,TILT*vec3(p.x*.105+.13,p.y*.050,p.z*.13)-vec3(0.,uT*.115,0.)); p.xz+=(a.xy-.5)*(.45+4.2*h)-uDraft*h*h*2.4;                      // the whole fire sways
        vec4 b=texture(tN,TILT*vec3(p.x*.300,p.y*.105,p.z*.300)-vec3(0.,uT*.265,0.)+a.zwx*.10); p.xz+=(b.xy-.5)*(.55+1.75*h);                              // tongues bend
        vec4 c=texture(tN,TILT*vec3(p.x*.780,p.y*.215,p.z*.780)-vec3(0.,uT*.560,0.)+b.wzy*.13); p.xz+=(c.xy-.5)*(.20+.40*h);                               // and curl at their edges
        vec4 d=texture(tN,TILT*vec3(p.x*1.90,p.y*.42,p.z*1.90)-vec3(0.,uT*1.05,0.)+c.yzx*.10);
        float belly=.36+1.16*smoothstep(-.04,.40,h)*smoothstep(1.45,.42,h), r=length(vec2(p.x,p.z*1.2))/belly;
        float body=.98-r*r*.60-h*.62, folds=(b.z-.5)*1.95+(c.z-.5)*1.25+(d.z-.5)*.50;
        heat=smoothstep(1.15,.10,h)*smoothstep(.0,.16,o.y/(.3+.7*uFuel)*.1)*(.18+1.5*c.w*c.w+.7*b.w)*(1.-.45*smoothstep(.3,1.3,r))*(1.+.9*exp(-(o.x*o.x*1.1+(o.y-5.3)*(o.y-5.3)*.45))); return body+folds-.34-.55*smoothstep(.40,1.1,h); }
      float squash(float x){ return x/(1.+abs(x)); }                      // the running total of a sheet's glow
      void main(){ vec3 rd=normalize(vFar-uEye), ro=uEye; vec3 lo=vec3(-4.2,-.02,-2.7), hi=vec3(4.2,${HIGH.toFixed(1)}*1.12,1.25), i=1./rd, a=(lo-ro)*i, b=(hi-ro)*i, n=min(a,b), x=max(a,b); float t0=max(max(n.x,n.y),max(n.z,0.)), t1=min(min(x.x,x.y),x.z);
        if(t1<=t0||uFuel<.004){ gl_FragColor=vec4(0.); return; } float dt=(t1-t0)/${STEPS}., t=t0+dt*(.25+.5*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))), last=-9.; vec2 sum=vec2(0.);
        for(int k=0;k<${STEPS};k++){ vec3 p=ro+rd*t; float heat, f=flame(p,heat); if(last>-8.){ const float W=.046; float d=f-last, sheet=abs(d)>1e-3?(squash(f/W)-squash(last/W))/d*W:1./((1.+abs(f/W))*(1.+abs(f/W))); 
            float g=(abs(sheet)*1.25+.030*smoothstep(0.,.6,f))*heat*dt; float front=smoothstep(.16,.30,p.z); sum+=g*vec2(1.-front,front*.62); } last=f; t+=dt; }
        gl_FragColor=vec4(sum,0.,1.); }` });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), room = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), walk); quad.frustumCulled = false; room.add(quad);

  /* the two layers in the picture: behind the racket, and the little that licks across it */
  const gain = { value: 1 }, air = new THREE.Vector3(0.7, 0.4, 1), layer = (channel, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tF: { value: rt.texture }, uGain: gain, uAir: { value: channel === 'r' ? air : new THREE.Vector3() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `uniform sampler2D tF; uniform float uGain; uniform vec3 uAir; varying vec2 vUv; ${BURN} void main(){ vec2 q=1./vec2(textureSize(tF,0)); float i=texture2D(tF,vUv).${channel}*.4+(texture2D(tF,vUv+q*.7).${channel}+texture2D(tF,vUv-q*.7).${channel}+texture2D(tF,vUv+vec2(q.x,-q.y)*.7).${channel}+texture2D(tF,vUv+vec2(-q.x,q.y)*.7).${channel})*.15; vec2 z=(vUv-uAir.xy)*vec2(float(textureSize(tF,0).x)/float(textureSize(tF,0).y),1.); gl_FragColor=vec4(burn(i*uGain)+vec3(.030,.0052,.0012)*uAir.z*exp(-dot(z,z)*2.1),1.); }` })); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
  const behind = layer('r', -5), before = layer('g', 30); before.material.transparent = true;

  /* sparks: short streaks that rise, wander and go out */
  const NS = phone ? 46 : 90, r = new Float32Array(NS * 4); for (let i = 0; i < NS * 4; i++) r[i] = S.rnd();
  const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3)); sg.setIndex([0, 1, 2, 2, 1, 3]); sg.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 4)); sg.instanceCount = NS;
  const pix = { value: new THREE.Vector2(1, 1) }, sparks = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...U, uPix: pix, uGain: gain },
    vertexShader: /* glsl */`attribute vec4 aR; uniform float uT,uFuel; uniform vec2 uPix; varying float vA,vQ,vL;
      vec3 way(float t){ float s=aR.w*40., up=mix(6.,15.,aR.y); vec3 p=vec3((aR.x-.5)*2.6,.3+up*t,-.9+(aR.z-.5)*2.6); p.x+=sin(t*5.+s)*(.25+1.1*t)+sin(t*13.+s*2.)*.16+(aR.x-.5)*3.4*t*t; p.z+=cos(t*4.3+s*1.7)*(.2+.9*t)+(aR.z-.35)*3.2*t; return p; }
      void main(){ float life=mix(4.5,9.,aR.z), t=fract(aR.w+uT/life), h=.004+.009*aR.x*aR.z; vec4 a=projectionMatrix*viewMatrix*vec4(way(t),1.), b=projectionMatrix*viewMatrix*vec4(way(t+h),1.); vec2 d=(b.xy/b.w-a.xy/a.w)*uPix; float l=max(length(d),1e-4); d/=l; 
        vec4 c=mix(a,b,position.x); float w=clamp(.017*(.35+aR.y*aR.y*1.3)*projectionMatrix[1][1]/c.w*uPix.y*.5,.8,5.); c.xy+=(vec2(-d.y,d.x)*position.y*w+d*(position.x-.5)*w*1.2)/uPix*2.*c.w; gl_Position=c; vQ=position.y; vL=position.x; vA=smoothstep(0.,.06,t)*pow(1.-t,1.4)*uFuel*(.35+.65*sin(uT*9.+aR.x*60.)*sin(uT*5.3+aR.y*30.)+.35); }`,
    fragmentShader: `uniform float uGain; varying float vA,vQ,vL; ${BURN} void main(){ float k=exp(-vQ*vQ*3.2)*smoothstep(0.,.45,vL)*smoothstep(1.,.80,vL); gl_FragColor=vec4(burn(k*vA*1.35*uGain),1.); }` })); sparks.frustumCulled = false; sparks.renderOrder = 31; scene.add(sparks);

  const heart = new THREE.Vector3(), m = new THREE.Matrix4(), fire = { U, rt, gain, behind, before, sparks, HIGH, room, cam, walk,
    /* fuel 0…1. The scene calls it once a frame, after the camera is in its place */
    show(on) { behind.visible = before.visible = sparks.visible = on; },
    draw(camera, w, h) { const k = phone ? 0.42 : 0.46, rw = Math.max(8, Math.round(w * k)), rh = Math.max(8, Math.round(h * k)); if (rt.width !== rw || rt.height !== rh) rt.setSize(rw, rh); pix.value.set(w, h);
      inv.value.copy(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).invert(); eye.value.copy(camera.position); heart.set(0, 4.2, -0.9).project(camera); air.set(heart.x * 0.5 + 0.5, heart.y * 0.5 + 0.5, U.uFuel.value * U.uFlick.value); const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(room, cam); renderer.setRenderTarget(was); },
    /* how bright it is at this moment: never still, never nervous */
    tick(dt, fuel) { U.uT.value += dt; const t = U.uT.value; U.uFuel.value = fuel; return (U.uFlick.value = 1 + 0.10 * Math.sin(t * 7.3) * Math.sin(t * 4.1 + 1.7) + 0.08 * Math.sin(t * 2.6 + 0.4) + 0.05 * Math.sin(t * 13.7)); } };
  return fire;
}
