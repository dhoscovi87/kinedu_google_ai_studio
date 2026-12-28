/* Build day page (build-day.html): sends the sign-up and the typed signature to /api/build-day,
   which emails them to Kinetic Edu. Nothing is saved in the browser or on the website. */
(function () {
  'use strict';
  var form = document.getElementById('bd-form');
  if (!form) return;
  var statusEl = document.getElementById('bd-status');
  var submit = document.getElementById('bd-submit');
  var done = document.getElementById('bd-done');
  var doneWhen = document.getElementById('bd-done-when');
  var printBtn = document.getElementById('bd-print');

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = 'form-status' + (kind ? ' is-' + kind : '');
  }

  function val(name) {
    var el = form.elements[name];
    return el ? String(el.value || '').trim() : '';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var missing = [];
    if (val('parent_name').length < 2) missing.push('your name');
    if (!/^[^@\s]+@[^@\s]+[.][^@\s]+$/.test(val('email'))) missing.push('a valid email');
    if (!val('child_name')) missing.push("your child's first name");
    if (!val('child_age')) missing.push("your child's age");
    if (!form.elements.session.checked) missing.push('the January 16 box');
    if (!form.elements.agree.checked) missing.push('the agreement box');
    if (val('signature').length < 2) missing.push('your typed signature');
    if (missing.length) {
      setStatus('Please add ' + missing.join(', ') + '.', 'error');
      return;
    }

    var payload = {
      kind: 'signup',
      parent_name: val('parent_name'),
      email: val('email'),
      phone: val('phone'),
      child_name: val('child_name'),
      child_age: val('child_age'),
      session: form.elements.session.value,
      agree: 'yes',
      signature: val('signature'),
      website_url: val('website_url'),
    };

    submit.disabled = true;
    setStatus('Sending…');
    fetch('/api/build-day', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok || !data.ok) throw new Error((data && data.error) || 'send failed');
          return data;
        });
      })
      .then(function (data) {
        setStatus('Sent. Thank you.', 'ok');
        doneWhen.textContent = 'Signed by ' + payload.signature + (data.received_at ? ' on ' + data.received_at : '') + '.';
        form.querySelectorAll('input, select, button').forEach(function (el) { el.disabled = true; });
        done.hidden = false;
        done.scrollIntoView({ behavior: 'smooth', block: 'start' });
      })
      .catch(function () {
        submit.disabled = false;
        setStatus("This didn't send. Please try again, or text Komlan if it keeps failing.", 'error');
      });
  });

  if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
})();
