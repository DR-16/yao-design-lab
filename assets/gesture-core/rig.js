/* DR Gesture Core · the hand as numbers: 21 points, 21 lines, the same ones the product draws.
   Nothing is drawn in here, so the scene, the home page and the small signs in the page all share one hand.

   Centimetres. A right hand: wrist at the origin, fingers up (+y), palm towards +z, thumb on +x.
   Bones never change length; joints only bend the way joints bend. */

export const LINES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
export const TIPS = [4, 8, 12, 16, 20];

const RAD = Math.PI / 180;
const KNUCKLE = [[2.55, 8.75, 0.05], [0.55, 9.15, -0.25], [-1.45, 8.60, -0.15], [-3.20, 7.55, 0.20]];     // index, middle, ring, little finger
const BONE = [[4.30, 2.50, 2.15], [4.80, 2.90, 2.25], [4.45, 2.75, 2.25], [3.45, 2.05, 1.95]];
const FAN = [4, 0.5, -4, -10];                     // how the fingers spread when nobody spreads them
const HOME = [-0.08, 0.03, 0.15, 0.28];            // bent fingers lean towards the root of the thumb
const THUMB = { root: [2.30, 2.40, 0.75], bone: [4.40, 3.30, 2.70] };

/* A pose is 25 numbers: for each finger the bend of its three joints and its spread (degrees, + is towards the thumb),
   then the direction of each of the three thumb bones. */
const F = { up: [4, 6, 4], tall: [2, 4, 3], shut: [84, 101, 60] };
const over = { fist: [0.30, 0.59, 0.75, -0.41, 0.57, 0.71, -0.99, -0.11, -0.05], two: [0.16, 0.59, 0.80, -0.64, 0.52, 0.57, -0.99, 0.08, -0.09], three: [0.02, 0.56, 0.83, -0.82, 0.42, 0.39, -0.96, 0.04, -0.27] };   // the thumb lies on the bent fingers
export const POSES = {
  rest: [20, 26, 13, 4, 26, 32, 17, 1, 31, 36, 19, -3, 34, 38, 20, -8, 0.60, 0.70, 0.40, 0.34, 0.89, 0.30, 0.12, 0.96, 0.24],
  reach: [9, 13, 8, 6, 14, 18, 10, 1, 19, 23, 13, -4, 17, 20, 12, -11, 0.66, 0.66, 0.36, 0.52, 0.81, 0.27, 0.32, 0.92, 0.22],
  fist: [80, 98, 56, 0, ...F.shut, 0, 86, 101, 60, 0, 85, 97, 58, 0, ...over.fist],
  open: [...F.up, 8, ...F.tall, 0, ...F.up, -8, 7, 9, 6, -20, 0.70, 0.64, 0.32, 0.68, 0.72, 0.15, 0.60, 0.80, -0.02],
  one: [...F.tall, 1, ...F.shut, 0, 86, 101, 60, 0, 85, 97, 58, 0, ...over.fist],
  two: [...F.up, 9, ...F.tall, -5, 86, 101, 60, 0, 85, 97, 58, 0, ...over.two],
  three: [...F.up, 10, ...F.tall, 0, ...F.up, -9, 84, 97, 58, 0, ...over.three],
  four: [...F.up, 7, ...F.tall, 1, ...F.up, -5, 6, 8, 5, -13, 0.10, 0.66, 0.74, -0.78, 0.56, -0.20, -0.86, 0.30, -0.42],
  offer: [12, 14, 8, 7, 17, 19, 10, 1, 22, 23, 12, -6, 25, 26, 14, -14, 0.74, 0.58, 0.34, 0.66, 0.70, 0.27, 0.52, 0.83, 0.20],
  hold: [36, 19, 14, 10, 34, 24, 17, 2, 30, 22, 16, -7, 32, 12, 9, -16, 0.72, 0.45, 0.54, 0.54, 0.57, 0.62, 0.14, 0.63, 0.76],      // around a ball of 14 centimetres
};
export const SIZE = 25;

/* pose → 21 points, written into out[offset …] */
export function solve(p, out = new Float32Array(63), o = 0) {
  const put = (i, x, y, z) => { out[o + i * 3] = x; out[o + i * 3 + 1] = y; out[o + i * 3 + 2] = z; };
  put(0, 0, 0, 0);
  for (let f = 0; f < 4; f++) {
    const [b1, b2, b3, spread] = [p[f * 4] * RAD, p[f * 4 + 1] * RAD, p[f * 4 + 2] * RAD, p[f * 4 + 3]];
    const a = (FAN[f] + spread) * RAD * Math.max(0, Math.cos(b1)), fx = Math.sin(a), fy = Math.cos(a);           // a bent knuckle cannot spread
    let nx = HOME[f] - fx * (HOME[f] * fx), ny = -fy * (HOME[f] * fx), nz = 1; const n = Math.hypot(nx, ny, nz); nx /= n; ny /= n; nz /= n;
    let [x, y, z] = KNUCKLE[f], bend = 0; put(5 + f * 4, x, y, z);
    for (let k = 0; k < 3; k++) {
      bend += [b1, b2, b3][k]; const c = Math.cos(bend), s = Math.sin(bend), l = BONE[f][k];
      x += (fx * c + nx * s) * l; y += (fy * c + ny * s) * l; z += nz * s * l; put(6 + f * 4 + k, x, y, z);
    }
  }
  let [x, y, z] = THUMB.root; put(1, x, y, z);
  for (let k = 0; k < 3; k++) {
    const i = 16 + k * 3, l = THUMB.bone[k] / Math.max(1e-4, Math.hypot(p[i], p[i + 1], p[i + 2]));
    x += p[i] * l; y += p[i + 1] * l; z += p[i + 2] * l; put(2 + k, x, y, z);
  }
  return out;
}
