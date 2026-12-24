/* Compare · what the screen in the dashboard can show, drawn by hand on a flat canvas.
   Used twice: by the scene (the small picture that glows in the car) and by the page (the report in the product chapter,
   which also stands there when there is no 3D at all). Every drawing fills the box it is given. */

const A1 = '#6366f1', A2 = '#a855f7', B1 = '#0ea5e9', B2 = '#6366f1', AMBER = '#f59e0b', YES = '#10b981', NO = '#ef4444';      // the tool's own colours
const SANS = 'Inter,"PingFang SC","Noto Sans SC",sans-serif';
const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const across = (x, x0, x1, ...c) => { const g = x.createLinearGradient(x0, 0, x1, 0); c.forEach((k, i) => g.addColorStop(i / (c.length - 1), k)); return g; };
const box = (x, l, t, w, h, r, fill, line, lw = 1) => { x.beginPath(); x.roundRect(l, t, Math.max(0, w), Math.max(0, h), r); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = lw; x.stroke(); } };

/* The report of the tool, as a drawing: its real order, its real blocks, its real colours, and no words, because nobody has checked those numbers.
   Six sections: overview with price · nine rows of hardware · versions on sale · for and against · who it is for · the verdict. A left, B right.
   p = 0…1 lets it print itself from the top. few: fewer, thicker rows, for a small screen */
