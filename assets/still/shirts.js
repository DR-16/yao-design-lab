/* STILL · the four T-shirts on their rail, millimetres, seen from the front: x right, y up, z towards you, rail at y = 70.

   The drape was worked out beforehand by a cloth simulation of my own (a cut pattern falling over a hanger), and the
   daylight on it by tracing light through the room; shirts.bin holds both. What is left for the page to do is the
   weave, the ribs, the seams, the colour of the hour, and the swinging.
   On the back of every hanger is a sheet of paper with a flat drawing: when a hanger turns round, the shirt was only a plan. */

import { THREE, PI, NOISE } from '../lab/kit.js';
import { WEAVE, paint } from './cloth.js';

export const LIES_H = 0.98;                                                           // the map of what lies on the last hem: high / wide
export const WALL = -190, RAIL = 70, SHEET = [540, 700, -44];                       // a sheet: wide, high, its upper edge

export async function loadShirts(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await r.arrayBuffer(), h = new Int32Array(b, 0, 4), [, k, n, nt] = h; let o = 16;
  const uv = new Int16Array(b, o, n * 2); o += n * 4; const tag = new Uint8Array(b, o, n * 4); o += n * 4; const tri = new Uint16Array(b, o, nt * 3); o += nt * 6; const list = [];
  for (let i = 0; i < k; i++) { const head = new Float32Array(b.slice(o, o + 16)); o += 16; const pos = new Int16Array(b.slice(o, o + n * 6)); o += n * 6; const lit = new Uint8Array(b, o, n * 6); o += n * 6; list.push({ x: head[0], turn: head[1], wide: head[2], pos, lit }); }
  return { n, nt, uv, tag, tri, list };
}

/* what the cloth knows about itself: distance to the neck (for the ribs), place along it, distance to the hems */
function pattern(d) {
  const a = new Float32Array(d.n * 4), bez = (p, q, r, s, t) => { const u = 1 - t; return [u * u * u * p[0] + 3 * u * u * t * q[0] + 3 * u * t * t * r[0] + t * t * t * s[0], u * u * u * p[1] + 3 * u * u * t * q[1] + 3 * u * t * t * r[1] + t * t * t * s[1]]; };
  const neck = (front) => { const out = []; let l = 0; for (let i = 0; i <= 80; i++) { const p = bez([88, 0], front ? [82, -52] : [66, -14], front ? [44, -90] : [34, -20], [0, front ? -90 : -20], i / 80); if (i) l += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); out.push([p[0], p[1], l]); } return out; }, N = [neck(true), neck(false)];
  for (let i = 0; i < d.n; i++) {
    const x = Math.abs(d.uv[i * 2] / 20), y = d.uv[i * 2 + 1] / 20, c = N[d.tag[i * 4]]; let m = 1e9, s = 0; for (const p of c) { const q = Math.hypot(p[0] - x, p[1] - y); if (q < m) { m = q; s = p[2]; } }
    const ax = 414, ay = -172, bx = 322, by = -311, l = Math.hypot(bx - ax, by - ay), cuff = Math.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / l;
    a[i * 4] = m; a[i * 4 + 1] = s * Math.sign(d.uv[i * 2] || 1); a[i * 4 + 2] = Math.min(y + 733 + 7 * (1 - (x / 262) ** 2), x > 300 ? cuff : 1e3); a[i * 4 + 3] = d.tag[i * 4];
  }
  return a;
}

/* light in the room: a window on the left, what the walls give back, and the sun through the panes */
export const ROOM = /* glsl */`
uniform vec3 uWin,uBounce,uRay,uRayC; uniform vec4 uPane;            // uRay: towards the sun; uPane: middle of the patch of sun on the wall, its size
uniform vec3 uGap;                                                   // the curtain: where it lets the sun through (mm on the wall), half as wide as that, how far it is drawn
float pane(float a, float s){ return smoothstep(-s,s,a); }
/* the sun through a window of three by four panes, as it lands on the wall; every point of the room is followed along the ray */
float panes(vec3 p){ vec2 q=p.xy-uRay.xy/uRay.z*(p.z+${(-WALL).toFixed(1)}); float open_=mix(1.,smoothstep(-60.,60.,uGap.y-abs(q.x+.24*q.y-uGap.x)),uGap.z); if(open_<.002) return 0.;
  q-=uPane.xy; q=vec2(q.x+.24*q.y,q.y+.15*q.x)/uPane.zw; float s=.030; vec2 e=.5-abs(q); if(min(e.x,e.y)<-.1) return 0.;
  vec2 g=abs(fract(q*vec2(3.,4.)+vec2(.5,0.))-.5), bar=smoothstep(vec2(.5-.050,.5-.046)-s*1.6,vec2(.5-.050,.5-.046)+s*1.6,g); return open_*pane(e.x,s*.5)*pane(e.y,s*.5)*(1.-max(bar.x*step(abs(q.x),.45),bar.y*step(abs(q.y),.45))); }
vec3 unpack(vec3 c){ return vec3(c.xy*c.xy*.25,c.z); }`;

