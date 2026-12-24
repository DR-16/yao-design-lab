/* DR Gesture Core · the hand of light.

   What the product draws is 21 points and 21 lines, fingertips twice as big: that is the bright part.
   Around it is a body of dark glass with a fine dust on it. It has no light of its own, it only catches
   the light of the particles in front of it, so a fist reads as a fist from any side. It can be taken
   away (skin = 0): then exactly what the product knows about you is left.

   Everything is bent on the GPU from the 21 points alone. The glass starts as one capsule per bone; every
   corner of it is then pulled onto the common skin of the bones it is joined to, so a finger grows out of
   the palm instead of being stuck to it, while two fingers that only touch stay two fingers. */

import { THREE, PI, clamp } from '../lab/kit.js';
import { LINES, TIPS, POSES, SIZE, solve } from './rig.js';

export const CM = 0.0705;                                  // one centimetre of hand, in units of the scene
/* A ball lying in the hand (pose "hold", which is bent around exactly this ball): BALL is where its middle is, in the hand's own centimetres.
   Tells where the wrist has to be so that the ball is at the origin: [x, y, z, turn, tilt, lean, way of the arm]; k: how big the hand is */
const BALL = [-0.2, 7.6, 8.4];
export function holding(turn, tilt, lean, arm, k = 1) { const v = new THREE.Vector3(...BALL).multiplyScalar(-CM * k).applyEuler(new THREE.Euler(tilt, turn, lean, 'YXZ')); return [v.x, v.y, v.z, turn, tilt, lean, arm]; }

/* flesh: from point, to point, radius at both ends (cm), which axis keeps the dust from sliding (0 across the palm, 1 out of the palm), which finger (0 palm … 5, 6 arm) */
const FLESH = [
  [0, 5, 1.38, 1.06, 0, 0], [0, 9, 1.44, 1.08, 0, 0], [0, 13, 1.40, 1.00, 0, 0], [0, 17, 1.44, 0.92, 0, 0], [0, 1, 1.54, 1.58, 1, 0], [1, 2, 1.58, 1.18, 1, 0],
  [2, 3, 1.12, 0.94, 1, 1], [3, 4, 0.94, 0.72, 1, 1],
  [5, 6, 1.00, 0.80, 0, 2], [6, 7, 0.81, 0.72, 0, 2], [7, 8, 0.74, 0.60, 0, 2],
  [9, 10, 1.02, 0.82, 0, 3], [10, 11, 0.83, 0.73, 0, 3], [11, 12, 0.75, 0.61, 0, 3],
  [13, 14, 0.96, 0.77, 0, 4], [14, 15, 0.78, 0.69, 0, 4], [15, 16, 0.71, 0.58, 0, 4],
  [17, 18, 0.85, 0.67, 0, 5], [18, 19, 0.68, 0.60, 0, 5], [19, 20, 0.62, 0.51, 0, 5],
  [21, 23, 2.35, 1.42, 0, 6], [22, 24, 2.35, 1.42, 0, 6], [25, 26, 2.35, 1.42, 0, 6],      // the arm, fading out downwards
];
const M = FLESH.length, ARM = M - 3, GHOST = 27, N = 30;   // 21 points + 6 that only hold the arm + 3 of a finger that is not there
const DELAY = [0.05, 0.035, 0.015, 0.0, 0.075];            // fingers never start together: little finger first, thumb last

/* which bones share one skin: the palm with itself, with the first bone of every finger and with the arm; along a finger only neighbours */
const first = (i) => [0, 5, 9, 13, 17, 1, 2].includes(FLESH[i][0]) && FLESH[i][5] < 6;
const joined = (i, j) => { const p = FLESH[i][5], q = FLESH[j][5]; if (p === q) return p === 0 || p === 6 || Math.abs(i - j) < 2; if (p && q) return false; return p === 6 || q === 6 || (first(i) && first(j)); };
const LINK = FLESH.map((_, i) => FLESH.reduce((m, _, j) => (joined(i, j) ? m | (1 << j) : m), 0));

