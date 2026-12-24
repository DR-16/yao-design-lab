/* The AI Revolution · the exam paper, as an object.

   The words live in the page (HTML). This file makes the sheet they are written on: 21.6 cm wide, as long as the
   page says it is, flat where there is text, curling at its corners. Ruled lines, the pink margin and the creases are
   drawn by the shader, so they are sharp from any distance. The words are painted onto it, band by band, from the
   same HTML, so the sheet can also be looked at from the side.

   Sheet coordinates: x −1.08 … 1.08, z 0 (top edge) … length. All page sizes come in CSS pixels and are divided by ppu. */

import { THREE, NOISE, clamp } from '../lab/kit.js';

export const PW = 2.16, YP = 0.008;                       // paper width; height of its face above the desk
export const CREAM = 0xf6ecd4;
const BAND = 1024;                                         // CSS pixels of sheet per band

/* how high the paper stands off the desk at (x, z): corners curl, long edges breathe a little, the middle is dead flat */
const calm = { z: -9, r: 0 };                              // no breathing where the coupon is printed
export function lift(x, z, len) {
  const ax = PW / 2 - Math.abs(x), b = len - z; let h = 0;
  const curl = (a, c, R, A, sk) => { const t = 1 - (a + c * sk) / R; if (t > 0) h += A * t * t * (3 - 2 * Math.min(1, t)) * 0.5; };
  if (x > 0) { curl(ax, z, 0.50, 0.085, 0.72); curl(ax, b, 0.90, 0.34, 0.62); } else { curl(ax, z, 0.50, 0.075, 0.8); curl(ax, b, 0.7, 0.10, 0.9); }
  const e = clamp((0.13 - ax) / 0.13) * clamp((Math.abs(z - calm.z) - calm.r) * 2.5); h += e * e * (x > 0 ? 0.020 : 0.005) * (0.5 + 0.5 * Math.sin(z * 1.9 + (x > 0 ? 0.6 : 2.4))) * clamp(z * 2);
  return h;
}

