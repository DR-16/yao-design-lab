/* Lessons in Chemistry · a table television of the fifties, and what is on it.
   The picture tube is really curved. At the moment the camera leaves the kitchen, the kitchen is
   already only a picture on this glass: the shader projects it from exactly the point where the
   camera is, so the change cannot be seen. Origin: middle of the foot, front towards +z. */

import { THREE, NOISE, PI, mix, SURFACE } from '../lab/kit.js';
import { Batch, box, cyl, ball, bar, lathe, plate, roundRect } from './parts.js';
import { TUBE, BUTTON } from './plan.js';


const se = (t, a, b, n) => { const c = Math.cos(t), s = Math.sin(t), r = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n); return [c * r * a, s * r * b]; };
/* a frame: profile points [outwards, forwards] carried around the outline of the tube */
function frame(prof, { a, b, n }, seg = 160) {
  const pos = [], idx = [], m = prof.length; for (let i = 0; i <= seg; i++) { const t = i / seg * PI * 2, [x, y] = se(t, a, b, n), [x1, y1] = se(t + 0.004, a, b, n), nx = y1 - y, ny = -(x1 - x), l = Math.hypot(nx, ny); for (const [o, z] of prof) pos.push(x + nx / l * o, y + ny / l * o, z); }
  for (let i = 0; i < seg; i++) for (let j = 0; j < m - 1; j++) { const p = i * m + j, q = p + m; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  const nn = g.attributes.normal; for (let j = 0; j < m; j++) { const p = j, q = seg * m + j, x = nn.getX(p) + nn.getX(q), y = nn.getY(p) + nn.getY(q), z = nn.getZ(p) + nn.getZ(q), l = Math.hypot(x, y, z); nn.setXYZ(p, x / l, y / l, z / l); nn.setXYZ(q, x / l, y / l, z / l); } return g;
}

function drawTitle(c) {                                  // the game's own title page, laid out for a small round-cornered screen
  const g = c.getContext('2d'), W = 1024, H = 768; const bg = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 640); bg.addColorStop(0, '#0b1a0d'); bg.addColorStop(1, '#020502'); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
  const glow = (col, b) => { g.shadowColor = col; g.shadowBlur = b; };
  g.save(); g.translate(512, 128); g.strokeStyle = g.fillStyle = '#c8e898'; glow('rgba(80,220,110,.9)', 34); g.lineWidth = 9; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(-15, -58); g.lineTo(-15, -26); g.arc(0, 14, 43, -1.95, -1.19 - PI * 2, true); g.lineTo(15, -58); g.stroke(); g.beginPath(); g.moveTo(-24, -60); g.lineTo(24, -60); g.stroke(); g.beginPath(); g.arc(0, 14, 32, 0.10, PI - 0.10); g.closePath(); g.fill(); g.restore();
  g.fillStyle = '#7fb27f'; g.font = '40px VT323,"Courier New",monospace'; glow('rgba(80,200,90,.5)', 10); g.fillText('D a n i e l   R o n g', 512, 232);
  g.fillStyle = '#f0a800'; glow('rgba(240,168,0,.75)', 34); g.font = '62px "Press Start 2P","Courier New",monospace'; g.fillText('LESSONS IN', 512, 326); g.fillText('CHEMISTRY', 512, 412);
  g.fillStyle = '#35b796'; glow('rgba(32,150,122,.7)', 12); g.font = '37px VT323,"Courier New",monospace'; g.fillText('A CHOICE STORY · BASED ON THE NOVEL', 512, 488); g.fillText('BY BONNIE GARMUS', 512, 528);
  g.fillStyle = '#f0a800'; glow('rgba(240,168,0,.6)', 18); g.font = '40px "Press Start 2P","Courier New",monospace'; g.fillText('START GAME', BUTTON.x + 34, BUTTON.y + 4); g.beginPath(); g.moveTo(BUTTON.x - 214, BUTTON.y - 20); g.lineTo(BUTTON.x - 180, BUTTON.y); g.lineTo(BUTTON.x - 214, BUTTON.y + 20); g.fill(); g.shadowBlur = 0;
}

