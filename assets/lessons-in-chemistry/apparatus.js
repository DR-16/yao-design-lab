/* Lessons in Chemistry · what the flask stands on: ring stand, clamps, wire gauze, burner and flame.
   Shared by the laboratory (lab.js) and the small version on the home page (object.js).
   The flask itself is at FLASK (plan.js); the stand is on its right. */

import { THREE, NOISE, PI, mix } from '../lab/kit.js';
import { Batch, box, cyl, lathe, ring, tube, bar } from './parts.js';
import { FLASK, HOLD } from './plan.js';

export function apparatusMetals(S) {
  const { std } = S;
  return { iron: std({ color: 0x1a1f1d, metalness: 0.55, roughness: 0.55 }, 0.9), nickel: std({ color: 0xc9ccc4, metalness: 1, roughness: 0.24 }, 1.25), brass: std({ color: 0xb88a48, metalness: 1, roughness: 0.34 }, 1.1), rubber: std({ color: 0x3a1810, roughness: 0.72 }, 0.4), cork: std({ color: 0x8a5d36, roughness: 0.85 }, 0.3) };
}

/* hose: also the rubber tube that leaves to the back. small: no textures, for the home page */
export function buildApparatus(S, lab, { iron, nickel, brass, rubber, cork }, { hose = true, small = false } = {}) {
  const { add, std, glsl, cv, tex } = S;
  /* -------------------------------------------------------- stand, clamps, ring */
  const B = new Batch(S, lab), ST = [1.78, -0.78];
  B.put(box(1.35, 0.17, 2.15, 0.07, 3), iron, [ST[0], 0.09, -0.22]); B.put(cyl(0.16, 0.20, 0.22, 24), iron, [ST[0], 0.26, ST[1]]); B.put(cyl(0.062, 0.062, small ? 7.0 : 8.4, 24), nickel, [ST[0], small ? 3.65 : 4.3, ST[1]]);
  const boss = (y) => { B.put(box(0.26, 0.30, 0.24, 0.05), iron, [ST[0], y, ST[1]]); B.put(cyl(0.035, 0.035, 0.30, 12), nickel, [ST[0] + 0.20, y, ST[1]], [0, 0, PI / 2]); B.put(box(0.05, 0.22, 0.09, 0.02), nickel, [ST[0] + 0.36, y, ST[1]]); };
  const arm = (y, to, r = 0.045) => { boss(y); B.put(bar([ST[0] - 0.05, y, ST[1]], to, r, 16), nickel); };
  const RY = FLASK[1] - 1.055; arm(RY, [0.52, RY, -0.24]); B.put(ring(0.60, 0.05, 72, 12), iron, [0, RY, 0], [PI / 2, 0, 0]);
  { const y = FLASK[1] + 1.72, a = Math.atan2(-ST[1], ST[0]), c = Math.cos(a), sn = Math.sin(a), at = (u, v) => [u * c + v * sn, y, -u * sn + v * c]; arm(y, at(0.50, 0));                                // jaws that hold the neck, lined with cork; u points to the stand
    for (const k of [-1, 1]) { const jaw = (r, t, h, from, to, m) => { const p = []; for (let i = 0; i <= 14; i++) { const b = mix(from, to, i / 14); p.push(at(Math.cos(b) * r, Math.sin(b) * r * k)); } const g = tube(p, t, 28, 10); const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, y + (q.getY(i) - y) * h); g.computeVertexNormals(); B.put(g, m); };
      jaw(0.355, 0.034, 3.0, 0.16, 2.35, nickel); jaw(0.312, 0.022, 3.6, 0.20, 2.25, cork); }
    B.put(box(0.22, 0.20, 0.26, 0.05), nickel, at(0.44, 0), [0, a, 0]); B.put(bar(at(0.46, 0.10), at(0.46, 0.46), 0.026, 12), nickel); B.put(bar(at(0.46, 0.42), at(0.46, 0.46), 0.075, 20), nickel); }
  { const y = HOLD; arm(y, [0.16, y, -0.07], 0.038); B.put(box(0.18, 0.13, 0.20, 0.03), nickel, [0.12, y, -0.04], [0, 0.42, 0]); B.put(cyl(0.095, 0.095, 0.16, 20), cork, [0, y, 0]); }
  B.flush();
  /* wire gauze with its white ceramic middle */
  let gauze, flameMesh;
  if (small) { gauze = add(cyl(0.44, 0.44, 0.03, 40), std({ color: 0xa9a48f, roughness: 0.8 }, 0.3), lab); gauze.position.set(0, RY + 0.045, 0); }
  else { const [c, g] = cv(512, 512); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#fff'; g.lineWidth = 3.2; for (let i = 0; i <= 512; i += 11) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(256, 256, 150, 0, 7); g.fill();
    const [d, h] = cv(256, 256); h.fillStyle = '#5a5f58'; h.fillRect(0, 0, 256, 256); const gr = h.createRadialGradient(128, 128, 8, 128, 128, 76); gr.addColorStop(0, '#2c2822'); gr.addColorStop(0.35, '#5a5347'); gr.addColorStop(0.75, '#8f8a7b'); gr.addColorStop(1, '#a5a193'); h.fillStyle = gr; h.beginPath(); h.arc(128, 128, 75, 0, 7); h.fill();
    const m = std({ map: tex(d), alphaMap: tex(c, false), alphaTest: 0.35, side: THREE.DoubleSide, metalness: 0.3, roughness: 0.65 }, 0.7), q = new THREE.PlaneGeometry(1.42, 1.42); q.rotateX(-PI / 2); gauze = add(q, m, lab, true, false); gauze.position.set(0, RY + 0.045, 0); gauze.rotation.y = 0.3; }

  /* -------------------------------------------------------- the burner */
  { const b = new Batch(S, lab);
    b.put(lathe([[0, 0], [0.50, 0], [0.53, 0.03], [0.52, 0.08], [0.30, 0.15], [0.17, 0.20], [0.13, 0.30], [0, 0.30]], 56), iron); b.put(cyl(0.085, 0.085, 0.44, 32), brass, [0, 0.50, 0]); b.put(cyl(0.125, 0.125, 0.17, 32), brass, [0, 0.40, 0]);
    for (let i = 0; i < 3; i++) b.put(cyl(0.035, 0.035, 0.262, 12), iron, [0, 0.40, 0], [0, i * 2.1, PI / 2]);
    b.put(ring(0.088, 0.013, 32, 8), brass, [0, 0.72, 0], [PI / 2, 0, 0]); b.put(cyl(0.05, 0.05, 0.30, 16), brass, [-0.22, 0.24, 0.10], [0, 0.4, PI / 2]); b.put(cyl(0.022, 0.022, 0.22, 10), brass, [0.17, 0.27, 0.05], [0, 0, PI / 2]); b.put(cyl(0.07, 0.07, 0.03, 20), brass, [0.285, 0.27, 0.05], [0, 0, PI / 2]);
    if (hose) b.put(tube([[-0.33, 0.24, 0.15], [-0.72, 0.17, 0.26], [-1.12, 0.085, 0.10], [-1.45, 0.075, -0.60], [-1.40, 0.075, -1.6], [-1.75, 0.075, -2.7], [-2.6, 0.075, -3.9], [-3.4, 0.075, -5.6]], 0.075, 90, 12), rubber);
    b.flush(); }

  /* the flame: soft and yellow with little air, blue with a sharp inner cone when the air is open */
  const flame = glsl(`uniform float uTime; varying vec2 vQ; void main(){ vQ=position.xy; vec3 c=(modelMatrix*vec4(0.,position.y,0.,1.)).xyz; vec3 r=normalize(cross(vec3(0.,1.,0.),cameraPosition-c)); gl_Position=projectionMatrix*viewMatrix*vec4(c+r*position.x*length(modelMatrix[0].xyz),1.); }`, NOISE + `
    uniform float uTime,uGas,uAir; varying vec2 vQ;
    void main(){ float h=mix(.26,.50,uGas), y=vQ.y/h, t=uTime; float fl=(vn(vec2(t*2.6,vQ.y*2.2-t*4.4))-.5)*(1.-.80*uAir); float x=vQ.x-fl*.16*y*y;
      float lean=(vn(vec2(t*7.,y*3.-t*9.))-.5)*.05*uAir*y;                                            // a working flame hisses a little
      float wy=.120*sqrt(max(0.,1.-pow(max(0.,y),2.2)))*(1.+.9*smoothstep(0.,.35,y)*(1.-y)); float dy=abs(x)/max(wy,1e-3), by=smoothstep(1.,.25,dy)*step(0.,vQ.y)*smoothstep(1.02,.80,y);
      vec3 yel=mix(vec3(2.6,1.15,.20),vec3(1.5,.42,.04),smoothstep(.3,1.,y))*by*by*(.35+1.1*smoothstep(-.05,.35,y));
      float roof=.455, fan=smoothstep(roof-.13,roof,vQ.y)*uGas; float wb=.088+.050*sin(min(1.,vQ.y/.30)*1.571)+.40*fan*fan; float db=abs(x+lean)/wb, bb=smoothstep(1.,.35,db)*smoothstep(0.,.03,vQ.y)*smoothstep(roof+.035,roof-.01,vQ.y);
      float ih=.30*mix(.6,1.,uGas), k=clamp(vQ.y/ih,0.,1.), iw=.074*pow(1.-k,.72), sk=exp(-pow((abs(x+lean)-iw)/mix(.0085,.016,k),2.))*smoothstep(1.08,.90,vQ.y/ih)*smoothstep(0.,.05,vQ.y), in_=smoothstep(iw+.01,iw-.01,abs(x+lean))*step(vQ.y,ih);
      vec3 blu=vec3(.030,.135,.26)*bb*(.40+.60*smoothstep(.15,.9,db))*(1.-.35*fan)+vec3(.16,.62,.86)*sk*(.55+.45*k)+vec3(.02,.10,.16)*in_+vec3(.05,.17,.28)*fan*bb*.8;
      gl_FragColor=vec4(mix(yel,blu,uAir)*smoothstep(0.,.04,uGas),1.); }`, { uGas: { value: 0.2 }, uAir: { value: 0 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  { const g = new THREE.PlaneGeometry(1.5, 0.58, 1, 12); g.translate(0, 0.27, 0); flameMesh = add(g, flame, lab, false, false); flameMesh.position.y = 0.72; flameMesh.renderOrder = 2; }

  return { gauze, flame, flameMesh };
}
