/* Kinetic Edu public site: small vanilla JS, progressive enhancement only.
   Every page still reads correctly with JavaScript off. */
(function () {
  'use strict';

  /* ===== CONFIG: edit values here ===== */
  var CONFIG = {
    BRAND_NAME: 'Kinetic Edu',
    TAGLINE: 'Mobile STEM & robotics learning lab, built around your child',
    CONTACT_EMAIL: 'hello@kineticedustem.com',
    SERVICE_AREA: 'Serving families throughout the Central Valley and East Bay', // the one service-area phrase; tests check every page uses it
    PHONE_SMS: '',                            // PLACEHOLDER: e.g. '+12095550123'. Leave empty to link "Text us" to the contact section.
    FORM_MODE: 'google',                      // 'google' | 'formspree' | 'netlify' | 'portal'
    GOOGLE_FORM_URL: '',                      // PLACEHOLDER: public link to the Google Form
    FORMSPREE_ENDPOINT: '',                   // PLACEHOLDER: e.g. https://formspree.io/f/xxxxxxx
    ASSESSMENT_ENDPOINT: '',                  // PLACEHOLDER: optional JSON endpoint for assessment results
    PORTAL_URL: '',                           // PLACEHOLDER: portal address, used from Phase 3
    BOOKING_URL: '',                          // PLACEHOLDER
    PAYMENT_URL: '',                          // PLACEHOLDER
    SOCIAL_X: '',                             // PLACEHOLDER: e.g. 'https://x.com/kineticedu'
    SOCIAL_FACEBOOK: '',                      // PLACEHOLDER: e.g. 'https://facebook.com/kineticedu'
    SOCIAL_INSTAGRAM: '',                     // PLACEHOLDER: e.g. 'https://instagram.com/kineticedu'
    ANALYTICS_PROVIDER: 'none'                // 'none' | 'cloudflare' | 'goatcounter' | 'plausible'
  };
  window.KINETIC_CONFIG = CONFIG;

  var doc = document;
  function $(sel, root) { return (root || doc).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }
  function store(get, key, val) {
    try { return get ? window.localStorage.getItem(key) : window.localStorage.setItem(key, val); } catch (e) { return null; }
  }

  /* ===== Analytics: counts only, never names or emails ===== */
  function track(name, params) {
    try {
      var p = CONFIG.ANALYTICS_PROVIDER;
      if (p === 'goatcounter' && window.goatcounter && window.goatcounter.count) {
        window.goatcounter.count({ path: 'event/' + name, title: name, event: true });
      } else if (p === 'plausible' && window.plausible) {
        window.plausible(name, { props: params || {} });
      }
      doc.dispatchEvent(new CustomEvent('kinetic:event', { detail: { name: name, params: params || {} } }));
    } catch (e) { /* analytics must never break the page */ }
  }
  window.kineticTrack = track;
  doc.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-cta]') : null;
    if (el) track('cta_click', { cta: el.getAttribute('data-cta') });
    var a = e.target.closest ? e.target.closest('a[href^="http"]') : null;
    if (a && /docs\.google\.com\/forms|forms\.gle/.test(a.href)) track('google_form_click');
  });

  /* ===== Brand and contact from CONFIG ===== */
  $all('[data-brand]').forEach(function (el) { el.textContent = CONFIG.BRAND_NAME; });
  $all('[data-contact-email]').forEach(function (el) {
    el.textContent = CONFIG.CONTACT_EMAIL;
    if (el.tagName === 'A') el.setAttribute('href', 'mailto:' + CONFIG.CONTACT_EMAIL);
  });
  if (CONFIG.PHONE_SMS) {
    $all('[data-text-us]').forEach(function (el) { el.setAttribute('href', 'sms:' + CONFIG.PHONE_SMS); });
  }

  /* ===== Footer social media links (X, Facebook, Instagram) ===== */
  (function () {
    var items = [
      {
        key: 'x',
        label: 'X',
        url: CONFIG.SOCIAL_X,
        svg: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>'
      },
      {
        key: 'facebook',
        label: 'Facebook',
        url: CONFIG.SOCIAL_FACEBOOK,
        svg: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M22 12.06C22 6.505 17.523 2 12 2S2 6.505 2 12.06c0 5.022 3.657 9.184 8.438 9.94v-7.03H7.898v-2.91h2.54V9.845c0-2.522 1.492-3.915 3.777-3.915 1.094 0 2.238.197 2.238.197v2.476h-1.26c-1.243 0-1.63.776-1.63 1.572v1.885h2.773l-.443 2.91h-2.33V22C18.343 21.244 22 17.082 22 12.06z"/></svg>'
      },
      {
        key: 'instagram',
        label: 'Instagram',
        url: CONFIG.SOCIAL_INSTAGRAM,
        svg: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>'
      }
    ];

    $all('.site-footer .footer-grid').forEach(function (grid) {
      if (grid.querySelector('.social-links')) return;
      var targetCol = grid.lastElementChild || grid;
      var wrap = doc.createElement('div');
      wrap.className = 'social-block';

      var row = doc.createElement('div');
      row.className = 'social-links';
      row.setAttribute('aria-label', 'Social media');

      var status = doc.createElement('p');
      status.className = 'social-status';
      status.setAttribute('aria-live', 'polite');

      items.forEach(function (item) {
        var isLive = /^https?:\/\//i.test(item.url || '');
        var el = doc.createElement(isLive ? 'a' : 'button');
        el.className = 'social-link' + (isLive ? '' : ' is-placeholder');
        el.setAttribute('data-social', item.key);
        el.setAttribute('aria-label', isLive ? (CONFIG.BRAND_NAME + ' on ' + item.label) : (item.label + ' (coming soon)'));
        el.setAttribute('title', isLive ? item.label : (item.label + ' — link coming soon'));
        el.innerHTML = item.svg;
        if (isLive) {
          el.setAttribute('href', item.url);
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        } else {
          el.setAttribute('type', 'button');
          el.addEventListener('click', function () {
            status.textContent = CONFIG.BRAND_NAME + ' on ' + item.label + ' — profile coming soon.';
          });
        }
        row.appendChild(el);
      });

      wrap.appendChild(row);
      wrap.appendChild(status);
      targetCol.appendChild(wrap);
    });
  })();

  /* ===== Header: shrink on scroll ===== */
  var header = $('#site-header');
  function onScroll() { if (header) header.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ===== Programs dropdown (desktop) ===== */
  var drop = $('.nav__drop');
  if (drop) {
    var dbtn = $('.nav__btn', drop);
    var setDrop = function (open) {
      drop.classList.toggle('is-open', open);
      dbtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    dbtn.addEventListener('click', function () { setDrop(!drop.classList.contains('is-open')); });
    doc.addEventListener('click', function (e) { if (!drop.contains(e.target)) setDrop(false); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drop.classList.contains('is-open')) { setDrop(false); dbtn.focus(); }
    });
    drop.addEventListener('focusout', function (e) { if (!drop.contains(e.relatedTarget)) setDrop(false); });
  }

  /* ===== Mobile menu with focus trap ===== */
  var toggle = $('.menu-toggle');
  var panel = $('#mobile-panel');
  if (toggle && panel) {
    var closeBtn = $('.mobile-close', panel);
    var lastFocus = null;
    var focusables = function () {
      return $all('a[href], button:not([disabled])', panel).filter(function (n) { return n.offsetParent !== null; });
    };
    var openPanel = function () {
      lastFocus = doc.activeElement;
      panel.classList.add('is-open');
      doc.body.classList.add('panel-open');
      toggle.setAttribute('aria-expanded', 'true');
      var f = focusables(); if (f.length) f[0].focus();
    };
    var closePanel = function () {
      panel.classList.remove('is-open');
      doc.body.classList.remove('panel-open');
      toggle.setAttribute('aria-expanded', 'false');
      if (lastFocus) lastFocus.focus();
    };
    toggle.addEventListener('click', openPanel);
    if (closeBtn) closeBtn.addEventListener('click', closePanel);
    $all('a', panel).forEach(function (a) { a.addEventListener('click', closePanel); });
    doc.addEventListener('keydown', function (e) {
      if (!panel.classList.contains('is-open')) return;
      if (e.key === 'Escape') { closePanel(); return; }
      if (e.key === 'Tab') {
        var f = focusables(); if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ===== Calm mode (no cookie; localStorage only, with fallback) ===== */
  var root = doc.documentElement;
  function setCalm(on) {
    if (on) root.setAttribute('data-calm', 'true'); else root.removeAttribute('data-calm');
    $all('.calm-toggle').forEach(function (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  setCalm(store(true, 'kinetic-calm') === 'on');
  $all('.calm-toggle').forEach(function (b) {
    b.addEventListener('click', function () {
      var on = !root.hasAttribute('data-calm');
      setCalm(on); store(false, 'kinetic-calm', on ? 'on' : 'off');
    });
  });

  /* ===== Schedule: hide past dates automatically ===== */
  var rows = $all('[data-date]');
  if (rows.length) {
    var today;
    try { today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date()); }
    catch (e) { today = new Date().toISOString().slice(0, 10); }
    var visible = 0;
    rows.forEach(function (r) {
      if (r.getAttribute('data-date') < today) { r.hidden = true; } else { visible++; }
    });
    var empty = $('[data-schedule-empty]');
    if (empty) empty.hidden = visible > 0;
  }

  /* ===== URL params prefill (whitelisted; never names or emails) ===== */
  var params = new URLSearchParams(window.location.search);
  var clean = {
    intent: /^(trial|reserve|interest)$/.test(params.get('intent') || '') ? params.get('intent') : '',
    program: /^(saturday|afterschool|homeschool|pro-track|host)$/.test(params.get('program') || '') ? params.get('program') : '',
    date: /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') || '') ? params.get('date') : '',
    rec: /^[A-Za-z0-9-]{4,24}$/.test(params.get('rec') || '') ? params.get('rec') : ''
  };
  window.KINETIC_PARAMS = clean;
  $all('form[data-form]').forEach(function (f) {
    ['intent', 'program', 'date', 'rec'].forEach(function (k) {
      var inp = f.elements[k]; if (inp && clean[k]) inp.value = clean[k];
    });
  });
  var sum = $('[data-summary]');
  if (sum && (clean.program || clean.date || clean.rec)) {
    var bits = [];
    var names = { saturday: 'Saturday Lab', afterschool: 'After-School Club', homeschool: 'Homeschool Workshop', 'pro-track': 'Cutebot Pro Track', host: 'Host a Lab' };
    if (clean.program) bits.push(names[clean.program]);
    if (clean.date) {
      var d = new Date(clean.date + 'T12:00:00');
      bits.push(d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }));
    }
    if (clean.rec) bits.push('Starting-point code ' + clean.rec);
    sum.textContent = bits.join(' · ');
    sum.closest('.summary-card').hidden = false;
  }

  /* thank-you page: show the block that matches ?intent= */
  var tyBlocks = $all('[data-intent-show]');
  if (tyBlocks.length) {
    var shown = false;
    tyBlocks.forEach(function (b) {
      var match = b.getAttribute('data-intent-show') === (clean.intent || 'default');
      b.hidden = !match; if (match) shown = true;
    });
    if (!shown) tyBlocks.forEach(function (b) { b.hidden = b.getAttribute('data-intent-show') !== 'default'; });
  }

  /* ===== Hide the mobile bar while a form is in view ===== */
  var bar = $('#mobile-bar');
  if (bar && 'IntersectionObserver' in window) {
    var inView = 0;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { inView += en.isIntersecting ? 1 : -1; });
      bar.classList.toggle('is-hidden', inView > 0);
    });
    $all('form[data-form]').forEach(function (f) { io.observe(f); });
  }

  /* ===== Forms ===== */
  function isSafeHttpsUrl(u) {
    return typeof u === 'string' && /^https:\/\/[^\s]+$/i.test(u.trim());
  }
  var MODE = CONFIG.FORM_MODE;
  var safeGoogleUrl = isSafeHttpsUrl(CONFIG.GOOGLE_FORM_URL) ? CONFIG.GOOGLE_FORM_URL.trim() : '';
  var safeFormspreeUrl = isSafeHttpsUrl(CONFIG.FORMSPREE_ENDPOINT) ? CONFIG.FORMSPREE_ENDPOINT.trim() : '';
  var hasGoogle = !!safeGoogleUrl;
  $all('[data-form-block="google"]').forEach(function (b) {
    b.hidden = !(MODE === 'google' && hasGoogle);
    $all('a[data-google-link]', b).forEach(function (a) { a.setAttribute('href', safeGoogleUrl || '#'); });
  });
  $all('[data-form-block="native"]').forEach(function (b) { b.hidden = (MODE === 'google' && hasGoogle); });
  $all('[data-form-block="notconnected"]').forEach(function (b) {
    b.hidden = !((MODE === 'google' && !hasGoogle) || (MODE === 'formspree' && !safeFormspreeUrl) || MODE === 'portal');
  });
  $all('[data-google-frame]').forEach(function (fr) {
    if (MODE === 'google' && hasGoogle && window.innerWidth >= 1024 && !fr.getAttribute('src')) {
      fr.setAttribute('src', safeGoogleUrl + (safeGoogleUrl.indexOf('?') > -1 ? '&' : '?') + 'embedded=true');
      fr.hidden = false;
    }
  });

  function describe(field) {
    var l = field.closest('.field, fieldset');
    var lab = l && (l.querySelector('.field__label, legend'));
    if (!lab && field.type === 'checkbox') {
      var cl = field.closest('label');
      if (cl) {
        var txt = cl.textContent.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
        return txt.length > 60 ? 'Confirmation' : txt;
      }
    }
    return lab ? lab.textContent.replace('*', '').replace('required', '').trim() : (field.name || 'This field');
  }
  function setError(field, msg) {
    var wrap = field.closest('.field') || field.closest('fieldset');
    if (!wrap) return;
    wrap.classList.add('has-error');
    var out = wrap.querySelector('.field__error .msg');
    if (out) out.textContent = msg;
  }
  function clearErrors(form) {
    $all('.has-error', form).forEach(function (n) { n.classList.remove('has-error'); });
  }
  function validate(form) {
    clearErrors(form);
    var problems = [];
    var seen = {};
    $all('input, select, textarea', form).forEach(function (f) {
      if (f.type === 'hidden' || f.closest('.hp') || f.disabled) return;
      if (f.type === 'radio') {
        if (seen[f.name]) return; seen[f.name] = true;
        var group = $all('input[type=radio][name="' + f.name + '"]', form);
        if (f.required && !group.some(function (g) { return g.checked; })) {
          setError(f, 'Please choose one option.');
          problems.push({ field: f, msg: describe(f) + ': please choose one option.' });
        }
        return;
      }
      if (!f.checkValidity()) {
        var m = f.validationMessage || 'Please check this field.';
        if (f.validity.valueMissing) m = (f.type === 'checkbox') ? 'please tick this box to continue.' : 'This field is required.';
        else if (f.validity.typeMismatch) m = 'Please enter a valid value.';
        setError(f, m);
        problems.push({ field: f, msg: describe(f) + ': ' + m });
      }
    });
    // Groups where at least one checkbox must be ticked
    $all('fieldset[data-require-one]', form).forEach(function (fs) {
      var boxes = $all('input[type=checkbox]', fs);
      if (boxes.length && !boxes.some(function (b) { return b.checked; })) {
        setError(boxes[0], 'Please choose at least one option.');
        problems.push({ field: boxes[0], msg: describe(boxes[0]) + ': please choose at least one option.' });
      }
    });
    return problems;
  }
  function showSummary(form, problems) {
    var box = $('.error-summary', form);
    if (!box) return;
    var list = $('ul', box);
    list.innerHTML = '';
    problems.forEach(function (p, i) {
      if (!p.field.id) p.field.id = 'f-' + Math.random().toString(36).slice(2, 8);
      var li = doc.createElement('li');
      var a = doc.createElement('a');
      a.href = '#' + p.field.id; a.textContent = p.msg;
      a.addEventListener('click', function (ev) { ev.preventDefault(); p.field.focus(); });
      li.appendChild(a); list.appendChild(li);
    });
    box.classList.toggle('is-visible', problems.length > 0);
    if (problems.length) { box.setAttribute('tabindex', '-1'); box.focus(); }
  }
  function status(form, msg, kind) {
    var s = $('.form-status', form);
    if (!s) return;
    s.textContent = msg; s.className = 'form-status' + (kind ? ' is-' + kind : '');
  }

  $all('form[data-form]').forEach(function (form) {
    var loaded = Date.now();
    var type = form.getAttribute('data-form');
    var submit = $('[type=submit]', form);

    // age helper
    var age = form.elements['child_age_1'];
    if (age) age.addEventListener('change', function () {
      var h = $('[data-age-help]', form); if (!h) return;
      var v = parseInt(age.value, 10);
      h.hidden = !(v && (v < 5 || v > 14));
    });

    // add another child (up to 4)
    var addBtn = $('[data-add-child]', form);
    if (addBtn) {
      var count = $all('[data-child-row]', form).length;
      addBtn.addEventListener('click', function () {
        if (count >= 4) return;
        var tpl = $('[data-child-template]', form);
        if (!tpl) return;
        count++;
        var html = tpl.innerHTML.replace(/__N__/g, String(count));
        var holder = doc.createElement('div');
        holder.innerHTML = html;
        var row = holder.firstElementChild;
        $('[data-child-rows]', form).appendChild(row);
        var first = row.querySelector('input'); if (first) first.focus();
        if (count >= 4) addBtn.hidden = true;
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var hp = form.elements['company'];
      var problems = validate(form);
      showSummary(form, problems);
      if (problems.length) { track('form_error', { form: type }); return; }
      // bot checks: honeypot filled or sent too fast looks like a bot; pretend success
      if ((hp && hp.value) || Date.now() - loaded < 2500) { window.location.href = 'thank-you.html'; return; }

      var intent = (form.elements['intent'] && form.elements['intent'].value) || (type === 'interest' ? 'interest' : '');
      var next = 'thank-you.html' + (intent ? '?intent=' + encodeURIComponent(intent) : '');
      if (submit) { submit.disabled = true; }
      status(form, 'Sending…', '');

      var fd = new FormData(form);
      var lines = [];
      var formObj = { source: 'homepage-' + (type || 'inquiry') };
      fd.forEach(function (val, key) {
        if (!val || key === 'company' || key === 'form_type') return;
        lines.push(key.replace(/_/g, ' ') + ': ' + String(val));
        if (formObj[key]) formObj[key] = formObj[key] + ', ' + String(val);
        else formObj[key] = String(val);
      });
      var subject = (type === 'booking' ? 'Kinetic Edu Lab Reservation' : 'Kinetic Edu Interest List') +
        (form.elements['date'] && form.elements['date'].value ? ' (' + form.elements['date'].value + ')' : '');
      var mailtoHref = 'mailto:' + CONFIG.CONTACT_EMAIL +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(lines.join('\n'));

      function showEmailFallback() {
        var statusEl = $('.form-status', form);
        if (statusEl) {
          statusEl.className = 'form-status is-ok';
          statusEl.innerHTML = '';
          var msg = doc.createTextNode('Step 2 of 2 — Action required to send: ');
          var link = doc.createElement('a');
          link.href = mailtoHref;
          link.textContent = 'Open your pre-filled email to ' + CONFIG.CONTACT_EMAIL + ' →';
          link.style.color = '#8CF0E3';
          statusEl.appendChild(msg);
          statusEl.appendChild(link);
        }
        if (submit) submit.disabled = false;
        track('form_draft_ready', { form: type });
      }

      if (MODE === 'formspree' && safeFormspreeUrl) {
        fetch(safeFormspreeUrl, { method: 'POST', body: fd, headers: { 'Accept': 'application/json' } })
          .then(function (r) {
            if (r.ok) { track('form_submitted', { form: type }); window.location.href = next; }
            else { throw new Error('bad status'); }
          })
          .catch(showEmailFallback);
        return;
      }
      if (MODE === 'netlify') {
        // form.submit() does not fire the submit event again, so there is no loop.
        form.action = next; form.method = 'POST'; HTMLFormElement.prototype.submit.call(form); return;
      }

      // Default on HTTPS: POST to Cloudflare Pages Function /api/inquiry
      if (window.location && window.location.protocol === 'https:') {
        var payload = {
          source: formObj.source,
          name: formObj.parent_name || formObj.name || 'Parent Inquiry',
          email: formObj.email || '',
          phone: formObj.phone || '',
          location: formObj.city || '',
          notes: lines.join('\n')
        };
        fetch('/api/inquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(payload)
        }).then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (data) {
            if (r.ok && data && data.ok) {
              track('form_submitted', { form: type });
              window.location.href = next;
              return;
            }
            showEmailFallback();
          });
        }).catch(showEmailFallback);
        return;
      }
      showEmailFallback();
    });

    // clear the group error as soon as an option is chosen
    form.addEventListener('change', function (e) {
      var f = e.target;
      if (!f.matches || !f.matches('input[type=checkbox], input[type=radio]')) return;
      var fs = f.closest('fieldset[data-require-one]');
      if (fs && $all('input[type=checkbox]', fs).some(function (b) { return b.checked; })) fs.classList.remove('has-error');
      var wrap = f.closest('.field');
      if (wrap && f.checkValidity()) wrap.classList.remove('has-error');
    });

    // validate on blur
    form.addEventListener('focusout', function (e) {
      var f = e.target;
      if (!f.matches || !f.matches('input, select, textarea') || f.type === 'hidden' || f.closest('.hp')) return;
      var wrap = f.closest('.field'); if (!wrap) return;
      if (f.type === 'radio' || f.type === 'checkbox') return;
      if (f.checkValidity()) wrap.classList.remove('has-error');
      else { setError(f, f.validity.valueMissing ? 'This field is required.' : 'Please enter a valid value.'); }
    });
  });
})();
