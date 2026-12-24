/* Lessons in Chemistry · paper that flies in, bends, turns over, lands and stays.
   All sheets of one kind are a single draw. Where each one is depends only on one number, uP
   (0 = none here yet, 1 = all have landed), so scrolling back takes them away again. */

import { THREE, PI, mix } from '../lab/kit.js';
import { HAND } from './plan.js';

const DECL = /* glsl */`
attribute vec4 aA,aB,aC,aD,aE; uniform float uP,uDur,uFlap,uKeep; uniform vec2 uSize; varying vec2 vCell; varying float vFace; vec3 sheetN;
vec3 rotX(vec3 v,float a){ float c=cos(a),s=sin(a); return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z); }
vec3 rotY(vec3 v,float a){ float c=cos(a),s=sin(a); return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z); }
vec3 rotZ(vec3 v,float a){ float c=cos(a),s=sin(a); return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z); }
/* p: position in the sheet (x across, y thickness, z down), n: its normal; both leave in the space of the group */
void fly(inout vec3 p,inout vec3 n){
  float s=clamp((uP*(1.+uDur)-aA.w)/uDur,0.,1.), e=1.-pow(1.-s,2.1), o=1.-e, air=smoothstep(0.,.12,o);
  vec2 dir=vec2(cos(aE.x*6.283),sin(aE.x*6.283)); float u=dot(p.xz,dir), side=u/uSize.y, A=(.10+.34*aE.y)*air*sin(aE.z*9.+s*7.)*uFlap+(.0015+.0035*aE.y*aE.y)*(1.-air)*uFlap, w=3.+2.*aE.z, ph=s*13.+aE.x*20.;
  float y=A*(side*side*4.-.35)*uSize.y+.035*uFlap*air*sin(u*w+ph), dy=A*side*8.+.035*uFlap*air*w*cos(u*w+ph);
  p.y+=y; n=normalize(n+vec3(-dir.x*dy,0.,-dir.y*dy)*n.y);
  float t1=o*(2.2+aB.w), t2=o*(aE.w-.5)*5., yaw=aD.w+o*(aE.z-.5)*7.;
  p=rotY(rotX(rotZ(p,t2+aB.w*0.),t1),yaw); n=rotY(rotX(rotZ(n,t2),t1),yaw);
  /* the way it takes: in from the side, up over the bench, down */
  vec3 a=mix(aA.xyz,aB.xyz,e),b=mix(aB.xyz,aC.xyz,e),c=mix(aC.xyz,aD.xyz,e); vec3 q=mix(mix(a,b,e),mix(b,c,e),e); float r=length(q.xz); if(uKeep>0.){ q.xz+=q.xz/max(r,.2)*max(0.,uKeep-r)*smoothstep(0.,.22,o); q.z+=smoothstep(1.6,3.2,q.x)*max(0.,1.1-q.z)*smoothstep(0.,.25,o)*step(0.,q.y); } p+=q; if(s<=0.) p=vec3(0.,-900.,0.); }`;

