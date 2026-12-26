/* Stock Agent · morning light, and the lens it is seen through.

   Everything on the table is lit by the same two things:
     the sun, through a window with bars on the left. Its shadows are sharp where a thing touches the paper and soft
     further up, because the light is a little wide (a depth picture from the sun, read the way the eye expects it);
     the room, which is one small panorama: it fills the shadows and it is what metal, enamel, glass and wet ink reflect.
   Every surface hands on its colour and how far it is out of focus; three small passes turn that into the picture. */

import { THREE, NOISE, clamp } from '../lab/kit.js';

/* the panorama comes from the kit's environment(); these are its measures, so that hand-written materials can read it too */
const PANORAMA = '#define ENVMAP_TYPE_CUBE_UV\n#define CUBEUV_TEXEL_WIDTH 0.0013020833\n#define CUBEUV_TEXEL_HEIGHT 0.0009765625\n#define CUBEUV_MAX_MIP 8.0\n';

export const LIGHT = (taps) => NOISE + /* glsl */`
uniform vec3 uSun,uSunC;                 // towards the sun; its colour
uniform vec4 uPane,uBars;                // the window as it falls on the table: middle, start, width and depth of one pane; half the bars, softness, how many panes across (half)
uniform vec4 uSlat;                      // light only between two slats of the blind: middle (x on the table), half width, softness, how much
uniform vec4 uGlass;                     // the reading lens: its middle, its radius (0 = not there)
uniform vec4 uLens;                      // focus distance, strength, sharp depth to spare
uniform highp sampler2D tShade; uniform mat4 uShadeM; uniform vec4 uShadeI; uniform vec3 uShadeX,uShadeY;      // the picture from the sun: its width and depth in cm, how wide the light is, bias
/* bright things are squeezed, so that their edges come out smooth; the fourth number is how far out of focus this point is */
vec4 film(vec3 c, float blur){ c=min(max(c,vec3(0.)),vec3(8.)); return vec4(c/(1.+max(c.r,max(c.g,c.b))),blur); }
float lens(float dist){ float c=(dist-uLens.x)/max(dist,1e-3); return clamp(sign(c)*max(abs(c)-uLens.z,0.)*uLens.y,-1.,1.); }
/* the window: follow the ray down to the table, there the bars are a plain pattern */
float window_(vec3 P){ vec2 q=P.xz-uSun.xz/uSun.y*P.y; float a=q.y-q.x*(uSun.z/uSun.x)-uPane.x, b=q.x-uPane.y, s=uBars.z;
  vec2 u=vec2(a/uPane.z,b/uPane.w), d=(.5-abs(fract(u+.5)-.5))*uPane.zw; float edge=uBars.w*uPane.z-abs(a);
  float bars=smoothstep(uBars.x-s,uBars.x+s,d.x)*smoothstep(uBars.y-s*1.5,uBars.y+s*1.5,d.y); bars*=smoothstep(-s,s*1.4,edge); return bars*mix(1.,smoothstep(uSlat.y+uSlat.z,uSlat.y-uSlat.z,abs(q.x-uSlat.x)),uSlat.w); }
/* a lens gathers the light that falls through it: a bright spot, and a dark ring where the light is missing */
float gather(vec3 P){ if(uGlass.w<=0.||P.y>uGlass.y) return 1.; vec3 Q=P+uSun*((uGlass.y-P.y)/uSun.y); float d=length(Q.xz-uGlass.xz)/uGlass.w; if(d>1.05) return 1.; float in_=smoothstep(.74,.60,d); return mix(mix(.10,1.,smoothstep(.97,1.05,d)),1.75-.35*smoothstep(.0,.6,d)*(1.-smoothstep(.5,.62,d)),in_); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec2 spiral(float i, float n, float turn){ float a=i*2.39996323+turn; return vec2(cos(a),sin(a))*sqrt((i+.5)/n); }
/* does the sun reach P, or is something in the way? */
float open_(vec3 P, vec3 N){ vec3 c=(uShadeM*vec4(P,1.)).xyz; vec2 m=min(c.xy,1.-c.xy); if(min(m.x,m.y)<.004||c.z>1.) return 1.;
  vec3 n=vec3(dot(N,uShadeX),dot(N,uShadeY),dot(N,uSun)); if(n.z<=.01) return 0.; vec2 k=clamp(n.xy/n.z,-6.,6.);
  float turn=ign(gl_FragCoord.xy)*6.2831853, reach=uShadeI.z*24., s=0., w=0.;
  for(int i=0;i<${taps[0]};i++){ vec2 o=spiral(float(i),${taps[0]}.,turn)*reach; float g=(c.z-texture2D(tShade,c.xy+o/uShadeI.x).r)*uShadeI.y+dot(k,o)-uShadeI.w; if(g>0.){ s+=g; w+=1.; } }
  if(w<.5) return 1.; float r=clamp(s/w*uShadeI.z,uShadeI.x*.0009,reach), l=0.;
  for(int i=0;i<${taps[1]};i++){ vec2 o=spiral(float(i),${taps[1]}.,turn)*r; l+=step((c.z-texture2D(tShade,c.xy+o/uShadeI.x).r)*uShadeI.y+dot(k,o)-uShadeI.w,0.); }
  return mix(1.,l/${taps[1]}.,smoothstep(.004,.03,min(m.x,m.y))); }
`;

