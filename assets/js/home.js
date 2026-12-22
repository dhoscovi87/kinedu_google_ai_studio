/* Kinetic Edu: home page behaviour (interactive growth path, sample dashboard, sign-up tabs). Needs main.js loaded first. */
(function () {
  'use strict';
  var doc = document;

  /* ---------- 1. Interactive Growth Path (#approach) ---------- */
  var stageBtns = Array.prototype.slice.call(doc.querySelectorAll('[data-stage-btn]'));
  var spotlight = doc.getElementById('stage-spotlight');
  var trackFill = doc.getElementById('path-track-fill');
  var trackDot = doc.getElementById('path-track-dot');

  var STAGES = [
    {
      key: 'build',
      step: 'Stage 1 of 5',
      title: 'Build: real robots, parts working together',
      badge: 'Builder badge · all ages',
      ages: 'Ages 5–14',
      summary: 'Kids assemble wheels, chassis, battery pack, and sensors by hand, learning how power and structure turn parts into a working machine.',
      demo: 'Power on a robot car safely and name each moving part.',
      skills: ['Assembly', 'Tool safety', 'Power & wiring'],
      img: 'assets/img/lab/lab-detail.jpg',
      alt: 'Hands attaching an ultrasonic distance sensor and color-coded wires onto a small robot chassis',
      accent: 'var(--build)'
    },
    {
      key: 'code',
      step: 'Stage 2 of 5',
      title: 'Code: clear steps, instant feedback',
      badge: 'Coder badge · all ages',
      ages: 'Ages 5–14',
      summary: 'Kids move from arrow cards and block code to real microcontroller logic — planning a path, testing it on the floor, and fixing bugs live.',
      demo: 'Guide a robot through a taped course and debug one wrong turn.',
      skills: ['Sequencing', 'Loops & logic', 'Debugging'],
      img: 'assets/img/projects/maze-mouse.jpg',
      alt: 'Robot mouse navigating a wooden tabletop maze beside blue directional arrow cards',
      accent: 'var(--code)'
    },
    {
      key: 'sense',
      step: 'Stage 3 of 5',
      title: 'Sense: machines that notice the world',
      badge: 'Sensor Scout badge · ages 8+',
      ages: 'Ages 8–14',
      summary: 'Ultrasonic and light sensors let robots react to walls, tape lines, and movement — turning simple cars into smart autonomous builds.',
      demo: 'Follow a curved black-tape track or stop cleanly before a wall.',
      skills: ['Light sensors', 'Distance sensing', 'Feedback loops'],
      img: 'assets/img/projects/line-car.jpg',
      alt: 'DIY line-follower robot car tracing a curved black tape track on a sunlit wooden workbench',
      accent: 'var(--sense)'
    },
    {
      key: 'think',
      step: 'Stage 4 of 5',
      title: 'Think (AI): teach a model, test its limits',
      badge: 'AI Trainer badge · ages 8+',
      ages: 'Ages 8–14',
      summary: 'Kids collect gesture examples, train a simple live vision model, and intentionally test where it gets fooled so they understand how AI really works.',
      demo: 'Train a hand-gesture model and explain one case where it fails.',
      skills: ['Training data', 'Confidence & bias', 'Hand tracking'],
      img: 'assets/img/projects/train-robot.jpg',
      alt: 'Hands making a gesture beside a webcam and laptop showing colorful AI training bars and a tiny robot',
      accent: 'var(--think)'
    },
    {
      key: 'create',
      step: 'Stage 5 of 5',
      title: 'Create: invent something that is yours',
      badge: 'Inventor badge · all ages',
      ages: 'Ages 5–14',
      summary: 'Using what they have built so far, kids design a custom project around their own interest — from drawing bots to sorting arms — and demo it.',
      demo: 'Present the problem, the build, the code, and one improvement idea.',
      skills: ['Design thinking', 'Iteration', 'Live demo'],
      img: 'assets/img/projects/robot-arm.jpg',
      alt: 'DIY cardboard and micro-servo robotic arm sorting teal, yellow, and orange wooden blocks',
      accent: 'var(--create)'
    }
  ];

  function selectStage(index, moveFocus) {
    if (!stageBtns.length || !spotlight) return;
    var i = Math.max(0, Math.min(STAGES.length - 1, index));
    var s = STAGES[i];

    stageBtns.forEach(function (btn, idx) {
      var active = idx === i;
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('tabindex', active ? '0' : '-1');
      var li = btn.closest('li');
      if (li) li.classList.toggle('is-active', active);
      if (active && moveFocus) btn.focus();
    });

    var pct = (i / (STAGES.length - 1)) * 100;
    if (trackFill) trackFill.style.width = pct + '%';
    if (trackDot) trackDot.style.left = pct + '%';

    spotlight.style.setProperty('--stage-accent', s.accent);
    spotlight.classList.remove('is-switching');
    // Force reflow so the subtle crossfade replays cleanly when switching stages
    void spotlight.offsetWidth;
    spotlight.classList.add('is-switching');

    var elStep = spotlight.querySelector('[data-sp="step"]');
    var elAges = spotlight.querySelector('[data-sp="ages"]');
    var elTitle = spotlight.querySelector('[data-sp="title"]');
    var elSummary = spotlight.querySelector('[data-sp="summary"]');
    var elDemo = spotlight.querySelector('[data-sp="demo"]');
    var elBadge = spotlight.querySelector('[data-sp="badge"]');
    var elImg = spotlight.querySelector('[data-sp="img"]');
    var elSkills = spotlight.querySelector('[data-sp="skills"]');

    if (elStep) elStep.textContent = s.step;
    if (elAges) elAges.textContent = s.ages;
    if (elTitle) elTitle.textContent = s.title;
    if (elSummary) elSummary.textContent = s.summary;
    if (elDemo) elDemo.textContent = s.demo;
    if (elBadge) elBadge.textContent = s.badge;
    if (elImg) { elImg.src = s.img; elImg.alt = s.alt; }
    if (elSkills) {
      elSkills.innerHTML = '';
      s.skills.forEach(function (sk) {
        var span = doc.createElement('span');
        span.className = 'sp-skill';
        span.textContent = sk;
        elSkills.appendChild(span);
      });
    }
  }

  if (stageBtns.length && spotlight) {
    stageBtns.forEach(function (btn, idx) {
      btn.addEventListener('click', function () { selectStage(idx, false); });
      btn.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault(); selectStage((idx + 1) % STAGES.length, true);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault(); selectStage((idx - 1 + STAGES.length) % STAGES.length, true);
        } else if (e.key === 'Home') {
          e.preventDefault(); selectStage(0, true);
        } else if (e.key === 'End') {
          e.preventDefault(); selectStage(STAGES.length - 1, true);
        }
      });
    });
    selectStage(0, false);
  }

  /* ---------- 2. Interactive Sample Dashboard (#dashboard) ---------- */
  var dashApproveBtn = doc.querySelector('[data-dash-approve]');
  var dashStatus = doc.querySelector('[data-dash-status]');
  var dashSense = doc.querySelector('[data-dash-node="sense"]');
  var dashPaceBtns = Array.prototype.slice.call(doc.querySelectorAll('[data-dash-pace]'));
  var dashPaceLabel = doc.querySelector('[data-dash-pace-label]');

  if (dashApproveBtn && dashStatus) {
    var approved = false;
    dashApproveBtn.addEventListener('click', function () {
      approved = !approved;
      dashApproveBtn.setAttribute('aria-pressed', approved ? 'true' : 'false');
      dashApproveBtn.textContent = approved ? 'Approved for Week 3 ✓' : 'Approve Week 3: Sense';
      if (dashSense) dashSense.classList.toggle('is-approved', approved);
      dashStatus.textContent = approved
        ? 'Sample updated: Week 3 (Sense) is now approved. You can pause or adjust at any time.'
        : 'Proposed next step: Week 3, Sense. You approve before anything moves forward.';
    });
  }

  dashPaceBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var val = btn.getAttribute('data-dash-pace');
      dashPaceBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      if (dashPaceLabel) dashPaceLabel.textContent = val;
    });
  });

  /* ---------- 3. Sign-up Tabs (#signup) ---------- */
  var tabs = Array.prototype.slice.call(doc.querySelectorAll('[data-tab]'));
  var booking = doc.getElementById('form-booking');
  var interest = doc.getElementById('form-interest');
  if (!tabs.length || !booking || !interest) return;

  var P = window.KINETIC_PARAMS || {};
  var PROGRAM_TO_BOX = {
    saturday: 'saturday_lab',
    afterschool: 'after_school_club',
    homeschool: 'homeschool_workshop',
    'pro-track': 'pro_track',
    host: 'host_a_lab'
  };

  function show(which, focusTab) {
    var isBooking = which === 'booking';
    booking.hidden = !isBooking;
    interest.hidden = isBooking;
    tabs.forEach(function (t) {
      var active = t.getAttribute('data-tab') === which;
      t.setAttribute('aria-pressed', active ? 'true' : 'false');
      t.classList.toggle('is-active', active);
    });
    if (focusTab) {
      var t = tabs.filter(function (b) { return b.getAttribute('data-tab') === which; })[0];
      if (t) t.focus();
    }
  }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () { show(t.getAttribute('data-tab')); });
  });

  show(P.intent === 'interest' ? 'interest' : 'booking');

  if (P.intent === 'interest' && P.program && PROGRAM_TO_BOX[P.program]) {
    var box = interest.querySelector('input[name="interested_in"][value="' + PROGRAM_TO_BOX[P.program] + '"]');
    if (box) box.checked = true;
  }
})();
