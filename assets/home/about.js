/* About · the words for the room inside the rings, and the scroller that carries you up through it.
   Loaded only when somebody goes in. Without WebGL the same words stand on a plain page with the photographs. */

const PHOTOS = [['p1', 0.712], ['p2', 1.299], ['p3', 0.75], ['p4', 0.666], ['p5', 0.75], ['p6', 1.321]].map(([n, ratio]) => ({ url: `img/${n}.jpg`, ratio }));

const WORDS = [
  { en: ['Turning ideas into things', 'Most of my projects begin as simple thoughts. Building them helps me understand what works and what fails.'],
    cn: ['把想法变成事物', '我的大多数项目，都从一个简单的想法开始。把它们做出来，才能看清什么行得通、什么不行。'] },
  { en: ['Curiosity has always been my motivation', 'Business, technology, design and psychology are the areas I care about. Exploring different areas often leads to unexpected connections and new possibilities.'],
    cn: ['好奇心一直是我的动力', '商业、技术、设计与心理学，是我关切的几个领域。在它们之间穿行，常常带来意想不到的连接和崭新的可能。'] },
  { en: ['Creation is how I learn', 'I was born in 2009. Since the age of fifteen, creating value has become one of the ways I define myself.'],
    cn: ['创造是我学习的方式', '我出生于 2009 年。从十五岁起，创造价值成为我定义自己的方式之一。'] },
  { en: ['“Don’t ever leave yourself behind today”', 'Each step forward helps build the future I want to live in: a world full of action. Right now, I am better.'],
    cn: ['“别把今天的自己<wbr>留在身后”', '每一步向前，都在搭建我想要生活的未来：一个充满行动的世界。此刻的我，更好了。'] },
  { en: ['I am still figuring things out', 'This lab is a record of exploration, experiments and continuous learning.'],
    cn: ['我还在摸索', '这个实验室，是一份关于探索、实验与持续学习的记录。'] },
  { en: ['This is Daniel Rong', 'A young creator. A persistent builder. A teenager from West Vancouver. Still learning, still exploring, still building.'],
    cn: ['他是 Daniel Rong', '一个年轻的创作者，一个执着的建造者，一个来自西温哥华的少年。仍在学习，仍在探索，仍在创造。'] },
  { en: ['Ideas are usually invisible', 'Most ideas are never seen. This lab exists to make those ideas visible, to give them a place where they can be explored, questioned and shared.'],
    cn: ['想法通常是看不见的', '大多数想法从未被看见。这个实验室的存在，是为了让这些想法被看见，给它们一个可以被探索、被质疑、被分享的地方。'] },
  { en: ['Projects tell a different story', 'Finished work only shows the outcome. What interests me more is everything behind it: the experiments, revisions, failures and unexpected turns. This lab focuses on the process, not just the result.'],
    cn: ['项目讲述的是<wbr>另一种故事', '完成的作品只展示结果。我更感兴趣的是它背后的一切：实验、修改、失败，以及意料之外的转折。这个实验室关注的是过程，而不只是结果。'] },
  { en: ['Different worlds can meet here', 'Badminton, business, artificial intelligence, photography, design and storytelling may seem unrelated. Yet within this space they can intersect, influence one another and become part of the same creative journey.'],
    cn: ['不同世界可以<wbr>在这里相遇', '羽毛球、商业、人工智能、摄影、设计、叙事，看似毫无关联。但在这个空间里，它们能彼此交汇、相互影响，成为同一段创作旅程的一部分。'] },
  { en: ['This is an ongoing experiment', 'This is not the final version of a portfolio. It is an evolving laboratory of ideas. New projects will appear, old projects will be reimagined, and the experiment itself will continue to grow.'],
    cn: ['这是一场<wbr>持续进行的实验', '这不是一份作品集的最终版本。它是一个不断演化的想法实验室。新项目会出现，旧项目会被重新构想，实验本身也会继续生长。'] },
];
const LINES = [['Too many ideas…', '我经常思考很多'], ['Not everything becomes reality', '但并非所有都会成真'], ['However, the process changed me', '即使如此，过程改变了我'], ['So I built this lab', '于是我建造了这个实验室']];
const LAST = {
  en: { say: ['There is no final version.', 'Only the next one.'], plan: [['2 years', 'Build a creative platform with 1,000 active users.'], ['5 years', 'Generate over $200,000 through projects, products and ideas created inside this lab.']], motto: 'Create, test, fail, learn, repeat', out: 'Keep scrolling. The way out is up.' },
  cn: { say: ['没有最终版本。', '只有下一个。'], plan: [['2 年', '打造一个拥有 1,000 名活跃用户的创作平台。'], ['5 年', '通过这个实验室里诞生的项目、产品与想法，创造超过 $200,000 的价值。']], motto: '创造，试验，失败，学习，再来', out: '继续往下滑，就从上面出去了。' },
};
const two = (en, cn) => `<span data-lang="en">${en}</span><span data-lang="cn">${cn}</span>`;
const HUE = ['emotion', 'economy', 'welfare', 'creative'];

