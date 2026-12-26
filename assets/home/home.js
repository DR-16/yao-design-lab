/* Home · turns scrolling into scene time and scene time into words. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var clamp = Lab.clamp, ease = Lab.ease, FIRST = 5;                                 // the same units as in scene.js
  var canvas = $('#lab'), poster = $('.poster'), burns = $('.burns'), works = $('.works'), contact = $('.contact');
  var words = [$('.w-yao'), $('.w-design'), $('.w-lab'), $('.slogan'), $('.whose')], lines = $$('.burns h2'), names = $$('.names b');
  var items = $$('.work'), END = FIRST + items.length + 1, index = $$('.index a'), into = $('#into'), current = -1, u = 0, about = null, busy = false;

  Lab.lang();

  /* the fonts load beside the page, not before it (a slow font server must not hold up the whole room); the name waits for its own letters, but not for long */
  (function () {
    var links = $$('link[href*="fonts.googleapis"]'), n = links.length, show = function () { document.documentElement.classList.remove('fonts-wait'); };
    function next() { if (--n > 0 || !document.fonts || !document.fonts.load) return; Promise.all([document.fonts.load('300 90px "Big Shoulders Display"', 'YAOLB'), document.fonts.load('italic 90px "Instrument Serif"', 'DESIGN')]).then(show, show); }
    links.forEach(function (l) { if (l.sheet && l.media !== 'print') next(); else l.addEventListener('load', next); });      // the page itself stops waiting after 1.3 s, see index.html
  })();

  /* where we are, in scene units: poster 0…1, lines 1…5, then one unit for every work, and one for the end */
  function when() {
    var y = window.scrollY, vh = window.innerHeight, a = burns.offsetTop, b = works.offsetTop, c = contact.offsetTop - vh, z = document.documentElement.scrollHeight - vh;
    if (y < a) return y / Math.max(1, a);
    if (y < b) return 1 + (y - a) / Math.max(1, b - a) * (FIRST - 1);
    if (y < c) return FIRST + (y - b) / Math.max(1, c - b) * items.length;
    return FIRST + items.length + (y - c) / Math.max(1, z - c);
  }
  var moment = Lab.place({ get small() { return scene.small; }, get on() { return scene.on; } }, function () { return when() / END; });
  function whereIs(i) { var b = works.offsetTop, c = contact.offsetTop - window.innerHeight; return b + (c - b) * (i + 0.30) / items.length; }     // the middle of a work's stay

  var settled, ready = new Promise(function (ok) { settled = ok; });                  // the 3D picture is there, or we know it will not come
  var closing = false, opener = null, scene = Lab.scene({
    canvas: canvas, phone: '(max-aspect-ratio: 1/1)',
    load: function (o) {
      return import('./scene.js').then(function (m) {
        var c = m.createHome(canvas, { phone: o.phone, still: o.still, assets: 'assets/', works: items.map(function (el) { return { slug: el.dataset.work, element: ['economy', 'emotion', 'welfare', 'creative'].filter(function (k) { return el.classList.contains(k); })[0] }; }), onElements: showNames, onTime: words_ }); measure(c); return c;
      });
    },
    onReady: function (ctl) { furnish(ctl); settled(); },
    onFail: function () { var was = document.body.classList.contains('mode-about'); if (about) { about.close(); about = null; document.body.classList.remove('mode-about'); } update(); settled(); if (was) openAbout(0); },
  });

  /* the picture makes room for the words: on a phone it ends where they begin, on a computer above the row of names. Safari's own bar shortens the pinned part but not the picture, so it has to be measured */
  function measure(c) {
    c = c && c.room ? c : scene.controller; var h = canvas.clientHeight, row = $('.index'); if (!c || !h) return;
    c.room(Math.min.apply(null, items.map(function (el) { return el.offsetTop; })) / h, row.offsetParent ? row.offsetTop / h : 1, (row.parentNode.clientHeight - $('.contact-in').offsetHeight) / h);
  }
  window.addEventListener('resize', measure); document.addEventListener('ydl-lang', measure); if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', measure);

  /* the things arrive one after another once the first picture is up, the nearest first */
  var THINGS = { 'ai-revolution': 'ai-revolution', compare: 'compare', aive: 'aive', 'gesture-core': 'gesture-core', 'lessons-in-chemistry': 'lessons-in-chemistry', 'whiskey-on-vinyl': 'whiskey-on-vinyl', still: 'still', 'stock-agent': 'stock-agent', 'wrong-formula': 'wrong-formula', 'yao-flame': 'yao-flame' };
  function furnish(ctl) {
    var left = items.map(function (_, i) { return i; }), idle = window.requestIdleCallback || function (f) { return setTimeout(f, 60); };
    (function next() {
      if (!left.length) return;
      var here = Math.max(0, Math.round(u - FIRST)); left.sort(function (a, b) { return Math.abs(a - here) - Math.abs(b - here); });
      var i = left.shift();
      import('../' + THINGS[items[i].dataset.work] + '/object.js').then(function (m) { return new Promise(function (ok) { idle(function () { Promise.resolve(ctl.furnish(i, m)).then(ok, ok); }); }); }, function (e) { console.warn('no object for', items[i].dataset.work, e.message); }).then(next);
    })();
  }

  function showNames(k, at) {
    names.forEach(function (el, i) {
      el.style.opacity = k.toFixed(3); if (k <= 0) return;
      el.style.transform = 'translate(' + ((at[i].x * 0.5 + 0.5) * window.innerWidth).toFixed(1) + 'px,' + ((0.5 - at[i].y * 0.5) * window.innerHeight).toFixed(1) + 'px) translate(-50%,-50%)';
    });
  }

  function update() {
    if (document.body.classList.contains('mode-about')) return;                        // the room inside the rings has its own scroll
    u = moment() * END; scene.set(clamp(u / END));
    if (!scene.on) { words.forEach(function (el) { if (el) el.style.cssText = ''; }); document.body.classList.toggle('at-top', window.scrollY < 40); return; }
    if (!document.body.classList.contains('scene-lit')) words_(u);
  }
  /* a text is on only while the scroll AND the camera are at its place, or it comes before its picture and slides over it */
  function lineAt(x) { return x < 1.02 ? -1 : x >= FIRST - 0.28 ? 9 : Math.min(3, Math.floor(x - 1)); }
  function workAt(x) { var v = x - FIRST, f = v - Math.floor(v); return v < -0.02 || v > items.length - 0.42 || (f > 0.66 && f < 0.96) ? -1 : clamp01(Math.floor(v + 0.04), items.length - 1); }
  function words_(cam) {
    if (document.body.classList.contains('mode-about') || !scene.on) return;
    var u0 = u, u1 = Math.max(u, cam);
    /* the poster leaves in layers: near letters faster than far ones */
    var k = ease(u1, 0.04, 0.62);
    words.forEach(function (el, i) { if (el) { el.style.opacity = (1 - ease(u1, 0.02 + i * 0.03, 0.40 + i * 0.03)).toFixed(3); el.style.transform = 'translate3d(' + [-k * 9, k * 7, k * 13, 0, 0, 0][i] + 'vw,' + (-k * [5, 9, 3, 14, 12, 6][i]) + 'vh,0)'; el.style.visibility = u1 > 0.6 ? 'hidden' : ''; } });
    document.body.classList.toggle('at-top', u1 < 0.5);
    var line = lineAt(u0), here = lineAt(cam) === line;
    lines.forEach(function (el, i) { el.classList.toggle('on', here && i === line); el.classList.toggle('past', i < line); });
    var v = u - FIRST, i = workAt(u0); if (workAt(cam) !== i) i = -1;                                       // between two works the picture speaks alone
    if (i !== current) {
      current = i;
      items.forEach(function (el, n) { el.classList.toggle('on', n === i); });
      if (i >= 0) { index.forEach(function (el, n) { el.classList.toggle('on', n === i); }); setTimeout(function () { if (current === i) fetchPage(i); }, 500); }
    }
    $('.index').style.opacity = ease(v, -0.25, 0) * (1 - ease(v, items.length - 0.5, items.length - 0.3));
    $$('.lab-nav nav a').forEach(function (a) { a.classList.toggle('on', a.dataset.go === (u >= FIRST + items.length ? 'contact' : u >= FIRST - 0.2 ? 'work' : '')); });
  }
  function clamp01(n, max) { return Math.max(0, Math.min(max, n)); }

  /* a guided pan; Safari's own smooth scrolling is a hard cut over long distances */
  var pan = 0, quietly = 0;
  function arrive(ms) { clearTimeout(quietly); quietly = setTimeout(function () { document.body.classList.remove('panning'); }, ms); }
  function goTo(y, instant) {
    cancelAnimationFrame(pan); var from = window.scrollY, d = y - from; if (Math.abs(d) < 2) return;
    if (instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { window.scrollTo({ top: y, behavior: 'instant' }); return; }
    var ms = Math.max(1000, Math.min(3000, Math.abs(d) * 0.7)), t0 = performance.now(); clearTimeout(quietly); document.body.classList.add('panning');      // nobody talks on the way
    (function step() { var t = Math.min(1, (performance.now() - t0) / ms), k = t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2; window.scrollTo(0, from + d * k); if (t < 1) pan = requestAnimationFrame(step); else arrive(120); })();
  }
  ['wheel', 'touchstart', 'keydown'].forEach(function (e) { window.addEventListener(e, function () { cancelAnimationFrame(pan); arrive(0); }, { passive: true }); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
    var id = a.getAttribute('href').slice(1), n = items.findIndex(function (el) { return el.dataset.work === id; });
    e.preventDefault();
    if (id === 'about') return openAbout(0);
    if (id === 'work') n = 0;
    if (n >= 0) { if (!scene.on) return items[n].scrollIntoView(); return goTo(whereIs(n)); }
    goTo(id === 'contact' ? document.documentElement.scrollHeight : 0);
  });

  /* ---------------------------------------- the lantern under your hands */
  var held = -1, startX = 0, startY = 0, lastX = 0, lastT = 0, far = 0, mouse = window.matchMedia('(hover: hover)').matches;
  function ndc(e) { return [e.clientX / window.innerWidth * 2 - 1, 1 - e.clientY / window.innerHeight * 2]; }
  function free(e) { return !busy && !(e.target.closest && e.target.closest('a,button,nav,.about')); }
  window.addEventListener('pointermove', function (e) {
    var c = scene.controller; if (!c) return; var p = ndc(e);
    if (e.pointerType === 'mouse') c.point(p[0], p[1]);
    if (held >= 0) { far = Math.max(far, Math.hypot(e.clientX - startX, e.clientY - startY)); c.drag(held, e.clientX - lastX, (e.timeStamp - lastT) / 1000); lastX = e.clientX; lastT = e.timeStamp; return; }
    if (mouse) document.body.style.cursor = !free(e) ? '' : u < 0.5 && c.pick(p[0], p[1]) >= 0 ? 'grab' : current >= 0 && c.hit(p[0], p[1]) === current ? 'pointer' : '';
  }, { passive: true });
  window.addEventListener('pointerdown', function (e) {
    var c = scene.controller; if (!c || !free(e) || e.button) return; var p = ndc(e);
    if (u < 0.5) { held = c.pick(p[0], p[1]); startX = lastX = e.clientX; startY = e.clientY; lastT = e.timeStamp; far = 0; if (held >= 0 && mouse) document.body.style.cursor = 'grabbing'; }
    else if (current >= 0 && c.hit(p[0], p[1]) === current) { held = -2; startX = e.clientX; startY = e.clientY; far = 0; }
  });
  window.addEventListener('pointerup', function (e) {
    var h = held; held = -1; if (scene.controller) scene.controller.drop(); document.body.style.cursor = '';
    if (h >= 0 && far < 7) openAbout(h);
    else if (h === -2 && Math.abs(e.clientX - startX) < 7 && current >= 0) items[current].querySelector('.go').click();
  });
  window.addEventListener('pointercancel', function () { held = -1; if (scene.controller) scene.controller.drop(); });
  window.addEventListener('mousedown', function (e) { if (held !== -1) e.preventDefault(); });      // a ring in the hand is not a text selection

  /* opening a work: walk up to it, then its page takes over. The page is fetched while you are still reading its name */
  var fetched = {}, calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fetchPage(i) { var href = items[i] && items[i].querySelector('.go').getAttribute('href'); if (!href || fetched[href]) return; fetched[href] = 1; var l = document.createElement('link'); l.rel = 'prefetch'; l.href = href; document.head.appendChild(l); }
  items.forEach(function (el, i) {
    el.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a'), c = scene.controller; if (!a || !c || calm || busy || i !== current || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault(); busy = true; cancelAnimationFrame(pan); document.body.classList.add('leaving');
      var gone = false, go = function () { if (!gone) { gone = true; location.href = a.href; } }; c.dive(i, 720, go); setTimeout(go, 1100);
    });
  });
  window.addEventListener('pageshow', function (e) { if (!e.persisted) return; busy = false; document.body.classList.remove('leaving'); if (scene.controller) scene.controller.surface(); });

  /* ------------------------ About: a room of its own, loaded when you enter it */
  function openAbout(ring) {
    if (busy) return; busy = true; cancelAnimationFrame(pan); arrive(0); opener = document.activeElement;
    var back = window.scrollY, go = function () {
      return (about ? Promise.resolve(about) : ready.then(function () { return import('./about.js'); }).then(function (m) { return m.createAbout({ root: $('#aboutRoot'), scene: scene.on && scene.controller ? scene : null, onLeave: closeAbout, phone: scene.small.matches, still: window.matchMedia('(prefers-reduced-motion: reduce)').matches }).then(function (a) { about = a; return a; }); }));
    };
    if (location.hash !== '#about') history.pushState({ about: true, y: back }, '', '#about');
    var room = go(), flew = ready.then(function () { return new Promise(function (ok) {
      if (location.hash !== '#about') return ok();
      var c = scene.controller; if (!c || calm || u > 0.6) { into.classList.add('out'); into.style.transition = 'opacity 0.35s'; into.style.opacity = 1; return setTimeout(ok, 360); }
      into.classList.remove('out'); into.style.transition = 'opacity 0.42s 0.38s ease-in'; into.style.opacity = 1; document.body.classList.add('entering'); c.enter(ring, 800, ok);
    }); });
    Promise.all([room, flew]).then(function (r) {
      var c = scene.controller; document.body.classList.remove('entering');
      if (location.hash !== '#about') { into.style.opacity = 0; if (c) c.leave(600); busy = false; return; }        // changed your mind on the way in
      document.body.classList.add('mode-about'); r[0].open(ring); if (c) c.leave(1);
      into.style.transition = 'opacity 0.7s'; into.style.opacity = 0; busy = false;
    }, function (e) { console.warn('About could not open:', e); into.style.opacity = 0; if (scene.controller) scene.controller.leave(1); busy = false; if (location.hash === '#about') history.replaceState(null, '', location.pathname); });
  }
  function closeAbout(toWorks) {
    if (!about || closing || !document.body.classList.contains('mode-about')) return; closing = true;
    if (location.hash === '#about') { if (history.state && history.state.about) history.back(); else history.replaceState(null, '', location.pathname + location.search); }
    into.classList.add('out'); into.style.transition = 'opacity 0.3s'; into.style.opacity = 1;
    setTimeout(function () {
      closing = false; about.close(); document.body.classList.remove('mode-about'); if (opener && opener !== document.body && opener.isConnected) opener.focus({ preventScroll: true }); if (toWorks) goTo(whereIs(0), true);
      var c = scene.controller; if (c) c.frame(when() / END);
      into.style.transition = 'opacity 0.7s'; into.style.opacity = 0; update();
    }, 300);
  }
  window.addEventListener('popstate', function () { if (location.hash === '#about') return openAbout(0); if (busy) { into.style.transition = 'opacity 0.3s'; into.style.opacity = 0; } closeAbout(false); });
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && busy && location.hash === '#about') history.back(); });

  Lab.onScroll(update);

  /* coming back from a work: stand in front of it again */
  var hash = location.hash.slice(1), last = null; try { last = sessionStorage.getItem('ydl-last'); } catch (e) { /* private mode */ }
  if (hash === 'about') { if (!(history.state && history.state.about)) history.replaceState(null, '', location.pathname); openAbout(0); }
  else if (hash) {
    history.replaceState(null, '', location.pathname + location.search);               // or the browser would jump to the top of the section by itself
    if (hash === 'work' && last) hash = last;
    var n = items.findIndex(function (el) { return el.dataset.work === hash; });
    requestAnimationFrame(function () { goTo(n >= 0 ? whereIs(n) : hash === 'work' ? whereIs(0) : hash === 'contact' ? document.documentElement.scrollHeight : 0, true); });
  }
})();