/* list: [{ from, c1, c2, to, yaw, cell, delay (0…1), bend?, tumble? }] — atlas: canvas with cols × rows cells */
export function buildSheets(S, list, { size = [1.55, 2.0], atlas, cols = 4, rows = 3, thick = 0, dur = 0.55, flap = 1, segs = [6, 8], lamp = null, rough = 0.82, through = 0.3, env = 0.12, rest = null, keep = 0 }) {
  const n = list.length, geo = thick ? new THREE.BoxGeometry(size[0], thick, size[1], segs[0], 1, segs[1]) : new THREE.PlaneGeometry(size[0], size[1], segs[0], segs[1]).rotateX(-PI / 2);
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.attributes.position = geo.attributes.position; g.attributes.normal = geo.attributes.normal; g.attributes.uv = geo.attributes.uv; g.instanceCount = n;
  const A = ['aA', 'aB', 'aC', 'aD', 'aE'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute(k, a); return a; });
  list.forEach((s, i) => { A[0].setXYZW(i, ...s.from, s.delay); A[1].setXYZW(i, ...s.c1, s.tumble ?? S.rnd() * 3); A[2].setXYZW(i, ...s.c2, s.cell); A[3].setXYZW(i, ...s.to, s.yaw); A[4].setXYZW(i, ...(s.bend || [S.rnd(), S.rnd(), S.rnd(), S.rnd()])); });
  const U = { uP: { value: 0 }, uDur: { value: dur }, uFlap: { value: flap }, uKeep: { value: keep }, uSize: { value: new THREE.Vector2(...size) }, uLampP: { value: new THREE.Vector3(...(lamp || [0, 9, 0])) }, uLampC: { value: new THREE.Color(0, 0, 0) } };
  let tilt = '';
  if (rest) { const N = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('aN', N); list.forEach((s, i) => N.setXYZ(i, ...(s.up || [0, 1, 0]))); }
  const lean = rest ? '{ float ss=clamp((uP*(1.+uDur)-aA.w)/uDur,0.,1.); float le=smoothstep(.55,1.,ss); vec3 q0=aD.xyz; vec3 rel=transformed-q0; if(le>0.&&ss>0.){ vec3 ax=vec3(aN.z,0.,-aN.x); float si=length(ax)*le; if(si>1e-4){ ax=normalize(ax); float co=sqrt(1.-si*si); rel=rel*co+cross(ax,rel)*si+ax*dot(ax,rel)*(1.-co); sheetN=sheetN*co+cross(ax,sheetN)*si+ax*dot(ax,sheetN)*(1.-co); transformed=q0+rel; } } }' : '';
  const decl = DECL + (rest ? '\nattribute vec3 aN;' : '');
  const mat = S.std({ map: atlas, roughness: rough, side: thick ? THREE.FrontSide : THREE.DoubleSide }, env);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + decl)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal=normal; vec3 sheetP=position; sheetN=normal; fly(sheetP,sheetN); vec3 transformed=sheetP; ${lean} objectNormal=sheetN; vFace=normal.y;`)
      .replace('#include <begin_vertex>', '').replace('#include <uv_vertex>', `#include <uv_vertex>\n{ float k=aC.w; vec2 cell=vec2(mod(k,${cols.toFixed(1)}),floor(k/${cols.toFixed(1)})); vec2 q=vec2(position.x/uSize.x+.5,.5-position.z/uSize.y); vMapUv=vec2((cell.x+q.x)/${cols.toFixed(1)},1.-(cell.y+1.-q.y)/${rows.toFixed(1)}); vCell=q; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCell; varying float vFace; uniform vec3 uLampP,uLampC;')
      .replace('#include <map_fragment>', `vec4 ink=texture2D(map,vMapUv); ${thick ? 'if(vFace<.5) ink.rgb=vec3(.70,.64,.49);' : 'if(!gl_FrontFacing) ink.rgb=mix(vec3(.66,.60,.44),ink.rgb,.10);'} diffuseColor*=ink;`)
      .replace('#include <opaque_fragment>', `{ vec3 lp=(viewMatrix*vec4(uLampP,1.)).xyz+vViewPosition; float d2=dot(lp,lp); float bk=max(0.,-dot(normal,lp/sqrt(d2))); outgoingLight+=diffuseColor.rgb*vec3(1.,.78,.52)*uLampC*bk*${through.toFixed(2)}/(d2+1.); }\n#include <opaque_fragment>`);
  };
  if (thick) { const f = mat.onBeforeCompile; mat.onBeforeCompile = (sh) => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'if(vFace<-.5) outgoingLight+=diffuseColor.rgb*vec3(.20,.17,.115);\n#include <opaque_fragment>'); }; }                                     // the underside is lit by the letter below it
  mat.customProgramCacheKey = () => 'sheet' + thick + cols + rows + !!rest;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + decl).replace('#include <begin_vertex>', `vec3 sheetP=position; sheetN=normal; fly(sheetP,sheetN); vec3 transformed=sheetP; ${lean} vCell=vec2(0.); vFace=0.;`); };
  depth.customProgramCacheKey = () => 'sheetdepth' + thick + !!rest;
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth;
  return { mesh: m, U, material: mat };
}