/* scroll length of each chapter, in screens */
const LONG = [...Array(10).fill(1.15), 1.35, 1.35, 1.35, 1.9, 1.1], AT = [0.0]; LONG.forEach((l) => AT.push(AT[AT.length - 1] + l));
const W = [...Array(10).keys(), 10, 11, 12, 13, 14.5, 15.5];

export async function createAbout({ root, scene, onLeave, phone, still }) {
  const cnHeads = [...new Set(WORDS.map((w) => w.cn[0]).concat(LINES.map((l) => l[1]), LAST.cn.say, '太年轻了不可能不现实以后再说吧没人在乎没做完失败了怎么办早就有人做过了').join(''))].join('');
  const font = document.createElement('link'); font.rel = 'stylesheet'; font.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@500&display=swap&text=' + encodeURIComponent(cnHeads); document.head.appendChild(font);

  root.innerHTML = `<section class="about" role="dialog" aria-modal="true" aria-label="About" hidden>
    <button class="about-back" type="button"><i>←</i>${two('Back', '返回')}</button>
    <div class="about-scroll" tabindex="0">
      <div class="about-stage">
        ${WORDS.map((w, i) => `<article class="board ${HUE[i % 4]}">${i < 6 ? `<img src="${PHOTOS[i].url}" alt="" loading="lazy" />` : ''}<h2>${two(w.en[0], w.cn[0])}</h2><p>${two(w.en[1], w.cn[1])}</p></article>`).join('')}
        <div class="lines">${LINES.map((l) => `<p>${two(l[0], l[1])}</p>`).join('')}</div>
        <div class="finale"><h2>${two(LAST.en.say.join('<br/>'), LAST.cn.say.join('<br/>'))}</h2>
          <dl>${[0, 1].map((i) => `<div><dt>${two(LAST.en.plan[i][0], LAST.cn.plan[i][0])}</dt><dd>${two(LAST.en.plan[i][1], LAST.cn.plan[i][1])}</dd></div>`).join('')}</dl>
          <p>${two(LAST.en.motto, LAST.cn.motto)}</p><p class="out">${two(LAST.en.out, LAST.cn.out)}</p></div>
      </div>
      <div class="about-length" style="height:${((AT[AT.length - 1] + 1) * 100).toFixed(0)}vh"></div>
    </div></section>`;
  const box = root.firstElementChild, scroller = box.querySelector('.about-scroll'), boards = [...box.querySelectorAll('.board')], lines = [...box.querySelectorAll('.lines p')], last = box.querySelector('.finale');
  const ctl = scene ? scene.controller : null, clamp = Lab.clamp;
  if (ctl) { const m = await import('./room.js'); await ctl.furnishRoom(m, { photos: PHOTOS, phone, still }); } else box.classList.add('flat');

  let w = 0, shown = '', open = false, pan = 0, leaving = false, heading = -1;
  const toW = (y) => { const s = y / window.innerHeight; for (let i = 0; i < LONG.length; i++) if (s <= AT[i + 1]) return W[i] + (W[i + 1] - W[i]) * clamp((s - AT[i]) / LONG[i]); return 15.5; };
  const toY = (x) => { for (let i = 0; i < LONG.length; i++) if (x <= W[i + 1]) return (AT[i] + (x - W[i]) / (W[i + 1] - W[i]) * LONG[i]) * window.innerHeight; return scroller.scrollHeight; };
  function update() {
    if (!open || !ctl) return;
    w = toW(scroller.scrollTop); ctl.set(w / 15.5);
    const f = w - Math.floor(w), b = w < 10 && f > 0.27 && f < 0.80 ? Math.floor(w) : -1, l = w > 10.5 && w < 12.95 ? Math.min(3, Math.floor((w - 10.5) / 0.6125)) : -1, z = w > 13.55 && w < 14.60, key = b + '|' + l + '|' + z;
    if (key !== shown) { shown = key; boards.forEach((el, i) => el.classList.toggle('on', i === b)); lines.forEach((el, i) => { el.classList.toggle('on', i === l); el.classList.toggle('past', i < l); }); last.classList.toggle('on', z); }
    if (w > 15.02 && !leaving) { leaving = true; onLeave(true); }          // up through the opening: you come out in front of the works
  }
  function go(y, ms) {                                                     // a guided pan, given up as soon as you scroll yourself
    cancelAnimationFrame(pan); const from = scroller.scrollTop, t0 = performance.now();
    if (still || !ms) { scroller.scrollTop = y; return; }
    (function step() { const t = Math.min(1, (performance.now() - t0) / ms), k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; scroller.scrollTop = from + (y - from) * k; if (t < 1) pan = requestAnimationFrame(step); else heading = -1; })();
  }
  let due = false; scroller.addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; update(); }); } }, { passive: true });
  ['wheel', 'touchstart', 'pointerdown'].forEach((n) => scroller.addEventListener(n, () => { cancelAnimationFrame(pan); heading = -1; }, { passive: true }));
  window.addEventListener('resize', () => { if (open) { scroller.scrollTop = toY(w); update(); } });
  box.querySelector('.about-back').addEventListener('click', () => onLeave(false));
  window.addEventListener('keydown', (e) => {
    if (!open) return; if (e.key === 'Escape') { e.preventDefault(); onLeave(false); return; }
    const step = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1, Home: -99, End: 99 }[e.key]; if (!step || !ctl || (e.target.closest && e.target.closest('button') && e.key === ' ')) return;
    const stops = [0, ...Array.from({ length: 10 }, (_, i) => i + 0.52), 10.8, 11.45, 12.05, 12.7, 14.2, 15.5], now = stops.reduce((m, s, i) => (Math.abs(s - w) < Math.abs(stops[m] - w) ? i : m), 0); e.preventDefault(); if (e.repeat && heading >= 0) return;      // held down: one page after the other
    const from = heading >= 0 ? heading : now, to = Math.abs(step) > 1 ? (step < 0 ? 1 : stops.length - 2) : Math.max(0, Math.min(stops.length - 1, from + step)); go(toY(stops[to]), 900); heading = still ? -1 : to;
  });

  return {
    open(ring) {
      open = true; leaving = false; box.hidden = false; document.documentElement.classList.add('about-open'); shown = '';
      scroller.scrollTop = ctl ? toY([0, 5.98, 13.0][ring] || 0) : ring ? boards[6].offsetTop - 80 : 0;
      if (ctl) { ctl.goInside(true); w = toW(scroller.scrollTop); ctl.frame(w / 15.5); update(); go(toY([0.52, 6.52, 14.2][ring]), 2600); }
      scroller.focus({ preventScroll: true });
    },
    close() { open = false; cancelAnimationFrame(pan); heading = -1; [...boards, ...lines, last].forEach((el) => el.classList.remove('on')); box.hidden = true; document.documentElement.classList.remove('about-open'); if (ctl) ctl.goInside(false); },
  };
}