export function drawReport(x, W, H, p = 1, few = false) {
  const rows = few ? 5 : 9, yes = few ? 2 : 3, no = few ? 1 : 2, kinds = few ? 1 : 2, T = 9, GAP = few ? 6 : 5.5;
  const h = { over: 40, spec: 10 + rows * 9.8, kinds: kinds * 13.5 + (kinds - 1) * 3, pc: 11 + (yes + no) * 8.8 + 5, who: few ? 16 : 20, end: 24 };
  const u = H / (T * 6 + GAP * 5 + h.over + h.spec + h.kinds + h.pc + h.who + h.end), gut = Math.max(10, W * .019), cw = (W - gut) / 2, col = [0, cw + gut], hair = Math.max(1, u * .55), tone = ['#a3a0ff', '#62c3f3'];
  let y = 0, n = 0; const at = (k, len = .06) => ease((p * 1.06 - k) / len), line = 'rgba(214,220,255,.13)', card = 'rgba(255,255,255,.036)';
  const bar = (l, t, w, hh, c, k) => { const a = clamp(k); if (a <= 0) return; x.globalAlpha = Math.min(1, a * 1.6); x.fillStyle = c; x.beginPath(); x.roundRect(l, t - hh / 2, Math.max(hh, w * a), hh, hh / 2); x.fill(); x.globalAlpha = 1; };
  const title = (k) => { bar(0, y + 3.2 * u, [58, 72, 50, 64, 46, 78][n] * u * .62, 2.9 * u, 'rgba(150,154,206,.85)', k); const a = clamp(k); x.fillStyle = line; const l = [58, 72, 50, 64, 46, 78][n] * u * .62 + 7 * u; x.fillRect(l, y + 3.2 * u, (W - l) * a, hair); y += T * u; n++; };
  const pane = (l, t, w, hh, k, fill = card, edge = line, r = 6) => { if (k <= 0) return; x.globalAlpha = k; box(x, l + .5, t + .5, w - 1, hh - 1, r * u * .8, fill, edge, hair); x.globalAlpha = 1; };
  const names = [.44, .27], price = [.30, .24];

  title(at(0)); [0, 1].forEach((i) => { const k = at(.02 + i * .03), l = col[i], hh = h.over * u; pane(l, y, cw, hh, k); x.save(); x.beginPath(); x.roundRect(l, y, cw, hh, 5 * u); x.clip(); x.globalAlpha = k; x.fillStyle = i ? across(x, l, l + cw, B1, B2) : across(x, l, l + cw, A1, A2); x.fillRect(l, y, cw * ease(k), 2.6 * u); x.restore(); x.globalAlpha = 1;
    const mid = (w, t, hb, c, q) => { const a = clamp(q); bar(l + cw / 2 - w * a / 2, t, w, hb, c, a); }; mid(cw * .09, y + 9.6 * u, 2.6 * u, tone[i], at(.05 + i * .03)); mid(cw * names[i], y + 18 * u, 5 * u, '#f0f1ff', at(.07 + i * .03)); mid(cw * price[i], y + 28 * u, 5.4 * u, AMBER, at(.10 + i * .03)); }); y += (h.over + GAP) * u;

  title(at(.17)); { const hh = h.spec * u, k = at(.18), c0 = W * .125, c1 = c0 + (W - c0) / 2; pane(0, y, W, hh, k); x.globalAlpha = k; x.fillStyle = line; for (const v of [c0, c1]) x.fillRect(v, y, hair, hh); x.globalAlpha = 1;
    bar(8 * u, y + 5 * u, c0 * .34, 2.8 * u, 'rgba(150,154,206,.75)', at(.19)); bar(c0 + 8 * u, y + 5 * u, W * .062, 2.8 * u, tone[0], at(.20)); bar(c1 + 8 * u, y + 5 * u, W * .054, 2.8 * u, tone[1], at(.21));
    const L = [.40, .52, .52, .58, .52, .52, .34, .52, .52], VA = [.41, .29, .16, .22, .10, .31, .14, .13, .10], VB = [.36, .30, .17, .21, .10, .30, .15, .14, .10];
    for (let i = 0; i < rows; i++) { const t = y + (10 + i * 9.8) * u, q = .215 + i / rows * .21, a = at(q); if (a > 0) { x.globalAlpha = a; x.fillStyle = line; x.fillRect(0, t, W, hair); x.globalAlpha = 1; } bar(8 * u, t + 5 * u, c0 * L[i], 2.9 * u, 'rgba(126,130,184,.80)', a); bar(c0 + 8 * u, t + 5 * u, (W - c0) * VA[i], 3.5 * u, '#d9dbfb', at(q + .012)); bar(c1 + 8 * u, t + 5 * u, (W - c0) * VB[i], 3.5 * u, '#d9dbfb', at(q + .024)); } y += (h.spec + GAP) * u; }

  title(at(.46)); for (let j = 0; j < kinds; j++) [0, 1].forEach((i) => { const q = .47 + j * .035 + i * .015, t = y + j * 16.5 * u, l = col[i]; pane(l, t, cw, 13.5 * u, at(q), card, line, 5); bar(l + 7 * u, t + 6.8 * u, cw * [.24, .19, .21, .23][j * 2 + i], 3.5 * u, '#e4e6fd', at(q + .012)); bar(l + cw * .42, t + 6.8 * u, cw * [.15, .19, .18, .14][j * 2 + i], 3 * u, tone[i], at(q + .02)); bar(l + cw - 7 * u - cw * .13, t + 6.8 * u, cw * .13, 3.5 * u, AMBER, at(q + .028)); }); y += (h.kinds + GAP) * u;

  title(at(.58)); [0, 1].forEach((i) => { const l = col[i], hh = h.pc * u, k = at(.59 + i * .015); pane(l, y, cw, hh, k); if (k > 0) { x.globalAlpha = k; x.fillStyle = 'rgba(255,255,255,.035)'; x.fillRect(l + 1, y + 1, cw - 2, 10 * u); x.fillStyle = i ? B1 : A1; x.save(); x.translate(l + 9 * u, y + 5.6 * u); x.rotate(Math.PI / 4); x.fillRect(-1.7 * u, -1.7 * u, 3.4 * u, 3.4 * u); x.restore(); x.globalAlpha = 1; } bar(l + 15 * u, y + 5.6 * u, cw * (i ? .23 : .34), 3 * u, 'rgba(150,154,206,.85)', k);
    const w = [[.50, .39, .44, .36, .42], [.42, .47, .35, .40, .33]][i]; for (let j = 0; j < yes + no; j++) { const q = .61 + j / (yes + no) * .15 + i * .012, t = y + (11 + 6.2 + j * 8.8) * u, a = at(q), good = j < yes, r = 2.3 * u, cx = l + 9 * u; if (a > 0) { x.globalAlpha = a; x.strokeStyle = good ? YES : NO; x.lineWidth = 1.5 * u; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); if (good) { x.moveTo(cx - r, t); x.lineTo(cx - r * .25, t + r * .8); x.lineTo(cx + r * 1.1, t - r); } else { x.moveTo(cx - r * .8, t - r * .8); x.lineTo(cx + r * .8, t + r * .8); x.moveTo(cx + r * .8, t - r * .8); x.lineTo(cx - r * .8, t + r * .8); } x.stroke(); x.globalAlpha = 1; } bar(l + 15 * u, t, cw * w[j], 3.3 * u, '#d9dbfb', at(q + .01)); } }); y += (h.pc + GAP) * u;

  title(at(.80)); [0, 1].forEach((i) => { const l = col[i], hh = h.who * u, q = .81 + i * .02; pane(l, y, cw, hh, at(q)); if (!few) bar(l + 8 * u, y + 6.4 * u, cw * (i ? .20 : .28), 2.8 * u, 'rgba(150,154,206,.85)', at(q + .01)); bar(l + 8 * u, y + (few ? 8 : 13.6) * u, cw * (i ? .62 : .70), 3.4 * u, '#d9dbfb', at(q + .02)); }); y += (h.who + GAP) * u;

  title(at(.89)); { const hh = h.end * u, k = at(.90); pane(0, y, W, hh, k, across(x, 0, W, 'rgba(99,102,241,.26)', 'rgba(168,85,247,.24)'), 'rgba(124,116,255,.62)'); bar(9 * u, y + 7.4 * u, W * .07, 2.9 * u, tone[0], at(.92)); bar(9 * u, y + 15.4 * u, W * .66, 4 * u, '#f3f3ff', at(.93, .07)); }
}

