/* Kinetic Edu: motion helpers shared by every page.
   - Pointer tilt on elements marked data-tilt (cards, panels). The number is the maximum tilt in degrees.
   - Pointer parallax for the floating panels around the 3D robot.
   - Video helpers: videos marked data-autoplay play only while on screen, and each has a visible pause button.
   All of it switches off in Calm mode and when the visitor's system asks for reduced motion. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  function calm() {
    return root.getAttribute('data-calm') === 'true' ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- tilt ---------- */
  if (fine) {
    Array.prototype.forEach.call(doc.querySelectorAll('[data-tilt]'), function (el) {
      var max = parseFloat(el.getAttribute('data-tilt')) || 6;
      el.addEventListener('pointermove', function (e) {
        if (calm()) return;
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--ry', ((x - 0.5) * 2 * max).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - y) * 2 * max).toFixed(2) + 'deg');
        el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', function () {
        el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ---------- hero parallax ---------- */
  var stage = doc.querySelector('.hero__stage');
  if (stage && fine) {
    var raf = 0, tx = 0, ty = 0;
    window.addEventListener('pointermove', function (e) {
      if (calm()) return;
      tx = (e.clientX / window.innerWidth) * 2 - 1; ty = (e.clientY / window.innerHeight) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(function () {
        raf = 0; stage.style.setProperty('--px', tx.toFixed(3)); stage.style.setProperty('--py', ty.toFixed(3));
      });
    }, { passive: true });
  }

  /* ---------- video ---------- */
  function label(btn, paused) {
    btn.setAttribute('data-paused', paused ? 'true' : 'false');
    btn.setAttribute('aria-label', paused ? 'Play video' : 'Pause video');
  }
  Array.prototype.forEach.call(doc.querySelectorAll('video[data-autoplay]'), function (v) {
    var btn = doc.querySelector('[data-video-toggle][aria-controls="' + v.id + '"]');
    var userPaused = false;
    function play() { var p = v.play(); if (p && p.catch) p.catch(function () {}); if (btn) label(btn, false); }
    function pause() { v.pause(); if (btn) label(btn, true); }
    if (btn) {
      label(btn, true);
      btn.addEventListener('click', function () {
        if (v.paused) { userPaused = false; play(); } else { userPaused = true; pause(); }
      });
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { if (!calm() && !userPaused) play(); } else if (!v.paused) { pause(); }
      }, { threshold: 0.25 }).observe(v);
    }
    new MutationObserver(function () { if (calm()) pause(); })
      .observe(root, { attributes: true, attributeFilter: ['data-calm'] });
  });
})();