export function makeSheet(S, { warm = 1 } = {}) {
  const { std, phys, scene, cv, aniso, phone } = S;
  const group = new THREE.Group(); scene.add(group);
  const shared = {                                         // one set of values for every band
    uRule: { value: new THREE.Vector4(0.37, 0.108, 0.0026, 1) },      // first line, pitch, thickness, strength
    uMargin: { value: new THREE.Vector2(-0.89, 1) }, uEnd: { value: 10 },
    uHole: { value: new THREE.Vector4(0, 5, 1, 0.5) }, uHoleR: { value: 0.07 }, uHoleOn: { value: 0 },
    uInk: { value: 1 }, uBack: S.focus, uFold: { value: new THREE.Vector2(2.62, 2.75) }, uQuiet: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
  /* what paper looks like up close (r fibres, g pulp clouds) and how it undulates (slopes along x and z), painted once */
  shared.tPulp = { value: S.bake(1024, 1024, 'vec2 p=vUv*1.1; c=vec3(vn(p*vec2(210.,240.))*.55+vn(p*vec2(60.,520.)+7.)*.25+vn(p*vec2(520.,70.)+3.)*.20,fbm(p*3.4+4.),0.);', { colorSpace: THREE.NoColorSpace }) };
  shared.tWave = { value: S.bake(512, 512, 'vec2 p=vUv*3.6; vec2 e=vec2(.07,0.); float h0=fbm(p*1.15+11.); c=vec3(vec2(fbm((p+e.xy)*1.15+11.)-h0,fbm((p+e.yx)*1.15+11.)-h0)/e.x*.5+.5,0.);', { colorSpace: THREE.NoColorSpace }) };
  const empty = new THREE.DataTexture(new Uint8Array(4), 1, 1); empty.needsUpdate = true;

  const HOLE = `float inHole(vec2 p){ vec2 q=abs(p-uHole.xy)-uHole.zw+uHoleR; return length(max(q,0.))+min(max(q.x,q.y),0.)-uHoleR; }`;
  function material({ hole = true } = {}) {
    const m = phys({ color: CREAM, roughness: 0.94, specularIntensity: 0.30, transparent: true }, 0.22), own = { tInk: { value: empty }, uBand: { value: new THREE.Vector2(0, 1) } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, shared, own);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aP; varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=aP;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\n${NOISE}
          varying vec2 vP; uniform vec4 uRule,uHole,uQuiet; uniform vec2 uMargin,uFold,uBand; uniform float uEnd,uHoleR,uHoleOn,uInk; uniform vec3 uBack; uniform sampler2D tInk,tPulp,tWave; float gInk=0.;
          ${HOLE}
          float rule(float d,float w,float px){ float q=max(w,px*1.2); return (1.-smoothstep(q*.5-px*.5,q*.5+px*.5,d))*min(1.,w/q); }`)
        .replace('#include <map_fragment>', `
          ${hole ? 'if(uHoleOn>.5 && inHole(vP)<0.) discard;' : ''}
          if(uBack.z>.99&&vWp.z<uBack.y) discard;
          { float pz=fwidth(vP.y), px=fwidth(vP.x);
            vec2 pulp=texture2D(tPulp,vP/1.1).rg; float fibre=pulp.r, cloud=texture2D(tPulp,vP/2.2+.37).g;
            diffuseColor.rgb*=(.972+.045*fibre)*(.965+.07*cloud);
            float n=(vP.y-uRule.x)/uRule.y, d=abs(fract(n+.5)-.5)*uRule.y, near=step(-.5,n)*step(vP.y,uEnd-.10);
            float quiet=uQuiet.w*smoothstep(uQuiet.x-.05,uQuiet.x+.05,vP.y)*(1.-smoothstep(uQuiet.y-.05,uQuiet.y+.05,vP.y));
            float a=rule(d,uRule.z,pz)*uRule.w*near*(1.-quiet)*(.88+.12*vn(vP*vec2(9.,1.)));
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.52,.68,.86),a*.92);
            float m=rule(abs(vP.x-uMargin.x),uRule.z*1.15,px)*uMargin.y*(1.-quiet);
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.93,.46,.44),m*.80);
            // creases: a school paper that has been folded into a bag
            float f=(vP.y-uFold.x)/uFold.y, c=(fract(f+.5)-.5)*uFold.y, w=1.-smoothstep(0.,.0035+pz,abs(c+.0016*vn(vP.xx*22.)));
            diffuseColor.rgb*=1.-.07*w*step(-.4,f);
            vec4 ink=texture2D(tInk,vec2(vP.x/${PW.toFixed(3)}+.5,1.-(vP.y-uBand.x)/uBand.y),-.75); float ia=min(1.,ink.a*1.28); vec3 ic=ink.a>.003?ink.rgb/ink.a:vec3(0.);      // measured, not guessed: after lamp and film these numbers give the same navy, black and coral as the HTML has
            gInk=ia*uInk*(1.-quiet); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.478,.688,1.328)*pow(ic,vec3(.775,.80,.94)),gInk);
            float rim=min((${(PW / 2).toFixed(3)}-abs(vP.x))/max(.0026,px*1.5),min(vP.y,uEnd-vP.y)/max(.0026,pz*1.5)); diffuseColor.rgb*=.42+.58*smoothstep(0.,1.,rim);      // the cut edge: half a millimetre, darker; also keeps the outline from stepping
          }`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=1.-uBack.z*smoothstep(uBack.x,uBack.y,vWp.z);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=1.-gInk; material.specularF90*=1.-gInk;')      // ink does not shine: a sheen would turn navy into a pale violet
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float f=(vP.y-uFold.x)/uFold.y, c=(fract(f+.5)-.5)*uFold.y;
            vec2 w=(texture2D(tWave,vP/3.6).rg-.5)*2., mir=step(1.,mod(vP/3.6,2.))*2.-1.; vec2 g=-w*mir*.030;
            g.y+=-sign(c)*.055*exp(-abs(c)/.075)*step(-.4,f);
            normal=normalize(normal+(viewMatrix*vec4(-g.x,0.,-g.y,0.)).xyz); }`);
    };
    m.customProgramCacheKey = () => 'sheet' + hole;
    return { m, own };
  }

  /* flat at the hole when it is open, so nothing pokes through */
  function bandGeometry(z0, z1, len) {
    const nx = phone ? 32 : 60, nz = Math.max(6, Math.round((z1 - z0) / (phone ? 0.09 : 0.055))), pos = [], ap = [], idx = [], xs = [];
    for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1; xs.push(Math.sign(u) * PW / 2 * (0.45 * Math.abs(u) + 0.55 * (1 - Math.pow(1 - Math.abs(u), 1.8)))); }   // finer towards the edges
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = xs[i], z = z0 + (z1 - z0) * j / nz; pos.push(x, YP + lift(x, z, len), z); ap.push(x, z); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(ap, 2)); g.setIndex(idx);
    // normals from the height field itself, so bands meet without a seam
    const nor = [], d = 0.004; for (let i = 0; i < ap.length; i += 2) { const x = ap[i], z = ap[i + 1], hx = (lift(x + d, z, len) - lift(x - d, z, len)) / (2 * d), hz = (lift(x, z + d, len) - lift(x, z - d, len)) / (2 * d), l = Math.hypot(hx, 1, hz); nor.push(-hx / l, 1 / l, -hz / l); }
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
  }

  const under = std({ color: 0xcfc3a8, roughness: 0.95, side: THREE.BackSide }, 0.15);
  const bands = []; let lay = null, scale = 1;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aP; varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=aP;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vP; uniform vec4 uHole; uniform float uHoleR,uHoleOn; ${HOLE}`).replace('#include <map_fragment>', 'if(uHoleOn>.5 && inHole(vP)<0.) discard;');
  };

  /* l = { w, h, pitch, first, margin, hole: {x, y, w, h, r} }, all in CSS pixels from the sheet's top left corner */
  function layout(l) {
    lay = l; const ppu = l.w / PW, len = l.h / ppu; scale = Math.min(phone ? 2 : 1.55, 1760 / l.w);
    shared.uRule.value.set(l.first / ppu, l.pitch / ppu, 1.25 / ppu, 1); shared.uMargin.value.set(l.margin / ppu - PW / 2, 1); shared.uEnd.value = len;
    if (l.hole) { calm.z = (l.hole.y + l.hole.full / 2) / ppu; calm.r = l.hole.full / 2 / ppu + 0.03; shared.uHole.value.set((l.hole.x + l.hole.w / 2) / ppu - PW / 2, (l.hole.y + l.hole.h / 2) / ppu, l.hole.w / 2 / ppu, l.hole.h / 2 / ppu); shared.uHoleR.value = l.hole.r / ppu; }
    const n = Math.ceil(l.h / BAND);
    bands.forEach((b, i) => { b.mesh.visible = b.back.visible = i < n; b.spare = i >= n; });              // never throw a material away: its shader may still be compiling
    for (let i = 0; i < n; i++) {
      const z0 = i * BAND / ppu, z1 = Math.min(len, (i + 1) * BAND / ppu); let b = bands[i];
      if (!b) {
        const { m, own } = material(); b = bands[i] = { own, mesh: new THREE.Mesh(new THREE.BufferGeometry(), m), back: new THREE.Mesh(new THREE.BufferGeometry(), under), fresh: false };
        b.mesh.receiveShadow = b.mesh.castShadow = true; b.mesh.customDepthMaterial = depth; b.mesh.renderOrder = -10; b.back.renderOrder = -11; S.fades(b.mesh); b.back.receiveShadow = true; group.add(b.mesh, b.back);
      }
      b.mesh.geometry.dispose(); b.mesh.geometry = b.back.geometry = bandGeometry(z0, z1, len); b.fresh = false; b.own.uBand.value.set(z0, BAND / ppu);
    }
    return { ppu, len };
  }

  /* paint one band of words: draw(ctx, top, bottom) gets a context measured in CSS pixels. Returns true if there was something to do */
  function paintNext(draw) {
    if (!lay) return false;
    const i = bands.findIndex((b) => !b.fresh && !b.spare); if (i < 0) return false;
    const b = bands[i], w = Math.round(lay.w * scale), h = Math.round(BAND * scale);
    if (!b.canvas || b.canvas.width !== w || b.canvas.height !== h) {
      [b.canvas, b.ctx] = cv(w, h); if (b.tex) b.tex.dispose();
      b.tex = new THREE.CanvasTexture(b.canvas); b.tex.colorSpace = THREE.SRGBColorSpace; b.tex.anisotropy = aniso; b.tex.premultiplyAlpha = true; b.own.tInk.value = b.tex;
    }
    const c = b.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(scale, 0, 0, scale, 0, -i * BAND * scale);
    draw(c, i * BAND, (i + 1) * BAND); b.tex.needsUpdate = true; b.fresh = true; return true;
  }
  const stale = () => { bands.forEach((b) => { b.fresh = false; }); };

  return { group, bands, shared, layout, paintNext, stale, material, get layoutPx() { return lay; } };
}
