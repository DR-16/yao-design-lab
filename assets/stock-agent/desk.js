/* Stock Agent · the room: a pale table by the window, and what stands on it. */

import { THREE, PI, mix } from '../lab/kit.js';

/* pale ash: long quiet grain, running towards you */
const ASH = `
  vec2 p=vUv*vec2(2.6,1.);                                                             // x across the boards, y along them
  float board=floor(vUv.x*7.), k=h21(vec2(board,3.)); vec2 g=vec2(p.x*9.+k*31.,p.y*.9+k*17.);
  float arch=fbm(vec2(g.x*.30,g.y*.50))*3.4, ring=fract(g.x*1.9+arch*1.6), line=smoothstep(.0,.70,ring)*smoothstep(1.,.86,ring);
  float fibre=fbm(vec2(p.x*260.,p.y*4.2+k*9.)), pore=smoothstep(.66,.90,vn(vec2(p.x*420.,p.y*15.+k*5.)))*smoothstep(.45,.85,ring);
  c=mix(vec3(.356,.284,.208),vec3(.448,.374,.286),.30+.42*fibre+.28*line); c*=mix(1.,.925,smoothstep(.72,.97,ring)); c*=1.-.16*pore; c*=.955+.09*k;
  float seam=abs(fract(vUv.x*7.)-.5); c*=1.-.34*smoothstep(.4935,.4988,seam);`;

export function createRoom(S, L, { phone = false } = {}) {
  const { W, glsl } = L, wood = S.bake(phone ? 1024 : 2048, phone ? 1024 : 2048, ASH), TABLE = [-170, 92, -56, 216], group = new THREE.Group(); W.add(group);
  const U = { tWood: { value: wood }, uBox: { value: new THREE.Vector4(-18.4, 27.4, -21, 9.5) }, uOver: { value: 1 }, uFeedShade: { value: 1 } };
  const table = new THREE.Mesh(new THREE.PlaneGeometry(TABLE[1] - TABLE[0], TABLE[3] - TABLE[2]), glsl(
    'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    /* glsl */`uniform sampler2D tWood; uniform vec4 uBox; varying vec3 vP;
    float box_(vec2 p, vec4 b, float r){ vec2 c=(b.xz+b.yw)*.5, h=(b.yw-b.xz)*.5-r, d=abs(p-c)-h; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
    /* the paper hangs in front of the machine: how high it is above this place */
    float hang(float z){ return z<6.5?8.:z>24.?0.:8.*pow(1.-(z-6.5)/17.5,1.75); }
    void main(){ float dist=length(cameraPosition-vP), px=max(length(dFdx(vP)),length(dFdy(vP))); vec3 V=(cameraPosition-vP)/dist, N=vec3(0.,1.,0.); vec2 u=vec2(vP.x,vP.z)/118.+vec2(.5,.13);
      vec3 c=texture2D(tWood,u).rgb; float near=smoothstep(.10,.02,px); if(near>0.){ float w=vn(vec2(vP.x*.7,vP.z*.05))*2.; c*=1.+near*.13*(vn(vec2(vP.x*15.+w,vP.z*.42))-.5)+near*.10*(vn(vec2(vP.x*37.+w,vP.z*1.3))-.5); c*=1.-near*.17*smoothstep(.74,.93,vn(vec2(vP.x*21.,vP.z*.95+7.)))*smoothstep(.4,.6,vn(vec2(vP.x*1.3,vP.z*.08))); }
      N=normalize(N+vec3((vn(vec2(vP.x*7.,vP.z*.6))-.5)*.02,0.,0.));
      /* the machine takes the light of the room away from the table around it */
      float d=box_(vP.xz,uBox,3.), ao=1.-.60*exp(-max(d,0.)/4.2)-.18*exp(-max(d,0.)/16.)*smoothstep(-30.,40.,vP.x); ao*=mix(1.,.10,smoothstep(.2,-3.5,d));
      { float h=hang(vP.z), s=smoothstep(14.+h*.35+.4,14.-h*.35-.2,abs(vP.x))*step(6.,vP.z); ao*=1.-s*.62*exp(-h*.16)*smoothstep(0.,.8,h+.9); ao*=1.-.30*exp(-max(abs(vP.x)-14.,0.)/.35)*step(24.,vP.z); }
      float sunny=window_(vP); if(sunny>0.) sunny*=open_(vP,vec3(0.,1.,0.))*gather(vP); vec3 col=c*(uSunC*max(dot(N,uSun),0.)*sunny+room(N,1.)*ao);
      vec3 R=reflect(-V,N); float f=.035+.42*pow(1.-max(dot(N,V),0.),5.); col+=room(normalize(mix(R,N,.12)),.42)*f*ao*(.7+.6*c.r); col+=uSunC*sunny*.05*pow(max(dot(R,uSun),0.),26.);
      gl_FragColor=film(col,lens(dist)); }`, U)); table.geometry.rotateX(-PI / 2); table.position.set((TABLE[0] + TABLE[1]) / 2, 0, (TABLE[2] + TABLE[3]) / 2); table.name = 'table'; group.add(table);

  /* the wall behind: cool white plaster, brighter towards the window, a little warm where the table throws light back; when the sun comes round it falls there too. The floor is a dull shade far below */
  const plain = (low) => glsl('varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    /* glsl */`uniform float uLow; varying vec3 vP; void main(){ vec3 V=cameraPosition-vP; float dist=length(V), a=smoothstep(-280.,210.,vP.x), h=smoothstep(-50.,190.,vP.y); vec3 c=mix(vec3(.90,.925,.94),vec3(.56,.60,.64),a)*mix(1.,.90,h); c*=.98+.04*fbm(vP.xy*.03);
      c+=vec3(.085,.062,.034)*exp(-max(vP.y+6.,0.)/34.)*(1.-.4*a); c*=1.-.10*exp(-max(vP.y+2.,0.)/9.); c+=uSunC*max(uSun.z,0.)*.62*window_(vec3(vP.xy,vP.z*.35)); gl_FragColor=film(mix(c,vec3(.30,.305,.31),uLow),lens(dist)); }`, { uLow: { value: low } });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(900, 420), plain(0)); wall.position.set(0, 40, -118); wall.name = 'wall'; group.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1400, 900), plain(1)); floor.geometry.rotateX(-PI / 2); floor.position.set(0, -73, 230); floor.name = 'floor'; group.add(floor);
  return { group, table, wall, floor, U };
}