/* small: the version for the home page, without the finer textures. play: a second thing to show, a function (canvas) that paints 1024 × 768 */
export function buildTV(S, { room, pic = null, play = null, small = false }) {
  const { add, std, phys, glsl, bake, cv, tex, boxUV } = S, g = new THREE.Group(), T = TUBE, FZ = T.z;
  const walnut = bake(small ? 512 : 1024, small ? 512 : 1024, SURFACE.walnut), wood = phys({ map: walnut, color: 0xffe9d0, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.34 }, 0.8), gold = std({ color: 0xc9a25a, metalness: 1, roughness: 0.28 }, 1.2), bakelite = phys({ color: 0x1b2a20, roughness: 0.30, clearcoat: 0.7, clearcoatRoughness: 0.12 }, 0.8), ivory = phys({ color: 0xd9cda4, roughness: 0.32, clearcoat: 0.6 }, 0.7), dark = std({ color: 0x060807, roughness: 0.7 }, 0.3), chrome = std({ color: 0xcfd2ca, metalness: 1, roughness: 0.2 }, 1.2);
  const W = 5.75, H = 5.0, D = 4.1, y0 = 0.42, b = new Batch(S, g);
  /* cabinet: four boards of walnut around the front */
  for (const [w, h, x, y] of [[W, 0.24, 0, y0 + 0.12], [W, 0.24, 0, y0 + H - 0.12], [0.24, H - 0.3, -W / 2 + 0.12, y0 + H / 2], [0.24, H - 0.3, W / 2 - 0.12, y0 + H / 2]]) b.put(boxUV(box(w, h, D, 0.09, 4), 0.20, w > h), wood, [x, y, FZ - D / 2 + 0.16]);
  b.put(box(W - 0.3, H - 0.3, D - 0.5, 0), dark, [0, y0 + H / 2, FZ - D / 2 - 0.10]);
  { const s = roundRect(W - 0.34, H - 0.34, 0.06, -(W - 0.34) / 2, y0 + 0.17), hole = new THREE.Path(); for (let i = 0; i <= 120; i++) { const [x, y] = se(-i / 120 * PI * 2, T.a + 0.11, T.b + 0.11, T.n); i ? hole.lineTo(x, y + T.y) : hole.moveTo(x, y + T.y); } s.holes.push(hole); b.put(plate(s, 0.05, 0.015, 2), bakelite, [0, 0, FZ - 0.035]); }
  b.put(box(W - 0.46, 0.05, 0.16, 0), dark, [0, y0 + H - 0.262, FZ + 0.07]);
  const at = [0, T.y, FZ]; b.put(frame([[0.21, 0.02], [0.185, 0.085], [0.135, 0.105], [0.09, 0.085], [0.075, 0.03]], T), gold, at); b.put(frame([[0.095, 0.05], [0.03, -0.02], [-0.03, -0.12]], T), dark, at);
  /* below the tube: woven cloth over the loudspeaker */
  const cloth = small ? null : bake(512, 128, `vec2 p=vUv*vec2(170.,40.); float w=mod(floor(p.x)+floor(p.y),2.), t=smoothstep(.0,.35,.5-abs(fract(w>.5?p.x:p.y)-.5)); c=mix(vec3(.050,.034,.014),vec3(.30,.20,.080),t*(.65+.35*h21(floor(p))))*.8;`);
  const cz = FZ + 0.045, cy = y0 + 0.66, gx = -0.62, gy = cy - 0.06, gw = 3.5; b.put(box(gw, 0.44, 0.03, 0.01), std(small ? { color: 0x6a4a20, roughness: 0.9 } : { map: cloth, roughness: 0.85 }, 0.25), [gx, gy, cz]); for (let i = -2; i <= 1; i++) b.put(box(gw + 0.08, 0.026, 0.05, 0.01), gold, [gx, gy + 0.045 + i * 0.115, cz + 0.02]); for (const x of [-gw / 2 - 0.04, gw / 2 + 0.04]) b.put(box(0.05, 0.43, 0.07, 0.02), gold, [gx + x, gy - 0.02, cz + 0.01]);
  /* both knobs on the right, a small one and a large one, ribbed, with a brass pointer */
  for (const [x, r, turn] of [[1.62, 0.19, 0.5], [2.20, 0.27, -0.75]]) { b.put(cyl(r + 0.055, r + 0.065, 0.03, 48), gold, [x, cy, cz], [PI / 2, 0, 0]); b.put(lathe([[0, 0], [r, 0], [r + 0.01, 0.03], [r, 0.17], [r - 0.03, 0.21], [r - 0.07, 0.20], [0, 0.185]], 48), ivory, [x, cy, cz + 0.01], [PI / 2, 0, 0]); if (!small) for (let i = 0, n = Math.round(r * 170); i < n; i++) { const a = i / n * PI * 2; b.put(box(0.014, 0.020, 0.13, 0), ivory, [x + Math.cos(a) * r, cy + Math.sin(a) * r, cz + 0.098], [0, 0, a - PI / 2]); } b.put(box(0.022, r * 0.86, 0.02, 0.005), gold, [x + Math.sin(-turn) * r * 0.42, cy + Math.cos(turn) * r * 0.42, cz + 0.212], [0, 0, turn]); }
  for (const x of [-2.3, 2.3]) for (const z of [FZ - 0.35, FZ - 3.4]) b.put(cyl(0.12, 0.08, 0.42, 20), wood, [x, 0.21, z]);
  { const top = y0 + H; b.put(lathe([[0, 0], [0.46, 0], [0.48, 0.05], [0.36, 0.17], [0.14, 0.24], [0, 0.25]], 40), bakelite, [0.55, top, FZ - 2.1]); for (const s of [-1, 1]) { const o = [0.55 + s * 0.08, top + 0.20, FZ - 2.1], e = [0.55 + s * 1.75, top + 2.35, FZ - 2.3]; b.put(bar(o, e, 0.016, 10, 0.011), chrome); b.put(ball(0.045, 16, 12), chrome, e); } }
  b.flush();

  /* the picture tube */
  const [tc] = cv(1024, 768), tt = tex(tc), pc = play && cv(1024, 768)[0], pt = play && tex(pc), show = () => { play(pc); pt.needsUpdate = true; S.touch(); }, draw = () => { drawTitle(tc); tt.needsUpdate = true; if (play) show(); }; draw();
  const NR = small ? 10 : 26, NA = small ? 72 : 128, pos = [], uv = [], idx = []; for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { const r = j / NR, [x, y] = se(i / NA * PI * 2, T.a, T.b, T.n), X = x * r, Y = y * r; pos.push(X, Y, T.bulge * (1 - (X * X + Y * Y) / (T.a * T.a + T.b * T.b)) - T.bulge * 0.62); uv.push(X / T.a * 0.5 + 0.5, Y / T.b * 0.5 + 0.5); }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const p = j * (NA + 1) + i, q = p + NA + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const U = { tPic: { value: pic }, tTitle: { value: tt },  tRoom: { value: room }, uD: { value: 4 }, uTube: { value: 0 }, uTitle: { value: 0 }, uOn: { value: 1 }, uHover: { value: 0 }, uGlass: { value: 0 }, uSnow: { value: 0 }, ...(play && { tPlay: { value: pt }, uPlay: { value: 0 }, uTold: { value: 1 } }) };
  const screen = glsl('varying vec2 vUv; varying vec3 vP,vN,vW; void main(){ vUv=uv; vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }', NOISE + `
    uniform sampler2D tPic,tTitle; uniform samplerCube tRoom; uniform float uTime,uD,uTube,uTitle,uOn,uHover,uGlass,uSnow;
    #ifdef PLAY
    uniform sampler2D tPlay; uniform float uPlay,uTold;
    #endif
    varying vec2 vUv; varying vec3 vP,vN,vW;
    vec3 btn(vec2 p){ vec2 q=abs(p-vec2(${BUTTON.x.toFixed(1)},${BUTTON.y.toFixed(1)}))-vec2(${(BUTTON.w / 2).toFixed(1)},${(BUTTON.h / 2).toFixed(1)}); float d=max(q.x,q.y); float pulse=.72+.28*sin(uTime*3.1); vec3 a=vec3(.871,.392,.0); return a*(smoothstep(4.5,3.,abs(d))*(pulse+uHover)+exp(-abs(d)*.10)*.18*(pulse+uHover)+step(d,0.)*(.045+.16*uHover)); }
    void main(){ vec2 k=vP.xy/(uD-vP.z)*uD/vec2(${T.a.toFixed(3)},${T.b.toFixed(3)})*.5+.5;                              // where the kitchen camera saw this point
      vec3 kit=texture2D(tPic,k).rgb; float l=dot(kit,vec3(.30,.59,.11)); vec3 phos=vec3(.36,.86,.40)*pow(max(l,0.),1.12)*1.55+vec3(.75,.95,.62)*max(0.,l-.55)*.9; kit=mix(kit,phos,uTube);
      vec2 u=vUv; vec3 tl=texture2D(tTitle,u).rgb+btn(vec2(u.x,1.-u.y)*vec2(1024.,768.)); tl*=1.75; 
      #ifdef PLAY
      if(uPlay>0.){ vec3 pl=texture2D(tPlay,u).rgb; float dn=1.-u.y, edge=mix(.17,1.,uTold); pl=mix(vec3(.0033,.0070,.0033),pl,smoothstep(edge+.012,edge-.012,dn)); pl+=vec3(.20,.55,.16)*exp(-abs(dn-edge)*160.)*step(uTold,.999)*.5; tl=mix(tl,pl*1.75,uPlay); }                       // the text arrives from top to bottom
      #endif
      vec3 c=mix(kit,tl,uTitle);
      float ln=vUv.y*262.; float scan=.5+.5*cos(ln*6.2832); float px=fwidth(ln); float s=smoothstep(.75,.25,px); c*=1.-uTube*(.42*s*scan+.10*(1.-s));                                                                      // 262 lines, as they were
      float bar_=smoothstep(.10,.0,abs(fract(vUv.y+uTime*.055)-.5)-.02); c*=1.+uTube*(.07*bar_+.025*sin(uTime*37.)); vec2 e=vUv-.5; c*=mix(1.,smoothstep(.82,.30,length(e*vec2(1.02,1.10))),uTube*.85);
      float sn=h21(floor(vUv*vec2(320.,240.))+fract(uTime*7.)*91.); c+=vec3(.55,.75,.52)*uSnow*sn*sn; c+=uTube*(sn-.5)*.018;
      vec3 N=normalize(vN),D=normalize(vW-cameraPosition),R=reflect(D,N); float F=.04+.96*pow(1.-max(0.,-dot(N,D)),5.); c=c*uOn+uGlass*(min(textureLod(tRoom,R,2.2).rgb,vec3(6.))*(F+.012)+vec3(.0016,.0026,.0019));
      gl_FragColor=vec4(c,1.); }`, U, play ? { defines: { PLAY: '' } } : {});
  const glass = add(geo, screen, g, false, false); glass.position.set(0, T.y, FZ);
  return { group: g, U, glass, draw, show, center: [0, T.y, FZ] };
}