/* a formula in her handwriting: _3 small and low, ^- small and high. The typeface has no capital N that could not be a small one, so that letter is drawn. Returns where it ends. */
export function formula(g, text, x, y, size) {
  for (const m of text.match(/[_^]?[^_^]/gu)) { const up = m[0] === '^', low = m[0] === '_', c = up || low ? m[1] : m, z = up || low ? size * 0.62 : size; g.font = `400 ${z}px ${HAND}`;
    if (c === 'N') { g.save(); g.strokeStyle = g.fillStyle; g.lineWidth = z * 0.062; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + z * 0.05, y); g.quadraticCurveTo(x + z * 0.09, y - z * 0.34, x + z * 0.15, y - z * 0.62); g.quadraticCurveTo(x + z * 0.27, y - z * 0.28, x + z * 0.41, y - z * 0.01); g.quadraticCurveTo(x + z * 0.46, y - z * 0.36, x + z * 0.52, y - z * 0.66); g.stroke(); g.restore(); x += z * 0.62; continue; }
    g.fillText(c, x, y + (low ? size * 0.20 : up ? -size * 0.40 : 0)); x += g.measureText(c).width; }
  return x;
}

/* the game's own notices, printed: green ink, double frame, the game's own typeface */
const NOTICES = [['NOTE:', 'NAME', 'REMOVED'], ['AUTHOR:', '[REDACT]', '────────'], ['SIGNED:', '────────', '???'], ['REPORT', '#447', 'UNSIGNED'], ['FILED BY', 'DONATTI', '────────'], ['RESULT', '────────', 'DENIED'], ['FILE', '#003', 'CLOSED'], ['DRAFT', 'v0.3', 'UNSIGNED'], ['DATA', 'YIELD', '67.3%']];
export function noticeAtlas(S) {
  const [c] = S.cv(2048, 1980), t = S.tex(c), W = 512, H = 660;
  function draw() {
    const g = c.getContext('2d'); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 12; k++) {
      const x = (k % 4) * W, y = Math.floor(k / 4) * H, note = NOTICES[k]; g.fillStyle = ['#e6dfc6', '#e2dac0', '#e9e3cd'][k % 3]; g.fillRect(x, y, W, H);
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(90,70,30,${0.02 + r() * 0.04})`; g.fillRect(x + r() * W, y + r() * H, 1 + r() * 3, 1 + r() * 14); }
      if (note) {
        g.strokeStyle = '#1f5a2b'; g.lineWidth = 6; g.strokeRect(x + 44, y + 52, W - 88, H - 104); g.lineWidth = 3; g.strokeRect(x + 58, y + 66, W - 116, H - 132);
        g.fillStyle = '#173f20'; g.textAlign = 'center'; g.textBaseline = 'middle';
        note.forEach((l, i) => { const yy = y + 170 + i * 146; if (l[0] === '─') { g.fillRect(x + 96, yy - 3, W - 192, 6); return; } let z = 128; g.font = `${z}px VT323,"Courier New",monospace`; const w = g.measureText(l).width; if (w > W - 150) { z *= (W - 150) / w; g.font = `${z}px VT323,"Courier New",monospace`; } g.fillText(l, x + W / 2, yy); });
      } else { g.fillStyle = 'rgba(24,62,32,.55)'; for (let i = 0; i < 17; i++) { let q = x + 60; while (q < x + W - 100) { const w = 14 + r() * 58; if (r() > 0.12) g.fillRect(q, y + 74 + i * 32, w, 8); q += w + 12; } if (r() < 0.2) i++; } }      // a page of typing, too small to read
    }
    t.needsUpdate = true;
  }
  return { texture: t, draw };                                 // painted once the typefaces are here, long before the first sheet flies
}
