/* Kinetic Edu LLC — B2B Bulk Kits Quote Builder & Spec Sheet interactions
   Zero external dependencies, strict CSP safe (no inline handlers). */
(function () {
  'use strict';

  /* ===== B2B CONFIG: update pricing or live endpoint here ===== */
  var B2B_CONFIG = {
    LEGAL_NAME: 'Kinetic Edu LLC',
    QUOTE_ENDPOINT: '', // Optional: https://formspree.io/f/xxxxxxx or Cloudflare Pages Function URL
    TURNAROUND: '1–2 business days',
    PRICING: {
      coop: 'Request Co-op Pricing',
      classroom: 'Volume Discount · Request Quote',
      district: 'Custom District Quote'
    }
  };

  var doc = document;
  function $(sel, root) { return (root || doc).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }

  function isSafeHttpsUrl(u) {
    return typeof u === 'string' && /^https:\/\/[^\s]+$/i.test(u.trim());
  }

  function getContactEmail() {
    if (window.KINETIC_CONFIG && window.KINETIC_CONFIG.CONTACT_EMAIL) {
      return window.KINETIC_CONFIG.CONTACT_EMAIL;
    }
    return 'hello@kineticedustem.com';
  }

  /* ===== Printable spec sheet button (kit-specs.html) ===== */
  $all('[data-print-specs]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      window.print();
    });
  });

  /* ===== Populate configurable tier pricing labels ===== */
  $all('[data-tier-price]').forEach(function (el) {
    var key = el.getAttribute('data-tier-price');
    if (key && B2B_CONFIG.PRICING[key]) {
      el.textContent = B2B_CONFIG.PRICING[key];
    }
  });

  var form = $('#quote-form');
  if (!form) return;

  var loadedAt = Date.now();
  var summaryBox = $('#quote-error-summary');
  var statusEl = $('#quote-status');
  var resultPanel = $('#quote-result');
  var resultPre = $('#quote-result-text');
  var emailDraftLink = $('#quote-email-draft');
  var copyBtn = $('#quote-copy-btn');
  var copyStatus = $('#quote-copy-status');
  var submitBtn = $('[type="submit"]', form);

  function scrollToQuoteForm(focusField) {
    var section = $('#quote-section') || form;
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (focusField) {
      window.setTimeout(function () { focusField.focus({ preventScroll: true }); }, 350);
    }
  }

  /* ===== Kit card "Add to Quote" buttons ===== */
  $all('[data-add-kit]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var kitId = btn.getAttribute('data-add-kit');
      var cb = $('input[name="kits"][value="' + kitId + '"]', form);
      if (cb) {
        cb.checked = true;
        cb.dispatchEvent(new Event('change', { bubbles: true }));
      }
      var originalText = btn.getAttribute('data-original-label') || btn.textContent;
      if (!btn.getAttribute('data-original-label')) {
        btn.setAttribute('data-original-label', originalText);
      }
      btn.textContent = 'Added to Quote ✓';
      btn.classList.add('btn--added');
      window.setTimeout(function () {
        btn.textContent = originalText;
        btn.classList.remove('btn--added');
      }, 2200);
      scrollToQuoteForm($('#q-name'));
    });
  });

  /* ===== Volume tier CTA buttons ===== */
  $all('[data-select-tier]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var tier = btn.getAttribute('data-select-tier');
      var qtySelect = $('#q-qty');
      if (qtySelect && tier) {
        qtySelect.value = tier;
      }
      scrollToQuoteForm($('#q-name'));
    });
  });

  /* ===== W-9 / Vendor Packet shortcut ===== */
  $all('[data-request-vendor-packet]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var notes = $('#q-notes');
      if (notes && notes.value.indexOf('W-9') === -1) {
        notes.value = (notes.value ? notes.value + '\n' : '') + 'Please include a W-9 and vendor packet for our school/district PO process.';
      }
      scrollToQuoteForm(notes || $('#q-name'));
    });
  });

  /* ===== Validation helpers ===== */
  function setFieldError(field, msg) {
    var wrap = field.closest('.field') || field.closest('fieldset');
    if (!wrap) return;
    wrap.classList.add('has-error');
    var msgEl = wrap.querySelector('.field__error .msg');
    if (msgEl) msgEl.textContent = msg;
  }

  function clearErrors() {
    $all('.has-error', form).forEach(function (el) { el.classList.remove('has-error'); });
    if (summaryBox) summaryBox.classList.remove('is-visible');
  }

  function validateForm() {
    clearErrors();
    var problems = [];
    var requiredFields = [
      { id: 'q-name', label: 'Contact Name', msg: 'Please enter your name.' },
      { id: 'q-org', label: 'School / Organization', msg: 'Please enter your school, program, or co-op name.' },
      { id: 'q-role', label: 'Role / Title', msg: 'Please choose your role.' },
      { id: 'q-email', label: 'Work Email', msg: 'Please enter a valid work email address.' },
      { id: 'q-state', label: 'State / ZIP', msg: 'Please enter your state or ZIP code for nationwide shipping estimates.' },
      { id: 'q-qty', label: 'Estimated Quantity', msg: 'Please select an estimated kit quantity.' },
      { id: 'q-delivery', label: 'Target Delivery Window', msg: 'Please select a target delivery window.' }
    ];

    requiredFields.forEach(function (item) {
      var el = $('#' + item.id, form);
      if (!el) return;
      var val = (el.value || '').trim();
      if (!val || !el.checkValidity()) {
        setFieldError(el, item.msg);
        problems.push({ field: el, msg: item.label + ': ' + item.msg });
      }
    });

    var checkedKits = $all('input[name="kits"]:checked', form);
    if (!checkedKits.length) {
      var firstKit = $('input[name="kits"]', form);
      if (firstKit) {
        setFieldError(firstKit, 'Please select at least one kit or "Not sure — help me choose".');
        problems.push({ field: firstKit, msg: 'Kit(s) of Interest: please select at least one option.' });
      }
    }

    if (summaryBox) {
      var ul = $('ul', summaryBox);
      ul.innerHTML = '';
      problems.forEach(function (p) {
        var li = doc.createElement('li');
        var a = doc.createElement('a');
        a.href = '#' + p.field.id;
        a.textContent = p.msg;
        a.addEventListener('click', function (ev) {
          ev.preventDefault();
          p.field.focus();
        });
        li.appendChild(a);
        ul.appendChild(li);
      });
      summaryBox.classList.toggle('is-visible', problems.length > 0);
      if (problems.length) {
        summaryBox.setAttribute('tabindex', '-1');
        summaryBox.focus();
      }
    }
    return problems;
  }

  function buildQuotePayload() {
    var kits = $all('input[name="kits"]:checked', form).map(function (cb) {
      return cb.getAttribute('data-kit-label') || cb.value;
    });
    return {
      source: 'schools-b2b-bulk-kits',
      entity: B2B_CONFIG.LEGAL_NAME,
      name: ($('#q-name').value || '').trim(),
      organization: ($('#q-org').value || '').trim(),
      role: ($('#q-role').value || '').trim(),
      email: ($('#q-email').value || '').trim(),
      phone: ($('#q-phone').value || '').trim(),
      location: ($('#q-state').value || '').trim(),
      kits: kits,
      quantity: ($('#q-qty').value || '').trim(),
      delivery: ($('#q-delivery').value || '').trim(),
      notes: ($('#q-notes').value || '').trim()
    };
  }

  function formatQuoteText(data) {
    var lines = [
      'Bulk Kit Quote / PO Request — ' + B2B_CONFIG.LEGAL_NAME,
      '--------------------------------------------------',
      'Contact Name: ' + data.name,
      'Organization: ' + data.organization,
      'Role / Title: ' + data.role,
      'Work Email: ' + data.email
    ];
    if (data.phone) lines.push('Phone: ' + data.phone);
    lines.push('Shipping State / ZIP: ' + data.location);
    lines.push('Kit(s) of Interest: ' + data.kits.join(', '));
    lines.push('Estimated Quantity: ' + data.quantity);
    lines.push('Target Delivery Window: ' + data.delivery);
    if (data.notes) lines.push('PO / Charter / Vendor Notes: ' + data.notes);
    return lines.join('\n');
  }

  function setStatus(msg, kind) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.className = 'form-status' + (kind ? ' is-' + kind : '');
  }

  if (copyBtn && resultPre) {
    copyBtn.addEventListener('click', function () {
      var text = resultPre.textContent || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          if (copyStatus) copyStatus.textContent = 'Quote summary copied to clipboard.';
        }, function () {
          if (copyStatus) copyStatus.textContent = 'Select and copy the summary above.';
        });
      } else if (copyStatus) {
        copyStatus.textContent = 'Select and copy the summary above.';
      }
    });
  }

  var submitting = false;
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (submitting) return;

    // Anti-spam honeypot + instant-bot timing check
    var hp = $('input[name="website_url"]', form);
    if ((hp && hp.value) || (Date.now() - loadedAt) < 1200) {
      setStatus('Thank you. Your request has been noted.', 'ok');
      return;
    }

    var problems = validateForm();
    if (problems.length) {
      setStatus('Please fix the highlighted fields above.', 'error');
      return;
    }

    var payload = buildQuotePayload();
    var summaryText = formatQuoteText(payload);
    var contactEmail = getContactEmail();
    var mailtoHref = 'mailto:' + encodeURIComponent(contactEmail) +
      '?subject=' + encodeURIComponent('Bulk STEM Kit Quote Request — ' + payload.organization) +
      '&body=' + encodeURIComponent(summaryText);

    var endpoint = isSafeHttpsUrl(B2B_CONFIG.QUOTE_ENDPOINT)
      ? B2B_CONFIG.QUOTE_ENDPOINT.trim()
      : (window.location && window.location.protocol === 'https:' ? '/api/inquiry' : '');

    if (endpoint) {
      submitting = true;
      if (submitBtn) submitBtn.disabled = true;
      setStatus('Submitting your bulk quote request…', '');
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok || data.ok === false) {
            var err = new Error('HTTP ' + res.status);
            err.notConfigured = data && data.configured === false;
            throw err;
          }
          setStatus('Quote request sent! We will reply within ' + B2B_CONFIG.TURNAROUND + ' with your itemized quote and lead time.', 'ok');
          if (resultPre) resultPre.textContent = summaryText;
          if (emailDraftLink) emailDraftLink.setAttribute('href', mailtoHref);
          if (resultPanel) resultPanel.hidden = false;
          if (window.kineticTrack) window.kineticTrack('b2b_quote_submit', { tier: payload.quantity });
          form.reset();
        });
      }).catch(function () {
        setStatus('Step 2 of 2 — Action required to send: click "Open Pre-Filled Email" or copy the summary below and send it to ' + contactEmail + '.', 'ok');
        if (resultPre) resultPre.textContent = summaryText;
        if (emailDraftLink) emailDraftLink.setAttribute('href', mailtoHref);
        if (resultPanel) resultPanel.hidden = false;
        resultPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }).finally(function () {
        submitting = false;
        if (submitBtn) submitBtn.disabled = false;
      });
    } else {
      // Local/non-HTTPS fallback: clear 2-step email send instructions
      if (resultPre) resultPre.textContent = summaryText;
      if (emailDraftLink) emailDraftLink.setAttribute('href', mailtoHref);
      if (resultPanel) resultPanel.hidden = false;
      setStatus('Step 2 of 2 — Action required to send: click "Open Pre-Filled Email" or copy the summary below and send it to ' + contactEmail + '.', 'ok');
      if (window.kineticTrack) window.kineticTrack('b2b_quote_draft', { tier: payload.quantity });
      resultPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
})();
