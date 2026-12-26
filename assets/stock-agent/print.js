/* Stock Agent · what is printed and stamped on the sheet. One picture holds all of it (red = how much ink); the shader puts
   each piece where it belongs. The words follow the visitor's language. */

import { THREE } from '../lab/kit.js';

const SERIF = '"Noto Serif SC","Songti SC","STSong",serif', SERIF_EN = '"Source Serif 4","Iowan Old Style",Georgia,serif', SANS = '"PingFang SC","Hiragino Sans GB","Noto Sans SC",sans-serif', SANS_EN = '"Helvetica Neue",Helvetica,Arial,sans-serif';
export const WORDS = {
  cn: { business: ['经营', '改善'], price: ['价格', '中性'], none: ['价格', '无法判断'], end: '无法判断', plain: ['收入比上年', '增长', '8.6%'], pro: ['Meadow', 'FY2025 年报', '收入同比', '+8.6%', '营业利润率', '12.6% → 13.4%'] },
  en: { business: ['Business', 'improving'], price: ['Price', 'neutral'], none: ['Price', 'cannot tell'], end: 'cannot tell', plain: ['Revenue grew', '8.6% on the', 'year before'], pro: ['Meadow', 'FY2025 annual report', 'Revenue, YoY', '+8.6%', 'Operating margin', '12.6% → 13.4%'] },
};
/* places in the picture, in 0…1 from the top left: x, y, w, h */
const W = 2048, H = 1920;
export const TILE = { business: [0, 0, 780, 500], price: [800, 0, 780, 500], none: [0, 510, 780, 500], missing: [1600, 0, 300, 240], meadow: [1600, 250, 440, 90], orchard: [1600, 350, 440, 90], end: [800, 510, 1140, 500], plain: [0, 1030, 1150, 870], absent: [1160, 1030, 720, 330], left: [1160, 1390, 860, 240], right: [1160, 1650, 860, 240] };
export const uvOf = (k) => { const [x, y, w, h] = TILE[k]; return new THREE.Vector4(x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H); };