/* from here on a picture is 1024 × 512 */
const lit = (x, words, l, t, w) => words.forEach((s, i) => x.fillText(s, l, t + i * 58, w));
/* the two cars, as they stand in the tool's two fields */
export function drawNames(x, { a, b }) {
  const field = (l, [label, name], from, to, tone) => {
    x.textAlign = 'left'; x.fillStyle = tone; x.font = '600 36px ' + SANS; x.fillText(label, l + 4, 142); box(x, l, 172, 404, 186, 20, 'rgba(28,29,48,.94)', 'rgba(200,206,255,.34)', 2);
    x.save(); x.beginPath(); x.roundRect(l, 172, 404, 186, 20); x.clip(); x.fillStyle = across(x, l, l + 404, from, to); x.fillRect(l, 172, 404, 8); x.restore();
    x.fillStyle = '#fbfbff'; x.font = '600 44px ' + SANS; const out = ['']; name.split(/\s+/).forEach((w) => { const t = (out[out.length - 1] + ' ' + w).trim(); if (x.measureText(t).width > 356) out.push(w); else out[out.length - 1] = t; }); lit(x, out, l + 26, 284 - (out.length - 1) * 29, 356);
  };
  field(44, a, A1, A2, '#b9b3ff'); field(576, b, B1, B2, '#7fd6f8');
  const v = x.createLinearGradient(466, 220, 558, 312); v.addColorStop(0, A1); v.addColorStop(1, A2); x.fillStyle = v; x.beginPath(); x.arc(512, 266, 44, 0, 7); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '600 34px ' + SANS; x.fillText('VS', 512, 278);
}
/* what it costs a month */
export function drawSum(x, [label, sum]) {
  x.textAlign = 'center'; x.fillStyle = '#d9dcf6'; x.font = '500 42px ' + SANS; x.fillText(label, 512, 158); x.fillStyle = '#ffcb66'; x.font = '600 168px Fraunces,Georgia,serif'; x.fillText(sum, 512, 350, 900);
}
/* the route: v1 to v6. Every version we leave is crossed out; the arrow stands where the story is. at = 0…5; round = which one is given up now, cross = how far it is crossed out */
const STOP = [[96, 110], [262, 68], [428, 106], [594, 66], [760, 104], [926, 64]];                      // all in the upper third: at the desk the lower part of the screen is under the edge of the picture
const road = (s) => { const i = Math.min(4, Math.floor(s)), u = s - i, P = (k) => STOP[Math.max(0, Math.min(5, k))], [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], q = (k) => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); return [q(0), q(1)]; };
export function drawRoute(x, at, round = 0, cross = 0) {
  x.lineCap = x.lineJoin = 'round'; x.strokeStyle = 'rgba(150,160,230,.10)'; x.lineWidth = 5;                                    // the streets around it
  for (const [a, b, c, d] of [[-160, -96, 1184, -160], [-160, 62, 1184, 6], [-160, 318, 1184, 252], [-160, 446, 1184, 384], [196, -170, 118, 522], [352, -170, 330, 522], [519, -170, 524, 522], [688, -170, 742, 522], [850, -170, 948, 522], [1010, -170, 1160, 522], [36, -170, -96, 522]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
  const way = (a, b) => { x.beginPath(); for (let i = 0, n = Math.max(2, Math.ceil((b - a) * 24)); i <= n; i++) x[i ? 'lineTo' : 'moveTo'](...road(a + (b - a) * i / n)); };
  x.strokeStyle = 'rgba(206,212,255,.40)'; x.lineWidth = 7; x.setLineDash([2, 17]); way(at, 5); x.stroke(); x.setLineDash([]);
  if (at > .001) { way(0, at); x.strokeStyle = 'rgba(120,110,255,.30)'; x.lineWidth = 26; x.stroke(); x.strokeStyle = across(x, 96, 926, A2, A1, B1); x.lineWidth = 11; x.stroke(); }
  STOP.forEach(([cx, cy], i) => {
    const last = i === 5, gone = last ? 0 : i < round ? 1 : i === round ? cross : 0, here = Math.abs(at - i) < .02; x.globalAlpha = 1;
    x.beginPath(); x.arc(cx, cy, 17, 0, 7); x.fillStyle = '#0b0c1c'; x.fill(); x.lineWidth = 5; x.strokeStyle = gone > .02 ? 'rgba(251,90,112,.95)' : last ? '#34d399' : here ? '#ffcb66' : 'rgba(214,220,255,.72)'; x.stroke();
    const r = 10, a = clamp(gone * 2), b = clamp(gone * 2 - 1); x.strokeStyle = '#fb5a70'; x.lineWidth = 6; if (a > 0) { x.beginPath(); x.moveTo(cx - r, cy - r); x.lineTo(cx - r + 2 * r * a, cy - r + 2 * r * a); x.stroke(); } if (b > 0) { x.beginPath(); x.moveTo(cx + r, cy - r); x.lineTo(cx + r - 2 * r * b, cy - r + 2 * r * b); x.stroke(); }
    if (last && at > 4.97) { x.fillStyle = '#34d399'; x.beginPath(); x.arc(cx, cy, 9, 0, 7); x.fill(); }
    x.textAlign = 'center'; x.font = '600 40px ' + SANS; x.fillStyle = gone > .5 ? 'rgba(200,204,236,.62)' : last ? '#7ff0c4' : '#f1f2ff'; x.fillText('v' + (i + 1), cx, cy + 58);
  });
  const [px, py] = road(Math.min(5, at)), [qx, qy] = road(Math.min(5, at + .04)), [ox, oy] = road(Math.max(0, at - .04)); x.save(); x.translate(px, py); x.rotate(Math.atan2(qy - oy, qx - ox)); x.shadowColor = 'rgba(255,203,102,.9)'; x.shadowBlur = 26;
  x.fillStyle = '#ffcb66'; x.beginPath(); x.moveTo(27, 0); x.lineTo(-17, -20); x.lineTo(-7, 0); x.lineTo(-17, 20); x.closePath(); if (at > .06 && at < 4.97) x.fill(); x.restore();
}
