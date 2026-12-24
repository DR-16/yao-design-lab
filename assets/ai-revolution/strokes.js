/* The AI Revolution · the red pen's hand. Plain arithmetic, no drawing library, so the page can use it without WebGL.

   A mark is something on the sheet the pen has to do: { kind, x, y, w, h, value } in CSS pixels of the sheet.
   write(mark) gives back its strokes; a stroke is a list of points { x, y, p, t }: where the point is, how hard it
   presses (0…1) and when it gets there, in seconds. Digits are drawn the way a hand draws them, not as a font. */

const mix = (a, b, t) => a + (b - a) * t;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* in a box one wide and 1.36 high, y down */
const DIGIT = {
  0: [[[.66, .04], [.34, .06], [.10, .42], [.13, .98], [.44, 1.33], [.80, 1.08], [.92, .58], [.78, .14], [.50, .00], [.36, .10]]],
  1: [[[.26, .30], [.44, .14], [.60, .00], [.57, .46], [.53, .92], [.50, 1.34]]],
  2: [[[.12, .36], [.26, .08], [.60, .00], [.82, .26], [.68, .62], [.36, .98], [.06, 1.30], [.34, 1.24], [.62, 1.30], [.96, 1.22]]],
  5: [[[.30, .05], [.25, .34], [.19, .62], [.44, .50], [.78, .66], [.86, .98], [.62, 1.29], [.30, 1.33], [.08, 1.16]], [[.29, .06], [.58, .05], [.92, -.02]]],
  9: [[[.82, .30], [.62, .03], [.28, .06], [.10, .38], [.28, .70], [.60, .64], [.81, .32], [.84, .12], [.82, .62], [.72, 1.02], [.60, 1.36]]],
};

/* a smooth curve through the points, one sample every `step` pixels, with a little life in it */
function curve(pts, step = 2.2, wobble = 0.35) {
  const P = [pts[0], ...pts, pts[pts.length - 1]], out = [], a = rnd() * 9, b = rnd() * 9;
  for (let i = 0; i < P.length - 3; i++) {
    const [p0, p1, p2, p3] = [P[i], P[i + 1], P[i + 2], P[i + 3]], n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t3))); }
  }
  return out.map(([x, y], i) => [x + Math.sin(i * 0.16 + a) * wobble, y + Math.sin(i * 0.13 + b) * wobble]);
}

/* time and pressure along a curve: slow into it, quick through it, light at the end */
function timed(line, speed, t0, { press = 1, tail = 0.35 } = {}) {
  let L = 0; const s = line.map(([x, y], i) => (i ? (L += Math.hypot(x - line[i - 1][0], y - line[i - 1][1])) : 0)), dur = Math.max(0.09, L / speed);
  return line.map(([x, y], i) => { const u = L ? s[i] / L : 0, t = 0.5 - Math.asin(1 - 2 * u) / Math.PI; return { x, y, t: t0 + mix(u, t, 0.45) * dur, p: press * mix(0.62, 1, Math.min(1, u * 9)) * mix(1, tail, Math.pow(u, 5)) * (0.94 + 0.12 * Math.sin(i * 0.21)) }; });
}

const LIFT = 0.13;                                        // seconds between two strokes
export function write({ kind, x, y, w, h, value = '' }) {
  const S = [], next = () => (S.length ? S[S.length - 1][S[S.length - 1].length - 1].t + LIFT : 0), add = (pts, speed, o) => S.push(timed(curve(pts, 2.2, o && o.wobble), speed, next(), o));
  if (kind === 'circle') {                                 // once round and a bit, never closing exactly
    const cx = x + w / 2, cy = y + h / 2, a0 = -2.35, pts = []; for (let i = 0; i <= 26; i++) { const u = i / 26, a = a0 - u * 6.95, k = 1 + 0.055 * Math.sin(a * 2 + 1) + 0.07 * (u - 0.45); pts.push([cx + Math.cos(a) * w / 2 * k, cy + Math.sin(a) * h / 2 * k + (u - 0.5) * h * 0.06]); }
    add(pts, 1050, { tail: 0.25 });
  } else if (kind === 'tick') add([[x, y + h * 0.52], [x + w * 0.16, y + h * 0.74], [x + w * 0.30, y + h * 0.98], [x + w * 0.52, y + h * 0.52], [x + w, y - h * 0.04]], 620, { tail: 0.2, wobble: 0.2 });
  else if (kind === 'line') { add([[x, y + h * 0.4], [x + w * 0.3, y + h * 0.15], [x + w * 0.65, y + h * 0.5], [x + w, y + h * 0.2]], 1200, { tail: 0.3 }); }
  else if (kind === 'strike') { add([[x, y + h * 0.62], [x + w * 0.5, y + h * 0.44], [x + w, y + h * 0.30]], 1300, { tail: 0.4 }); }
  else if (kind === 'arrow') { add([[x, y], [x + w * 0.10, y + h * 0.55], [x + w * 0.45, y + h * 0.94], [x + w, y + h]], 760); add([[x + w * 0.80, y + h * 0.80], [x + w, y + h], [x + w * 0.78, y + h * 1.16]], 620, { wobble: 0.1 }); }
  else if (kind === 'number') {                            // as many characters as `value` has, set on the bottom of the box
    const unit = h / 1.36, wide = { 1: 0.62, '-': 0.80 }, gap = 0.24; let X = x;
    for (const c of String(value)) {
      if (c === '-') add([[X, y + h * 0.56], [X + unit * 0.35, y + h * 0.53], [X + unit * 0.66, y + h * 0.54]], 420, { wobble: 0.15 });
      else for (const s of DIGIT[c]) add(s.map(([a, b]) => [X + (a + 0.10 * (0.68 - b)) * unit * 0.86, y + b * unit]), Math.max(380, h * 9), { wobble: h * 0.006 });
      X += unit * ((wide[c] || 0.86) + gap);
    }
  }
  return S;
}

/* a line of handwriting: the page has the letters, the pen only follows them from left to right */
export function follow({ x, y, w, h }) {
  const n = Math.max(6, Math.round(w / 9)), pts = [], dur = Math.max(0.25, w / 330);
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push({ x: x + w * u, y: y + h * (0.58 + 0.30 * Math.sin(i * 2.4) + 0.10 * Math.sin(i * 1.1)), t: u * dur, p: 0.8 }); }
  return [pts];
}

/* the same strokes as an SVG path, for the page without a scene */
export const path = (strokes) => strokes.map((s) => 'M' + s.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')).join('');