export const ROOM = PANORAMA + '#include <cube_uv_reflection_fragment>\n' + /* glsl */`
uniform sampler2D tRoom;
vec3 room(vec3 r, float rough){ return textureCubeUV(tRoom,r,rough).rgb; }      // what a surface sees in the direction r
`;

export const DUSK = 0.19;                                                             // on anything darker than this, ivory letters read better than ink
export function createLook(S, { phone = false } = {}) {
  const { renderer, scene, camera } = S, W = new THREE.Scene(), HF = THREE.HalfFloatType, taps = phone ? [6, 9] : [10, 18], GLSL = LIGHT(taps);

  /* ------------------------------------------------ the picture from the sun */
  const size = phone ? 1024 : 2048, depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType), shadeT = new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  depth.minFilter = depth.magFilter = THREE.NearestFilter;
  const sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200), CASTS = 3; sunCam.layers.set(CASTS);
  const G = {
    uSun: { value: new THREE.Vector3(-0.8, 0.5, -0.2).normalize() }, uSunC: { value: new THREE.Vector3(1, 1, 1) }, uPane: { value: new THREE.Vector4(0, 0, 40, 60) }, uBars: { value: new THREE.Vector4(1.6, 2.4, 2, 1.5) }, uSlat: { value: new THREE.Vector4(0, 5, 1, 0) }, uGlass: { value: new THREE.Vector4(0, 0, 0, 0) },
    uLens: { value: new THREE.Vector4(100, 0, 0.02, 0) }, tShade: { value: depth }, uShadeM: { value: new THREE.Matrix4() }, uShadeI: { value: new THREE.Vector4(100, 200, 0.03, 0.05) }, uShadeX: { value: new THREE.Vector3() }, uShadeY: { value: new THREE.Vector3() },
    tRoom: { value: null },
  };
  const BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), v = new THREE.Vector3(), c3 = new THREE.Vector3();
  const blackout = new THREE.ShaderMaterial({ side: THREE.DoubleSide, fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }', vertexShader: 'void main(){ vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\n p=instanceMatrix*p;\n#endif\n gl_Position=projectionMatrix*modelViewMatrix*p; }' });
  /* point the sun's camera at a place on the table, `wide` cm across */
  function aim(x, y, z, wide, deep = 160) {
    const s = G.uSun.value; sunCam.up.set(0, 1, 0); sunCam.left = sunCam.bottom = -wide / 2; sunCam.right = sunCam.top = wide / 2; sunCam.near = 0; sunCam.far = deep;
    sunCam.position.copy(s).multiplyScalar(deep * 0.55); sunCam.lookAt(0, 0, 0); sunCam.updateMatrixWorld();
    const X = G.uShadeX.value.setFromMatrixColumn(sunCam.matrixWorld, 0), Y = G.uShadeY.value.setFromMatrixColumn(sunCam.matrixWorld, 1), step = wide / size * 8;
    c3.set(x, y, z); const a = Math.round(c3.dot(X) / step) * step, b = Math.round(c3.dot(Y) / step) * step, d = c3.dot(s); c3.copy(X).multiplyScalar(a).addScaledVector(Y, b).addScaledVector(s, d);      // in steps of whole points, or the edges would crawl
    sunCam.position.copy(s).multiplyScalar(deep * 0.55).add(c3); sunCam.updateProjectionMatrix(); sunCam.updateMatrixWorld();
    G.uShadeM.value.copy(BIAS).multiply(sunCam.projectionMatrix).multiply(sunCam.matrixWorldInverse.copy(sunCam.matrixWorld).invert()); G.uShadeI.value.x = wide; G.uShadeI.value.y = deep; G.uShadeI.value.w = 0.02 + wide / size * 1.2;
  }
  function shade() { const o = W.overrideMaterial; W.overrideMaterial = blackout; renderer.setRenderTarget(shadeT); renderer.clear(); renderer.render(W, sunCam); W.overrideMaterial = o; renderer.setRenderTarget(null); }
  /* what throws a shadow */
  const casts = (obj) => { obj.traverse((o) => o.layers.enable(CASTS)); return obj; };

  /* -------------------------------------------------------------- surfaces */
  const lit = { ...G };
  /* hand-written material; gets the light, and the room if it asks for it */
  const glsl = (vertexShader, fragmentShader, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader: GLSL + ROOM + fragmentShader, uniforms: { ...lit, ...uniforms }, toneMapped: false, ...extra });
  /* everything solid: metal, enamel, plastic. One short shader for all of them, because every shader a visitor's graphics card has not seen yet costs time.
     { color, metal, rough, coat, coatRough, env,
       brush: fine lines in the metal; 1 = along x of the object, 4, 5 = in circles round its y or x axis,
       dim: places the room reaches less; 1 = under the head of the machine, 2 = behind its glass,
       map: a picture that colours it, and glows with it (glow) } */
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  const SOLID_V = /* glsl */`varying vec3 vP,vN,vO,vC; varying vec2 vU; void main(){ vO=position; vU=uv; vec4 p=vec4(position,1.); vec3 n=normal; vC=vec3(1.);
    #ifdef USE_INSTANCING
      p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vC=instanceColor;
    #endif
    vec4 w=modelMatrix*p; vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const SOLID_F = /* glsl */`varying vec3 vP,vN,vO,vC; varying vec2 vU; uniform vec3 uBase; uniform vec4 uFeel,uKind; uniform sampler2D tMap;       // metal, roughness, coat, its roughness; brush, dim, room, glow
    float D_V(vec3 N, vec3 V, vec3 L, float r){ vec3 H=normalize(L+V); float a=r*r, a2=a*a, nh=max(dot(N,H),0.), nl=max(dot(N,L),0.), nv=max(dot(N,V),1e-3), d=nh*nh*(a2-1.)+1.; return a2/(d*d)*.5/max(nl*sqrt(a2+(1.-a2)*nv*nv)+nv*sqrt(a2+(1.-a2)*nl*nl),1e-4); }
    vec2 share(float nv, float r){ vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; return vec2(-1.04,1.04)*a+q.zw; }        // how much of the room a rough surface mirrors (Lazarov, Karis)
    void main(){ vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; vec3 S_=normalize(vN), N=S_, base=uBase*vC, e=max(abs(dFdx(S_)),abs(dFdy(S_))); float metal=uFeel.x, soft=max(e.x,max(e.y,e.z)), rough=uFeel.y, k=1.;
      vec3 m=texture2D(tMap,vU).rgb; base*=m;
      if(uKind.x>.5){ vec2 g=vec2(vO.y+vO.z,vO.x); vec3 side=vec3(0.,1.,1.); if(uKind.x>4.5){ g=vec2(length(vO.yz),atan(vO.z,vO.y)*3.); side=normalize(vec3(0.,vO.yz)+1e-4); } else if(uKind.x>3.5){ g=vec2(length(vO.xz),atan(vO.z,vO.x)*3.); side=normalize(vec3(vO.x,0.,vO.z)+1e-4); }
        float f=fwidth(g.x)*46., q=exp(-f*f*.6), n=(vn(vec2(g.x*46.,g.y*1.1))-.5)+.7*(vn(vec2(g.x*121.,g.y*2.3))-.5)*exp(-f*f*3.); N=normalize(N+side*n*.10*q); rough=min(1.,rough+.10*(1.-q)); }
      if(uKind.y>1.5) k=mix(.72,1.05,smoothstep(-18.6,-10.,vP.z)); else if(uKind.y>.5){ k=vP.y>10.6||vP.z>-6.?1.:mix(.10,1.,smoothstep(-12.6,-7.,vP.z)); if(vP.y<7.6&&vP.z<12.) k*=mix(.55,1.,smoothstep(0.,7.6,vP.y)); }
      rough=min(max(rough,.0525)+soft,1.); float sunny=dot(S_,uSun)>0.?window_(vP)*open_(vP+S_*.04,S_):0., nv=max(dot(N,V),1e-3), nl=max(dot(N,uSun),0.); vec3 f0=mix(vec3(.04),base,metal), R=reflect(-V,N); vec2 ab=share(nv,rough);
      vec3 c=base*(1.-metal)*(uSunC*nl*sunny+room(N,1.)*k*uKind.z)+room(normalize(mix(R,N,rough*rough)),rough)*(f0*ab.x+ab.y)*mix(k,1.,.25)*uKind.z;
      if(sunny*nl>0.) c+=uSunC*sunny*nl*D_V(N,V,uSun,rough)*(f0+(1.-f0)*pow(1.-max(dot(V,normalize(uSun+V)),0.),5.));
      if(uFeel.z>0.){ float r=min(max(uFeel.w,.0525)+soft,1.), nc=max(dot(S_,V),1e-3); vec2 cd=share(nc,r); float f=uFeel.z*(.04*cd.x+cd.y); c*=1.-uFeel.z*(.04+.96*pow(1.-nc,5.)); c+=room(normalize(mix(reflect(-V,S_),S_,r*r)),r)*f*mix(k,1.,.35)*uKind.z; float ns=max(dot(S_,uSun),0.); if(sunny*ns>0.) c+=uSunC*sunny*ns*D_V(S_,V,uSun,r)*.05*uFeel.z; }
      c+=m*vec3(1.,.87,.62)*uKind.w;
      gl_FragColor=film(c,lens(dist)); }`;
  function solid({ color = 0xffffff, metal = 0, rough = 0.5, coat = 0, coatRough = 0.1, env = 1, brush = 0, dim = 0, glow = 0, map = null } = {}) {
    const m = glsl(SOLID_V, SOLID_F, { uBase: { value: new THREE.Color(color) }, uFeel: { value: new THREE.Vector4(metal, rough, coat, coatRough) }, uKind: { value: new THREE.Vector4(brush, dim, env, glow) }, tMap: { value: map || white } }); return m;
  }
  /* things in front of others that let light through leave the focus of what is behind them alone */
  const CLEAR = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

  /* ----------------------------------------------------------- focus, passes */
  const rt = (o) => new THREE.WebGLRenderTarget(4, 4, { type: HF, ...o }), full = rt({ samples: 4 }), half = rt({ depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), soft = rt({ depthBuffer: false });
  const fcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fs = new THREE.Scene(), fq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fq.frustumCulled = false; fs.add(fq);
  const screen = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const px = { value: new THREE.Vector2() }, hp = { value: new THREE.Vector2() }, reach = { value: 20 };
  const OPEN = 'vec4 open_(vec4 c){ return vec4(c.rgb/max(1.-max(c.r,max(c.g,c.b)),.11),c.a); } ';
  const downM = screen(`uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv; ${OPEN}void main(){ vec4 a=texture2D(tSrc,vUv+uPx*vec2(-.5,-.5)),b=texture2D(tSrc,vUv+uPx*vec2(.5,-.5)),c=texture2D(tSrc,vUv+uPx*vec2(-.5,.5)),d=texture2D(tSrc,vUv+uPx*vec2(.5,.5));
    vec4 s=(a+b+c+d)*.25; float m=min(min(a.a,b.a),min(c.a,d.a)); gl_FragColor=vec4(open_(s).rgb,m<0.?m:s.a); }`, { tSrc: { value: full.texture }, uPx: px });
  const TAPS = phone ? 34 : 56;
  const softM = screen(`uniform sampler2D tSrc; uniform vec2 uPx; uniform float uR; varying vec2 vUv; void main(){ vec4 c=textureLod(tSrc,vUv,0.); float r0=abs(c.a)*uR, w=1., near=0., lod=clamp(log2(uR*.30),0.,2.2), turn=(mod(floor(gl_FragCoord.x),2.)+2.*mod(floor(gl_FragCoord.y),2.))*.6; vec3 s=c.rgb;
    for(int i=0;i<${TAPS};i++){ float f=float(i)+.5, r=sqrt(f/${TAPS}.)*uR, a=f*2.39996323+turn; vec4 q=textureLod(tSrc,vUv+vec2(cos(a),sin(a))*r*uPx,min(lod,max(0.,log2(r*.34+.3)))); float rs=abs(q.a)*uR; if(q.a>c.a) rs=min(rs,r0*1.6); float m=smoothstep(r-1.2,r+1.2,rs); s+=q.rgb*m; w+=m; near+=m*step(q.a,-.015); }
    gl_FragColor=vec4(s/w,clamp(near*2.6/${TAPS}.,0.,1.)); }`, { tSrc: { value: half.texture }, uPx: hp, uR: reach });
  /* a point on an edge belongs to the sharper of its neighbours, or every outline in focus would turn into steps */
  const show = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), screen(`uniform sampler2D tSharp,tSoft; uniform vec2 uPx; uniform float uR; varying vec2 vUv; ${OPEN}float c(float x,float y){ return abs(texture2D(tSharp,vUv+vec2(x,y)*uPx).a); }
    void main(){ vec2 h=uPx; vec4 a=texture2D(tSharp,vUv), b=(texture2D(tSoft,vUv+h)+texture2D(tSoft,vUv-h)+texture2D(tSoft,vUv+vec2(h.x,-h.y))+texture2D(tSoft,vUv+vec2(-h.x,h.y)))*.25; float own=abs(a.a), lo=own, hi=own;
      float front=a.a; for(int i=0;i<9;i++){ if(i==4) continue; float z=texture2D(tSharp,vUv+vec2(float(i%3)-1.,float(i/3)-1.)*uPx).a, q=abs(z); front=min(front,z); lo=min(lo,q); hi=max(hi,q); } float m=mix(lo,own,smoothstep(.86,.97,own/max(hi,1e-4))); if(front<-.015) m=max(m,-front);
      gl_FragColor=vec4(mix(open_(a).rgb,b.rgb,max(smoothstep(.45,2.2,m*uR),b.a)),1.); }`,
    { tSharp: { value: full.texture }, tSoft: { value: soft.texture }, uPx: px, uR: reach })); show.frustumCulled = false; show.renderOrder = 999; scene.add(show);
  const buf = new THREE.Vector2(); let bw = 0, bh = 0;
  function fit() { renderer.getDrawingBufferSize(buf); if (buf.x === bw && buf.y === bh) return; bw = buf.x; bh = buf.y; full.setSize(bw, bh); half.setSize(bw >> 1, bh >> 1); soft.setSize(bw >> 1, bh >> 1); px.value.set(1 / bw, 1 / bh); hp.value.set(1 / (bw >> 1), 1 / (bh >> 1)); reach.value = bh * 0.5 * 0.026; }
  const pass = (m, t) => { fq.material = m; renderer.setRenderTarget(t); renderer.render(fs, fcam); };
  /* again: the shadows have moved; moved: the camera has */
  function picture(background, again = true, moved = true) {
    fit(); if (again) shade();
    renderer.setRenderTarget(full); renderer.setClearColor(background, 1); renderer.clear(); renderer.render(W, camera); pass(downM, half); pass(softM, soft); renderer.setRenderTarget(null);
    seen = true; if (moved) { clearTimeout(rest); rest = setTimeout(ask, 180); }      // only when the picture has come to rest: an answer from a busy card holds up the page
  }

  /* The page asks how bright the picture is behind some of its words, so that they can turn from ink to ivory. A few points of the picture, toned as
     they will appear, are read back once it stands still */
  const SPOTS = 2, NX = 16, NY = 6, probe = new THREE.WebGLRenderTarget(NX, NY * SPOTS, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), spots = Array.from({ length: SPOTS }, () => new THREE.Vector4()), gl = renderer.getContext(), pixels = new Uint8Array(NX * NY * SPOTS * 4); let tell = null, asked = false, newer = false, pack = null, rest = 0, seen = false;
  const probeM = screen(`uniform sampler2D tSrc; uniform vec4 uSpot[${SPOTS}]; varying vec2 vUv;
    void main(){ float r=vUv.y*${SPOTS}., i=floor(r); vec4 s=uSpot[int(i)]; vec2 u=mix(s.xy,s.zw,vec2(vUv.x,r-i)), q=u-.5; vec3 c=texture2D(tSrc,u).rgb*(1.-dot(q,q)*.20)*${(renderer.toneMappingExposure / 0.6).toFixed(4)};
      c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c; gl_FragColor=vec4(sqrt(clamp(dot(c,vec3(.2126,.7152,.0722)),0.,1.)),0.,0.,1.); }`, { tSrc: { value: soft.texture }, uSpot: { value: spots } });
  function ask() {
    if (!tell || !seen) return; if (asked) { newer = true; return; } asked = true; newer = false; if (!pack) pack = gl.createBuffer(); pass(probeM, probe); renderer.setRenderTarget(probe);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack); gl.bufferData(gl.PIXEL_PACK_BUFFER, pixels.length, gl.STREAM_READ); gl.readPixels(0, 0, NX, NY * SPOTS, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); renderer.setRenderTarget(null);
    const look = async () => { await S.drawn(); if (gl.isContextLost()) return;                  // asked while the card is busy, the answer would hold up the page
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); asked = false; if (newer) return ask();      // the picture has changed meanwhile
      tell(spots.map((_, i) => { const v = []; for (let k = 0; k < NX * NY; k++) { const q = pixels[(i * NX * NY + k) * 4] / 255; v.push(q * q); } v.sort((a, b) => a - b); return [v[Math.round(v.length * 0.06)], v[Math.round(v.length * 0.94) - 1], v.filter((x) => x < DUSK).length / v.length]; })); };      // the darkest and the brightest there, without the outliers, and how much of it is dark
    setTimeout(look, 24);
  }
  /* rects: places [left, top, right, bottom] in 0…1 of the screen from its top left corner; fn gets [darkest, brightest, share of the dark] of each, 0…1 */
  function watch(rects, fn) { rects.forEach(([l, t, r, b], i) => spots[i] && spots[i].set(l, 1 - b, r, 1 - t)); tell = fn; ask(); }

  return { W, G, GLSL, watch, ask, sunCam, aim, shade, casts, glsl, solid, CLEAR, picture, fit, full, half, soft, passes: [[downM, half], [softM, soft], [probeM, probe]], show, pass, fs, fcam, fq, blackout, shadeT, camera };
}