const POINTS = /* glsl */`uniform vec3 uP[${N}]; uniform float uCm;`;
const BODY = /* glsl */`
const int M=${M},ARM=${ARM};
const ivec2 CAP[M]=ivec2[M](${FLESH.map((f) => `ivec2(${f[0]},${f[1]})`)});
const vec2 RAD[M]=vec2[M](${FLESH.map((f) => `vec2(${f[2].toFixed(2)},${f[3].toFixed(2)})`)});
`;
const SKIN = /* glsl */`
const int LINK[M]=int[M](${LINK});
const float MELT=5.0;                                       // how sharply two bones meet under the skin, per centimetre
vec3 onto(vec3 p,int me,out vec3 g){                        // the nearest place on the common skin, and which way is out
  for(int n=0;n<3;n++){ float s=0.; g=vec3(0.);
    for(int i=0;i<M;i++){ if(((LINK[me]>>i)&1)==0) continue; vec3 o=uP[CAP[i].x],e=uP[CAP[i].y]-o,q=p-o; float h=clamp(dot(q,e)/dot(e,e),0.,1.); q-=e*h; float l=length(q),k=exp(-MELT*(l/uCm-mix(RAD[i].x,RAD[i].y,h))); s+=k; g+=q/max(l,1e-5)*k; }
    g=normalize(g+1e-6); p+=g*clamp(log(max(s,1e-20))/MELT,-1.2,1.2)*uCm; }
  return p;
}`;
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };

