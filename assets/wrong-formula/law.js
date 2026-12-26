/* The Wrong Formula · what the universe does with a formula. The rule of level one:
   the Moon starts to the right of the Earth with the speed that would carry it round in a circle under the right law;
   from then on the only force on it is the one that was written down. In units of the first distance and that speed.
   For the wrong ones time runs slower here than in the game, or nobody would see anything. */

const FAR = 3.5;                                              // the game calls it an escape
/* the wrong power of r makes the pull at the start that much too strong (or too weak) */
const RHO = 5.2, PULL = { right: (r) => 1 / (r * r), once: (r) => RHO / r, cube: (r) => 1 / (RHO * r * r * r), none: () => RHO * RHO, times: (r) => RHO ** 3 * r };

export const LAWS = {
  right: { text: 'F=GMm÷r²', secs: 7.5 }, once: { text: 'F=GMm÷r', secs: 2.6 }, cube: { text: 'F=GMm÷r³', secs: 3.6 }, none: { text: 'F=GMm', secs: 1.7 }, times: { text: 'F=GMm×r', secs: 4.6 },
};
/* → { pts: [[x, y], …] evenly spaced in time, hit: it ends on the Earth } ; touch = distance at which the two bodies meet */
export function flight(kind, touch) {
  const f = PULL[kind], pts = []; let x = 1, y = 0, vx = 0, vy = 1, hit = false;
  if (kind === 'times') {                                       // the farther, the harder: it is torn back every time, and thrown off again, each time somewhere else
    const dt = 0.0004; pts.push([x, y]); let hops = 0; for (let i = 0; i < 60000 && hops < 11; i++) { const r = Math.hypot(x, y), a = f(r); vx -= a * x / r * dt; vy -= a * y / r * dt; x += vx * dt; y += vy * dt; const q = Math.hypot(x, y), n = (vx * x + vy * y) / q; if (q < touch && n < 0) { vx -= 2 * n * x / q; vy -= 2 * n * y / q; hops++; } if (i % 6 === 0) pts.push([x, y]); }
    return { pts, hit: true, hops };
  }
  const T = kind === 'right' ? 2 * Math.PI : 40, dt = kind === 'right' ? T / 720 : kind === 'cube' ? 0.004 : 0.0008; let t = 0;
  const acc = () => { const r = Math.hypot(x, y), a = f(r) / r; return [-a * x, -a * y]; }; let [ax, ay] = acc(); pts.push([x, y]);
  while (t < T - dt / 2) { vx += ax * dt / 2; vy += ay * dt / 2; x += vx * dt; y += vy * dt; [ax, ay] = acc(); vx += ax * dt / 2; vy += ay * dt / 2; t += dt; pts.push([x, y]); const r = Math.hypot(x, y); if (r < touch) { hit = true; break; } if (r > FAR * 1.6) break; }
  if (kind === 'right') pts[pts.length - 1] = [1, 0]; const v = [vx, vy]; return { pts, hit, v };
}
export function along(path, u, out) { const p = path.pts, n = p.length - 1, s = Math.min(1, Math.max(0, u)) * n, i = Math.min(n - 1, Math.floor(s)); const f = s - i; out[0] = p[i][0] + (p[i + 1][0] - p[i][0]) * f; out[1] = p[i][1] + (p[i + 1][1] - p[i][1]) * f; return out; }