/* Near the number the front of the shirt is curved. Seen from a camera at (cx, cy) in front of it, `dist` away, which place of
   the cut pattern shows at which place of the picture? Least squares over a short polynomial; both relative to the number, in mm. */
function fitPattern(s, d, mark, cx, cy, dist) {
  const p = s.mesh.geometry.attributes.position, c = Math.cos(s.turn), q = Math.sin(s.turn), N = 8, A = Array.from({ length: N }, () => new Float64Array(N + 2));
  for (let i = 0; i < d.n; i++) {
    const u = d.uv[i * 2] / 20, v = d.uv[i * 2 + 1] / 20 + 300; if (d.tag[i * 4] || Math.abs(u) > 105 || Math.abs(v) > 62) continue;
    const X = p.getX(i) * c + p.getZ(i) * q + s.x - mark.x, Y = p.getY(i) - mark.y, Z = p.getZ(i) * c - p.getX(i) * q - mark.z, k = dist / (dist - Z), x = cx + (X - cx) * k, y = cy + (Y - cy) * k, f = [1, x, y, x * x / 100, x * y / 100, y * y / 100, x * x * x / 1e4, x * x * x * x / 1e6], w = Math.abs(u) < 80 && Math.abs(v) < 25 ? 6 : 1;
    for (let a = 0; a < N; a++) { for (let b = 0; b < N; b++) A[a][b] += w * f[a] * f[b]; A[a][N] += w * f[a] * u; A[a][N + 1] += w * f[a] * v; }
  }
  for (let i = 0; i < N; i++) { let m = i; for (let j = i + 1; j < N; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j; [A[i], A[m]] = [A[m], A[i]]; for (let j = 0; j < N; j++) if (j !== i) { const g = A[j][i] / A[i][i]; for (let b = i; b < N + 2; b++) A[j][b] -= g * A[i][b]; } }
  return [N, N + 1].map((b) => A.map((row, i) => row[b] / row[i]));
}

export function buildShirts(S, d, { L, LIGHT, TYPES, fabrics, number, scale, phone }) {
  const group = new THREE.Group(), info = pattern(d), n = d.n, idx = new THREE.BufferAttribute(d.tri, 1), quv = new THREE.BufferAttribute(d.uv, 2), qi = new THREE.BufferAttribute(info, 4);
  const R = { uWin: { value: new THREE.Vector3(1, 1, 1) }, uBounce: { value: new THREE.Vector3(1, 1, 1) }, uRay: { value: new THREE.Vector3(-0.70, 0.44, 0.56).normalize() }, uRayC: { value: new THREE.Vector3() }, uPane: { value: new THREE.Vector4(-250, -330, 2300, 1500) }, uGap: { value: new THREE.Vector3(0, 400, 0) }, uRoom: { value: new THREE.Vector4(0, 0, 0, 1) }, uGo: { value: new THREE.Vector3() }, uPool: { value: new THREE.Vector4(0, 0, 200, 0) }, uPoolC: { value: new THREE.Vector3(1.6, 1.42, 1.2) },
    uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3(0, 0, 1) }, uLies: { value: new THREE.Vector4(0, 0, 1, 0) }, tLies: { value: null }, uRun: { value: -400 }, uDone: { value: 0 } };
  const glsl = (vertexShader, fragmentShader, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...L, ...R, ...uniforms }, toneMapped: false, ...extra });
  const add = (geo, mat, parent = group) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; parent.add(m); return m; };

  /* the little rose label, and nothing else to say who made it */
  const [lc, lg] = S.cv(256, 96), label = S.tex(lc, false);
  function drawLabel() { lg.fillStyle = '#000'; lg.fillRect(0, 0, 256, 96); lg.fillStyle = '#fff'; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.font = '500 50px "Cormorant Garamond",Georgia,serif'; if ('letterSpacing' in lg) lg.letterSpacing = '12px'; lg.fillText('STILL', 134, 52); label.needsUpdate = true; }
  drawLabel();

  const shirts = d.list.map((s, i) => {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); for (let k = 0; k < n * 3; k++) pos[k] = s.pos[k] / 40;
    for (let t = 0; t < d.nt * 3; t += 3) { const a = d.tri[t] * 3, b = d.tri[t + 1] * 3, c = d.tri[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { nor[q] += x; nor[q + 1] += y; nor[q + 2] += z; } }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aQ', quv); g.setAttribute('aInfo', qi); g.setIndex(idx);
    const lit = new THREE.InterleavedBuffer(s.lit, 6); g.setAttribute('aOut', new THREE.InterleavedBufferAttribute(lit, 3, 0, true)); g.setAttribute('aIn', new THREE.InterleavedBufferAttribute(lit, 3, 3, true));
    const own = { uAt: { value: new THREE.Vector3(s.x, s.turn, s.wide) }, uSwing: { value: new THREE.Vector4() }, uTurn: { value: new THREE.Vector2(0, 1) }, uKind: { value: i }, uShift: { value: new THREE.Vector2() }, tNum: { value: number }, tLabel: { value: label } };
    const m = add(g, glsl(/* glsl */`
      attribute vec2 aQ; attribute vec4 aInfo; attribute vec3 aOut,aIn; varying vec3 vP,vR,vN,vO,vI; varying vec2 vQ; varying vec4 vInfo;
      uniform vec3 uAt;       // where on the rail, how it hangs by itself, how wide
      uniform vec4 uSwing;    // forwards and how the hem lags, sideways and how the hem lags (radians)
      uniform vec2 uTurn;     // turned round its hook, how deep it still is (edge-on it is as thin as paper)
      void main(){ vec2 q=aQ/20.; vec3 p=vec3(position.xy,position.z*uTurn.y), n=normalize(normal*vec3(uTurn.y,uTurn.y,1.));
        float A=uAt.y+uTurn.x, c=cos(A), s=sin(A); p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s); n=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s);
        /* swinging: the hanger takes the shoulders along, the hem comes after them, and the cloth twists a little */
        float d=${RAIL.toFixed(1)}-p.y, h=clamp(d/800.,0.,1.2), a=uSwing.x+uSwing.y*h, b=uSwing.z+uSwing.w*h*h, x0=p.x, tw=uSwing.w*h*1.4;
        p.x+=d*b; p.y+=x0*uSwing.z+d*.5*(a*a+b*b); p.z+=d*a+x0*tw+uSwing.w*h*h*sin(x0*.021+uAt.y*60.)*70.; n=normalize(n+vec3(-n.y*b-tw,n.x*b+n.z*a,-n.y*a));
        p.x+=uAt.x; vR=p; vN=mat3(modelMatrix)*n; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vQ=q; vInfo=aInfo; vO=aOut; vI=aIn; gl_Position=projectionMatrix*viewMatrix*w; }`,
    LIGHT + NOISE + WEAVE + ROOM + /* glsl */`
      uniform vec3 uDye[4],uFeel[4],uInk,uGo; uniform float uPitch[4],uFar[4]; uniform int uKind; uniform vec2 uShift; uniform sampler2D tNum,tLabel,tLies; uniform vec4 uPool,uLies; uniform vec3 uPoolC,uA,uB; uniform float uRun,uDone; varying vec3 vP,vR,vN,vO,vI; varying vec2 vQ; varying vec4 vInfo;
      void main(){ int k=uKind; bool lin=k==1, out_=gl_FrontFacing; vec3 N=normalize(vN)*(out_?1.:-1.), V=normalize(cameraPosition-vP); vec2 q=vQ*${scale.toFixed(5)}, qx=dFdx(q), qy=dFdy(q);
        vec3 px=dFdx(vP), py=dFdy(vP), cx=cross(py,N), cy=cross(N,px), T=cx*qx.x+cy*qy.x, B=cx*qx.y+cy*qy.y; float im=inversesqrt(max(1e-12,max(dot(T,T),dot(B,B)))); T*=im; B*=im;
        vec2 mx=dFdx(vQ), my=dFdy(vQ), nu=(vQ-vec2(0.,-300.))/vec2(150.,37.5), lu=(vQ-vec2(0.,-37.))/vec2(46.,17.); float mm=length(fwidth(vQ)), neck=vInfo.x, ax_=abs(vQ.x), hem=ax_>300.?abs(dot(vec2(ax_-414.,vQ.y+172.),vec2(-.834,.552))):vQ.y+733.+7.*(1.-(vQ.x/262.)*(vQ.x/262.));
        float ink=textureGrad(tNum,nu+.5,mx/vec2(150.,37.5),my/vec2(150.,37.5)).a, word=textureGrad(tLabel,lu+.5,mx/vec2(46.,17.),my/vec2(46.,17.)).r;
        /* the rib round the neck, the seam under it, the stitched hems, the seam of the sleeve */
        float band=1.-smoothstep(17.,18.2,neck), rib=sin(vInfo.y*2.1)*band*(1.-smoothstep(.6,2.2,mm)); vec3 bump=T*rib*.35; float line=0., dip=0.;
        { float s=neck-18.; dip+=exp(-s*s/1.6); s=neck-22.; line+=exp(-s*s/.5)*step(.35,fract(vInfo.y/4.)); s=neck-26.; line+=exp(-s*s/.5)*step(.35,fract(vInfo.y/4.+.4)); bump-=N*0.; }
        { float s=hem-20.; dip+=.8*exp(-s*s/2.5); float r=vQ.x+vQ.y*.0; line+=exp(-(s+.0)*(s+.0)/.5)*step(.35,fract(r/4.)); s=hem-24.; line+=exp(-s*s/.5)*step(.35,fract(r/4.+.4)); }
        if(lin){ vec2 c=vQ*vec2(.020,.012)+vec2(3.,1.); c+=.6*vec2(vn(c*1.3+5.),vn(c*1.3+9.)); float e=.12, r0=vn(c*1.6), r1=vn(c*3.7+17.); vec2 g=vec2(vn((c+vec2(e,0.))*1.6)-r0,vn((c+vec2(0.,e))*1.6)-r0)/e+.45*vec2(vn((c+vec2(e,0.))*3.7+17.)-r1,vn((c+vec2(0.,e))*3.7+17.)-r1)/e; bump-=(T*g.x+B*g.y)*.020; }
        { float ax=abs(vQ.x), y=-vQ.y, t=clamp((y-46.)/214.,0.,1.), sx=231.+34.*t*t-26.*sin(3.1416*t), s=ax-sx; if(y>44.&&y<264.) dip+=.75*exp(-s*s/3.); }
        N=normalize(N+bump); Weave w=weave(lin,q+uShift,qx,qy,uPitch[k],V,uRay,T,B,N,1.,uFar[k]); w.hole*=.30; vec3 li=unpack(out_?vO:vI);
        vec3 dye=uDye[k]*(.80+.40*w.tint); dye*=1.-.30*min(1.,line)*(1.-smoothstep(.5,2.5,mm)*.6); float ao=1.-.42*min(1.,dip)*(1.-smoothstep(1.,5.,mm)*.5);
        if(k==3&&out_&&vInfo.w<.5&&max(abs(nu.x),abs(nu.y))<.5) dye=mix(dye,uInk*(.8+.4*w.tint),ink);
        vec3 feel=uFeel[k]*vec3(1.,.62,1.); if(!out_&&vInfo.w>.5){ vec2 e=.5-abs(lu); float tab=smoothstep(-.5,.5,min(e.x*46.,e.y*17.)/max(mm,.05)); if(tab>0.){ dye=mix(dye,mix(vec3(.40,.195,.18),vec3(.80,.72,.64),word*(1.-smoothstep(1.2,2.6,mm))),tab); feel*=1.-tab; ao=mix(ao,1.,tab); } else if(min(e.x+.06,e.y+.12)>0.) ao*=.6; }
        vec3 amb=uWin*li.x+uBounce*li.y, sunC=uRayC*panes(vR)*li.z; vec2 pd=(vR.xy-uPool.xy)/uPool.z; float pool=uPool.w*exp(-dot(pd,pd)); sunC+=uPoolC*pool*mix(1.,li.z,.12); amb+=uPoolC*pool*.10;
        if(k==3&&uLies.w>.001){ vec3 S=uRay, r=vR-uGo; sunC*=mix(1.,stick(r+N*.3,S,uA,uB,1.2,7.),uLies.w);                                                       // what lies on the last hem: the needle, and its thread as it was and as it will be
          vec2 z=vec2(uLies.z,uLies.z*${LIES_H.toFixed(4)}), u=(r.xy+S.xy/S.z*1.0-uLies.xy)/z+.5, u0=(r.xy-uLies.xy)/z+.5; if(min(min(u.x,u.y),min(1.-u.x,1.-u.y))>0.){ vec2 d=texture2D(tLies,u).rg*12., d0=texture2D(tLies,u0).rg*12.; vec2 sh=smoothstep(.35,1.45,d), oc=1.-.45*exp(-max(vec2(0.),d0-.6)/.9);
            sunC*=mix(1.,mix(sh.g,sh.r,uDone),uLies.w*.9); ao*=mix(1.,mix(oc.g,oc.r,uDone),uLies.w); } }
        if(k==3&&vInfo.w<.5&&vQ.x<uRun&&abs(vQ.x)<270.&&out_){ float x=mod(vQ.x+390.,21.)-6.2, y=hem-22.; vec2 e=vec2(max(abs(x)-5.2,0.),y); float r=.95, d=length(e)/r, ds=length(vec2(max(abs(x-.7)-5.2,0.),y+1.0))/r; sunC*=mix(1.,smoothstep(.5,1.5,ds),step(1.,d)); ao*=1.-.4*exp(-max(0.,d-1.)*1.6);
          if(d<1.){ float h=sqrt(1.-d*d); w.n=normalize(B*e.y/r+N*h+T*sign(x)*max(abs(x)-5.2,0.)/r); w.sh=1.; w.ao=.6+.4*h; dye=vec3(.55,.33,.31)*(.80+.28*smoothstep(.0,.7,abs(fract(x*.40+y*.42)-.5)*2.)); feel=vec3(.5,.1,0.); w.hole=0.; } }
        vec3 c=cloth(w,dye,feel,V,N,uRay,sunC,amb*(1.+.25*w.n.z),vec3(0.),ao,lin);
        /* thin cloth lets some of the window through from behind */
        c+=dye*feel.z*uWin*unpack(out_?vI:vO).x*.35;
        gl_FragColor=film(c,lens(length(cameraPosition-vP))); }`, { ...TYPES, ...fabrics, ...own }, { side: THREE.DoubleSide }));
    return { mesh: m, u: own, x: s.x, turn: s.turn };
  });

  /* what holds them: pale wood, thin steel. vL = the place on the thing itself, vR = the place in the room */
  const plain = (f, u, bend = '') => glsl(`uniform vec4 uRoom; varying vec3 vP,vR,vN,vL; varying vec2 vU; ${bend || 'vec3 shape(vec3 p){ return p; } vec3 facing(vec3 p){ return normal; }'}
    void main(){ vL=position; vU=uv; vec4 w=modelMatrix*vec4(shape(position),1.); vP=w.xyz; vR=(w.xyz-uRoom.xyz)/uRoom.w; vN=mat3(modelMatrix)*facing(position); gl_Position=projectionMatrix*viewMatrix*w; }`, LIGHT + NOISE + ROOM + 'varying vec3 vP,vR,vN,vL; varying vec2 vU; ' + f, u, bend ? { side: THREE.DoubleSide } : {});
  const wood = plain(/* glsl */`void main(){ vec3 n=normalize(vN); float g=vn(vec2(vL.x*.05,vL.y*.7+vL.z*.7))*.5+vn(vec2(vL.x*.02,vL.y*2.3))*.5; vec3 dye=mix(vec3(.46,.30,.17),vec3(.60,.42,.25),g); float w=clamp(dot(n,normalize(vec3(-.86,.10,.5)))*.6+.4,0.,1.); vec3 c=dye*(uWin*.16*w+uBounce*.045+uRayC*panes(vR)*.7*clamp(dot(n,uRay),0.,1.)); gl_FragColor=film(c,lens(length(cameraPosition-vP))); }`);
  const metal = plain(/* glsl */`void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vP), r=reflect(-V,n); float win=smoothstep(.35,.8,dot(r,normalize(vec3(-.80,.10,.58)))), up=r.y; vec3 c=mix(uBounce*.05,uWin*.13+uBounce*.10,smoothstep(-.25,.10,up)); c=mix(c,uWin*.05,smoothstep(.35,.75,up)); c+=uWin*win*.5+uRayC*panes(vR)*pow(max(0.,dot(r,uRay)),40.)*1.2; c*=.62; gl_FragColor=film(c,lens(length(cameraPosition-vP))); }`);
  const rail = add(new THREE.CylinderGeometry(6.5, 6.5, 9000, 28, 1), metal); rail.rotation.z = PI / 2; rail.position.y = RAIL;
  const arm = new THREE.CatmullRomCurve3(Array.from({ length: 23 }, (_, i) => { const x = (i - 11) * 13.6, u = Math.abs(x) / 197; return new THREE.Vector3(x, -23 - 54 * u ** 1.25, 10 * u * u); })), body = new THREE.TubeGeometry(arm, 60, 6.2, 14);
  const hook = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -16, 0], [0, 10, 0], [0, 40, 0], [2, 52, 0], [9.5, 60, 0], [10.6, 71, 0], [4, 80.5, 0], [-5, 80, 0], [-10.4, 72, 0], [-9.8, 64, 0]].map((p) => new THREE.Vector3(p[2], p[1], p[0]))), 60, 1.7, 10);

  /* four sheets of paper: flat drawings of the same four shirts */
  const [pc, pg] = S.cv(2048, 664), paper = S.tex(pc), TEE = ['M48 70Q58 55 80 50L100 42Q120 60 140 42L160 50Q182 55 192 70L200 108L172 114L170 252Q120 258 70 252L68 114L40 108Z', 'M100 42Q120 60 140 42M96 43.500Q120 66 144 43.500M80 50Q76 78 68 114M160 50Q164 78 172 114M42.500 101.500L68.500 107.500M197.500 101.500L171.500 107.500', 'M71 245Q120 251 169 245M71 248.500Q120 254.500 169 248.500'];
  function drawPaper() {
    pg.setTransform(1, 0, 0, 1, 0, 0); pg.fillStyle = '#efe8da'; pg.fillRect(0, 0, 2048, 664);
    [['Hush', '#fbf8ef'], ['Breath', '#dccfae'], ['Whisper', '#c6c2b6'], ['Echo', '#223654']].forEach(([name, fill], i) => {
      const kx = 2.38, k = 1.98, out = new Path2D(TEE[0]); pg.setTransform(kx, 0, 0, k, 512 * i + 256 - 120 * kx, 300 - 150 * k); pg.fillStyle = fill; pg.fill(out);
      pg.save(); pg.clip(out); pg.lineWidth = 0.5; pg.strokeStyle = 'rgba(112,92,54,.55)'; if (i === 1) for (let y = 44; y < 258; y += 3.4) { pg.beginPath(); pg.moveTo(36, y); pg.lineTo(204, y + 0.8); pg.stroke(); }
      if (i === 2) { const g = pg.createLinearGradient(96, 60, 150, 76); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); pg.fillStyle = g; pg.fillRect(36, 40, 170, 220); } pg.restore();
      pg.strokeStyle = i === 3 ? '#121c2b' : '#2c3541'; pg.lineWidth = 1.5; pg.lineJoin = 'round'; pg.stroke(out); pg.lineWidth = 1.0; pg.strokeStyle = i === 3 ? '#93a4ba' : '#2c3541'; pg.stroke(new Path2D(TEE[1])); pg.setLineDash([3, 2.2]); pg.stroke(new Path2D(TEE[2])); pg.setLineDash([]);
      pg.fillStyle = '#c89b96'; pg.fillRect(113, 45.5, 14, 4.6); pg.textAlign = 'center'; pg.textBaseline = 'middle'; if (i === 3) { pg.scale(k / kx, 1); pg.fillStyle = '#e2b6b0'; pg.font = 'italic 500 13px "Cormorant Garamond",Georgia,serif'; pg.fillText('N° 001 / 100', 120 * kx / k, 112); }
      pg.setTransform(1, 0, 0, 1, 512 * i, 0); pg.fillStyle = '#2b323b'; pg.font = 'italic 500 42px "Cormorant Garamond",Georgia,serif'; pg.fillText(name, 256, 588);
    }); paper.needsUpdate = true;
  }
  drawPaper();
  const leaf = new THREE.PlaneGeometry(SHEET[0], SHEET[1], 14, 18).translate(0, SHEET[2] - SHEET[1] / 2, 0), peg = new THREE.BoxGeometry(13, 46, 15).translate(0, SHEET[2] + 3, 0);
  const sheetOf = (i) => plain(/* glsl */`uniform sampler2D tPaper; uniform float uPage;
    void main(){ bool front=gl_FrontFacing; vec3 n=normalize(vN)*(front?1.:-1.), dye=front?texture2D(tPaper,vec2((clamp(vU.x,.004,.996)+uPage)*.25,vU.y)).rgb:vec3(.79,.74,.65); dye*=.965+.07*vn(vL.xy*.55)*vn(vL.yx*.09+4.);
      float w=clamp(dot(n,normalize(vec3(-.86,.10,.5)))*.72+.52,0.,1.), under=1.-.5*exp(-max(0.,${(SHEET[2]).toFixed(1)}-vL.y)/26.)*step(abs(abs(vL.x)-92.),14.); vec2 pd=(vR.xy-uPool.xy)/uPool.z;
      vec3 c=dye*under*(uRayC*panes(vR)*clamp((dot(n,uRay)+.06)/1.06,0.,1.)+uWin*.128*w+uBounce*.050+uPoolC*uPool.w*exp(-dot(pd,pd))*.8); gl_FragColor=film(c,lens(length(cameraPosition-vP))); }`.replace('uniform float uPage;', 'uniform float uPage; uniform vec4 uPool; uniform vec3 uPoolC;'), { tPaper: { value: paper }, uPage: { value: i } },
    /* paper that has been rolled up: it bends towards you at the sides and at the foot */
    /* glsl */`float roll(vec2 p){ float x=p.x/${(SHEET[0] / 2).toFixed(1)}, v=(${SHEET[2].toFixed(1)}-p.y)/${SHEET[1].toFixed(1)}; return 9.*x*x+34.*v*v*v*(.45+.55*abs(x))-9.*v*(1.-v)*2.; }
    vec3 shape(vec3 p){ return vec3(p.xy,p.z+roll(p.xy)); } vec3 facing(vec3 p){ return normalize(vec3(roll(p.xy-vec2(2.,0.))-roll(p.xy+vec2(2.,0.)),roll(p.xy-vec2(0.,2.))-roll(p.xy+vec2(0.,2.)),4.)); }`);
  shirts.forEach((s, i) => {                               // the hook stays on the rail, what hangs from it can turn
    const g = new THREE.Group(), inner = new THREE.Group(), t = new THREE.Group(); g.position.set(s.x, RAIL, 0); inner.position.y = -RAIL; inner.add(t); g.add(inner); group.add(g); add(body, wood, t); add(hook, metal, inner); s.hanger = g; s.turner = t;
    const back = new THREE.Group(); back.rotation.y = PI; back.position.z = -9; t.add(back); s.sheet = back; add(leaf, sheetOf(i), back); for (const x of [-92, 92]) { const p = add(peg, wood, back); p.position.x = x; p.rotation.z = x * 0.0009; }
  });

  /* the wall behind: plaster, the baked daylight, the sun through the panes and the shadows of the shirts in it */
  const mask = new THREE.WebGLRenderTarget(phone ? 1024 : 2048, phone ? 512 : 1024, { format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  function stencil() {                                   // the outline of everything that hangs, looked at straight from the front, 3200 × 1600 mm
    const cam = new THREE.OrthographicCamera(-1600, 1600, 800, -800, -600, 600), sc = new THREE.Scene(), white = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){ vec4 p=modelMatrix*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' });
    for (const s of shirts) { const a = new THREE.Mesh(s.mesh.geometry, white); a.position.x = s.x; a.rotation.y = s.turn; a.frustumCulled = false; sc.add(a); const b = new THREE.Mesh(hook, white); b.position.x = s.x; sc.add(b); const e = new THREE.Mesh(body, white); e.position.x = s.x; sc.add(e); }
    cam.position.y = -300; cam.updateMatrixWorld(); S.renderer.setRenderTarget(mask); S.renderer.setClearColor(0, 1); S.renderer.clear(); S.renderer.render(sc, cam); S.renderer.setRenderTarget(null); setTimeout(() => white.dispose(), 4000);
  }
  /* lime plaster, painted once: slope x y, clouds */
  const lime = paint(S, 1024, 1024, `float tl(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(mod(i,n)),h21(mod(i+vec2(1,0),n)),f.x),mix(h21(mod(i+vec2(0,1),n)),h21(mod(i+vec2(1,1),n)),f.x),f.y); }
    float fb(vec2 u,float n){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*tl(u*n+float(i)*3.,n); n*=2.; a*=.52; } return s; }
    float hh(vec2 u){ return fb(u+vec2(fb(u,5.),fb(u+.4,5.))*.10,9.)+.35*fb(u,41.); }
    void main(){ float e=1./512.; vec2 g=vec2(hh(vUv+vec2(e,0.))-hh(vUv-vec2(e,0.)),hh(vUv+vec2(0.,e))-hh(vUv-vec2(0.,e))); gl_FragColor=vec4(.5+g*3.2,fb(vUv+vec2(fb(vUv,3.))*.2,4.),1.); }`);
  const wallU = { tLime: { value: lime }, tWall: { value: null }, tMask: { value: mask.texture }, uWay: { value: shirts.map((s) => new THREE.Vector4(s.x, 0, 1, 0)) }, uBare: { value: 0 }, uLamp: { value: 0 } };
  const wall = add(new THREE.PlaneGeometry(16000, 9000), plain(/* glsl */`uniform sampler2D tWall,tMask,tLime; uniform vec4 uWay[4],uPool; uniform vec3 uPoolC; uniform float uBare,uLamp;
    float box(vec2 p, vec2 h, float s){ vec2 q=smoothstep(vec2(-s),vec2(s),h-abs(p)); return q.x*q.y; }
    /* the sharp shadow of whatever hangs on the rail. uWay: where it hangs now, how far it leans, how wide it looks from the sun, 1 = paper */
    float shade(vec2 P){ float k=0., d=clamp(70.-P.y,0.,830.); for(int i=0;i<4;i++){ vec4 w=uWay[i]; float l=(P.x-w.x-w.y*d)/(abs(w.z)<.05?.05:w.z); if(abs(l)>329.) continue;
        if(w.w>.5) k=max(k,box(vec2(l,P.y+${(SHEET[1] / 2 - SHEET[2]).toFixed(1)}),vec2(${(SHEET[0] / 2).toFixed(1)},${(SHEET[1] / 2).toFixed(1)}),20.)*.97); else { vec2 m=vec2(float(i)*660.-990.+l,P.y+300.)/vec2(3200.,1600.)+.5; k=max(k,textureLod(tMask,m,3.2).r*.6+textureLod(tMask,m,4.4).r*.4); } }
      return max(k,.42*(1.-smoothstep(3.,24.,abs(P.y-70.)))); }
    void main(){ vec2 p=vR.xy, u=vec2(p.x/4800.+.5,(p.y+300.)/2000.+.5); vec3 l=texture2D(tWall,clamp(u,.004,.996)).rgb; l*=l*.25;
      if(uBare>0.){ /* things are moving: the soft shadows of the window light go with them */ vec2 g=vec2(texture2D(tWall,vec2(clamp(u.x,.004,.996),.03)).g,texture2D(tWall,vec2(clamp(u.x,.004,.996),.97)).g); g*=g*.25; vec2 o=vec2(1.); for(int i=0;i<4;i++){ vec4 w=uWay[i]; float k=max(.22,min(1.,abs(w.z))); o*=1.-vec2(.80*box(p-vec2(w.x+92.,-392.),vec2(235.*k,322.),130.),.40*box(p-vec2(w.x-6.,-385.),vec2(200.*k,300.),165.)); } l.xy=mix(l.xy,vec2(l.z,mix(g.x,g.y,clamp(u.y,0.,1.)))*o,uBare); }
      l.x*=exp(-max(0.,p.x-2400.)*.0004)*(1.+max(0.,-2400.-p.x)*.0003);
      vec4 k=texture2D(tLime,p/2600.), k2=texture2D(tLime,p.yx/690.+.37); vec3 n=normalize(vec3((k.xy-.5)*.44+(k2.xy-.5)*.16,1.)); vec3 dye=vec3(.665,.622,.553)*(.86+.17*k.z+.12*k2.z);
      float sun=panes(vR), sh=sun>.002||uLamp>0.?1.-shade(p+uRay.xy/uRay.z*${(-WALL).toFixed(1)}):1.;
      float rake=dot(n,normalize(vec3(-.93,.05,.36)))/.36; vec3 c=dye*(uWin*l.x*mix(1.,rake,.45)+uBounce*l.y*(1.+.75*smoothstep(-300.,2300.,p.x))+uRayC*sun*sh*clamp(dot(n,uRay),0.,1.)); { vec2 pd=(p-uPool.xy-vec2(60.,-40.))/uPool.z; c+=dye*uPoolC*uPool.w*exp(-dot(pd,pd)*.8)*uLamp*mix(.35,1.,sh); } gl_FragColor=film(c,lens(length(cameraPosition-vP))); }`, wallU)); wall.position.set(0, -300, WALL);
  /* where the number sits on the last shirt: its middle, how much the cloth is turned and stretched there */
  const on = (x, y) => { const s = shirts[3], p = s.mesh.geometry.attributes.position, v = new THREE.Vector3(); let w = 0; for (let i = 0; i < n; i++) if (!d.tag[i * 4]) { const u = d.uv[i * 2] / 20, e = d.uv[i * 2 + 1] / 20, k = Math.exp(-((u - x) ** 2 + (e - y) ** 2) / 60); if (k > 1e-3) { v.x += k * (p.getX(i) - (u - x)); v.y += k * (p.getY(i) - (e - y)); v.z += k * p.getZ(i); w += k; } } v.multiplyScalar(1 / w).applyAxisAngle(new THREE.Vector3(0, 1, 0), s.turn); v.x += s.x; return v; };
  const mark = on(0, -300);
  mark.see = (cx, cy, dist) => fitPattern(shirts[3], d, mark, cx, cy, dist);
  /* how far the front of the last shirt stands out, on a small grid: things can be laid on it */
  function relief([x0, y0, x1, y1], nx = 48, ny = 36) {
    const s = shirts[3], p = s.mesh.geometry.attributes.position, g = new Float32Array(nx * ny).fill(-1e3), c = Math.cos(s.turn), q = Math.sin(s.turn), X = (i) => ((p.getX(i) * c + p.getZ(i) * q + s.x) - x0) / (x1 - x0) * (nx - 1), Y = (i) => (p.getY(i) - y0) / (y1 - y0) * (ny - 1), Z = (i) => p.getZ(i) * c - p.getX(i) * q;
    for (let t = 0; t < d.nt * 3; t += 3) { const a = d.tri[t], b = d.tri[t + 1], e = d.tri[t + 2], ax = X(a), ay = Y(a), bx = X(b), by = Y(b), ex = X(e), ey = Y(e), det = (by - ey) * (ax - ex) + (ex - bx) * (ay - ey); if (Math.abs(det) < 1e-9) continue;
      for (let j = Math.max(0, Math.ceil(Math.min(ay, by, ey))); j <= Math.min(ny - 1, Math.max(ay, by, ey)); j++) for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, ex))); i <= Math.min(nx - 1, Math.max(ax, bx, ex)); i++) { const u = ((by - ey) * (i - ex) + (ex - bx) * (j - ey)) / det, v = ((ey - ay) * (i - ex) + (ax - ex) * (j - ey)) / det; if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue; const z = u * Z(a) + v * Z(b) + (1 - u - v) * Z(e); if (z > g[j * nx + i]) g[j * nx + i] = z; } }
    for (let j = ny - 2; j >= 0; j--) for (let i = 0; i < nx; i++) if (g[j * nx + i] < -500) g[j * nx + i] = g[(j + 1) * nx + i];      // below the hem: as at the hem
    return (x, y) => { const u = Math.min(nx - 1.001, Math.max(0, (x - x0) / (x1 - x0) * (nx - 1))), v = Math.min(ny - 1.001, Math.max(0, (y - y0) / (y1 - y0) * (ny - 1))), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (g[j * nx + i] * (1 - a) + g[j * nx + i + 1] * a) * (1 - b) + (g[(j + 1) * nx + i] * (1 - a) + g[(j + 1) * nx + i + 1] * a) * b; };
  }
  return { group, shirts, R, wallU, stencil, letters() { drawLabel(); drawPaper(); }, mark, on, relief };
}
