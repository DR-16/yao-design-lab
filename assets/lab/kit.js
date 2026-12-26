/* Yao Design Lab · the stage every 3D page is built on.

   A scene file asks for a stage, fills it with things, and hands back one function:
     const S = createStage(canvas, { … });  …build…
     return S.run((dt, now) => { …move camera and things for now.t / now.e…; return { …how to draw… }; });

   What the stage takes care of, so that no page has to:
   · one HDR picture per frame: sharp edges, soft glow around bright things, film grain, ACES colour
   · an optional background layer (BG) that can be thrown out of focus, like a lens does
   · optional shafts of light that leave a bright point on screen, like dust in a lamp's beam
   · an optional mirror in the plane y = 0 (polished stone, glass, water), blurred by the surface
   · a fixed budget of pixels per frame whatever the screen, lowered by itself on slow machines
   · nothing is drawn while nothing moves; 30 frames a second while nobody scrolls
   · everything is compiled in the background and drawn once unseen, a few things at a time, so a page never freezes on open,
     not even on a machine that sees it for the first time */

import * as THREE from 'three';
export { THREE };

export const PI = Math.PI;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };                 // soft start, soft stop
export const glide = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };   // softer: for cameras
export const V2 = (a) => a.map(([x, y]) => new THREE.Vector2(x, y));
export const V3 = (a) => a.map(([x, y, z]) => new THREE.Vector3(x, y, z));

/* layers: FG is the picture itself; BG is drawn first and can blur; MIRROR is what the mirror sees */
export const FG = 0, BG = 1, MIRROR = 2;

