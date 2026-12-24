/* Kinetic Edu: Visual & Game-Based Child Interest Discovery Lab (#interest-lab).
   100% client-side, zero personal data collected, calm-mode compliant. */
(function () {
  'use strict';
  var doc = document;
  var root = doc.getElementById('playcheck-app');
  if (!root) return;

  function isCalm() {
    return doc.documentElement.getAttribute('data-calm') === 'true' ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  var CATS = {
    motion: { label: 'Robot Cars & Motion', color: '#FF8A52', track: 'Build' },
    code: { label: 'Coding & Maze Logic', color: '#7DA8FF', track: 'Code' },
    sense: { label: 'Sensors & Smart Gadgets', color: '#4ADE9E', track: 'Sense' },
    ai: { label: 'AI & Hand-Tracking Lab', color: '#B79CFF', track: 'Think (AI)' },
    create: { label: 'Creative Art & Design Bots', color: '#F58AC0', track: 'Create' }
  };

  var ROUNDS = [
    {
      prompt: 'Which one would you drive first?',
      sub: 'Tap the picture that sparks the biggest smile.',
      left: {
        id: 'maze-mouse',
        title: 'Robot Mouse Maze',
        meta: 'Code · Puzzle paths',
        img: 'assets/img/projects/maze-mouse.jpg',
        alt: 'Programmable robot mouse navigating a modular wooden maze beside arrow cards',
        weights: { code: 3, motion: 1 }
      },
      right: {
        id: 'remote-car',
        title: 'Tilt-Remote Car',
        meta: 'Build · Radio steering',
        img: 'assets/img/projects/remote-car.jpg',
        alt: 'Teal wrist controller steering a robot car along a taped floor course',
        weights: { motion: 3, sense: 1 }
      }
    },
    {
      prompt: 'Which workbench build looks cooler?',
      sub: 'Go with your gut — there are no wrong answers.',
      left: {
        id: 'line-car',
        title: 'Line-Follower Car',
        meta: 'Sense · Auto-steering',
        img: 'assets/img/projects/line-car.jpg',
        alt: 'DIY line-follower robot car tracing a curved black tape track',
        weights: { sense: 2, motion: 2 }
      },
      right: {
        id: 'drawing-bot',
        title: 'Drawing Art Bot',
        meta: 'Create · Moving patterns',
        img: 'assets/img/projects/drawing-bot.jpg',
        alt: 'Small tripod robot holding colored markers and drawing geometric loops on paper',
        weights: { create: 3, code: 1 }
      }
    },
    {
      prompt: 'Pick your favorite robot superpower!',
      sub: 'Which trick would you show off to friends?',
      left: {
        id: 'gesture',
        title: 'Gesture Magic Control',
        meta: 'AI · Hand tracking',
        img: 'assets/img/projects/gesture.jpg',
        alt: 'Hands pinching in mid-air in front of glowing virtual chemistry beakers',
        weights: { ai: 3, sense: 1 }
      },
      right: {
        id: 'robot-arm',
        title: 'Grabber Robot Arm',
        meta: 'Build · Precision grip',
        img: 'assets/img/projects/robot-arm.jpg',
        alt: 'Compact mechanical robot arm picking up a small block on a workbench',
        weights: { motion: 3, code: 1 }
      }
    },
    {
      prompt: 'What should your robot do on demo day?',
      sub: 'Imagine the whole room watching!',
      left: {
        id: 'sumo-bots',
        title: 'Sumo Arena Challenge',
        meta: 'Motion · Friendly match',
        img: 'assets/img/projects/sumo-bots.jpg',
        alt: 'Two small wheeled robot cars facing off inside a circular taped tabletop ring',
        weights: { motion: 2, code: 2 }
      },
      right: {
        id: 'dance-bot',
        title: 'Rhythm Dance Bot',
        meta: 'Create · Music & lights',
        img: 'assets/img/projects/dance-bot.jpg',
        alt: 'Colorful tabletop robot glowing beside musical beat cards and LED strips',
        weights: { create: 3, ai: 1 }
      }
    },
    {
      prompt: 'Which mystery would you love to crack?',
      sub: 'Pick the challenge you want to test.',
      left: {
        id: 'weather-station',
        title: 'Live Weather Station',
        meta: 'Sense · Real-world data',
        img: 'assets/img/projects/weather-station.jpg',
        alt: 'Small microcontroller wired to temperature and humidity sensors beside a tiny screen',
        weights: { sense: 3, code: 1 }
      },
      right: {
        id: 'train-robot',
        title: 'Train-a-Robot AI',
        meta: 'AI · Teach by example',
        img: 'assets/img/projects/train-robot.jpg',
        alt: 'Hands showing a gesture beside a webcam and laptop displaying AI confidence bars',
        weights: { ai: 3, code: 1 }
      }
    },
    {
      prompt: 'Which glow-up belongs on your desk?',
      sub: 'Final round — pick the one you want to take home!',
      left: {
        id: 'night-light',
        title: 'Smart Glow Night Light',
        meta: 'Create · Light sensors',
        img: 'assets/img/projects/night-light.jpg',
        alt: 'Glowing geometric night light reacting to hand proximity on a cozy wooden table',
        weights: { create: 2, sense: 2 }
      },
      right: {
        id: 'obstacle-bot',
        title: 'Obstacle-Stop Bot',
        meta: 'Sense · Ultrasonic eyes',
        img: 'assets/img/photos/robot-car-sensor-4x3-1024.jpg',
        alt: 'Hands fitting an ultrasonic sensor board onto a small robot car',
        weights: { sense: 2, motion: 2 }
      }
    }
  ];

  var MATCHES = {
    motion: {
      profile: 'Motion & Machine Builder',
      project: 'Tilt-Remote Car',
      img: 'assets/img/projects/remote-car.jpg',
      alt: 'Teal wrist controller steering a DIY robot car',
      why: 'Your child gravitated toward action, steering, and real mechanical builds. Starting with wheels, motors, and radio controls will hook their curiosity right away.'
    },
    code: {
      profile: 'Clever Path & Logic Solver',
      project: 'Robot Mouse Maze',
      img: 'assets/img/projects/maze-mouse.jpg',
      alt: 'Robot mouse navigating a wooden tabletop maze',
      why: 'Your child responded to step-by-step puzzles, planning, and figuring out what makes a machine tick. Clear visual coding challenges will feel like a game.'
    },
    sense: {
      profile: 'Real-World Sensor Explorer',
      project: 'Line-Follower Car',
      img: 'assets/img/projects/line-car.jpg',
      alt: 'DIY line-follower robot car tracing a black tape track',
      why: 'Your child lit up around robots that notice the world — light, distance, and live reactions. Sensor builds give instant cause-and-effect feedback.'
    },
    ai: {
      profile: 'AI Pattern & Gesture Creator',
      project: 'Train-a-Robot AI',
      img: 'assets/img/projects/train-robot.jpg',
      alt: 'Hands training a live AI gesture model beside a tiny robot',
      why: 'Your child showed strong excitement for smart tech they can teach and test with their own hands. On-device AI labs turn curiosity into real engineering literacy.'
    },
    create: {
      profile: 'Creative Maker-Inventor',
      project: 'Drawing Art Bot',
      img: 'assets/img/projects/drawing-bot.jpg',
      alt: 'Small tripod robot drawing colorful geometric loops on paper',
      why: 'Your child connected with playful expression — art, rhythm, glow, and custom designs. Creative robotics builds keep imagination at the center of STEM.'
    }
  };

  var AGE_LABELS = {
    '5-7': 'Little Builders (Ages 5–7)',
    '8-12': 'Robot Engineers (Ages 8–12)',
    '13-14': 'Cutebot Pro Track (Ages 13–14)'
  };

  var state = {
    step: 'intro', // intro | pick | react | results
    age: '8-12',
    round: 0,
    roundStartedAt: 0,
    lastPick: null,
    lastMs: 0,
    scores: { motion: 0, code: 0, sense: 0, ai: 0, create: 0 },
    picks: [],
    fastCount: 0,
    bigWowCount: 0
  };

  var CONTACT_EMAIL = 'dhosco+kineticedu@mail.grokbot.com';

  function resetScores() {
    state.scores = { motion: 0, code: 0, sense: 0, ai: 0, create: 0 };
    state.picks = [];
    state.fastCount = 0;
    state.bigWowCount = 0;
    state.round = 0;
    state.lastPick = null;
    state.lastMs = 0;
  }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function computeResults() {
    var keys = Object.keys(CATS);
    var maxScore = 1;
    var total = 0;
    keys.forEach(function (k) {
      if (state.scores[k] > maxScore) maxScore = state.scores[k];
      total += state.scores[k];
    });
    var ranked = keys.map(function (k) {
      var raw = state.scores[k];
      // Blend relative share & peak strength so likelihoods feel realistic (18%–96%)
      var pct = total > 0 ? Math.round(18 + (raw / maxScore) * 76) : 50;
      if (raw === 0 && total > 0) pct = 18;
      return { key: k, raw: raw, pct: Math.min(96, pct), info: CATS[k] };
    }).sort(function (a, b) {
      return b.raw - a.raw || a.key.localeCompare(b.key);
    });

    var paceInsight = '';
    if (state.fastCount >= 4) {
      paceInsight = 'Fast, confident visual reactions — strong instinct for hands-on experimentation.';
    } else if (state.bigWowCount >= 4) {
      paceInsight = 'High excitement ratings across builds — eager to jump straight into a live lab demo.';
    } else {
      paceInsight = 'Thoughtful, curious comparisons — enjoys weighing how things work before jumping in.';
    }

    return {
      ranked: ranked,
      top: ranked[0],
      second: ranked[1],
      match: MATCHES[ranked[0].key],
      paceInsight: paceInsight,
      ageLabel: AGE_LABELS[state.age] || AGE_LABELS['8-12']
    };
  }

  function renderIntro() {
    root.innerHTML =
      '<div class="pc-intro">' +
        '<div class="pc-intro__copy">' +
          '<p class="meta-row"><span>6 visual rounds</span><span class="sep">·</span><span>About 60 seconds</span><span class="sep">·</span><span>No reading required for young kids</span></p>' +
          '<h3>Hand your child the screen — let their curiosity pick</h3>' +
          '<p class="muted">Instead of a long parent survey, your child taps the real robot pictures that excite them most and rates each spark. We blend their visual choices and reaction pace to estimate which Kinetic Edu labs they will love most.</p>' +
          '<div class="pc-age">' +
            '<span class="small muted">Choose age band:</span>' +
            '<div class="segmented" role="group" aria-label="Child age band">' +
              ['5-7', '8-12', '13-14'].map(function (band) {
                var label = band === '5-7' ? '5–7 yrs' : band === '8-12' ? '8–12 yrs' : '13–14 yrs';
                return '<button type="button" data-pc-age="' + band + '" aria-pressed="' + (state.age === band ? 'true' : 'false') + '">' + label + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="cluster">' +
            '<button type="button" class="btn btn--primary" data-pc-start>Start the visual play check <span class="arrow" aria-hidden="true">→</span></button>' +
            '<a class="link-arrow small" href="start.html">Prefer the parent text quiz? →</a>' +
          '</div>' +
        '</div>' +
        '<div class="pc-preview" aria-hidden="true">' +
          '<div class="pc-preview__tile pc-preview__tile--a"><img src="assets/img/projects/remote-car.jpg" alt="" width="600" height="450" loading="lazy"><span>Steer it?</span></div>' +
          '<div class="pc-preview__vs">VS</div>' +
          '<div class="pc-preview__tile pc-preview__tile--b"><img src="assets/img/projects/train-robot.jpg" alt="" width="600" height="450" loading="lazy"><span>Teach AI?</span></div>' +
        '</div>' +
      '</div>';

    root.querySelectorAll('[data-pc-age]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.age = btn.getAttribute('data-pc-age');
        root.querySelectorAll('[data-pc-age]').forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
      });
    });

    root.querySelector('[data-pc-start]').addEventListener('click', function () {
      resetScores();
      state.step = 'pick';
      state.roundStartedAt = Date.now();
      render();
    });
  }

  function renderProgressBar() {
    var pct = Math.round((state.round / ROUNDS.length) * 100);
    return (
      '<div class="pc-top">' +
        '<span class="pc-step">Round ' + (state.round + 1) + ' of ' + ROUNDS.length + '</span>' +
        '<div class="pc-track" aria-hidden="true"><span style="width:' + pct + '%"></span></div>' +
        '<button type="button" class="pc-reset-link" data-pc-restart>Start over</button>' +
      '</div>'
    );
  }

  function renderPick() {
    var r = ROUNDS[state.round];
    root.innerHTML =
      renderProgressBar() +
      '<div class="pc-head">' +
        '<h3>' + esc(r.prompt) + '</h3>' +
        '<p class="small muted">' + esc(r.sub) + '</p>' +
      '</div>' +
      '<div class="pc-pair">' +
        [r.left, r.right].map(function (card, idx) {
          return (
            '<button type="button" class="pc-card" data-pc-pick="' + idx + '">' +
              '<span class="pc-card__img"><img src="' + esc(card.img) + '" alt="' + esc(card.alt) + '" width="800" height="600"></span>' +
              '<span class="pc-card__body">' +
                '<span class="pc-card__meta">' + esc(card.meta) + '</span>' +
                '<span class="pc-card__title">' + esc(card.title) + '</span>' +
                '<span class="pc-card__cta">Pick this one →</span>' +
              '</span>' +
            '</button>'
          );
        }).join('') +
      '</div>' +
      '<div class="pc-foot">' +
        '<button type="button" class="sandbox__btn" data-pc-skip>Hard to choose — both look fun</button>' +
      '</div>';

    root.querySelector('[data-pc-restart]').addEventListener('click', function () {
      state.step = 'intro';
      render();
    });

    root.querySelectorAll('[data-pc-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-pc-pick'), 10);
        state.lastPick = idx === 0 ? r.left : r.right;
        state.lastMs = Math.max(150, Date.now() - state.roundStartedAt);
        state.step = 'react';
        render();
      });
    });

    root.querySelector('[data-pc-skip]').addEventListener('click', function () {
      // Split modest points across both choices when a child loves both equally
      applyWeights(r.left.weights, 0.55);
      applyWeights(r.right.weights, 0.55);
      state.picks.push('Both: ' + r.left.title + ' & ' + r.right.title);
      advanceRound();
    });
  }

  function applyWeights(weights, multiplier) {
    Object.keys(weights).forEach(function (k) {
      state.scores[k] = (state.scores[k] || 0) + weights[k] * multiplier;
    });
  }

  function renderReact() {
    var picked = state.lastPick;
    var speedNote = state.lastMs < 2800
      ? 'Quick tap! That caught their eye fast.'
      : 'Nice pick! Now tap how excited they look.';
    root.innerHTML =
      renderProgressBar() +
      '<div class="pc-react' + (isCalm() ? '' : ' is-pop') + '">' +
        '<div class="pc-react__thumb"><img src="' + esc(picked.img) + '" alt="' + esc(picked.alt) + '" width="480" height="360"></div>' +
        '<div class="pc-react__body">' +
          '<p class="meta-row"><span>Reaction check</span><span class="sep">·</span><span>' + esc(picked.title) + '</span></p>' +
          '<h3>How excited would you be to build this?</h3>' +
          '<p class="small muted">' + esc(speedNote) + '</p>' +
          '<div class="pc-energy" role="group" aria-label="Excitement level">' +
            '<button type="button" class="pc-energy__btn" data-pc-energy="1" data-mult="0.8">' +
              '<span class="pc-energy__icon" aria-hidden="true">🤔</span>' +
              '<strong>Maybe</strong><span class="small muted">Curious to try</span>' +
            '</button>' +
            '<button type="button" class="pc-energy__btn" data-pc-energy="2" data-mult="1.2">' +
              '<span class="pc-energy__icon" aria-hidden="true">🙂</span>' +
              '<strong>Looks Cool!</strong><span class="small muted">I\'d enjoy it</span>' +
            '</button>' +
            '<button type="button" class="pc-energy__btn pc-energy__btn--spark" data-pc-energy="3" data-mult="1.75">' +
              '<span class="pc-energy__icon" aria-hidden="true">⚡</span>' +
              '<strong>YES! Build it!</strong><span class="small muted">Big spark</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    root.querySelector('[data-pc-restart]').addEventListener('click', function () {
      state.step = 'intro';
      render();
    });

    root.querySelectorAll('[data-pc-energy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mult = parseFloat(btn.getAttribute('data-mult')) || 1;
        var level = parseInt(btn.getAttribute('data-pc-energy'), 10);
        // Fast confident tap gives a subtle enthusiasm bonus
        var speedBonus = state.lastMs < 2800 ? 0.25 : 0;
        if (state.lastMs < 2800) state.fastCount += 1;
        if (level === 3) state.bigWowCount += 1;

        applyWeights(picked.weights, mult + speedBonus);
        state.picks.push(picked.title + ' (' + (level === 3 ? 'High spark' : level === 2 ? 'Cool' : 'Maybe') + ')');
        advanceRound();
      });
    });
  }

  function advanceRound() {
    if (state.round + 1 < ROUNDS.length) {
      state.round += 1;
      state.step = 'pick';
      state.roundStartedAt = Date.now();
    } else {
      state.step = 'results';
      saveResult();
    }
    render();
  }

  function saveResult() {
    try {
      var res = computeResults();
      window.localStorage.setItem('kinetic_play_check', JSON.stringify({
        age: state.age,
        profile: res.match.profile,
        topActivity: res.top.info.label,
        topPct: res.top.pct,
        secondActivity: res.second.info.label,
        secondPct: res.second.pct,
        project: res.match.project,
        savedAt: new Date().toISOString()
      }));
    } catch (e) {}
  }

  function buildMailto(res) {
    var lines = [
      'Hi Kinetic Edu,',
      '',
      'We just tried the visual play check on the home page:',
      '- Age band: ' + res.ageLabel,
      '- Spark profile: ' + res.match.profile,
      '- Top match: ' + res.top.info.label + ' (' + res.top.pct + '% likely fit)',
      '- Runner-up: ' + res.second.info.label + ' (' + res.second.pct + '% likely fit)',
      '- Suggested first build: ' + res.match.project,
      '',
      'Please share upcoming Saturday Lab openings or a quick call time to learn more!'
    ];
    return 'mailto:' + CONTACT_EMAIL +
      '?subject=' + encodeURIComponent('Play Check Result: ' + res.match.profile) +
      '&body=' + encodeURIComponent(lines.join('\n'));
  }

  function prefillSignup(res) {
    var recCode = 'PLAYCHECK:' + res.top.key + ':' + res.age + ':' + res.top.pct + '%';
    var recInputs = doc.querySelectorAll('input[name="rec"]');
    recInputs.forEach(function (inp) { inp.value = recCode; });
    var summary = doc.querySelector('#form-booking .summary-card');
    var summaryText = doc.querySelector('#form-booking [data-summary]');
    if (summary && summaryText) {
      summaryText.textContent = res.match.profile + ' · Top match: ' + res.top.info.label + ' (' + res.top.pct + '%) · First build: ' + res.match.project;
      summary.hidden = false;
    }
    var signup = doc.getElementById('signup');
    if (signup) signup.scrollIntoView({ behavior: isCalm() ? 'auto' : 'smooth' });
  }

  function renderResults() {
    var res = computeResults();
    var barsHtml = res.ranked.map(function (item) {
      return (
        '<div class="pc-bar">' +
          '<div class="pc-bar__row">' +
            '<span class="pc-bar__name">' + esc(item.info.label) + '</span>' +
            '<span class="pc-bar__pct">' + item.pct + '% likely fit</span>' +
          '</div>' +
          '<div class="pc-bar__track"><span class="pc-bar__fill" style="--bar-color:' + item.info.color + ';--bar-w:' + item.pct + '%"></span></div>' +
        '</div>'
      );
    }).join('');

    root.innerHTML =
      '<div class="pc-results">' +
        '<div class="pc-results__lead">' +
          '<p class="meta-row"><span>Your child\'s spark profile</span><span class="sep">·</span><span>' + esc(res.ageLabel) + '</span></p>' +
          '<h3>' + esc(res.match.profile) + '</h3>' +
          '<p>' + esc(res.match.why) + '</p>' +
          '<p class="small muted"><strong>Reaction signal:</strong> ' + esc(res.paceInsight) + '</p>' +
          '<div class="pc-bars" aria-label="Estimated interest likelihood by activity">' + barsHtml + '</div>' +
          '<p class="small muted">This visual play check is a friendly starting-point guide, not a test. Our lab lead confirms the right pace in person.</p>' +
        '</div>' +
        '<div class="pc-results__side">' +
          '<div class="pc-match">' +
            '<div class="pc-match__img"><img src="' + esc(res.match.img) + '" alt="' + esc(res.match.alt) + '" width="800" height="600"></div>' +
            '<div class="pc-match__body">' +
              '<span class="small muted">Suggested first build</span>' +
              '<strong>' + esc(res.match.project) + '</strong>' +
            '</div>' +
          '</div>' +
          '<div class="pc-cta-box">' +
            '<h4 style="font-size:18px">Ready to try it hands-on?</h4>' +
            '<p class="small muted">Reserve a $75 Pilot Day slot or request a quick callback with your child\'s spark profile.</p>' +
            '<a class="btn btn--primary btn--block" href="portal.html">Register &amp; pick a time slot <span class="arrow" aria-hidden="true">→</span></a>' +
            '<button type="button" class="btn btn--teal btn--block" data-pc-prefill>Send profile to booking form</button>' +
            '<button type="button" class="btn btn--secondary btn--block" data-pc-contact-toggle aria-expanded="false">Email us to learn more</button>' +
            '<div class="pc-contact-panel" data-pc-contact-panel hidden>' +
              '<p class="small" style="word-break:break-all"><strong>' + CONTACT_EMAIL + '</strong></p>' +
              '<div class="cluster" style="gap:8px">' +
                '<button type="button" class="sandbox__btn" data-pc-copy-email>Copy email</button>' +
                '<button type="button" class="sandbox__btn" data-pc-copy-summary>Copy result</button>' +
              '</div>' +
              '<a class="link-arrow small" href="' + buildMailto(res) + '">Open in mail app ↗</a>' +
              '<p class="small muted" data-pc-copy-status aria-live="polite"></p>' +
            '</div>' +
            '<button type="button" class="pc-reset-link" data-pc-restart style="align-self:center;margin-top:4px">Play again with another child</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    // Animate likelihood bars after paint
    window.requestAnimationFrame(function () {
      root.querySelectorAll('.pc-bar__fill').forEach(function (el) {
        el.classList.add('is-ready');
      });
    });

    root.querySelector('[data-pc-prefill]').addEventListener('click', function () {
      prefillSignup(res);
    });

    var contactBtn = root.querySelector('[data-pc-contact-toggle]');
    var contactPanel = root.querySelector('[data-pc-contact-panel]');
    var copyStatus = root.querySelector('[data-pc-copy-status]');
    function copyText(text, label) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          copyStatus.textContent = label + ' copied!';
        }).catch(function () {
          copyStatus.textContent = 'Select & copy: ' + text;
        });
      } else {
        copyStatus.textContent = 'Copy manually: ' + text;
      }
    }
    contactBtn.addEventListener('click', function () {
      var open = !contactPanel.hidden;
      contactPanel.hidden = open;
      contactBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
    });
    root.querySelector('[data-pc-copy-email]').addEventListener('click', function () {
      copyText(CONTACT_EMAIL, 'Email address');
    });
    root.querySelector('[data-pc-copy-summary]').addEventListener('click', function () {
      var summary = 'Kinetic Edu Play Check — ' + res.match.profile +
        ' (' + res.ageLabel + '). Top match: ' + res.top.info.label +
        ' (' + res.top.pct + '% likely fit). Suggested first build: ' + res.match.project + '.';
      copyText(summary, 'Spark profile');
    });

    root.querySelector('[data-pc-restart]').addEventListener('click', function () {
      state.step = 'intro';
      render();
    });
  }

  function render() {
    if (state.step === 'intro') renderIntro();
    else if (state.step === 'pick') renderPick();
    else if (state.step === 'react') renderReact();
    else renderResults();
  }

  render();
})();
