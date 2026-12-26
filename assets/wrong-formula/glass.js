/* The Wrong Formula · the eighth mistake: a stick of chalk in the glass of the screen (impact_crack in the game).
   The pane stands right in front of the camera; 1 = half the height of the picture. A few long cracks run out from the blow,
   crooked, forking, thinner and thinner. Between two of them the glass has slipped a little, so the picture behind it
   is shifted from piece to piece. In the end the pieces fall one after the other. */

import { THREE, PI, clamp, mix, ease } from '../lab/kit.js';

export function buildGlass(S, C) {
  let sd = 2027; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, sway = (k) => (rnd() + rnd() - 1) * k, group = new THREE.Group();
  const RAYS = 9, RAD = [0, 0.045, 0.11, 0.20, 0.32, 0.48, 0.70, 1.0, 1.4, 2.0, 2.9, 4.2], OUT = RAD[RAD.length - 1], N = RAD.length, knot = [], list = [];
  let a0 = 0.25; const gaps = Array.from({ length: RAYS }, () => 0.55 + 0.9 * rnd()), sum = gaps.reduce((a, b) => a + b, 0);
  for (let i = 0; i < RAYS; i++) { let a = a0; a0 += gaps[i] / sum * PI * 2; const drift = sway(0.05), k = []; for (let j = 0; j < N; j++) { a += j ? drift + sway(j < 3 ? 0.10 : 0.155) : 0; k.push([Math.cos(a) * RAD[j], Math.sin(a) * RAD[j], a]); } knot.push(k); }
  /* a piece = what lies between two long cracks. Its middle, and when it lets go */
  const mids = knot.map((k, i) => { const n = knot[(i + 1) % RAYS], x = (k[7][0] + n[7][0]) / 2, y = (k[7][1] + n[7][1]) / 2; return [x, y, 0, 0.10 + 0.55 * rnd() + (y > 0 ? 0.12 : 0)]; });
  const run = (pts, w0, w1, r0, r1, mid, pr = 0.96) => { if (pts.length > 1) list.push({ p: pts.map((q) => [q[0], q[1], 0]).flatMap((q, i, all) => (i && i < all.length - 1 ? [q, q] : [q])), w: w0, taper: (t) => mix(1, w1 / w0, Math.pow(t, 0.46)), pr, wob: 0.0008, step: 0.02, at: [r0 / OUT, r1 / OUT], mid, fade: [1, 1] }); };
  const fork = (from, dir, len, w, r0, mid, depth) => { const p = [from]; let [x, y] = from, a = dir, l = 0, s = len * 0.22; const bend = sway(0.10); while (l < len) { a += bend + sway(0.42); x += Math.cos(a) * s; y += Math.sin(a) * s; l += s; s *= 0.9 + 0.35 * rnd(); p.push([x, y]); if (depth > 0 && rnd() < 0.34) fork([x, y], a + (rnd() < 0.5 ? -1 : 1) * (0.45 + 0.5 * rnd()), len * (0.25 + 0.3 * rnd()), w * 0.62, r0 + l, mid, depth - 1); } run(p, w, w * 0.12, r0, r0 + len, mid, 0.9); };
  const ends = [N - 1, 8, N - 1, N - 1, 9, N - 1, 7, N - 1, 10];
  knot.forEach((k, i) => {
    const mine = mids[i], other = mids[(i + RAYS - 1) % RAYS], end = Math.cos(k[4][2]) < -0.82 ? 6 : ends[i % ends.length],      // to the left stand the words: that way they stay short
      side = (s, m) => { const p = []; for (let j = 0; j <= end; j++) { const t = j / end, g = s * (0.0010 + 0.0050 * Math.pow(1 - t, 1.6) * (j ? 1 : 0.2)) * (0.6 + 0.9 * Math.abs(Math.sin(i * 3.1 + j * 1.7))), a = k[j][2] + PI / 2; p.push([k[j][0] + Math.cos(a) * g, k[j][1] + Math.sin(a) * g]); } run(p, 0.0090, 0.0014, 0, RAD[end], m); };
    side(1, mine); side(-1, other);                          // the two lips of a crack
    for (const j of [3, 5, 7]) if (j < end && rnd() < (j === 3 ? 0.75 : 0.85)) { const s = rnd() < 0.5 ? 1 : -1; fork(k[j], k[j][2] + s * (0.42 + 0.45 * rnd()), RAD[j] * (0.9 + 0.8 * rnd()) + 0.10, mix(0.0075, 0.0050, j / 8), RAD[j], s > 0 ? mine : other, 2); }
  });
  /* only a few cracks lead across, and never all the way round */
  for (const [i, j0, j1] of [[0, 4, 5], [1, 3, 3], [2, 6, 5], [3, 3, 4], [4, 5, 5], [5, 5, 6], [6, 4, 3], [7, 3, 4], [8, 6, 7], [0, 2, 3], [2, 3, 2], [4, 2, 3], [6, 6, 6], [8, 3, 3]]) { const a = knot[i][j0], b = knot[(i + 1) % RAYS][j1], m = [mix(a[0], b[0], 0.45) * (1 + sway(0.16)), mix(a[1], b[1], 0.45) * (1 + sway(0.16))], q = [mix(a[0], b[0], 0.75) * (1 + sway(0.12)), mix(a[1], b[1], 0.75) * (1 + sway(0.12))]; run([a, m, q, b], 0.0062, 0.0040, RAD[j0], RAD[j0] + 0.25, mids[i], 0.88); }
  /* where it hit, the glass is crushed: short cracks and splinters */
  for (let i = 0; i < 15; i++) fork([Math.cos(i * 2.4) * 0.012, Math.sin(i * 2.4) * 0.012], i * 2.4 + sway(0.4), 0.05 + 0.13 * rnd(), 0.0085, 0, mids[i % RAYS], 0);
  for (let i = 0; i < 20; i++) { const a = rnd() * 6.28, r = 0.09 + 0.36 * rnd() * rnd(), x = Math.cos(a) * r, y = Math.sin(a) * r, s = 0.010 + 0.024 * rnd(), t = rnd() * 6, q = [0, 1, 2].map((k) => [x + Math.cos(t + k * 2.1 + sway(0.5)) * s, y + Math.sin(t + k * 2.1) * s * 1.5, 0.004]); list.push({ p: [q[0], q[1], q[1], q[2], q[2], q[0]], w: 0.0055, pr: 0.95, wob: 0, step: 0.015, at: [r / OUT, r / OUT + 0.01], mid: [x, y, 0, rnd() * 0.25], fade: [1, 1] }); }
  const cracks = C.line(list, { sides: 4, flat: 0.7, shards: true, own: true, tooth: 3.2, cast: false, self: 0.42, parent: group }); cracks.renderOrder = 63; cracks.receiveShadow = false; cracks.frustumCulled = false; cracks.material.depthTest = false; cracks.material.depthWrite = false;

  /* the pieces: they show the picture behind them, slipped a little to one side */
  const P = [], A = [], B = []; for (let i = 0; i < RAYS; i++) { const n = knot[(i + 1) % RAYS], k = knot[i], m = mids[i], g = [sway(1), sway(1), rnd(), sway(1)]; for (let j = 0; j < N - 1; j++) for (const [x, y] of [k[j], n[j], n[j + 1], k[j], n[j + 1], k[j + 1]]) { P.push(x, y, 0); A.push(...m); B.push(...g); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('aC', new THREE.Float32BufferAttribute(A, 4)); geo.setAttribute('aG', new THREE.Float32BufferAttribute(B, 4));
  /* the picture behind is the far layer of the kit; its quad is the only thing in the scene that is drawn before everything else */
  const quad = S.scene.children.find((o) => o.renderOrder === -1000), back = quad ? quad.material.uniforms.tSharp : { value: null };
  const pane = new THREE.Mesh(geo, S.glsl(`attribute vec4 aC,aG; uniform vec4 uFall; varying vec4 vG; varying vec3 vP; varying float vF;
    void main(){ float ft=max(0.,uFall.x-aC.w); vec3 rd=fract(sin(aC.xyz*vec3(91.3,47.7,1.)+aC.yxz*vec3(13.1,71.9,3.)+vec3(.3,1.7,2.9))*43758.5453)-.5; vec3 ax=normalize(rd+vec3(.01)); float an=ft*(2.+5.*abs(rd.x)),cs=cos(an),sn=sin(an); mat3 RO=mat3(cs)+(1.-cs)*outerProduct(ax,ax)+sn*mat3(0.,ax.z,-ax.y,-ax.z,0.,ax.x,ax.y,-ax.x,0.);
      vec3 p=aC.xyz+RO*(position-aC.xyz)+vec3(rd.y*uFall.z*ft,abs(rd.z)*.12*ft,rd.z*uFall.z*ft)-.5*uFall.y*ft*ft*vec3(sin(uFall.w),cos(uFall.w),0.); vP=vec3(position.xy,length(position.xy)); vG=aG; vF=ft; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    `varying vec4 vG; varying vec3 vP; varying float vF; uniform sampler2D tBack; uniform vec2 uRes; uniform float uOut; vec3 back_(vec2 q){ return texture2D(tBack,1.-abs(1.-abs(q))).rgb; } void main(){ vec2 uv=gl_FragCoord.xy/uRes; float on=smoothstep(uOut,uOut*.86,vP.z); vec2 d=vG.xy*vec2(.0105,.0145)+vec2(-vP.y,vP.x)*vG.w*.0060; vec2 q=uv+d*on; vec3 c=vec3(back_(q+d*.10*on).r,back_(q).g,back_(q-d*.10*on).b); float s=.5+.5*sin(vP.x*2.3+vP.y*3.9+vG.z*31.);
      c*=1.+on*(vG.z*.34-.16); c+=vec3(.80,.90,1.)*on*(.004+.022*vG.z*s*s+.05*step(.001,vF)*pow(abs(sin(vF*5.+vG.z*9.)),12.)); gl_FragColor=vec4(c,1.); }`,
    { uFall: cracks.U.uFall, uOut: { value: 0 }, tBack: back, uRes: { value: new THREE.Vector2(1, 1) } }, { depthTest: false, depthWrite: false, side: THREE.DoubleSide })); pane.frustumCulled = false; pane.renderOrder = 60; group.add(pane);
  /* powder where the chalk went in */
  const dustq = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), S.glsl('varying vec2 vQ; void main(){ vQ=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', 'varying vec2 vQ; uniform sampler2D tGrain; uniform float uK; void main(){ float r=length(vQ)*2.; vec3 g=texture2D(tGrain,vQ*.9).rgb,g2=texture2D(tGrain,vQ*2.3+.3).rgb; float a=smoothstep(.95,.05,r+(g.b-.5)*.7)*smoothstep(.30,.75,g2.r*.6+g.b*.5); gl_FragColor=vec4(vec3(.92,.90,.84)*.9,a*.42*uK); }', { tGrain: C.tGrain, uK: { value: 0 } }, { transparent: true, depthTest: false, depthWrite: false })); dustq.renderOrder = 62; group.add(dustq);

  const { mesh: chalk, length } = buildStick(C); chalk.frustumCulled = false; chalk.renderOrder = 64;
  const size = new THREE.Vector2();
  return { group, cracks, pane, chalk, length, /* run: how far the cracks have run, fall: seconds since the pane gave way, turn: how far it is turned */
    set({ run = 0, fall = 0, turn = 0 }) { group.visible = run > 0.001 && fall < 2.4; cracks.U.uWrite.value = run; const o = pane.material.uniforms; o.uOut.value = Math.max(0.01, run * OUT * 1.05); o.uRes.value.copy(S.renderer.getDrawingBufferSize(size)); dustq.material.uniforms.uK.value = clamp(run * 6) * (1 - ease(fall, 0, 0.3)); cracks.U.uFall.value.set(fall, 3.6, 0.45, turn); } };
}

/* the stick itself: a stub of chalk, worn at one end, broken at the other. The same one waits beside "F =" at the end */
export function buildStick(C) {
  const r = 0.060, length = 0.66, side = [[0, -0.5], [r * 0.5, -0.497], [r * 0.82, -0.47], [r * 0.97, -0.42], [r, -0.3], [r * 1.01, 0.1], [r, 0.485], [r * 0.93, 0.5], [0, 0.496]].map(([x, y]) => new THREE.Vector2(x, y * length));
  return { mesh: new THREE.Mesh(new THREE.LatheGeometry(side, 28), C.stick({ tooth: 2.6, deep: 0.0042 })), length };
}