export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
`;

/* materials worth having everywhere, painted once on the GPU: S.bake(w, h, SURFACE.walnut) */
export const SURFACE = {
  walnut: `
    vec2 p=vUv*vec2(3.,3.);                                   // grain runs along x
    float warp=fbm(vec2(p.x*.42,p.y*1.3))*1.5+fbm(vec2(p.x*1.6+7.,p.y*4.))*.22;
    float ph=p.y*7.5+warp*4.6, ring=pow(fract(ph),3.5), wide=.5+.5*sin(ph*.9+1.7);
    float fibre=fbm(vec2(p.x*3.5,p.y*150.)), fleck=vn(vec2(p.x*26.,p.y*420.));
    float pore=smoothstep(.70,.95,vn(vec2(p.x*15.,p.y*330.)))*smoothstep(.35,.75,vn(vec2(p.x*2.,p.y*9.)));
    c=mix(vec3(.118,.052,.025),vec3(.200,.097,.047),smoothstep(.2,.8,wide*.55+fibre*.6));
    c*=1.-.52*ring; c*=.86+.28*fleck; c*=1.-.55*pore;`,
  blackMarble: `
    vec2 p=vUv*6.;
    vec2 q=p+1.7*vec2(fbm(p*.55+3.1),fbm(p*.55+9.7));
    float a=abs(fbm(q*.72+2.)*2.-1.), b=abs(fbm(q*1.7+31.)*2.-1.);
    float v1=pow(1.-smoothstep(0.,.020,a),1.6)*smoothstep(.44,.60,fbm(p*.6+20.));
    float v2=pow(1.-smoothstep(0.,.013,b),1.6)*smoothstep(.50,.64,fbm(p*.9+50.));
    float cl=fbm(p*1.5+8.);
    c=mix(vec3(.0042,.0036,.0046),vec3(.0150,.0125,.0155),cl*cl*1.5);
    c+=vec3(.46,.29,.13)*v1*.62+vec3(.46,.36,.25)*v2*.26;`,
};

export function createStage(canvas, {
  phone = false, still = false, assets = '',
  fov = 35, near = 0.3, far = 140,
  budget = phone ? 1.5e6 : 3.0e6,             // pixels per frame
  exposure = 1.06, bloom = 0.27, glowFrom = 1.05, vignette = 0.62, blacks = [0.0040, 0.0014, 0.0075],
  clear = 0x060309, mirrorClear = 0x030105, planeY = 0, shadows = true,
  smooth = 4,                                 // samples per pixel; 0 for a page that only hands over a picture of its own that is smooth already
} = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!renderer.capabilities.isWebGL2 || (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')))
    throw new Error('no float render targets');
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.debug.checkShaderErrors = navigator.webdriver === true && !/[?&]live\b/.test(location.search);      // asking the driver for errors stalls the first use of every shader; only in automatic tests (add ?live to measure what visitors feel)
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, near, far);

  /* shared by every hand-lit (glsl) material: the colour of the light and how far it is up */
  const U = { warm: { value: new THREE.Color(1, 0.59, 0.29) }, level: { value: 1 }, time: { value: 0 } };
  const lit = [];                                   // [material, envMapIntensity at full light]

  /* ---------------------------------------------------------------- passes */
  const HF = THREE.HalfFloatType;
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsScene = new THREE.Scene();
  const fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsQuad.frustumCulled = false; fsScene.add(fsQuad);
  const FSV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const fsMat = (fragmentShader, uniforms = {}, extra = {}) =>
    new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
  const pass = (mat, target) => { fsQuad.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); };

  /* paint a texture once on the GPU: body sets vec3 c from vUv (linear colour), NOISE is available.
     While a scene is being built nothing is painted yet: you get the empty texture at once, its painter's shader is compiled in the
     background with all the others, and warm() paints. For things that are added while the page is already running, say
     later(true), build, later(false), and then await baked(…). */
  let postponed = true; const waiting = [];
  const later = (yes) => { postponed = yes; };
  const ask = (obj, target, cam = camera, host = null) => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.compile(obj, cam, host); renderer.setRenderTarget(was); };      // order shaders; they are made in the background
  function bake(w, h, body, { colorSpace = THREE.SRGBColorSpace, wrap = THREE.MirroredRepeatWrapping } = {}) {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: wrap, wrapT: wrap, anisotropy: aniso, depthBuffer: false, colorSpace });
    const m = fsMat(NOISE + `varying vec2 vUv; void main(){ vec3 c; ${body} gl_FragColor=vec4(c,1.); }`, {}, { toneMapped: false });
    const paint = () => { pass(m, rt); renderer.setRenderTarget(null); m.dispose(); };
    if (postponed) { fsQuad.material = m; ask(fsScene, rt, fsCam); waiting.push(paint); } else paint();
    return rt.texture;
  }

  /* --------------------------------------------------------------- helpers */
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;      // same "random" picture on every visit
  const add = (geo, mat, parent = scene, cast = true, recv = true) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; parent.add(m); return m;
  };
  const std = (o, env = 1) => { const m = new THREE.MeshStandardMaterial(o); m.envMapIntensity = env; lit.push([m, env]); return m; };
  const phys = (o, env = 1) => { const m = new THREE.MeshPhysicalMaterial(o); m.envMapIntensity = env; lit.push([m, env]); return m; };
  const envLevel = (k) => { for (const [m, e] of lit) m.envMapIntensity = e * k; };
  const glsl = (vertexShader, fragmentShader, uniforms = {}, extra = {}) =>
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uWarm: U.warm, uLevel: U.level, uTime: U.time, ...uniforms }, ...extra });
  const onLayers = (obj, ...ls) => { obj.traverse((o) => { o.layers.disableAll(); ls.forEach((l) => o.layers.enable(l)); }); return obj; };
  /* many copies of one thing: list = [[x, y, z, scale | [sx, sy, sz], rotY], …] */
  function instances(geo, mat, list, parent = scene) {
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
    list.forEach(([x, y, z, s = 1, r = 0], i) => { o.position.set(x, y, z); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); o.rotation.set(0, r, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.frustumCulled = false; parent.add(m); return m;
  }
  /* world-sized texture coordinates on a box, so wood grain is never stretched */
  function boxUV(geo, s, grainX = true) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let u, v;
      if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (az >= ax) { u = p.getX(i); v = p.getY(i) + 2.3; } else { u = p.getZ(i); v = p.getY(i) + 4.1; }
      uv.setXY(i, (grainX ? u : v) * s + 0.5, (grainX ? v : u) * s + 0.5);
    }
    return geo;
  }
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const loader = new THREE.TextureLoader();
  /* a crop of an image, in 0…1 from its top left corner */
  const picture = (url, [x0, y0, x1, y1] = [0, 0, 1, 1]) => {
    const t = loader.load(assets + url, () => { dirty = true; });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    t.repeat.set(x1 - x0, y1 - y0); t.offset.set(x0, 1 - y1);
    return t;
  };
  /* what metal and glass reflect: a small dark room with a few glowing panels.
     paint(panel) with panel(hex, strength, width, height, x, y, z); every panel faces the middle */
  function environment(paint, background = 0x050208, blur = 0.02) {
    const env = new THREE.Scene(); env.background = new THREE.Color(background);
    paint((hex, k, w, h, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    });
    const pm = new THREE.PMREMGenerator(renderer), clean = () => { pm.dispose(); env.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); };
    if (!postponed || !pm._allocateTargets) { scene.environment = pm.fromScene(env, blur).texture; clean(); return; }
    /* the empty picture first, so that every material can be compiled for it; its own three shaders are ordered now and it is painted in warm() */
    pm._setSize(256); const target = pm._allocateTargets(); target.depthBuffer = true; pm._allocateTargets = () => target; scene.environment = target.texture;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false })), blurred = new THREE.Mesh(walls.geometry, pm._blurMaterial);
    for (const o of [env, walls, blurred]) ask(o, target, fsCam);
    waiting.push(() => { pm.fromScene(env, blur); walls.geometry.dispose(); walls.material.dispose(); clean(); });
  }
  /* lights are seen by every layer; a spot can cast one soft shadow */
  const light = (l) => { l.layers.enableAll(); scene.add(l); if (l.target) scene.add(l.target); return l; };
  function spot(color, power, at, to, angle = 0.56, { shadow = false, penumbra = 0.95, near = 1, far = 40, size = phone ? 1024 : 2048, radius = 2.6 } = {}) {
    const l = new THREE.SpotLight(color, power, 0, angle, penumbra, 2); l.position.set(...at); l.target.position.set(...to);
    if (shadow) { l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.camera.near = near; l.shadow.camera.far = far; l.shadow.bias = -0.0009; l.shadow.normalBias = 0.02; l.shadow.radius = radius; }
    return light(l);
  }

  /* -------------------------------------------------------------- pictures */
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, ...o });
  const MIP = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter };
  const behind = phone ? 0 : smooth, rtMain = rt({ samples: smooth }), rtBg = rt({ samples: behind, ...MIP }), rtSoft = rt({ depthBuffer: false }), rtRefl = rt({ samples: smooth, ...MIP });      // the mirror is drawn like the main picture, because for another kind of picture the graphics card would make every shader a second time
  const glow = Array.from({ length: 5 }, () => rt({ depthBuffer: false })), rtRay = [rt({ depthBuffer: false }), rt({ depthBuffer: false })];
  let useBack = false, useMirror = false, useRays = false;            // allocated only if a page really uses them

  const bgMat = fsMat(`uniform sampler2D tSharp,tSoft; uniform float uMix; varying vec2 vUv;
    void main(){ gl_FragColor=vec4(mix(texture2D(tSharp,vUv).rgb,texture2D(tSoft,vUv).rgb,uMix),1.); }`,
    { tSharp: { value: rtBg.texture }, tSoft: { value: rtSoft.texture }, uMix: { value: 0 } });
  bgMat.vertexShader = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }';
  const bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat); bgQuad.frustumCulled = false; bgQuad.renderOrder = -1000; bgQuad.visible = false; scene.add(bgQuad);

  const softMat = fsMat(`uniform sampler2D tSrc; uniform vec2 uPx; uniform float uR; varying vec2 vUv;
    void main(){ vec3 s=vec3(0.); float ws=0., lod=max(0.,log2(uR*.62));
      for(int i=0;i<44;i++){ float f=float(i)+.5, r=sqrt(f/44.)*uR, a=f*2.39996323; vec3 c=textureLod(tSrc,vUv+vec2(cos(a),sin(a))*r*uPx,lod).rgb;
        float w=1.+1.6*dot(c,vec3(.3,.5,.2)); s+=c*w; ws+=w; } gl_FragColor=vec4(s/ws,1.); }`,
    { tSrc: { value: rtBg.texture }, uPx: { value: new THREE.Vector2() }, uR: { value: 1 } });
  const downMat = fsMat(`uniform sampler2D tSrc; uniform vec2 uPx; uniform float uFirst; varying vec2 vUv;
    vec3 g(vec2 o){ vec3 c=texture2D(tSrc,vUv+o*uPx).rgb; if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-${glowFrom.toFixed(3)})/max(l,1e-4); c=min(c,vec3(9.)); } return c; }
    void main(){ gl_FragColor=vec4((g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))*.125+g(vec2(0.))*.5,1.); }`,
    { tSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
  const upMat = fsMat(`uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv; vec3 g(float x,float y){ return texture2D(tSrc,vUv+vec2(x,y)*uPx).rgb; }
    void main(){ gl_FragColor=vec4((g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.)+2.*(g(0.,-1.)+g(0.,1.)+g(-1.,0.)+g(1.,0.))+4.*g(0.,0.))/16.,1.); }`,
    { tSrc: { value: null }, uPx: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
  const rayMat = fsMat(`uniform sampler2D tSrc; uniform vec2 uAt; uniform float uStep,uFade; varying vec2 vUv;
    void main(){ vec2 d=(uAt-vUv)*uStep, p=vUv; vec3 s=vec3(0.); float w=1.,ws=0.; for(int i=0;i<8;i++){ s+=texture2D(tSrc,p).rgb*w; ws+=w; w*=uFade; p+=d; } gl_FragColor=vec4(s/ws,1.); }`,
    { tSrc: { value: null }, uAt: { value: new THREE.Vector2() }, uStep: { value: 0.1 }, uFade: { value: 0.9 } });
  const outMat = fsMat(NOISE + `uniform sampler2D tSrc,tBloom,tRays; uniform float uSeed,uDim,uGlow,uRays; uniform vec3 uBlacks; varying vec2 vUv;
    void main(){ vec3 c=(texture2D(tSrc,vUv).rgb+texture2D(tBloom,vUv).rgb*uGlow+texture2D(tRays,vUv).rgb*uRays)*uDim; vec2 q=vUv-.5; c*=1.-dot(q,q)*${vignette.toFixed(3)}; c+=uBlacks;
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(h21(gl_FragCoord.xy+uSeed)-.5)*.016; }`,
    { tSrc: { value: rtMain.texture }, tBloom: { value: glow[0].texture }, uSeed: { value: 0 }, uDim: { value: 1 }, uGlow: { value: bloom }, tRays: { value: rtRay[1].texture }, uRays: { value: 0 }, uBlacks: { value: new THREE.Vector3(...blacks) } }, { toneMapped: true });

  /* ---------------------------------------------------- mirror in y = planeY */
  const refl = { tex: { value: rtRefl.texture }, m: { value: new THREE.Matrix4() }, k: { value: 0 }, lod: { value: 2 } };
  const mCam = new THREE.PerspectiveCamera(), look = new THREE.Vector3(), plane = new THREE.Plane(), q4 = new THREE.Vector4(), clip = new THREE.Vector4();
  const BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  function drawMirror() {
    look.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position); look.y = 2 * planeY - look.y;
    mCam.position.set(camera.position.x, 2 * planeY - camera.position.y, camera.position.z);
    mCam.up.set(0, 1, 0).applyQuaternion(camera.quaternion); mCam.up.y *= -1; mCam.far = camera.far;
    mCam.lookAt(look); mCam.projectionMatrix.copy(camera.projectionMatrix); mCam.updateMatrixWorld(); mCam.matrixWorldInverse.copy(mCam.matrixWorld).invert();
    refl.m.value.copy(BIAS).multiply(mCam.projectionMatrix).multiply(mCam.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(look.set(0, 1, 0), new THREE.Vector3(0, planeY, 0)).applyMatrix4(mCam.matrixWorldInverse);   // near plane = the surface, so nothing under it shows
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = mCam.projectionMatrix.elements;
    q4.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q4)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
    mCam.projectionMatrixInverse.copy(mCam.projectionMatrix).invert();
    mCam.layers.set(MIRROR); renderer.setRenderTarget(rtRefl); renderer.setClearColor(mirrorClear, 1); renderer.clear(); renderer.render(scene, mCam);
  }
  /* give a Standard/Physical material that mirror. base = reflection when you look straight down (stone .045, still water .03, lacquer .06) */
  function mirrored(material, { base = 0.045, stretch = 1 } = {}) {
    useMirror = !phone;
    material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { tRefl: refl.tex, uReflM: refl.m, uReflK: refl.k, uReflLod: refl.lod });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uReflM; varying vec4 vRefl;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvRefl=uReflM*modelMatrix*vec4(transformed,1.);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRefl; uniform float uReflK,uReflLod; varying vec4 vRefl;')
        .replace('#include <opaque_fragment>', `
          if(uReflK>.001 && vRefl.w>0.){
            vec2 q=vRefl.xy/vRefl.w; float nv=saturate(dot(normal,normalize(vViewPosition)));
            float fr=${base.toFixed(3)}+${(1 - base).toFixed(3)}*pow(1.-nv,5.); vec3 r=vec3(0.); float ws=0.;
            for(int i=-8;i<=8;i++){ float o=float(i); float w=exp(-o*o*.030); r+=min(textureLod(tRefl,q+vec2(0.,o*.0026*${stretch.toFixed(2)}*(1.+uReflLod*.5)),uReflLod+.4).rgb,vec3(1.5))*w; ws+=w; }
            outgoingLight+=r/ws*fr*uReflK*(1.-diffuseColor.r*.6)*smoothstep(.90,.99,dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz));   // flat top only: a bevel would sparkle
          }
          #include <opaque_fragment>`);
    };
    return material;
  }

  /* ------------------------------------------------------------------ size */
  let W = 1, H = 1, quality = 1, dirty = true, stacked = phone;
  function setSize(w, h, stack = stacked) {
    W = Math.max(1, w); H = Math.max(1, h); stacked = stack;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(budget * quality / (W * H)));
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    const pw = Math.max(2, Math.floor(W * dpr)), ph = Math.max(2, Math.floor(H * dpr));
    rtMain.setSize(pw, ph); glow.forEach((b, i) => b.setSize(Math.max(2, pw >> (i + 1)), Math.max(2, ph >> (i + 1))));
    if (useBack) { rtBg.setSize(pw, ph); rtSoft.setSize(pw >> 1, ph >> 1); softMat.uniforms.uPx.value.set(1 / (pw >> 1), 1 / (ph >> 1)); }
    if (useMirror) rtRefl.setSize(pw >> 1, ph >> 1);
    if (useRays) rtRay.forEach((b) => b.setSize(pw >> 2, ph >> 2));
    dirty = true;
  }

  /* ------------------------------------------------------------- one frame
     back    draw the BG layer behind everything      blur  0…1 how far it is out of focus
     mirror  0…1.5 strength of the mirror             lod   how rough the surface is (0 glass … 4 satin)
     dim     brightness of the whole picture          glow  strength of the halo around bright things
     rays    { at: Vector3 in the scene, k: strength, reach: 0…1 }   shafts of light leaving that point */
  let seedT = 0, stale = false;                      // stale: the shadows have to be drawn again, whatever the page says
  /* right after the page has opened, some things further on are not ready yet. Somebody who scrolls there at once does not see them for a moment; drawing them anyway would freeze the page */
  let lacking = null; const fine = new WeakSet(), fineSoft = new WeakSet();
  function leaveOut() {
    const out = []; (function walk(o) {
      if (!o.visible) return;
      if (o.material) {
        if (!fine.has(o)) { if (isShown(o)) fine.add(o); else { out.push([o, o.layers.mask]); o.layers.mask = 0; } }
        else if (behind !== smooth && o.layers.isEnabled(BG) && !fineSoft.has(o)) { if (isShown(o)) fineSoft.add(o); else { out.push([o, o.layers.mask]); o.layers.disable(BG); } }      // it moves into the blurred picture, but is only ready for the sharp one
      }
      o.children.forEach(walk);
    })(scene);
    lacking = out.map((x) => x[0]); return out;
  }
  const rayAt = new THREE.Vector3();
  function render({ back = false, blur = 0, mirror = 0, lod = 2, dim = 1, glow: g = bloom, shadow = true, rays = null } = {}) {
    if ((back && !useBack) || (rays && !useRays)) { useBack = useBack || back; useRays = useRays || !!rays; setSize(W, H); }
    if (stale) { stale = false; shadow = true; } const out = lacking && leaveOut();
    if (back) {
      camera.layers.set(BG); renderer.setRenderTarget(rtBg); renderer.setClearColor(clear, 1); renderer.clear(); renderer.render(scene, camera);
      if (blur > 0.01) { softMat.uniforms.uR.value = 1 + blur * rtSoft.height * 0.017; pass(softMat, rtSoft); }
      bgMat.uniforms.uMix.value = ease(blur, 0, 0.18);
    }
    if (useMirror && mirror > 0.001) { drawMirror(); refl.k.value = mirror; refl.lod.value = lod; } else refl.k.value = 0;
    bgQuad.visible = back;
    camera.layers.set(FG); renderer.shadowMap.needsUpdate = shadow;
    renderer.setRenderTarget(rtMain); renderer.setClearColor(clear, 1); renderer.clear(); renderer.render(scene, camera);
    bgQuad.visible = false;

    if (g > 0.001) {
      downMat.uniforms.uFirst.value = 1; let src = rtMain;
      for (const b of glow) { downMat.uniforms.tSrc.value = src.texture; downMat.uniforms.uPx.value.set(1 / src.width, 1 / src.height); pass(downMat, b); downMat.uniforms.uFirst.value = 0; src = b; }
      if (rays && rays.k > 0.001) {
        rayAt.copy(rays.at).project(camera); rayMat.uniforms.uAt.value.set(rayAt.x * 0.5 + 0.5, rayAt.y * 0.5 + 0.5); const reach = rays.reach ?? 0.6;
        rayMat.uniforms.uFade.value = 0.93; rayMat.uniforms.tSrc.value = glow[1].texture; rayMat.uniforms.uStep.value = reach / 8; pass(rayMat, rtRay[0]);
        rayMat.uniforms.tSrc.value = rtRay[0].texture; rayMat.uniforms.uStep.value = reach / 64; pass(rayMat, rtRay[1]);
      }
      renderer.autoClear = false;
      for (let i = glow.length - 2; i >= 0; i--) { upMat.uniforms.tSrc.value = glow[i + 1].texture; upMat.uniforms.uPx.value.set(1 / glow[i + 1].width, 1 / glow[i + 1].height); pass(upMat, glow[i]); }
      renderer.autoClear = true;
    }
    outMat.uniforms.uRays.value = rays ? rays.k : 0; outMat.uniforms.uGlow.value = g; outMat.uniforms.uDim.value = dim; outMat.uniforms.uSeed.value = still ? 0 : seedT % 7; pass(outMat, null); if (out) out.forEach(([o, m]) => { o.layers.mask = m; });
  }

  /* slide the picture sideways or up without turning the camera (lens shift), in fractions of the screen:
     view(0.2, 0) moves everything 20% to the left, view(0, 0.1) moves everything 10% up */
  function view(x = 0, y = 0) {
    camera.aspect = W / H;
    if (x || y) camera.setViewOffset(W, H, x * W, y * H, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }

  /* ------------------------------------------------------------------ loop
     step(dt, now) moves things and returns the options of render(), plus
       quiet: true   nothing moves by itself right now → stop drawing until someone scrolls
       every: n      when nobody scrolls, draw 60 / n pictures a second (default 2 → 30) */
  function run(step, { fonts = null, warmUp = null, follow = 5, whole = false, blurs = null } = {}) {        // follow: how closely the camera sticks to the scroll (4 slow and heavy … 8 direct); whole: the scene is needed in full before the first picture (it is photographed from inside, say); blurs: () => the things that move into the background layer later on
    const now = { t: 0, e: 0, moved: 0, clock: 0, W: 1, H: 1, aspect: 1.6, stacked, still, phone, active: true };
    let rested = null, goal = 0, goalE = 0, cur = null, curE = 0, on = false, raf = 0, last = 0, idle = 0, slow = 0, seen = 0, avg = 0, tried = 0, settled = false, carry = 0, coarser = false, opts = {};
    const frame = (dt, moved) => {
      Object.assign(now, { t: cur, e: curE, moved, W, H, aspect: W / H, stacked }); now.clock += dt; U.time.value = now.clock;
      opts = step(dt, now) || {}; render(opts);
    };
    function loop(ts) {
      raf = requestAnimationFrame(loop);
      const took = Math.min(0.25, (ts - last) / 1000 || 0.016), dt = Math.min(0.05, took); last = ts; seedT = ts * 0.001;
      if (coarser) { coarser = false; setSize(W, H); }           // a new size empties the canvas, so it has to happen right before a frame is drawn, never after
      if (cur === null) { cur = goal; curE = goalE; }
      const old = cur, oldE = curE, pull = still ? 1 : 1 - Math.exp(-dt * follow);
      cur += (goal - cur) * pull; curE += (goalE - curE) * pull;
      if (Math.abs(goal - cur) < 4e-5) cur = goal; if (Math.abs(goalE - curE) < 2e-4) curE = goalE;
      const moved = cur - old, active = moved !== 0 || curE !== oldE || dirty; now.active = active; if (Math.abs(moved) + Math.abs(curE - oldE) > 1.5e-4) lastMove = ts;      /* the last slow millimetres do not count */ idle = active ? 0 : idle + dt;
      if (!active && (still || opts.quiet)) return;
      // nobody scrolls: 30 pictures a second (or 60 / every), fewer the longer the page lies there; measured in time, because some screens run at 120
      if (idle > 1.5 && carry + dt < Math.max((opts.every || 2) / 60, idle > 120 ? 0.08 : idle > 45 ? 0.045 : 0) - 0.004) { carry += dt; return; }
      dirty = false; frame(dt + carry, moved); carry = 0;
      if (idle === 0 && !settled && ++seen > 20) {          // too slow for this machine? draw fewer pixels; if that does not help, the browser itself is holding the pace (low power mode): give the pixels back
        avg = avg ? avg * 0.92 + took * 0.08 : took; slow = slow * 0.92 + (took > 0.024 ? 0.08 : 0);
        if (tried) { if (seen > 60) { if (avg > tried * 0.9) { quality /= 0.7; settled = coarser = dirty = true; } tried = 0; slow = 0; } }
        else if (slow > 0.6 && quality > 0.4) { tried = avg; avg = 0; quality *= 0.7; slow = 0; seen = 0; coarser = dirty = true; }
      }
    }
    return {
      /* get everything ready for the first picture; nothing is shown until start(). What is not in it yet follows after that, in quiet moments */
      async warm() {
        if (!cur) cur = goal; Object.assign(now, { t: cur, e: curE, W, H, aspect: W / H, stacked }); opts = step(0, now) || {}; if (warmUp) warmUp(true);
        const before = new Set(renderer.info.programs); for (const m of [downMat, upMat, softMat, rayMat, outMat]) { fsQuad.material = m; ask(fsScene, m === outMat ? null : glow[0], fsCam); }
        for (const p of renderer.info.programs) if (!before.has(p)) spare.add(p);
        const all = whole ? null : inSight(opts.mirror > 0.001), only = all && ((o) => all.has(o)); if (all && opts.back) all.add(bgQuad);
        await order(scene, (run) => run(), only); if (warmUp) warmUp(false);
        await baked(); postponed = false; await compiled();
        await rehearse(scene, { only });
        for (const m of [downMat, upMat, ...(opts.back ? [softMat] : []), ...(opts.rays ? [rayMat] : [])]) pass(m, spot8(0, false)); renderer.setRenderTarget(null); await drawn();
        cur = null;
      },
      set(t, e = 0) { goal = t; goalE = e; },
      setSize(w, h, stack) { setSize(w, h, stack); if (on && cur !== null) { dirty = false; frame(0, 0); } },      // same reason: draw at once, or the page blinks
      touch() { dirty = true; },
      start() {
        if (on) return; on = true; last = performance.now(); raf = requestAnimationFrame(loop);
        if (!rested) { lacking = []; const pause = () => (lacking && lacking.length ? rest() : calm()); rested = (async () => { await pause(); await order(scene, (run) => run(), (o) => !isShown(o)); await compiled(); await rehearse(scene, { pause }); if (blurs && behind !== smooth) { const far = new Set(); blurs().forEach((o) => o.traverse((m) => far.add(m))); await rehearse(scene, { pause, samples: behind, only: (o) => far.has(o) }); } })().catch((e) => console.warn(e)).finally(() => { lacking = null; dirty = true; }); }
      },
      stop() { on = false; cancelAnimationFrame(raf); },
      fonts() { if (fonts) fonts(); dirty = true; },
      frame(t, e = 0) { while (waiting.length) waiting.shift()(); cur = goal = t; curE = goalE = e; frame(0, 0); },          // one still frame, for tests
      info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, quality, size: [rtMain.width, rtMain.height], camera: camera.position.toArray().map((v) => +v.toFixed(3)) }),
    };
  }

  /* ------------------------------------------------------------ getting ready
     On a machine that has never seen a shader, its first use takes the graphics card a moment. All of them in one picture would be a
     freeze of a second. So everything is ordered at once and made in the background, and then every kind of thing is drawn once where
     nobody sees it, a few at a time, never faster than the card answers. */
  const gl = renderer.getContext(), rest = (ms = 0) => new Promise((ok) => setTimeout(ok, ms)), known = new WeakSet();
  /* resolves when the graphics card is done with everything it was given so far */
  async function drawn(limit = 2500) {
    if (document.hidden || gl.isContextLost()) return;
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), late = performance.now() + limit; gl.flush(); if (!f) return;
    do await rest(1); while (!gl.isContextLost() && performance.now() < late && gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED);
    gl.deleteSync(f);
  }
  /* resolves when every shader ordered so far is made; what the page has to know about each of them is asked now, not in the first picture.
     spare: now and then a browser takes a second to report that one of the small filters is done, so nobody waits long for those */
  let polling = null; const spare = new Set();
  async function ready() {
    const late = performance.now() + 12000; let since = 0;
    for (;;) {
      const open = renderer.info.programs.filter((p) => p.isReady && !p.isReady()); if (!open.length || gl.isContextLost() || performance.now() > late) return;
      if (open.every((p) => spare.has(p))) { since = since || performance.now(); if (performance.now() - since > 200) return; }
      await rest(6);
    }
  }
  async function compiled() {
    await (polling = polling || ready().finally(() => { polling = null; })); await drawn(); let t = performance.now();      // a question to a busy card would have to wait
    for (const p of [...renderer.info.programs]) if (!known.has(p) && (!p.isReady || p.isReady())) { known.add(p); p.getUniforms(); p.getAttributes(); if (performance.now() - t > 6) { await rest(); t = performance.now(); } }
  }
  const things = (root) => { const list = []; root.traverse((o) => { if (o.material && o.material.visible !== false && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) list.push(o); }); return list; };
  const kind = (o) => [[].concat(o.material).map((m) => m.uuid), !!o.isInstancedMesh, Object.keys(o.geometry.attributes)].join('|');
  /* order the shaders of everything in there, shadows included. With around(run), which can set the lights that belong to it, the work is spread so that it does not hold up the page */
  const shades = [], INSIDE_OUT = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
  const alone = (o, around, m = o.material) => (around || ((run) => run()))(() => {
    const kids = o.children, own = o.material, eye = camera.layers.mask; o.children = []; o.material = m; camera.layers.enableAll();
    try { ask(o, rtMain, camera, scene); } finally { o.children = kids; o.material = own; camera.layers.mask = eye; }
  });
  async function order(root, around = null, only = null) {
    const seen = new Set(), casters = new Set(), own = new Set(); let t = performance.now();
    const breathe = async () => { if (around && performance.now() - t > 8) { await rest(); t = performance.now(); } };
    for (const o of things(root)) {
      if (seen.has(kind(o))) continue; seen.add(kind(o));
      if (shadows && o.castShadow) for (const m of [].concat(o.material)) {      // whatever stands outside the picture can still throw a shadow into it
        const d = o.customDepthMaterial, side = m.shadowSide ?? INSIDE_OUT[m.side]; if (!d) casters.add([side, +!!m.map, +!!o.isInstancedMesh].join()); else if (!own.has(d)) { own.add(d); d.side = side; d.map = m.map; d.alphaMap = m.alphaMap; d.alphaTest = m.alphaTest; alone(o, around, d); }
      }
      if (!only || only(o)) { alone(o, around); await breathe(); }
    }
    for (const c of casters) {                                     // the shadow pass has a few small shaders of its own; which one it takes depends on the order of drawing, so all of them are made
      const [side, map, many] = c.split(',').map(Number), m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side, map: map ? outMat.uniforms.tSrc.value : null }), g = fsQuad.geometry;
      const o = many ? new THREE.InstancedMesh(g, m, 1) : new THREE.Mesh(g, m); shades.push(o); alone(o, around); await breathe();      // kept, or the shaders would be thrown away again
    }
  }
  /* what the first picture shows */
  function inSight(mirror) {
    const frustum = new THREE.Frustum(), list = new Set(); scene.updateMatrixWorld(); camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    (function walk(o) { if (!o.visible) return; if (o.material && (!o.frustumCulled || !o.geometry || (mirror && o.layers.isEnabled(MIRROR)) || frustum.intersectsObject(o))) list.add(o); o.children.forEach(walk); })(scene);
    return list;
  }
  /* a moment in which nobody scrolls (but do not wait for long, and not at all while something is missing in the picture) */
  let lastMove = 0;
  async function calm(patience = 400) { if (!patience) return rest(); const from = performance.now(); do await new Promise((ok) => (window.requestIdleCallback ? window.requestIdleCallback(ok, { timeout: 120 }) : setTimeout(ok, 30))); while (!(lacking && lacking.length) && performance.now() - lastMove < 200 && performance.now() - from < patience); }
  /* draw every kind of thing in there once, unseen; pause() is awaited before each portion; only(object) = not all of them;
     world, eye, samples: for things that live in a scene and a picture of their own */
  const shown = new Set(), mark = (o, samples = smooth) => samples + '|' + (shadows && o.castShadow) + '|' + kind(o);
  const isShown = (o) => (o.material.visible === false || !o.geometry) || ((!o.layers.isEnabled(FG) || shown.has(mark(o))) && (!o.layers.isEnabled(BG) || shown.has(mark(o, behind))));
  const eights = {}, spot8 = (samples, depthBuffer = true) => { const k = samples + '' + depthBuffer; return eights[k] || (eights[k] = new THREE.WebGLRenderTarget(8, 8, { type: HF, samples, depthBuffer })); };
  async function rehearse(root = scene, { around = (draw) => draw(), pause = null, only = null, world = scene, eye = camera, samples = null } = {}) {
    const todo = [], asked = new Set();
    for (const o of things(root)) if (!only || only(o)) for (const l of [FG, BG]) {
      const n = samples ?? (l === BG ? behind : smooth), k = mark(o, n); if ((o.layers.isEnabled(l) || samples !== null) && !shown.has(k) && !asked.has(k)) { asked.add(k); todo.push([o, spot8(n), k]); }
    }
    const draw = (part) => {
      const back = [], keep = (o, p) => { back.push([o, p, o[p]]); }, own = eye.layers.mask;
      (function walk(o, on) { on = on && o.visible; if (o.isLight && !on && o.visible) { keep(o, 'visible'); o.visible = false; } o.children.forEach((c) => walk(c, on)); })(world, true);      // a lamp that is off now stays off, or every shader would be made again for one more lamp
      const all = things(world).map((o) => [o, o.layers.mask]); all.forEach(([o]) => { o.layers.mask = 0; });
      for (const [o] of part) for (let p = o; p; p = p.parent) if (!p.visible) { keep(p, 'visible'); p.visible = true; }
      eye.layers.set(9);
      for (const target of new Set(part.map((x) => x[1]))) {
        const now = part.filter((x) => x[1] === target).map((x) => x[0]); now.forEach((o) => { o.layers.set(9); keep(o, 'frustumCulled'); o.frustumCulled = false; });
        renderer.shadowMap.needsUpdate = now.some((o) => o.castShadow); renderer.setRenderTarget(target); renderer.render(world, eye); now.forEach((o) => { o.layers.mask = 0; });
      }
      renderer.setRenderTarget(null); eye.layers.mask = own; all.forEach(([o, m]) => { o.layers.mask = m; }); back.reverse().forEach(([o, p, v]) => { o[p] = v; }); stale = true; part.forEach((x) => shown.add(x[2]));
    };
    if (pause) {                                                     // somebody is looking at the page already: one by one, and first what is missing in the picture
      while (todo.length && !gl.isContextLost()) { await pause(); const miss = new Set((lacking || []).map(kind)), i = miss.size ? Math.max(0, todo.findIndex(([o]) => miss.has(kind(o)))) : 0; around(() => draw(todo.splice(i, 1))); await drawn(); }
      return;
    }
    let before = null, free = performance.now(), n = 2;              // one small portion waits while the card works on the one before it: the card is never idle, and the page never waits for more than two
    while (todo.length) {
      if (gl.isContextLost()) return;
      const from = performance.now(); around(() => draw(todo.splice(0, n))); const mine = { from, done: drawn() };
      if (before) { await before.done; const at = performance.now(), took = at - Math.max(free, before.from); free = at; n = took < 14 ? Math.min(16, n * 2) : took > 28 ? 1 : n; }
      before = mine;
    }
    if (before) await before.done;
  }
  /* what was baked while later(true) was on: painted one by one */
  async function baked(pause = rest) {
    if (!waiting.length) return; await compiled();
    while (waiting.length) { await pause(); waiting.shift()(); await drawn(); }
  }
  /* get something that is added later ready to draw; follow it with rehearse(obj), and its first picture will not be felt either */
  async function prepare(obj, { around = null } = {}) { await order(obj, around); await compiled(); dirty = true; }

  return { THREE, renderer, scene, camera, U, lit, prepare, rehearse, drawn, calm, later, baked, aniso, phone, still, assets, bake, rnd, add, std, phys, envLevel, glsl, onLayers, instances, boxUV, cv, tex, picture, environment, light, spot, mirrored, refl, view, render, run,
    touch() { dirty = true; }, get stacked() { return stacked; } };
}