export function createPrint(S) {
  const [c, g] = S.cv(W, H), map = S.tex(c, false), [pc, pg] = S.cv(1024, 1024), pro = S.tex(pc, false);
  /* a word never touches its frame: the type gets smaller until it leaves some air on both sides */
  const fit = (word, room, font) => { let size = parseInt(/(\d+)px/.exec(font)[1], 10); g.font = font; while (g.measureText(word).width > room && size > 20) g.font = font.replace(/\d+px/, (size -= 2) + 'px'); return size; };
  const box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  /* the word in a stamp gets a line around its letters as well: the rubber presses the ink a little outwards, and it can be read from the distance of a phone */
  function stamp(k, [small, big], cn) {
    const [x, y, w, h] = TILE[k]; g.save(); g.translate(x, y); g.strokeStyle = g.fillStyle = '#f00'; g.lineWidth = 11; g.lineJoin = 'round';
    box(16, 16, w - 32, h - 32, 46); g.stroke(); g.lineWidth = 4; box(34, 34, w - 68, h - 68, 32); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = cn ? `600 100px ${SANS}` : `600 96px ${SANS_EN}`; if ('letterSpacing' in g) g.letterSpacing = cn ? '20px' : '1px'; g.fillText(small, w / 2 + (cn ? 10 : 0), cn ? 158 : 148);
    if ('letterSpacing' in g) g.letterSpacing = cn ? '6px' : '-1px'; const size = fit(big, w * 0.74, cn ? `700 236px ${SERIF}` : `600 164px ${SERIF_EN}`), at = [w / 2 + (cn ? 3 : 0), (cn ? 314 : 292) + size * 0.355]; g.lineWidth = cn ? size * 0.038 : 7; g.strokeText(big, ...at); g.fillText(big, ...at); g.restore();
  }
  function draw(lang) {
    const q = WORDS[lang], cn = lang === 'cn'; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    stamp('business', q.business, cn); stamp('price', q.price, cn); stamp('none', q.none, cn);
    for (const [k, word, font, down] of [['missing', '缺', `700 158px ${SERIF}`, 6], ['absent', 'missing', `600 150px ${SERIF_EN}`, 2]]) { const [x, y, w, h] = TILE[k], fat = h / 27; g.save(); g.translate(x, y); g.strokeStyle = g.fillStyle = '#f00'; g.lineWidth = fat; g.setLineDash([fat * 1.9, fat * 1.25]); box(12, 12, w - 24, h - 24, h * 0.14); g.stroke(); g.setLineDash([]); g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = '0px'; fit(word, w * 0.74, font); if (k === 'absent') { g.lineWidth = 7; g.lineJoin = 'round'; g.strokeText(word, w / 2, h / 2 + down); } g.fillText(word, w / 2, h / 2 + down); g.restore(); }
    { const [x, y, w, h] = TILE.end; g.save(); g.translate(x, y); g.strokeStyle = g.fillStyle = '#f00'; g.lineWidth = 12; box(18, 18, w - 36, h - 36, 54); g.stroke(); g.lineWidth = 4; box(38, 38, w - 76, h - 76, 38); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = cn ? '6px' : '-3px'; g.lineJoin = 'round'; const size = fit(q.end, w * 0.77, cn ? `700 234px ${SERIF}` : `600 212px ${SERIF_EN}`), at = [w / 2 + (cn ? 3 : 0), h / 2 + (cn ? 10 : 0)]; g.lineWidth = size * (cn ? 0.04 : 0.042); g.strokeText(q.end, ...at); g.fillText(q.end, ...at); g.restore(); }
    { const [x, y, w, h] = TILE.plain, n = q.plain.length, size = cn ? 226 : 176; g.save(); g.translate(x, y); g.fillStyle = '#f00'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = cn ? `700 ${size}px ${SERIF}` : `600 ${size}px ${SERIF_EN}`; if ('letterSpacing' in g) g.letterSpacing = cn ? '0px' : '-2px'; q.plain.forEach((s, i) => g.fillText(s, 10, h / 2 + (i - (n - 1) / 2) * size * (cn ? 1.22 : 1.24) + 6)); g.restore(); }
    for (const [k, word] of [['meadow', 'Meadow'], ['orchard', 'Orchard']]) { const [x, y, w, h] = TILE[k]; g.save(); g.translate(x, y); g.fillStyle = '#f00'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `600 66px ${SANS_EN}`; if ('letterSpacing' in g) g.letterSpacing = '3px'; g.fillText(word, 4, h / 2 + 3); g.restore(); }      // the two companies of the demo; both are made up
    for (const [k, word] of [['left', q.business[0]], ['right', q.price[0]]]) {      // what the two strips are about, printed beside the wheel
      const [x, y, w, h] = TILE[k]; g.save(); g.translate(x, y); g.fillStyle = '#f00'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = cn ? `700 190px ${SERIF}` : `600 190px ${SERIF_EN}`; g.fillText(word, 4, h / 2 + 6); g.restore(); }
    map.needsUpdate = true;
    /* the same spot, for people who want the figures */
    pg.fillStyle = '#000'; pg.fillRect(0, 0, 1024, 1024); pg.fillStyle = pg.strokeStyle = '#f00'; pg.textBaseline = 'alphabetic'; const F = cn ? SANS : SANS_EN, row = (y, a, b, big) => { pg.textAlign = 'left'; pg.font = `500 ${cn ? 62 : 58}px ${F}`; pg.fillText(a, 96, y); pg.textAlign = 'right'; pg.font = `600 ${big ? 104 : 66}px ${SANS_EN}`; pg.fillText(b, 928, y); };
    pg.textAlign = 'left'; pg.font = `600 66px ${SANS_EN}`; pg.fillText(q.pro[0], 96, 330); pg.font = `500 ${cn ? 60 : 54}px ${F}`; pg.textAlign = 'right'; pg.fillText(q.pro[1], 928, 330);
    pg.fillRect(96, 372, 832, 7); row(500, q.pro[2], q.pro[3], true); pg.fillRect(96, 550, 832, 7); if (cn) row(668, q.pro[4], q.pro[5]); else { pg.textAlign = 'left'; pg.font = `500 58px ${F}`; pg.fillText(q.pro[4], 96, 650); pg.textAlign = 'right'; pg.font = `600 72px ${SANS_EN}`; pg.fillText(q.pro[5], 928, 744); } pg.fillRect(96, cn ? 720 : 784, 832, 7); pro.needsUpdate = true;
  }
  return { map, pro, draw };
}
