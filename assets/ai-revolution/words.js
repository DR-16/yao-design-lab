/* The AI Revolution · from the page to the paper.

   The exam is ordinary HTML. When the sheet is seen from the side, the same words have to lie on it, in the light of
   the lamp. So: read where the browser has put every word, and draw them again on a canvas, in the same places.
   collect(sheet) looks once; paint(ctx, top, bottom) draws the part between two heights. Sizes are CSS pixels. */

const TOKEN = /\s+|[⺀-鿿豈-﫿　-〿＀-￯“”‘’…—]|[^\s⺀-鿿豈-﫿　-〿＀-￯“”‘’…—]+/g;

export function collect(sheet) {
  const base = sheet.getBoundingClientRect(), runs = [], red = [], shapes = [], range = document.createRange(), ruler = document.createElement('canvas').getContext('2d'), rise = new Map();
  const ascent = (font) => { let a = rise.get(font); if (!a) { ruler.font = font; const m = ruler.measureText('国x'); a = [m.fontBoundingBoxAscent, m.fontBoundingBoxAscent + m.fontBoundingBoxDescent]; rise.set(font, a); } return a; };
  const walk = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement; if (!n.nodeValue.trim() || !el.getClientRects().length || el.closest('[data-off]')) continue;
    const st = getComputedStyle(el), font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`, [up, tall] = ascent(font), pen = el.closest('[data-red]'), list = pen ? red : runs;
    let cur = null; TOKEN.lastIndex = 0;
    for (let m = TOKEN.exec(n.nodeValue); m; m = TOKEN.exec(n.nodeValue)) {
      if (!m[0].trim()) { cur = null; continue; }
      range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length); let r = null; for (const q of range.getClientRects()) if (q.width && (!r || q.width > r.width)) r = q;      // Safari also reports the empty end of the line before
      if (!r) continue;
      const x = r.left - base.left, y = r.top - base.top + up + (r.height - tall) / 2;
      if (cur && Math.abs(cur.y - y) < 2 && Math.abs(cur.x + cur.w - x) < 0.6 && m[0].length === 1) { cur.text += m[0]; cur.w = x + r.width - cur.x; }
      else { cur = { text: m[0], x, y, w: r.width, font, color: pen ? '#b3121f' : st.color, up, tall, id: pen ? pen.dataset.red : null }; list.push(cur); }
    }
  }
  sheet.querySelectorAll('[data-draw]').forEach((el) => {
    const r = el.getBoundingClientRect(); if (!r.width && !r.height) return; const st = getComputedStyle(el);
    shapes.push({ kind: el.dataset.draw, x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, color: st.getPropertyValue('--ink').trim() || st.borderTopColor, line: parseFloat(st.borderTopWidth) || parseFloat(el.dataset.line) || 2, r: parseFloat(st.borderTopLeftRadius) || 0, el });
  });
  const near = (a) => a.sort((p, q) => p.y - q.y);
  return { runs: near(runs), red: near(red), shapes };
}

export function paint(c, { runs, shapes }, top, bottom) {
  c.textBaseline = 'alphabetic';
  for (const s of shapes) {
    if (s.y > bottom || s.y + s.h < top) continue; const k = s.line / 2; c.strokeStyle = c.fillStyle = s.color; c.lineWidth = s.line; c.setLineDash([]);
    if (s.kind === 'box') c.strokeRect(s.x + k, s.y + k, s.w - s.line, s.h - s.line);
    else if (s.kind === 'rule') c.fillRect(s.x, s.y, s.w, Math.max(s.h, 1));
    else if (s.kind === 'ring') { c.beginPath(); c.arc(s.x + s.w / 2, s.y + s.h / 2, s.w / 2 - k, 0, 7); c.stroke(); }
    else if (s.kind === 'cut') { const [w, h, r] = [s.w - s.line, s.h - s.line, s.r]; c.setLineDash(CUT); c.lineCap = 'butt'; c.beginPath(); c.roundRect(s.x + k, s.y + k, w, h, r); c.stroke(); c.setLineDash([]); }
    else if (s.kind === 'image' && s.el.complete && s.el.naturalWidth) c.drawImage(s.el, s.x, s.y, s.w, s.h);
  }
  let font = '', color = '';
  for (const r of runs) { if (r.y - r.up > bottom || r.y + r.tall < top) continue; if (r.font !== font) c.font = font = r.font; if (r.color !== color) c.fillStyle = color = r.color; c.fillText(r.text, r.x, r.y); }
}
export const CUT = [14, 9];                                // dash and gap of the coral cutting line, in pixels
