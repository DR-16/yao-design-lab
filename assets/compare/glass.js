/* Compare · the windows, in the rain. Glass is only ever seen by what it shows: the lamps, the glow of the street,
   and drops, each of them a small lens that turns the picture behind it upside down. */

import { THREE, NOISE, PI, clamp, mix } from '../lab/kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { patch, span, merge } from './geo.js';
import { LAMPS } from './world.js';

/* the wipers: a slow sweep every five seconds, from lying to the right along the foot of the glass up to the angle of the left pillar. Metres on the pane, radians.
   wiperAt: angle of the blades at time s of the cycle, 0…1 */
export const WIPE = { every: 5.2, up: 0.95, pins: [-0.55, 0.04], foot: -0.045, reach: 0.585, sweep: 1.40 };
export const wiperAt = (t) => { const s = t % WIPE.every, u = WIPE.up; const e = (x) => x * x * (3 - 2 * x); return s < u ? e(s / u) : s < 2 * u ? 1 - e((s - u) / u) : 0; };

export function buildGlass(S, C, world, { phone = false } = {}) {
  const { glsl, add } = S, { skin, REG, car, shell, M } = C, n = (k) => Math.max(2, Math.round(k * (phone ? .6 : 1)));
  const U = { uClock: { value: 0 }, uAmb: { value: 1 }, uFollow: { value: 1 } };
  const make = (o) => {
    const m = glsl('varying vec2 vG; varying vec3 vW,vN; void main(){ vG=uv1; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
      NOISE + LAMPS + `
      uniform float uClock,uTint,uWet,uAmb,uFollow,uLines,uWipe,uFade; uniform vec3 uTop; varying vec2 vG; varying vec3 vW,vN;
      vec3 street(vec3 d){ float h=max(0.,d.y), s=d.x/max(.2,length(d.xz)); vec3 low=mix(vec3(.030,.034,.060),mix(vec3(.052,.030,.105),vec3(.016,.050,.078),smoothstep(-.7,.7,s)),smoothstep(.0,.35,abs(s)));
        return low*(exp(-h*7.)*.62+exp(-h*2.2)*.20)*1.5+mix(vec3(.30,.12,.62),vec3(.07,.40,.60),step(0.,s))*smoothstep(.10,.45,abs(s))*exp(-pow((d.y-.06)/.09,2.))*.34; }
      /* drops lying still: one cell, one drop; xy = slope of the water, z = how much of it is water */
      vec3 still_(vec2 p,float k,float seed,float full){ vec2 q=p*k, id=floor(q), f=fract(q); float r=h21(id+seed), a=h21(id+seed+7.); float life=fract(uClock*.011*(.5+a)+r*7.); float big=smoothstep(0.,.25,life)*smoothstep(1.,.93,life);
        if(r>full) return vec3(0.); vec2 c=.5+.42*(vec2(h21(id+seed+3.),h21(id+seed+5.))-.5); vec2 o=(f-c)*vec2(1.,.92+.2*a); float R=(.10+.21*a*a)*big*(1.+.22*(vn(f*5.+id)-.5)); float d=length(o)/max(R,1e-3); return d<1.?vec3(o/max(R,1e-3)*pow(d,.8),smoothstep(1.,.86,d)):vec3(0.); }
      /* drops on their way: they stick, let go, and leave a wet trail with small beads in it */
      vec4 run_(vec2 p,float w,float seed,float sp){ float c=floor(p.x/w), r=h21(vec2(c,seed)); if(r>.62) return vec4(0.); float T=uClock*sp*(.55+r), y0=fract(T*.12+r*13.), k=floor(T*.12+r*13.); float len=.62; float fall=y0+.030*sin(y0*46.)+.018*sin(y0*103.+r*9.); float head=uTop.x*${(1 / (o.stretch || 1)).toFixed(3)}-fall*len;
        float x0=(c+.5+.52*(h21(vec2(c,k+seed))-.5))*w+.0035*sin(p.y*42.+r*20.)+.0016*sin(p.y*117.+r*5.); vec2 o=vec2(p.x-x0,p.y-head); float R=.0036+.0016*h21(vec2(c,k)); float d=length(o*vec2(1.,o.y>0.?.62:1.05))/R; vec4 v=vec4(0.); if(d<1.) v=vec4(o/R*pow(d,.8),smoothstep(1.,.85,d),0.);
        float tr=smoothstep(R*.62,R*.30,abs(o.x))*step(0.,o.y)*smoothstep(.30,.0,o.y); v.w=tr; float by=floor(p.y/.011), bd=length(vec2(p.x-x0-.0012*(h21(vec2(by,c))-.5),fract(p.y/.011)*.011-.0055))/(.0011+.0011*h21(vec2(by,c+3.))); if(tr>.0&&bd<1.) v.xyz=vec3((vec2(p.x-x0,fract(p.y/.011)*.011-.0055))/.002*bd,smoothstep(1.,.8,bd)*smoothstep(.0,.05,o.y)); return v; }
      void main(){
        vec3 V=normalize(cameraPosition-vW), N=normalize(vN); bool in_=dot(N,V)<0.; vec3 Nf=in_?-N:N; float nv=clamp(dot(Nf,V),0.,1.);
        vec3 X=normalize(cross(vec3(0.,1.,0.),N)), Y=cross(N,X); vec2 p=vG*vec2(1.,${(1 / (o.stretch || 1)).toFixed(3)}); vec3 w=vec3(0.); float trail=0.;
        float age=1.; ${o.wipe ? `{ float s=mod(uClock,${WIPE.every.toFixed(2)}); for(int i=0;i<2;i++){ vec2 q=vG-vec2(i==0?${WIPE.pins[0].toFixed(3)}:${WIPE.pins[1].toFixed(3)},${WIPE.foot.toFixed(3)}); float L=length(q), a=atan(q.y,q.x)/${WIPE.sweep.toFixed(3)}; if(L>.06&&L<${WIPE.reach.toFixed(3)}&&a>0.&&a<1.){ float t=.5-sin(asin(1.-2.*a)/3.); t*=${WIPE.up.toFixed(2)}; float b=${(2 * WIPE.up).toFixed(2)}-t; float g=s>b?s-b:s>t?s-t:s+${WIPE.every.toFixed(2)}-b; age=min(age,g/${WIPE.every.toFixed(2)}); } } }` : ''}
        float full=mix(.05,${(o.wet || 0.8).toFixed(2)},smoothstep(.0,.55,age))*uWet;
        if(full>.02){ float fp=length(fwidth(p)); vec4 a=run_(p,.046,3.,1.), b=run_(p+vec2(.017,0.),.071,11.,.7); trail=max(a.w,b.w)*step(.3,age); w=a.xyz*step(.3,age); if(b.z>w.z) w=b.xyz*step(.3,age); float keep=1.-trail*.9;
          vec3 s1=still_(p,52.,1.,full*.62), s2=still_(p+3.7,96.,23.,full*.66)*smoothstep(.42,.18,fp*96.), s3=fp*190.>.42?vec3(0.):still_(p+8.1,190.,41.,full*.60)*smoothstep(.42,.18,fp*190.); if(s1.z>w.z) w=s1*vec3(1.,1.,keep); if(s2.z>w.z) w=s2*vec3(1.,1.,keep); if(s3.z>w.z) w=s3*vec3(1.,1.,keep*.8); }
        w.z*=uWet;
        vec3 R=reflect(-V,Nf); float F=.04+.96*pow(1.-nv,5.); vec3 c=vec3(0.); float al=uTint;
        // what the pane itself mirrors
        if(!in_){ c+=street(R)*F*1.6+lampsIn(vW,R,.010)*F*2.4; vec3 A=normalize(vec3(-.30,.02,1.)),B=normalize(vec3(.30,.02,1.)); c+=(vec3(.74,.62,1.)*pow(max(0.,dot(R,A)),160.)+vec3(.60,.88,1.)*pow(max(0.,dot(R,B)),160.))*.5*uFollow*F*4.; }
        else c+=mix(vec3(.42,.14,1.),vec3(.03,.52,1.),smoothstep(-.3,.3,vW.x))*uAmb*.010*pow(1.-nv,3.);
        // the drops
        if(w.z>.01){ vec3 D=normalize(-V-(X*w.x+Y*w.y)*(in_?1.15:.85)); vec3 inside=in_?street(D)*2.0+lampsIn(vW,normalize(D+vec3(0.,.10,0.)),.020)*1.1:mix(vec3(.10,.035,.26),vec3(.012,.12,.24),smoothstep(-.25,.25,vW.x-w.x*.3))*uAmb*(.22+.5*max(0.,-w.y));
          vec3 Nd=normalize(Nf+(X*w.x+Y*w.y)*1.1); vec3 Rd=reflect(-V,Nd); vec3 A=normalize(vec3(-.28,.03,1.)),B=normalize(vec3(.28,.03,1.)); vec3 sp=in_?vec3(0.):(vec3(.80,.70,1.)*pow(max(0.,dot(Rd,A)),70.)+vec3(.66,.92,1.)*pow(max(0.,dot(Rd,B)),70.))*uFollow*1.1+lampsIn(vW,Rd,.05)*.5;
          float edge=dot(w.xy,w.xy); inside*=1.-.60*edge; vec2 hl=w.xy-vec2(vW.x>0.?-.18:.18,.52); float gl=exp(-dot(hl,hl)*26.); vec3 spark=in_?mix(vec3(.55,.38,1.),vec3(.35,.72,1.),smoothstep(-.4,.4,vW.x))*gl*.22:(mix(vec3(.80,.70,1.),vec3(.66,.90,1.),smoothstep(-.3,.3,vW.x))*gl*.55+vec3(1.,.62,.32)*exp(-dot(w.xy+vec2(0.,.62),w.xy+vec2(0.,.62))*20.)*.10);      // a spark high in the drop, a warm one low
          c=mix(c,inside+sp+spark,w.z*.92); al=mix(al,in_?.74:.46,w.z); }
        if(uLines>.5){ float y=p.y/.030, px=fwidth(y); float l=smoothstep(.045+px,.045,abs(fract(y)-.5))*smoothstep(${o.lx ? (o.lx).toFixed(3) : '1.'},${o.lx ? (o.lx - .02).toFixed(3) : '.98'},abs(p.x))*clamp(.10/px,0.,1.); l=max(l,smoothstep(.004,.002,abs(abs(p.x)-${(o.lx || 1).toFixed(3)}))); l*=uWet; c=mix(c,vec3(.020,.012,.008),l*.75); al=mix(al,.75,l*.55); }
        { float b=${o.print || '0.'}; vec2 dq=fract(vG*vec2(150.,150.))-.5; float dots=smoothstep(.5*clamp(b*1.6-.2,0.,1.)+.12,.5*clamp(b*1.6-.2,0.,1.),length(dq))*step(.02,b); b=max(smoothstep(.55,.62,b),dots*.9); c=mix(c,vec3(.0022,.0022,.0030),b); al=mix(al,1.,b); }
        gl_FragColor=vec4(c*uFade,al*uFade); }`,
      { ...world.own, ...U, uTint: { value: o.tint }, uWet: { value: 1 }, uLines: { value: o.lx ? 1 : 0 }, uWipe: { value: 0 }, uFade: { value: 1 }, uTop: { value: new THREE.Vector3(o.top || .5, 0, 0) } },
      { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    return m;
  };
  /* metres on the pane: x across, y up along the slope from its lower edge */
  const slope = (u0, v0) => { const o = skin.at(u0, v0).p.clone(), t = skin.at(u0, 16.8).p, k = Math.hypot(t.y - o.y, t.z - o.z) / (t.y - o.y); return (u, v, p) => [p.x, (p.y - o.y) * k]; };
  const pane = (us, vs, f, metric, mat, mirror = true) => { const m = add(patch(skin, us, vs, { keep: (u, v) => -f(u, v) + .02, off: -0.007, metric, mirror }), mat, car, false, false); m.renderOrder = 6; return m; };
  const rear = pane(span(0, 3.4, n(18)), span(14.1, 17.1, n(20)), REG.rear, slope(0, 14.27), make({ tint: 0.42, lx: 0.52, top: 0.82, stretch: 2.0, print: 'max(smoothstep(.055,.0,vG.y),max(smoothstep(.735,.80,vG.y),smoothstep(-.085,.0,abs(vG.x)-(.655-.16*vG.y))))' }));
  const front = pane(span(11.2, 15, n(18)), span(14.1, 17.1, n(20)), REG.front, slope(15, 14.24), make({ tint: 0.10, wipe: true, top: 0.62, stretch: 1.75, print: 'max(smoothstep(.045,.0,vG.y),max(smoothstep(.610,.665,vG.y),smoothstep(.09,.05,abs(vG.x)-.02)*smoothstep(.50,.58,vG.y)))' }));
  const sides = pane(span(5.2, 11, n(20)), span(14.1, 16.9, n(14)), REG.side, (u, v, p) => [p.z, p.y - 0.98], make({ tint: 0.28, top: 0.32, wet: 0.42, stretch: 1.15 }));
  sides.renderOrder = 5; front.renderOrder = 4;

  /* the two blades. The glass is raked and bowed, so the pin and the way of the tip are each laid on it; the wiped part above follows the same arc */
  const arms = (() => {
    const g = front.geometry, P = g.attributes.position, G = g.attributes.uv1, o = skin.at(15, 14.24).p.clone(), t = skin.at(15, 16.8).p.clone(), k = Math.hypot(t.y - o.y, t.z - o.z) / (t.y - o.y), rise = t.clone().sub(o).setX(0).normalize(), out = new THREE.Vector3(0, rise.z, -rise.y);
    const lay = (x, y) => { let z = 0, sum = 0; for (let i = 0; i < P.count; i++) { const dx = G.getX(i) - x, dy = G.getY(i) - Math.max(0, y), w = 1 / ((dx * dx + dy * dy + 1e-5) ** 2); z += P.getZ(i) * w; sum += w; } return new THREE.Vector3(x, o.y + Math.max(0, y) / k, z / sum).addScaledVector(rise, Math.min(0, y)).addScaledVector(out, .010); };
    const blade = merge([[new RoundedBoxGeometry(WIPE.reach - .05, .0085, .014, 2, .003), new THREE.Matrix4().makeTranslation((WIPE.reach + .05) / 2, 0, 0)], [new RoundedBoxGeometry(.34, .012, .007, 2, .003), new THREE.Matrix4().makeTranslation(.165, 0, .013)], [new THREE.CylinderGeometry(.013, .014, .022, 20).rotateX(PI / 2), new THREE.Matrix4().makeTranslation(0, 0, .006)]]);
    return WIPE.pins.map((x) => { const m = add(blade, M.black, car, false, false), pin = lay(x, WIPE.foot), way = Array.from({ length: 13 }, (_, i) => { const a = WIPE.sweep * i / 12; return lay(x + WIPE.reach * Math.cos(a), WIPE.foot + WIPE.reach * Math.sin(a)); }); m.position.copy(pin); return { m, pin, way }; });
  })(), along = new THREE.Vector3(), over = new THREE.Vector3(), across = new THREE.Vector3(), turn = new THREE.Matrix4();
  const sweep = (w) => { for (const { m, pin, way } of arms) { const q = w * 12, i = Math.min(11, Math.floor(q)); along.lerpVectors(way[i], way[i + 1], q - i).sub(pin).normalize(); over.set(0, 1, -.5); across.crossVectors(over, along).normalize(); over.crossVectors(along, across); m.quaternion.setFromRotationMatrix(turn.makeBasis(along, across, over)); } };
  /* rain bursting on roof, boot and shoulders: droplets thrown up a centimetre or two and gone again. One by one they are nothing; together they draw the thin bright
     mist that lies on a car in heavy rain */
  let burst;
  {
    const N = phone ? 420 : 1100, a = new Float32Array(N * 4), b = new Float32Array(N * 3), o = { p: new THREE.Vector3(), n: new THREE.Vector3() }, g = new THREE.InstancedBufferGeometry(); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < N; i++) { const boot = i % 5 < 2; let u, v; do { u = (r() * 2 - 1) * (boot ? 4.6 : 7.5); v = boot ? 9.7 + r() * 4.2 : 16.9 + r() * 3; skin.at(u, v, o); } while (o.n.y < .16); a.set([o.p.x, o.p.y, o.p.z, r()], i * 4); b.set([o.n.x, o.n.y, o.n.z], i * 3); }
    g.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aN', new THREE.InstancedBufferAttribute(b, 3)); g.instanceCount = N;
    burst = new THREE.Mesh(g, glsl(LAMPS + `attribute vec4 aP; attribute vec3 aN; uniform float uTime; varying vec2 vQ; varying vec3 vC; float h(float x){ return fract(sin(x*12.9898)*43758.5453); }
      void main(){ float T=uTime*(2.6+2.4*aP.w)+aP.w*37., k=floor(T), u=T-k, r1=h(k+aP.w), r2=h(k*1.7+aP.w), r3=h(k*2.9+aP.w*3.); vec3 fly=vec3(r1-.5,0.,r2-.5); vec3 p=aP.xyz+fly*.09+fly*u*.030+aN*(.002+4.*u*(1.-u*.62)*(.0030+.0095*r3*r3)); vec4 w=modelMatrix*vec4(p,1.), v=viewMatrix*w; float d=-v.z, s=max(.0016+.0016*r3,d*.00033);
        v.xy+=position.xy*vec2(s,s*1.7); gl_Position=projectionMatrix*v; vQ=position.xy;
        vC=(mix(vec3(.62,.46,1.),vec3(.40,.80,1.),smoothstep(-.5,.5,aP.x))*.28+vec3(1.,.62,.32)*lampsOn(w.xyz)*3.)*(1.-u)*(.35+.9*r3)*pow(.0024/s,1.2)*smoothstep(1.2,2.6,d)*smoothstep(15.,8.,d); }`,
      'varying vec2 vQ; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*max(0.,1.-dot(vQ,vQ)),1.); }', { ...world.own }, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); burst.frustumCulled = false; burst.renderOrder = 7; shell.add(burst);
  }

  let swept = -1; const tick = (clock) => { U.uClock.value = clock; const w = wiperAt(clock); if (w !== swept) sweep(swept = w); };
  tick(0);
  return { rear, front, sides, burst, tick, U };
}
