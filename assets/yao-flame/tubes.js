/* YAO FLAME · the three shafts, cut open: 7.0 and 6.6 mm, hollow; 6.3 mm, solid. Shown ten times as large, true to one another:
   0.1 unit here = 1 mm there. They stand on one level, so a straight line laid on the thickest one shows how much the others lack.
   The wall of such a tube is rolled from thin sheets of carbon; in the cut every sheet catches the light in its own direction. */

import { THREE, PI, clamp, mix, ease, glide, NOISE } from '../lab/kit.js';
import { LAMPS } from './racket.js';
import { SHEET } from './places.js';

export const TUBES = [{ mm: 7.0, wall: 1.15 }, { mm: 6.6, wall: 1.30 }, { mm: 6.3, wall: 9 }];
const LONG = 2.9, LEVEL = 1.36, AT = [-0.815, 0.0, 0.780], DRAWN = [[822, 553], [813, 398], [812, 286]];      // where they stand in the air; where they lie on the sheet, in its pixels

function tubeGeometry(R, r, seg) {
  const p = [], n = [], ix = [], ring = (z, q, nr, nz) => { const o = p.length / 3; for (let i = 0; i <= seg; i++) { const a = i / seg * PI * 2, c = Math.cos(a), s = Math.sin(a); p.push(c * q, s * q, z); n.push(c * nr, s * nr, nz); } return o; }, band = (a, b) => { for (let i = 0; i < seg; i++) ix.push(a + i, a + i + 1, b + i, b + i, a + i + 1, b + i + 1); };
  const e = 0.006; band(ring(-LONG, R, 1, 0), ring(-e, R, 1, 0)); band(ring(-e, R, 0.8, 0.6), ring(0, R - e, 0.6, 0.8)); band(ring(0, R - e, 0, 1), ring(0, r > 0.01 ? r + e : 0, 0, 1));
  if (r > 0.01) { band(ring(0, r + e, -0.6, 0.8), ring(-e, r, -0.8, 0.6)); band(ring(-e, r, -1, 0), ring(-LONG, r, -1, 0)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g;
}

export function buildTubes(S, L, { phone = false } = {}) {
  const line = { uLineY: { value: LEVEL + 0.70 }, uLineX: { value: new THREE.Vector2(0, 0) }, uLineZ: { value: SHEET.z + 0.03 }, uLineOn: { value: 0 } };
  const list = TUBES.map(({ mm, wall }, i) => {
    const R = mm / 20, r = Math.max(0, R - wall / 10), m = new THREE.Mesh(tubeGeometry(R, r, phone ? 72 : 128), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { ...L.U, ...line, uR: { value: new THREE.Vector2(R, r) }, uLead: { value: 1 }, uShow: { value: 0 } },
      vertexShader: 'varying vec3 vP,vN,vW; flat varying vec3 vX,vZ; void main(){ vP=position; vN=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vX=normalize(modelMatrix[0].xyz); vZ=normalize(modelMatrix[2].xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: NOISE + LAMPS + /* glsl */`uniform vec2 uR,uLineX; uniform float uLead,uShow,uLineY,uLineZ,uLineOn; varying vec3 vP,vN,vW; flat varying vec3 vX,vZ;
        void main(){ mat3 M=mat3(vX,cross(vZ,vX),vZ); vec3 O=normalize(vN), N=normalize(M*O), V=normalize(cameraPosition-vW), T=uKey-vW; float r=length(vP.xy), a=atan(vP.y,vP.x), d2=dot(T,T), px=length(fwidth(vP)); T/=sqrt(d2); vec3 c; bool cut=O.z>.9, bore=dot(O.xy,vP.xy)<0.&&!cut;
          if(cut){ /* the cut: sheet on sheet, each with its fibres in another direction, then the marks of the saw */
            float ply=.0126, j=(uR.x-r)/ply, k=floor(j), f=fract(j), core=uR.y<.01?smoothstep(.034,.022,r):0.; float turn=h21(vec2(k,3.)), lay=mod(k,3.)<.5?0.:(mod(k,2.)<.5?.62:-.62); vec3 H=normalize(T+V); vec2 h=normalize(vec2(dot(H,M[0]),dot(H,M[1]))+1e-4);
            float dir=a+1.5708+lay, sheen=pow(abs(sin(dir-atan(h.y,h.x))),7.); float dot_=vn(vP.xy*520.)*.55+vn(vP.xy*1150.)*.45; dot_=mix(.5,dot_,1.-smoothstep(.0006,.0028,px));
            float seam=smoothstep(.0,.16+px*30.,min(f,1.-f)), saw=vn(vec2(dot(vP.xy,vec2(.82,.57))*420.,dot(vP.xy,vec2(-.57,.82))*6.))-.5; saw*=1.-smoothstep(.0010,.0035,px); vec3 n=normalize(N+M[0]*saw*.16+M[1]*saw*.10);
            float base=mix(.060,.115,turn)*(lay==0.?.50:1.)*(.62+.76*dot_), nl=max(0.,dot(n,T)); vec3 dye=vec3(base,base*.985,base*.97)*mix(.42,1.,seam); if(core>0.){ dye=mix(dye,vec3(.085)*(.6+.8*dot_),core); }
            c=dye*(uKeyC*nl/d2*(1.+0.)+(uSky+uGnd)*.9); c+=uKeyC/d2*sheen*(lay==0.?.020:.105)*(1.-core)*mix(.45,1.,seam)*(.45+.9*dot_)*smoothstep(-.05,.30,nl);
            float s=pow(max(0.,dot(n,H)),46.); c+=uKeyC/d2*s*.055*(.6+saw); c+=mirror(vW,reflect(-V,n),.55)*.035;
          } else if(bore){ float deep=exp(vP.z*2.6); float nl=max(0.,dot(N,T)); c=vec3(.020)*(uKeyC*nl/d2*smoothstep(-.9,-.0,vP.z)+(uSky+uGnd)*deep); c+=mirror(vW,reflect(-V,N),.30)*(.05+.95*pow(1.-clamp(dot(N,V),0.,1.),5.))*deep*.22; c+=vec3(.012)*smoothstep(.75,1.,sin(vP.z*36.+a))*deep*uKeyC/d2*.3; }
          else { /* outside: bare carbon under clear resin, with the spiral the wrapping tape has left */
            float sp=vP.z*3.1+a/6.2831853, g=abs(fract(sp)-.5); vec3 n=normalize(N+M[2]*(smoothstep(.44,.5,g)*sign(fract(sp)-.5))*.09*step(O.z,.1)*(1.-smoothstep(.004,.012,px))); float fib=vn(vec2(a*46.,vP.z*2.2))*.6+vn(vec2(a*120.,vP.z*5.))*.4; float nv=clamp(dot(n,V),0.,1.), F=.045+.955*pow(1.-nv,5.);
            vec3 q=normalize(M[2]*dot(O.xy,O.xy)); float tl=dot(q,T), tv=dot(q,V), hs=max(0.,sqrt(max(0.,1.-tl*tl))*sqrt(max(0.,1.-tv*tv))-tl*tv); c=vec3(.010)*(daylight(vW,n,.1))+uKeyC/d2*pow(hs,26.)*.020*fib*smoothstep(-.1,.3,dot(N,T)); c+=mirror(vW,reflect(-V,n),.03+.04*fib)*F*(O.z>.1?1.6:1.); }
          /* the hair of light above them shines on them a little */
          if(uLineOn>0.){ vec3 q=vec3(clamp(vW.x,uLineX.x,uLineX.y),uLineY,uLineZ)-vW; float d=length(q); c+=vec3(1.,.36,.075)*uLineOn*.0045*max(0.,dot(N,q/d)+.35)/(d*d+.0035); }
          if(uLead>0.){ /* before that they were pencil; the white sheet they stand on lights them from all sides, only the openings stay dark */ float nv=abs(dot(N,V)), e=max(fwidth(nv),1e-4), w=vn(vec2(vP.z*7.,a*2.)), k=1.-smoothstep(1.6+2.4*w,3.0+3.2*w,nv/e); if(cut) k=max(smoothstep(.010,.004,min(uR.x-r,uR.y>.01?r-uR.y:9.)),smoothstep(.55,.75,vn(vec2(a*5.,r*90.)))*.35); else { float u=vP.z*17.+a*1.6, f=abs(fract(u)-.5), s=bore?1.:.5-.5*sin(a+.5); k=max(k,smoothstep(.30,.16,f)*smoothstep(.25,.75,s)*(.32+.52*vn(vec2(floor(u)*3.,a*2.)))); u=vP.z*13.-a*2.6; f=abs(fract(u)-.5); k=max(k,smoothstep(.26,.14,f)*smoothstep(.72,.98,s)*.5); }
            vec3 q=mix(vec3(.60,.58,.535),vec3(.035),clamp(k,0.,1.)*.94); vec3 E=daylight(vW,N,.5); if(!bore) E=max(E,vec3(.62,.59,.53)); q*=E*1.15/(1.+.75*max(E.r,E.g)); c=mix(c,q,uLead); }
          gl_FragColor=vec4(c,uShow); }` }));
    m.frustumCulled = false; S.scene.add(m); const [px, py] = DRAWN[i]; return { m, R, rest: new THREE.Vector3((px / 1536 - 0.5) * SHEET.w + SHEET.x, 0.03, (py / 1070 - 0.5) * SHEET.h + SHEET.z), up: new THREE.Vector3(0.35 + AT[i], LEVEL + R, SHEET.z) };
  });

  /* the hair of light: laid on the thickest tube, it runs on over the others; two short marks show the gap over the last one */
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(9), 3), B = new THREE.InstancedBufferAttribute(new Float32Array(9), 3), W = new THREE.InstancedBufferAttribute(new Float32Array(6), 2); g.setAttribute('aA', A); g.setAttribute('aB', B); g.setAttribute('aW', W); g.instanceCount = 3;
  const pix = { value: new THREE.Vector2(1, 1) }, hair = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uPix: pix },
    vertexShader: `attribute vec3 aA,aB; attribute vec2 aW; uniform vec2 uPix; varying float vQ,vK,vU; void main(){ vec4 a=projectionMatrix*viewMatrix*vec4(aA,1.), b=projectionMatrix*viewMatrix*vec4(aB,1.), c=mix(a,b,position.x); vec2 d=normalize((b.xy/b.w-a.xy/a.w)*uPix+1e-5); float w=max(aW.x*projectionMatrix[1][1]/c.w*uPix.y*.5,1.0)+1.; c.xy+=vec2(-d.y,d.x)*position.y*w/uPix*2.*c.w; gl_Position=c; vQ=position.y*w; vK=aW.y; vU=position.x; }`,
    fragmentShader: 'varying float vQ,vK,vU; void main(){ float k=exp(-vQ*vQ*.55)*vK; gl_FragColor=vec4(vec3(2.6,1.15,.34)*k*(1.+2.2*exp(-(1.-vU)*30.)),1.); }' })); hair.frustumCulled = false; hair.renderOrder = 12; S.scene.add(hair);

  const q = new THREE.Vector3(), out = { list, hair, shadow: 0, gap: 0, tops: list.map((t) => new THREE.Vector3(t.up.x, LEVEL + t.R * 2, SHEET.z)), feet: list.map((t) => new THREE.Vector3(t.up.x, LEVEL, SHEET.z)),
    tick(s, K, at) {
      const on = s > K.tubes[0] - 0.3 && s < K.leave[1] + 0.1, gone = ease(s, K.leave[0] + 0.05, K.leave[1] - 0.05); list.forEach((t, i) => { t.m.visible = on; if (!on) return; const from = K.tubes[0] - 0.25 + (2 - i) * 0.07, k = glide(s, from, from + 0.95), show = ease(s, from, from + 0.12) * (gone < 0.98 ? 1 : 0); q.lerpVectors(t.rest, t.up, k); const wide = 1 + 0.55 * Math.sin(k * PI); q.x = 0.35 + (q.x - 0.35) * mix(1, wide, k); q.z = SHEET.z - 0.6 + (q.z - SHEET.z + 0.6) * wide; q.y += 0.5 * Math.sin(k * PI) - gone * 0.3; q.z -= gone * 0.5; q.x -= gone * gone * 6.5;
        t.m.position.copy(q); t.m.rotation.set(-PI / 2 * (1 - ease(k, 0.10, 1.0)), 0, 0); t.m.scale.setScalar(mix(0.62, 1, ease(k, 0.0, 0.5))); t.m.material.uniforms.uShow.value = show; t.m.material.uniforms.uLead.value = 1 - ease(s, from + 0.55, from + 1.0); at[i].set(q.x, q.y, q.z, t.R); });
      out.shadow = on ? ease(s, K.tubes[1] - 0.45, K.tubes[1] - 0.05) * (1 - gone) : 0;
      const run = ease(s, K.hair[0] - 0.12, K.hair[0] + 0.62), dim = (1 - ease(s, K.leave[0] - 0.05, K.leave[0] + 0.3)), z = SHEET.z + 0.03, y = LEVEL + 0.70, x0 = list[0].up.x - 0.55, x1 = mix(x0, list[2].up.x + 0.62, run), mark = ease(s, K.hair[0] + 0.55, K.hair[0] + 0.85), top = LEVEL + list[2].R * 2, xm = list[2].up.x;
      hair.visible = on && run > 0 && dim > 0; line.uLineOn.value = hair.visible ? dim : 0; line.uLineX.value.set(x0, x1); A.setXYZ(0, x0, y + 0.002, z); B.setXYZ(0, x1, y + 0.002, z); W.setXY(0, 0.0016, dim * run ** 0.3);
      A.setXYZ(1, xm - 0.10, top + 0.001, z); B.setXYZ(1, xm + mix(-0.10, 0.36, mark), top + 0.001, z); W.setXY(1, 0.0010, dim * mark * 0.42); A.setXYZ(2, xm + 0.13, mix(y, top, mark), z); B.setXYZ(2, xm + 0.13, y, z); W.setXY(2, 0.0018, dim * mark * 1.2); A.needsUpdate = B.needsUpdate = W.needsUpdate = true; out.gap = mark * dim;
      S.renderer.getDrawingBufferSize(pix.value);
    } };
  return out;
}
