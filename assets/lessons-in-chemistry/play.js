/* Lessons in Chemistry · the game itself, on the television: its first choice.
   The words are the game's own, sentence for sentence; a few sentences are left out so that the
   letters stay large enough to read across a room. Laid out for a small screen with round corners.
   Two boxes always stand in the same two places, so the page can lay real buttons over them. */

import { PLAY } from './plan.js';

const TEXT = '#c8e898', AMBER = '#f0a800', SOFT = '#aad878', GREEN = '#3a8a3a', TEAL = '#2fae8e';            // the game's own colours; { } marks what it prints in amber
const PAGES = [
  { who: 'Narration', text: [['Elizabeth has spent sixteen months on this research. She hands the completed report to her supervisor \u2014 {Dr. Donatti}.'], ['{"Zott, your job is to organize the data. I\u2019ll handle the publication."}'], ['Her name will not appear on it.']],
    boxes: ['"My name belongs on this research. I designed every experiment."', 'Swallow it. Quietly copy the raw data to a private file.'] },
  { who: 'Elizabeth', text: [['{"Dr. Donatti,"} she says. Her voice is as steady as a calibrated burette.'], ['{"That is not data organization. That is original research. My name should be listed as first author."}'], ['Donatti\u2019s expression shifts.']], boxes: ['START GAME', 'Choose again'] },
  { who: 'Narration', text: [['She knows how easily a woman\u2019s name disappears in science.'], ['She makes one quiet copy of her notes. Locks them away.'], ['"Someday," she tells herself, "this data will speak for itself."', SOFT]], boxes: ['START GAME', 'Choose again'] },
];

/* page 0: the choice; 1, 2: what comes after each answer. hot: the box somebody points at, 1 or 2 */
export function drawPlay(c, page, hot) {
  const g = c.getContext('2d'), P = PAGES[page], X = PLAY.x, W = PLAY.w, face = (z) => { g.font = z + 'px VT323,"Courier New",monospace'; }, glow = (col, b) => { g.shadowColor = col; g.shadowBlur = b; };
  glow('transparent', 0); g.fillStyle = '#0b140b'; g.fillRect(0, 0, 1024, 768); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const lines = (t, z, w) => { face(z); const out = []; let l = ''; for (const q of t.split(' ')) { const n = l ? l + ' ' + q : q; if (l && g.measureText(n.replace(/[{}]/g, '')).width > w) { out.push(l); l = q; } else l = n; } out.push(l); return out; };
  /* the bar on top: the game's short name and how far the story has come */
  g.fillStyle = AMBER; glow('rgba(240,168,0,.5)', 10); g.font = '21px "Press Start 2P","Courier New",monospace'; g.fillText('CHEMISTRY', X, 92); glow('transparent', 0);
  for (let i = 0; i < 14; i++) { const x = X + W - 14 * 21 + i * 21 + 6; g.fillStyle = i > (page ? 1 : 0) ? '#1a3a1a' : AMBER; g.fillRect(x, 75, 14, 14); if (i > (page ? 1 : 0)) { g.strokeStyle = '#2f6a2f'; g.lineWidth = 2; g.strokeRect(x + 1, 76, 12, 12); } }
  g.fillStyle = '#23552a'; g.fillRect(X, 106, W, 3);
  g.fillStyle = TEAL; face(32); g.fillText(P.who, X, 146);
  let y = 192, amber = false; const ink = (col) => { g.fillStyle = amber ? AMBER : col; glow(amber ? 'rgba(240,168,0,.45)' : 'rgba(80,200,90,.45)', 9); };
  for (const [t, col = TEXT] of P.text) { const list = lines(t, PLAY.type, W); face(PLAY.type); for (const l of list) { let x = X; for (const piece of l.split(/([{}])/)) { if (piece === '{' || piece === '}') { amber = piece === '{'; continue; } ink(col); g.fillText(piece, x, y); x += g.measureText(piece).width; } y += PLAY.lead; } y += 13; }
  P.boxes.forEach((t, i) => { const on = hot === i + 1, own = page > 0 && i === 0, Y = PLAY.y[i], dx = on ? 6 : 0; g.lineWidth = 4; glow(on || own ? 'rgba(240,168,0,.55)' : 'rgba(80,200,90,.25)', on ? 22 : 8); g.fillStyle = on ? '#12240f' : '#070f07'; g.fillRect(X + dx, Y, W, PLAY.h); g.strokeStyle = on || own ? AMBER : GREEN; g.strokeRect(X + dx, Y, W, PLAY.h); glow('transparent', 0);
    const list = lines(t, PLAY.small, W - 84), m = Y + PLAY.h / 2 - (list.length - 1) * PLAY.small * 0.5; g.fillStyle = on || own ? AMBER : '#4fa04f'; g.beginPath(); g.moveTo(X + dx + 24, m - 13); g.lineTo(X + dx + 44, m - 1); g.lineTo(X + dx + 24, m + 11); g.fill();
    g.fillStyle = on ? '#ffffff' : own ? AMBER : TEXT; face(PLAY.small); list.forEach((l, k) => g.fillText(l, X + dx + 62, m + 11 + k * PLAY.small)); });
}
