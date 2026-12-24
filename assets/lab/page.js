/* Yao Design Lab · what every page needs around its 3D scene. Plain script, no modules,
   so the words, the language switch and the scrolling work even when WebGL does not. */
(function () {
  'use strict';
  var clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  var Lab = window.Lab = { clamp: clamp };

  Lab.mix = function (a, b, t) { return a + (b - a) * t; };
  Lab.ease = function (x, a, b) { var t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* Language. <span data-lang="cn|en"> pairs; the choice is remembered across the whole site.
     First visit: Chinese browser → Chinese, anything else → English. */
  Lab.lang = function () {
    var KEY = 'ydl-lang', body = document.body, buttons = document.querySelectorAll('[data-set-lang]'), saved = null;
    function set(l) {
      if (l !== 'en' && l !== 'cn') l = /^zh/i.test(navigator.language || '') ? 'cn' : 'en';
      body.classList.remove('lang-en', 'lang-cn'); body.classList.add('lang-' + l);
      document.documentElement.lang = l === 'cn' ? 'zh-CN' : 'en';
      buttons.forEach(function (b) { var on = b.dataset.setLang === l; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
      try { localStorage.setItem(KEY, l); } catch (e) { /* private mode */ }
      document.dispatchEvent(new CustomEvent('ydl-lang', { detail: l }));      // scenes redraw the words they carry
      return l;
    }
    buttons.forEach(function (b) { b.addEventListener('click', function () { set(b.dataset.setLang); }); });
    try { saved = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
    return set(saved);
  };

  /* so that the home page can put you back in front of the work you come from */
  var here = /\/projects\/([\w-]+)\.html/.exec(location.pathname);
  if (here) try { sessionStorage.setItem('ydl-last', here[1]); } catch (e) { /* private mode */ }

  /* A 3D scene behind the page.
       canvas   the element
       load()   returns a promise of a controller (what S.run() in kit.js gives back)
       onReady(controller), onFail()   optional
     Body classes: scene-on (we are going to try), scene-lit (it is on screen). When it cannot run,
     both are removed and the page shows its flat version. Returns { on, set(t, e) }. */
  Lab.scene = function (o) {
    var body = document.body, canvas = o.canvas, ctl = null, dead = false, T = 0, E = 0, w = 0, h = 0;
    var shape = o.phone || '(max-width: 720px)', was = null;
    var small = { media: shape, get matches() { return window.matchMedia(shape).matches; } };      // asked afresh every time: inside a resize Safari still gives a stored list's old answer
    var api = { on: !!window.WebGL2RenderingContext, small: small, set: function (t, e) { T = t; E = e || 0; if (ctl) ctl.set(T, E); }, get controller() { return ctl; } };
    function fail(why) {
      if (dead) return; dead = true; api.on = false; body.classList.remove('scene-on', 'scene-lit');
      if (ctl) { ctl.stop(); ctl = null; }
      if (why) console.warn('3D scene unavailable, showing the flat page instead:', why);
      if (o.onFail) o.onFail(!!document.createElement('canvas').getContext('webgl2'));
    }
    function fit() {
      var nw = canvas.clientWidth, nh = canvas.clientHeight, s = small.matches;
      if (!ctl || !nw || (nw === w && nh === h && s === was)) return;
      w = nw; h = nh; was = s; ctl.setSize(w, h, s);
    }
    Lab.view = api;                                     // for tests: Lab.view.controller
    if (!api.on) { setTimeout(fail, 0, 'no WebGL2'); return api; }
    body.classList.add('scene-on');
    canvas.addEventListener('webglcontextlost', function () { fail('context lost'); });
    Promise.race([o.load({ phone: small.matches, still: window.matchMedia('(prefers-reduced-motion: reduce)').matches }),
      new Promise(function (_, no) { setTimeout(no, o.wait || 15000, new Error('timeout')); })])
      .then(function (c) {
        if (dead) return null;
        ctl = c; fit(); ctl.set(T, E);
        return ctl.warm().then(function () {
          if (dead) return;
          fit(); ctl.set(T, E); ctl.start(); body.classList.add('scene-lit');
          window.addEventListener('resize', fit); if (window.ResizeObserver) new ResizeObserver(fit).observe(canvas);      // an iPhone opened on its side changes size without saying so
          if (document.fonts && document.fonts.ready) { var letters = function () { if (ctl) ctl.fonts(); }; document.fonts.ready.then(letters); if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', letters); }      // words painted into the scene are painted again when their font arrives
          document.addEventListener('ydl-lang', function () { if (ctl) ctl.fonts(); });
          if (o.onReady) o.onReady(ctl);
        });
      }).catch(fail);
    return api;
  };

  /* Turning a phone, or losing the 3D, changes the height of everything. Keep the reader at the same moment of the story:
       var when = Lab.place(scene, function () { return …the time now, 0…1… }, track);   and in update():  var t = when();
     track: the tall element the film belongs to; behind its end, the reader's share of the rest of the page is kept */
  Lab.place = function (scene, read, track) {
    var shape = '', t = 0, rest = 0, root = document.documentElement;
    function to(y) { window.scrollTo({ top: y, behavior: 'instant' }); }
    function end() { return track.getBoundingClientRect().bottom + window.scrollY - window.innerHeight; }
    return function () {
      var s = scene.small.matches + '|' + scene.on + '|' + root.scrollHeight, i, m, lo = 0, hi = root.scrollHeight - window.innerHeight;
      if (s !== shape) {
        if (shape && track && t >= 1) to(end() + rest * (hi - end()));
        else if (shape && t > 0 && t < 1) for (i = 0; i < 16; i++) { m = (lo + hi) / 2; to(m); if (read() < t) lo = m; else hi = m; }      // time only grows with scrolling, so halve the distance until we are there
        shape = s;
      }
      t = read(); if (track && t >= 1) rest = clamp((window.scrollY - end()) / Math.max(1, root.scrollHeight - window.innerHeight - end()));
      return t;
    };
  };

  /* Timelines, 0…1 */
  Lab.through = function (el) {                        // a tall element with a pinned stage inside
    var q = el.getBoundingClientRect(); return clamp(-q.top / Math.max(1, q.height - window.innerHeight));
  };
  Lab.after = function (el, until) {                   // from the end of that element until another one is mid-screen (or the page ends)
    var vh = window.innerHeight, end = el.getBoundingClientRect().bottom, q = until && until.getBoundingClientRect();
    var left = q ? q.top + q.height / 2 - vh / 2 : document.documentElement.scrollHeight - window.scrollY - vh;
    return clamp((vh - end) / Math.max(1, vh - end + left));
  };
  /* On a phone the chapters scroll over the pinned scene at their own height, so time is read off the
     cards: chapter i is halfway through when card i is mid-screen. [a, b] = the chapters' share of the timeline. */
  Lab.byCards = function (stage, cards, a, b) {
    var vh = window.innerHeight, s = -stage.getBoundingClientRect().top, q = cards.map(function (c) { return c.getBoundingClientRect(); });
    var at = [[0, 0], [s + q[0].top - vh * 0.86, a]], end = s + q[q.length - 1].bottom, i;
    q.forEach(function (r, k) { at.push([s + r.top + r.height / 2 - vh / 2, a + (k + 0.5) / q.length * (b - a)]); });
    at.push([end - vh * 0.35, b], [end, 1]);
    for (i = 1; i < at.length; i++) if (s <= at[i][0]) return at[i - 1][1] + (at[i][1] - at[i - 1][1]) * clamp((s - at[i - 1][0]) / Math.max(1, at[i][0] - at[i - 1][0]));
    return 1;
  };
  Lab.onScroll = function (fn) {
    var due = false, go = function () { if (!due) { due = true; requestAnimationFrame(function () { due = false; fn(); }); } };
    window.addEventListener('scroll', go, { passive: true }); window.addEventListener('resize', go); window.addEventListener('load', go);
    if (window.ResizeObserver) new ResizeObserver(go).observe(document.body);      // the page can also grow by itself: a picture or a typeface arrives
    fn(); return fn;
  };

  /* things that fade in once when they come into view */
  Lab.reveal = function (selector) {
    var els = document.querySelectorAll(selector || '.reveal');
    if (!('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }); }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) { io.observe(el); });
  };
})();
