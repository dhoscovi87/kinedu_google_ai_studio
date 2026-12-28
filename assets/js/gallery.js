/* Kinetic Edu: project gallery (projects.html).
   The project cards in the grid are the source of truth. This script reads them, hangs a copy of each
   on the inside of a 3D ring you can spin (drag, sideways scroll, arrow keys, buttons), and opens any
   project large in a lightbox. Filters work on the ring and the grid together.
   With JavaScript off, the grid alone is the page. Calm mode and "reduce motion" stop the slow
   self-turning and the glide; the buttons and keys still turn the ring, one card at a time. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var stage = doc.getElementById('ring-stage');
  var ring = doc.getElementById('ring');
  var grid = doc.getElementById('project-grid');
  if (!stage || !ring || !grid) return;

  /* ===== SETTINGS ===== */
  var AUTO_DEG_PER_SEC = 3.2;   // self-turning speed while nobody is touching it (one full turn in ~2 minutes)
  var AUTO_DELAY = 5000;        // quiet time after the last interaction before it starts turning again
  var FRICTION = 0.94;          // how fast a flick slows down (per 16 ms); lower = stops sooner
  var EASE = 0.14;              // glide toward a card: fraction of the remaining distance per frame
  var SETTLE = 160;             // after sideways scrolling stops, wait this long then land on a card
  var CLICK_SLOP = 6;           // pointer may move this many px and still count as a click

  function $(sel, el) { return (el || doc).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); }
  function calm() {
    return root.getAttribute('data-calm') === 'true' ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ===== data: one entry per grid card ===== */
  var items = $all('.project-card', grid).map(function (card, i) {
    var img = $('img', card), desc = $('[data-desc]', card), built = $('[data-built]', card), cluster = $('.cluster', card);
    var ages = (card.getAttribute('data-ages') || '5-14').split('-').map(Number);
    var src = img ? img.getAttribute('src') : '';
    return {
      i: i, card: card, id: card.id || ('project-' + i),
      title: $('h3', card).textContent.trim(),
      // thumb goes on the ring, full in the lightbox; a card can name both, else its own <img> serves for both
      thumb: card.getAttribute('data-thumb') || src, full: card.getAttribute('data-full') || src,
      alt: img ? (img.getAttribute('alt') || '') : '',
      stages: (card.getAttribute('data-stages') || '').split(/\s+/).filter(Boolean),
      ageMin: ages[0], ageMax: ages[1] || ages[0],
      chips: cluster ? cluster.innerHTML : '',
      desc: desc ? desc.textContent.trim() : '',
      built: built ? built.innerHTML : ''
    };
  });
  if (!items.length) return;

  /* ===== ring state ===== */
  var visible = items.slice();   // after the filter
  var els = [];                  // ring cards, same order as `visible`
  var faceW = 0, faceH = 0, radius = 0, step = 360 / items.length, frontScale = 1;
  var theta = 0, target = 0, vel = 0;
  var mode = 'idle';             // 'drag' | 'inertia' | 'ease' | 'idle'
  var front = -1, idleAt = 0, inView = true, hovering = false, raf = 0, lastT = 0, autoTimer = 0;

  var captionTitle = $('#ring-title'), captionMeta = $('#ring-meta'), captionDesc = $('#ring-desc'),
      captionPos = $('#ring-pos'), announcer = $('#ring-announce'), openBtn = $('#ring-open'),
      emptyNote = $('#ring-empty'), countEl = $('#filter-count'), gridEmpty = $('#grid-empty');

  function layout() {
    var w = stage.clientWidth || 320, n = Math.max(visible.length, 1);
    var persp = Math.max(900, Math.min(1400, w * 1.1));
    // phones get a bolder front card; wide screens keep the ring in proportion to the page
    faceW = w < 640 ? Math.min(200, w * 0.46) : Math.max(150, Math.min(250, w * 0.22));
    faceH = Math.round(faceW * 0.75);
    radius = (faceW * 1.08 * Math.max(n, 6)) / (2 * Math.PI);
    step = 360 / n;
    frontScale = persp / Math.max(persp - radius, 1);
    stage.style.setProperty('--face-w', faceW + 'px');
    stage.style.setProperty('--face-h', faceH + 'px');
    stage.style.setProperty('--persp', persp + 'px');
    stage.style.setProperty('--ring-h', Math.round(faceH * frontScale + 64) + 'px');
    els.forEach(function (el, k) {
      el.style.transform = 'rotateY(' + (k * step).toFixed(3) + 'deg) translateZ(' + radius.toFixed(1) + 'px)';
    });
  }

  function buildRing() {
    ring.innerHTML = '';
    els = visible.map(function (it, k) {
      var b = doc.createElement('button');
      b.type = 'button'; b.className = 'ring__card'; b.tabIndex = -1; b.setAttribute('data-k', k);
      b.setAttribute('aria-label', it.title);
      ['', ' ring__face--back'].forEach(function (mod) {
        var f = doc.createElement('span'); f.className = 'ring__face' + mod;
        var img = doc.createElement('img'); img.src = it.thumb; img.alt = it.alt || it.title || 'Kinetic Edu student STEM project'; img.decoding = 'async'; img.draggable = false;
        f.appendChild(img); b.appendChild(f);
      });
      ring.appendChild(b);
      return b;
    });
    if (emptyNote) emptyNote.hidden = visible.length > 0;
    layout();
  }

  function render() {
    ring.style.transform = 'rotateY(' + theta.toFixed(3) + 'deg)';
    var best = -1, bestCos = -2;
    for (var k = 0; k < els.length; k++) {
      var phi = (((theta + k * step) % 360) + 540) % 360 - 180;  // 0 = facing the viewer
      var c = Math.cos(phi * Math.PI / 180);
      els[k].style.setProperty('--dim', Math.min(0.72, Math.max(0, (1 - c) * 0.45)).toFixed(3));
      if (c > bestCos) { bestCos = c; best = k; }
    }
    if (best !== front) { front = best; caption(); }
  }

  function caption() {
    var it = visible[front];
    if (!it) {
      if (captionTitle) captionTitle.textContent = 'No projects match this filter';
      if (captionMeta) captionMeta.innerHTML = '';
      if (captionDesc) captionDesc.textContent = '';
      if (captionPos) captionPos.textContent = '0 / 0';
      if (openBtn) openBtn.disabled = true;
      return;
    }
    if (captionTitle) captionTitle.textContent = it.title;
    if (captionMeta) captionMeta.innerHTML = it.chips;
    if (captionDesc) captionDesc.textContent = it.desc;
    if (captionPos) captionPos.textContent = (front + 1) + ' / ' + visible.length;
    if (openBtn) openBtn.disabled = false;
  }
  function announce(text) { if (announcer) { announcer.textContent = ''; announcer.textContent = text; } }

  /* ===== the frame loop: runs only while something moves ===== */
  function autoOk(now) {
    return !calm() && inView && !hovering && !lightbox.open && visible.length > 1 &&
      !stage.matches(':focus-within') && now - idleAt > AUTO_DELAY;
  }
  function frame(now) {
    var dt = Math.min(48, now - (lastT || now)); lastT = now;
    var busy = true;
    if (mode === 'inertia') {
      theta += vel * dt;
      vel *= Math.pow(FRICTION, dt / 16);
      if (Math.abs(vel) < 0.004) snap();
      render();
    } else if (mode === 'ease') {
      var gap = target - theta;
      if (Math.abs(gap) < 0.02 || calm()) { theta = target; mode = 'idle'; idleAt = now; armAuto(); }
      else theta += gap * Math.min(1, EASE * dt / 16);
      render();
    } else if (mode === 'idle' && autoOk(now)) {
      theta += AUTO_DEG_PER_SEC * dt / 1000;
      render();
    } else if (mode !== 'drag') {
      busy = false;
    }
    raf = busy ? requestAnimationFrame(frame) : 0;
    if (!busy) lastT = 0;
  }
  function wake() { if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); } }
  function armAuto() { clearTimeout(autoTimer); autoTimer = setTimeout(wake, AUTO_DELAY + 20); }
  function touched() { idleAt = performance.now(); stage.classList.add('is-touched'); }

  function snap() { goToTheta(Math.round(theta / step) * step); }
  function goToTheta(t) { target = t; vel = 0; mode = 'ease'; wake(); }
  function goTo(k, say) {
    if (!visible.length) return;
    k = ((k % visible.length) + visible.length) % visible.length;
    var want = -k * step;
    var d = (((want - theta) % 360) + 540) % 360 - 180;
    touched(); goToTheta(theta + d);
    if (say) announce(visible[k].title + ', ' + (k + 1) + ' of ' + visible.length);
  }

  /* ===== drag and flick ===== */
  var drag = null, suppressClick = false, settleTimer = 0;
  stage.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag = { lastX: e.clientX, lastT: performance.now(), moved: 0 };
    vel = 0; mode = 'drag'; suppressClick = false; touched(); wake();
  });
  function move(e) {
    if (!drag) return;
    var now = performance.now(), dx = e.clientX - drag.lastX, dt = Math.max(1, now - drag.lastT);
    drag.moved += Math.abs(dx);
    if (drag.moved > CLICK_SLOP) stage.classList.add('is-dragging');
    var deg = dx * step / (faceW * frontScale);   // pulling the front card its own width moves one card along
    theta += deg; vel = deg / dt;
    drag.lastX = e.clientX; drag.lastT = now;
    render();
  }
  function end() {
    if (!drag) return;
    var moved = drag.moved; drag = null;
    stage.classList.remove('is-dragging');
    suppressClick = moved > CLICK_SLOP;
    if (!suppressClick) { mode = 'idle'; idleAt = performance.now(); armAuto(); return; }
    if (calm() || Math.abs(vel) < 0.02) snap(); else { mode = 'inertia'; wake(); }
    setTimeout(function () { suppressClick = false; }, 0);
  }
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  /* sideways scrolling (trackpad swipe, shift+wheel) turns the ring; plain vertical scrolling scrolls the page */
  stage.addEventListener('wheel', function (e) {
    var dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
    if (!dx || !visible.length) return;
    e.preventDefault();
    touched(); mode = 'drag'; vel = 0;
    theta -= dx * step / (faceW * frontScale);
    render();
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () { if (mode === 'drag' && !drag) snap(); }, SETTLE);
  }, { passive: false });

  /* click a card: open it if it is at the front, otherwise bring it round first */
  stage.addEventListener('click', function (e) {
    var card = e.target.closest ? e.target.closest('.ring__card') : null;
    if (!card || suppressClick) return;
    var k = parseInt(card.getAttribute('data-k'), 10);
    if (k === front) openLightbox(k, stage); else goTo(k, true);
  });

  /* keyboard on the stage */
  stage.addEventListener('keydown', function (e) {
    if (!visible.length) return;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': goTo(front + 1, true); break;
      case 'ArrowLeft': case 'ArrowUp': goTo(front - 1, true); break;
      case 'Home': goTo(0, true); break;
      case 'End': goTo(visible.length - 1, true); break;
      case 'Enter': case ' ': openLightbox(front, stage); break;
      default: return;
    }
    e.preventDefault();
  });
  stage.addEventListener('focusin', function () { touched(); });
  stage.addEventListener('focusout', function () { idleAt = performance.now(); armAuto(); });
  if (finePointer) {
    stage.addEventListener('pointerenter', function () { hovering = true; });
    stage.addEventListener('pointerleave', function () { hovering = false; idleAt = performance.now(); armAuto(); });
  }

  /* buttons under the ring */
  var prevBtn = $('#ring-prev'), nextBtn = $('#ring-next');
  if (prevBtn) prevBtn.addEventListener('click', function () { goTo(front - 1, true); });
  if (nextBtn) nextBtn.addEventListener('click', function () { goTo(front + 1, true); });
  if (openBtn) openBtn.addEventListener('click', function () { openLightbox(front, openBtn); });

  /* only turn by itself while on screen */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      inView = en[0].isIntersecting;
      if (inView) { idleAt = performance.now() - AUTO_DELAY + 800; armAuto(); }
    }, { threshold: 0.2 }).observe(stage);
  }
  if ('ResizeObserver' in window) {
    var rw = 0;
    new ResizeObserver(function () {
      var w = stage.clientWidth; if (w === rw) return; rw = w; layout(); render();
    }).observe(stage);
  }
  new MutationObserver(function () { if (calm()) { vel = 0; if (mode === 'inertia') snap(); } })
    .observe(root, { attributes: true, attributeFilter: ['data-calm'] });

  /* ===== filters: one choice at a time, applied to the ring and the grid ===== */
  var filterBtns = $all('[data-filter]');
  function matches(it, key) {
    if (!key || key === 'all') return true;
    var parts = key.split(':');
    if (parts[0] === 'stage') return it.stages.indexOf(parts[1]) >= 0;
    if (parts[0] === 'age') {
      var band = parts[1].split('-').map(Number);
      return it.ageMin <= band[1] && it.ageMax >= band[0];
    }
    return true;
  }
  function applyFilter(key, say) {
    filterBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-filter') === key ? 'true' : 'false'); });
    visible = items.filter(function (it) { return matches(it, key); });
    items.forEach(function (it) { it.card.hidden = visible.indexOf(it) < 0; });
    if (gridEmpty) gridEmpty.hidden = visible.length > 0;
    if (countEl) countEl.textContent = visible.length === items.length ? 'All ' + items.length + ' projects' : visible.length + ' of ' + items.length + ' projects';
    theta = 0; target = 0; vel = 0; mode = 'idle'; front = -1;
    buildRing(); render(); touched(); armAuto();
    if (say) announce(visible.length + ' projects shown');
  }
  filterBtns.forEach(function (b) {
    b.addEventListener('click', function () { applyFilter(b.getAttribute('data-filter'), true); });
  });

  /* ===== grid cards open the same lightbox ===== */
  grid.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('a')) return;
    var card = e.target.closest ? e.target.closest('.project-card') : null;
    if (!card) return;
    var it = items.filter(function (x) { return x.card === card; })[0];
    var k = visible.indexOf(it);
    if (k < 0) return;
    openLightbox(k, $('.project-card__open', card) || card);
  });

  /* ===== lightbox ===== */
  var lightbox = $('#lightbox'), box = $('.lightbox__box', lightbox);
  var lbImg = $('#lb-img'), lbTitle = $('#lb-title'), lbMeta = $('#lb-meta'), lbDesc = $('#lb-desc'),
      lbBuilt = $('#lb-built'), lbPos = $('#lb-pos'), returnFocus = null, current = -1;
  function fill(k) {
    var it = visible[k]; if (!it) return;
    current = k;
    lbImg.src = it.full; lbImg.alt = it.alt;
    lbTitle.textContent = it.title; lbMeta.innerHTML = it.chips; lbDesc.textContent = it.desc;
    lbBuilt.innerHTML = it.built; lbBuilt.hidden = !it.built;
    lbPos.textContent = (k + 1) + ' / ' + visible.length;
  }
  function openLightbox(k, from) {
    if (!visible[k]) return;
    fill(k); returnFocus = from || null;
    if (typeof lightbox.showModal === 'function') { if (!lightbox.open) lightbox.showModal(); }
    else lightbox.setAttribute('open', '');
    doc.body.classList.add('lightbox-open');
    requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add('is-in'); }); });
    var closeBtn = $('.lightbox__close', lightbox); if (closeBtn) closeBtn.focus();
  }
  function closeLightbox() {
    box.classList.remove('is-in');
    if (typeof lightbox.close === 'function') lightbox.close(); else lightbox.removeAttribute('open');
  }
  lightbox.addEventListener('close', function () {
    doc.body.classList.remove('lightbox-open');
    if (returnFocus && returnFocus.focus) returnFocus.focus();
    idleAt = performance.now(); armAuto();
  });
  lightbox.addEventListener('click', function (e) { if (e.target === lightbox) closeLightbox(); });
  $all('[data-lb-close]', lightbox).forEach(function (b) { b.addEventListener('click', closeLightbox); });
  function lbStep(d) {
    if (!visible.length) return;
    var k = ((current + d) % visible.length + visible.length) % visible.length;
    fill(k); goTo(k);   // the ring follows, so closing the lightbox shows the same card at the front
  }
  var lbPrev = $('#lb-prev'), lbNext = $('#lb-next');
  if (lbPrev) lbPrev.addEventListener('click', function () { lbStep(-1); });
  if (lbNext) lbNext.addEventListener('click', function () { lbStep(1); });
  lightbox.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { lbStep(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { lbStep(-1); e.preventDefault(); }
  });

  /* ===== start ===== */
  applyFilter('all');
  // #some-project-id in the address turns the ring to that card
  var hash = (location.hash || '').slice(1);
  if (hash) {
    var k0 = -1;
    visible.forEach(function (it, k) { if (it.id === hash) k0 = k; });
    if (k0 >= 0) { theta = -k0 * step; render(); }
  }
  idleAt = performance.now() - AUTO_DELAY + 1200;   // first turn starts shortly after load
  armAuto();
})();