export function createHand(S, { left = false, color = left ? 0xff8a1a : 0x00f0ff, grains = 9000, among = false, ghost = false, round = 18, u = {} } = {}) {      // among: other things may stand in front of it; ghost: it can show a finger that is only believed to be up
  const P = Array.from({ length: N }, () => new THREE.Vector3()), group = new THREE.Group(), own = new THREE.Color(color), raise = [0, 0, 0, 0, 0, 0];
  const U = {
    uP: { value: P }, uX: { value: new THREE.Vector3(1, 0, 0) }, uZ: { value: new THREE.Vector3(0, 0, 1) }, uOwn: { value: own },
    uOrb: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Color(1, 1, 1) }, uBall: { value: 0.5 },     // the light it catches: where from, what colour, how big
    uSkin: { value: 1 }, uLight: { value: 1 }, uPulse: { value: -1 }, uRaise: { value: raise }, uWrong: { value: new THREE.Vector2(-9, 0) }, uRes: { value: new THREE.Vector2(1, 1) }, uCm: { value: CM }, ...u,
  };
  let solid = null;

  /* ------------------------------------------------------------ dark glass */
  {
    const pos = [], cap = [], along = [], idx = [], ROW = round + 1, rows = [];
    for (let k = 0; k <= 4; k++) rows.push([0, k / 4 * PI / 2 - PI / 2]); for (let k = 1; k < 7; k++) rows.push([k / 7, 0]); for (let k = 0; k <= 5; k++) rows.push([1, k / 5 * PI / 2]);      // round end, straight part, round end
    FLESH.forEach((f, i) => {
      const o = cap.length;
      for (const [s, a] of rows) for (let k = 0; k <= round; k++) { const th = k / round * PI * 2; pos.push(Math.cos(th) * Math.cos(a), Math.sin(a), Math.sin(th) * Math.cos(a)); cap.push(i); along.push(s); }
      for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < round; k++) { const a = o + r * ROW + k; idx.push(a, a + ROW, a + 1, a + 1, a + ROW, a + ROW + 1); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aCap', new THREE.Float32BufferAttribute(cap, 1)); g.setAttribute('aS', new THREE.Float32BufferAttribute(along, 1)); g.setIndex(idx);
    const vertexShader = POINTS + BODY + SKIN + /* glsl */`attribute float aCap,aS; varying vec3 vW; varying float vKeep;
      void main(){ int i=int(aCap); vec3 a=uP[CAP[i].x],b=uP[CAP[i].y],d=normalize(b-a+1e-5),u=normalize(abs(d.y)<.9?cross(d,vec3(0.,1.,0.)):cross(d,vec3(1.,0.,0.))),w=cross(u,d),g;
        vW=onto(mix(a,b,aS)+(u*position.x+w*position.z+d*position.y)*mix(RAD[i].x,RAD[i].y,aS)*uCm,i,g); vKeep=i>=ARM?aS:1.; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
    const block = new THREE.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader: 'uniform float uSkin; varying float vKeep; void main(){ if(vKeep*uSkin<.06) discard; gl_FragColor=vec4(0.); }', transparent: true, colorWrite: false, depthWrite: true });
    const front = new THREE.Mesh(g, block); solid = new THREE.Mesh(g, block);
    const glass = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      fragmentShader: POINTS + BODY + /* glsl */`uniform vec3 uOrb,uGlow,uOwn; uniform float uSkin,uLight,uBall; varying vec3 vW; varying float vKeep;
        void main(){ vec3 n=vec3(0.); for(int i=0;i<M;i++){ vec3 o=uP[CAP[i].x],e=uP[CAP[i].y]-o,q=vW-o; float h=clamp(dot(q,e)/dot(e,e),0.,1.); q-=e*h; float l=length(q),d=l/uCm-mix(RAD[i].x,RAD[i].y,h); n+=q/max(l,1e-5)*exp(-max(d,-.25)*4.2); }      // one skin over all the bones
          n=normalize(n); vec3 V=normalize(cameraPosition-vW),L=uOrb-vW; float ld=length(L); L/=ld; float nv=clamp(dot(n,V),0.,1.),rim=pow(1.-nv,3.2),at=3.2/(1.+ld*ld*.62);
          float lam=max(0.,dot(n,L)*.82+.18),wide=asin(min(.98,uBall/ld)),off=acos(clamp(dot(reflect(-V,n),L),-1.,1.)),seen=smoothstep(wide*1.9+.10,wide*.35,off);      // the ball itself, mirrored in the glass
          float through=pow(max(0.,dot(-V,L)*.5+.5),2.)*pow(1.-nv,1.6);                                      // and its light coming through where the glass is thin
          vec3 c=uOwn*(.0030+.15*rim)+uGlow*at*(lam*lam*.040+rim*(.06+lam)*.62+seen*(.075+.85*rim)+through*.30);
          float k=smoothstep(.08,.60,vKeep)*smoothstep(.07,1.,uSkin); gl_FragColor=vec4(c*k*uLight,k*mix(.80,.94,rim)); }` }));
    front.frustumCulled = glass.frustumCulled = solid.frustumCulled = false; front.renderOrder = 10; glass.renderOrder = 11; group.add(front, glass);
  }

  /* ------------------------------------------------------------- fine dust */
  {
    const area = FLESH.map(([a, b, r0, r1]) => { const L = bone(a, b); return (r0 + r1) * PI * L + 2 * PI * r1 * r1; }), sum = area.reduce((x, y) => x + y, 0);
    const id = [], s = [], nl = [], seed = [];
    FLESH.forEach(([, b, , r1], i) => {
      const n = Math.round(grains * area[i] / sum), tip = TIPS.includes(b), capShare = tip ? 2 * PI * r1 * r1 / area[i] : 0;
      for (let k = 0; k < n; k++) {
        const q = (k + 0.5) / n, th = k * 2.39996323 + S.rnd() * 0.5; let z = 0, c = 1, at = q / (1 - capShare);
        if (at > 1) { at = 1; z = (q - (1 - capShare)) / capShare; c = Math.sqrt(1 - z * z); }                     // round the fingertip
        id.push(i); s.push(at); nl.push(Math.cos(th) * c, Math.sin(th) * c, z); seed.push(S.rnd());
      }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(nl, 3)); g.setAttribute('aCap', new THREE.Float32BufferAttribute(id, 1));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, ...ADD,
      vertexShader: POINTS + BODY + SKIN + /* glsl */`
        attribute float aCap,aS,aSeed; uniform float uSkin,uLight; uniform vec3 uX,uZ,uOrb,uGlow,uOwn; uniform vec2 uRes; varying vec3 vC;
        const float AX[M]=float[M](${FLESH.map((f) => f[4].toFixed(1))});
        void main(){
          int me=int(aCap); vec3 a=uP[CAP[me].x],b=uP[CAP[me].y],d=normalize(b-a),r=mix(uX,uZ,AX[me]),u=normalize(r-d*dot(r,d)),w=cross(d,u);
          vec3 n=u*position.x+w*position.y+d*position.z, p=mix(a,b,aS)+n*mix(RAD[me].x,RAD[me].y,aS)*uCm;
          float best=1e9; for(int i=0;i<M;i++){ if(i==me) continue; vec3 o=uP[CAP[i].x],e=uP[CAP[i].y]-o,q=p-o; float h=clamp(dot(q,e)/dot(e,e),0.,1.); best=min(best,length(q-e*h)/uCm-mix(RAD[i].x,RAD[i].y,h)); }
          float keep=smoothstep(-.12,0.,best); if(me>=ARM) keep*=smoothstep(.02,.62,aS);                      // inside another bone it is not skin
          p=onto(p,me,n); p+=n*(.02+.90*(1.-uSkin)*aSeed)*uCm;
          vec3 V=normalize(cameraPosition-p),L=uOrb-p; float ld=length(L); L/=ld;
          float nv=dot(n,V),front=smoothstep(.02,.34,nv),rim=pow(1.-clamp(nv,0.,1.),2.4);
          float lam=max(0.,dot(n,L)*.80+.20),lit=lam*sqrt(lam)*3.2/(1.+ld*ld*.62);
          vec3 c=uGlow*lit*(.60+1.5*rim)+uOwn*(.030+.20*rim);
          vC=c*keep*front*(.18+2.1*aSeed*aSeed*aSeed)*uSkin*uLight;
          vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_Position.z-=.0008*gl_Position.w; if(keep*uSkin*front<.02) gl_Position=vec4(2.,2.,2.,1.);
          gl_PointSize=max(1.9,.0088*projectionMatrix[1][1]*uRes.y*.5/-mv.z);
        }`,
      fragmentShader: /* glsl */`varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(vC*exp(-r*2.6),1.); }` }));
    m.frustumCulled = false; m.renderOrder = 12; group.add(m);
  }

  /* ------------------------------------------------- the 21 lines and the 21 points */
  {
    const a = [], b = [], c = [], kind = [], idx = [], way = (i) => (i === 0 ? 0 : i < 5 ? 0.12 + (i - 1) * 0.293 : 0.42 + ((i - 1) % 4) * 0.193), finger = (i) => (i === 0 ? -1 : (i - 1) >> 2);
    const quad = (i, j, k, f) => { const o = a.length; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { a.push(i); b.push(j); c.push(x, y, f === undefined ? (x < 0 ? way(i) : way(j)) : -9); kind.push(k, f ?? (i === j ? finger(i) : Math.max(finger(i), finger(j)))); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    LINES.forEach(([i, j]) => quad(i, j, 0)); for (let i = 0; i < 21; i++) quad(i, i, TIPS.includes(i) ? 2 : 1);
    if (ghost) { [[13, GHOST], [GHOST, GHOST + 1], [GHOST + 1, GHOST + 2]].forEach(([i, j]) => quad(i, j, 0, 5)); [0, 1, 2].forEach((k) => quad(GHOST + k, GHOST + k, k === 2 ? 2 : 1, 5)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(a, 1)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 1));
    g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, ...ADD, side: THREE.DoubleSide, depthTest: among,
      vertexShader: POINTS + /* glsl */`
        attribute float aA,aB; attribute vec2 aKind; uniform vec2 uRes,uWrong; uniform float uRaise[6]; varying vec2 vQ; varying vec4 vL; varying vec4 vK;
        void main(){                                         // a soft capsule laid flat on the screen, thicker where it is nearer
          vec4 A=projectionMatrix*viewMatrix*vec4(uP[int(aA)],1.),B=projectionMatrix*viewMatrix*vec4(uP[int(aB)],1.);
          vec2 half_=uRes*.5,a=A.xy/A.w*half_,b=B.xy/B.w*half_,d=b-a; float L=length(d); d=L>.01?d/L:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
          float k=projectionMatrix[1][1]*uRes.y*.5*uCm, core=aKind.x<.5?.070:aKind.x<1.5?.165:.33, least=uRes.y*.00075*(aKind.x<.5?1.:aKind.x<1.5?1.9:3.4);
          float ra=max(core*k/A.w,least),rb=max(core*k/B.w,least),R=max(ra,rb)*(aKind.x<.5?14.:7.);
          float s=position.x*.5+.5; vec2 at=mix(a,b,s)+d*position.x*R+n*position.y*R; bool ghost=aKind.y>4.5;
          vQ=vec2(mix(0.,L,s)+position.x*R,position.y*R); vL=vec4(L,ra,rb,position.z); vK=vec4(aKind.x,aKind.y<-.5?1.:uRaise[int(aKind.y)],ghost?1.:abs(aKind.y-uWrong.x)<.5?uWrong.y:0.,ghost?uWrong.y:1.);
          float near=3.5*uCm; vec4 z=vec4(projectionMatrix[2][2],projectionMatrix[3][2],0.,0.); float za=-A.w+near,zb=-B.w+near;       // depth of a point a finger's breadth in front of the bone, so its own glass never hides it
          gl_Position=(A.w<.05||B.w<.05||vK.w<.004)?vec4(2.,2.,2.,1.):vec4(at/half_,clamp(mix((z.x*za+z.y)/-za,(z.x*zb+z.y)/-zb,s),-1.,1.),1.);
        }`,
      fragmentShader: /* glsl */`uniform vec3 uOwn; uniform float uLight,uPulse; varying vec2 vQ; varying vec4 vL; varying vec4 vK;
        void main(){ vec3 own=mix(uOwn,vec3(1.,.033,.058),vK.z); float h=clamp(vQ.x/max(vL.x,.01),0.,1.),r=mix(vL.y,vL.z,h),d=length(vec2(vQ.x-h*vL.x,vQ.y))/r;      // red is the product's own colour for "wrong"
          float core=smoothstep(1.35,.45,d),beat=exp(-pow((vL.w-uPulse)*8.,2.)); vec3 c;
          if(vK.x<.5){ float halo=exp(-d*.55)*.115*smoothstep(14.,6.,d); c=(own*(core*.92+halo)+vec3(core*.10*(1.-vK.z)))*(1.+beat*1.6); }
          else { float up=vK.x>1.5?mix(.42,1.,max(vK.y,vK.z)):.8, halo=exp(-d*1.15)*.42*smoothstep(7.,3.,d); c=(own*(core*1.75+halo)+vec3(core*(vK.x>1.5?1.05:.50)*(1.-.75*vK.z)))*up*(1.+beat*.9); }
          gl_FragColor=vec4(c*uLight*vK.w,1.); }` }));
    m.frustumCulled = false; m.renderOrder = 13; group.add(m);
  }

  /* ---------------------------------------------------------------- motion */
  const x = Float32Array.from(POSES.rest), v = new Float32Array(SIZE), shown = new Float32Array(SIZE), local = new Float32Array(63), other = new Float32Array(SIZE), localB = new Float32Array(63);
  let from = POSES.rest, to = POSES.rest, since = -9, grip = 0, speed = 0;
  const at = new THREE.Vector3(), atV = new THREE.Vector3(), goAt = new THREE.Vector3(), turn = new THREE.Vector3(), turnV = new THREE.Vector3(), goTurn = new THREE.Vector3(), arm = new THREE.Vector3(0, -1, 0), armV = new THREE.Vector3(), goArm = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3(), w = new THREE.Vector3();
  const e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), t = new THREE.Vector3(), side = left ? -1 : 1;
  const spring = (p, vel, goal, w, z, h) => { for (const k of ['x', 'y', 'z']) { vel[k] += ((goal[k] - p[k]) * w * w - vel[k] * 2 * z * w) * h; p[k] += vel[k] * h; } };

  return {
    group, solid, U, P, at, get speed() { return speed; },   // solid: the same body, only to stand in the way of things drawn into another picture
    pose(name, clock) { const n = POSES[name]; if (n !== to) { from = to; to = n; since = clock; } },
    grip(k, clock) { if (k !== grip) { grip = k; since = clock; from = to; } },
    /* where the wrist goes, how the hand is turned ([turn, tilt, lean] in radians), and which way the arm leaves it (in the hand's own directions; straight on = 0, -1, 0) */
    go(pos, rot, away = [0, -1, 0]) { goAt.set(...pos); goTurn.set(...rot); goArm.set(...away).normalize(); },
    drop(y) { at.y += y; },                                  // start from somewhere else, and come back by itself
    step(dt, clock, snap = false) {
      const steps = Math.max(1, Math.ceil(dt / 0.009)), h = dt / steps; speed = 0;
      if (snap) { for (let i = 0; i < SIZE; i++) { x[i] = grip ? POSES.fist[i] : to[i]; v[i] = 0; } at.copy(goAt); turn.copy(goTurn); arm.copy(goArm); atV.set(0, 0, 0); turnV.set(0, 0, 0); armV.set(0, 0, 0); }
      else for (let n = 0; n < steps; n++) {
        for (let i = 0; i < SIZE; i++) {
          const f = i < 16 ? i >> 2 : 4, g = grip ? POSES.fist[i] : clock - since > DELAY[f] ? to[i] : from[i], w = f === 4 ? 10 : 11.5 + f * 0.5;
          v[i] += ((g - x[i]) * w * w - v[i] * 2 * 0.76 * w) * h; x[i] += v[i] * h;
        }
        spring(at, atV, goAt, 4.2, 1, h); spring(turn, turnV, goTurn, 4.2, 1, h); spring(arm, armV, goArm, 4.2, 1, h);
      }
      for (let i = 0; i < 16; i++) speed = Math.max(speed, Math.abs(v[i])); speed = speed / 60 + atV.length() + turnV.length();
      /* nobody holds a hand perfectly still */
      for (let i = 0; i < SIZE; i++) { const a = i < 16 ? (i % 4 === 3 ? 0.5 : 0.9) : 0.010; shown[i] = x[i] + a * (Math.sin(clock * (0.7 + (i * 7 % 5) * 0.13) + i * 1.7) + 0.45 * Math.sin(clock * (2.3 + (i * 3 % 7) * 0.21) + i * 2.9) + 0.10 * Math.sin(clock * 9.1 + i * 4.3)); if (i < 16 && i % 4 !== 3) shown[i] = clamp(shown[i], 0, 108); }
      solve(shown, local);
      for (let f = 0; f < 4; f++) raise[f + 1] = clamp(1.25 - x[f * 4 + 1] / 62); raise[0] = clamp((Math.hypot(local[12] - local[51], local[13] - local[52], local[14] - local[53]) - 5.2) / 3);
      const p = snap ? -1 : (clock - since) * 2.6 - 0.25; U.uPulse.value = p < 1.6 ? p : -1;                        // one beat of light runs up the fingers when the gesture changes
      e.set(turn.y + 0.012 * Math.sin(clock * 0.83), turn.x + 0.016 * Math.sin(clock * 0.61 + 1), turn.z + 0.012 * Math.sin(clock * 0.71 + 2)); q.setFromEuler(e);
      U.uX.value.set(side, 0, 0).applyQuaternion(q); U.uZ.value.set(0, 0, 1).applyQuaternion(q);
      const put = (i, a, b, c) => P[i].set(a * side * CM, b * CM, c * CM).applyQuaternion(q).add(t);
      t.set(at.x + 0.008 * Math.sin(clock * 0.9), at.y + 0.012 * Math.sin(clock * 0.67 + 1.3), at.z);
      for (let i = 0; i < 21; i++) put(i, local[i * 3], local[i * 3 + 1], local[i * 3 + 2]);
      if (ghost) { const k = U.uWrong.value.y; if (k > 0.002) { other.set(shown); for (let j = 0; j < 4; j++) other[8 + j] += (POSES.three[8 + j] - shown[8 + j]) * k; solve(other, localB); } for (let j = 0; j < 3; j++) put(GHOST + j, localB[(14 + j) * 3], localB[(14 + j) * 3 + 1], localB[(14 + j) * 3 + 2]); }      // the ring finger, where the camera believes it is
      o.copy(arm).normalize(); w.set(1, 0, 0).addScaledVector(o, -o.x).normalize();                                 // the arm: down from the wrist, as wide as the palm says
      put(21, o.x * 27 + w.x * 1.7, o.y * 27 + w.y * 1.7, o.z * 27 + w.z * 1.7); put(22, o.x * 27 - w.x * 1.7, o.y * 27 - w.y * 1.7, o.z * 27 - w.z * 1.7); put(23, w.x * 0.72 - o.x * 0.4, 0.4, w.z * 0.72); put(24, -w.x * 0.72 - o.x * 0.4, 0.4, -w.z * 0.72); put(25, o.x * 27, o.y * 27, o.z * 27); put(26, -o.x * 0.4, 0.35, 0);
    },
  };

  function bone(a, b) { if (a > 20) return 27.4; const p = solve(POSES.open), d = (k) => p[a * 3 + k] - p[b * 3 + k]; return Math.hypot(d(0), d(1), d(2)); }
}
