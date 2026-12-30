/* Kinetic Edu: home page interactivity (age-track growth path, live Mini-AI robot sandbox,
   project quick-inspect modal, sample dashboard, sign-up tabs). Needs main.js loaded first. */
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;

  function isCalm() {
    return root.getAttribute('data-calm') === 'true' ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* ---------- 1. Interactive Growth Path + Age-Track Filter (#approach) ---------- */
  var stageBtns = Array.prototype.slice.call(doc.querySelectorAll('[data-stage-btn]'));
  var spotlight = doc.getElementById('stage-spotlight');
  var trackFill = doc.getElementById('path-track-fill');
  var trackDot = doc.getElementById('path-track-dot');
  var ageTrackBtns = Array.prototype.slice.call(doc.querySelectorAll('[data-age-track]'));
  var ageTrackHint = doc.querySelector('[data-age-track-hint]');

  var STAGES = [
    {
      key: 'build',
      step: 'Stage 1 of 5',
      title: 'Build: real robots, parts working together',
      badge: 'Builder badge · all ages',
      ages: 'Ages 5–14',
      tracks: ['all', '5-7', '8-12', '13-14'],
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
      tracks: ['all', '5-7', '8-12', '13-14'],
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
      tracks: ['all', '8-12', '13-14'],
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
      tracks: ['all', '8-12', '13-14'],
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
      tracks: ['all', '5-7', '8-12', '13-14'],
      summary: 'Using what they have built so far, kids design a custom project around their own interest — from drawing bots to sorting arms — and demo it.',
      demo: 'Present the problem, the build, the code, and one improvement idea.',
      skills: ['Design thinking', 'Iteration', 'Live demo'],
      img: 'assets/img/projects/robot-arm.jpg',
      alt: 'DIY cardboard and micro-servo robotic arm sorting teal, yellow, and orange wooden blocks',
      accent: 'var(--create)'
    }
  ];

  var TRACK_NOTES = {
    'all': 'Showing all five stages across ages 5–14.',
    '5-7': 'Little Builders (5–7) focus on Build, Code, and Create using hands-on arrow cards and no reading required.',
    '8-12': 'Robot Engineers (8–12) progress through all five stages using micro:bit cars, sensors, and first AI models.',
    '13-14': 'Cutebot Pro Track (13–14, coming soon) moves from block code to MakeCode Python and autonomous capstones.'
  };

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
    void spotlight.offsetWidth;
    spotlight.classList.add('is-switching');

    var elMeta = spotlight.querySelector('[data-sp="meta"]');
    var elTitle = spotlight.querySelector('[data-sp="title"]');
    var elSummary = spotlight.querySelector('[data-sp="summary"]');
    var elDemo = spotlight.querySelector('[data-sp="demo"]');
    var elBadge = spotlight.querySelector('[data-sp="badge"]');
    var elImg = spotlight.querySelector('[data-sp="img"]');
    var elSkills = spotlight.querySelector('[data-sp="skills"]');

    if (elMeta) elMeta.textContent = s.step + ' · ' + s.ages;
    if (elTitle) elTitle.textContent = s.title;
    if (elSummary) elSummary.textContent = s.summary;
    if (elDemo) elDemo.textContent = s.demo;
    if (elBadge) elBadge.textContent = s.badge;
    if (elImg) { elImg.src = s.img; elImg.alt = s.alt; }
    if (elSkills) elSkills.textContent = 'Skills: ' + s.skills.join(' · ');
  }

  function applyAgeTrack(track) {
    ageTrackBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-age-track') === track ? 'true' : 'false');
    });
    if (ageTrackHint && TRACK_NOTES[track]) ageTrackHint.textContent = TRACK_NOTES[track];
    stageBtns.forEach(function (btn, idx) {
      var li = btn.closest('li');
      if (!li) return;
      var inTrack = STAGES[idx].tracks.indexOf(track) !== -1;
      li.classList.toggle('is-outside', !inTrack);
    });
    var activeBtn = stageBtns.filter(function (b) { return b.getAttribute('aria-selected') === 'true'; })[0];
    var activeIdx = activeBtn ? stageBtns.indexOf(activeBtn) : 0;
    if (STAGES[activeIdx].tracks.indexOf(track) === -1) {
      selectStage(track === '5-7' ? 1 : 0, false);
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
    ageTrackBtns.forEach(function (b) {
      b.addEventListener('click', function () { applyAgeTrack(b.getAttribute('data-age-track')); });
    });
    selectStage(0, false);
  }

  /* ---------- 2. Live Mini-AI Robot Sandbox (#ai-sandbox) ---------- */
  var canvas = doc.getElementById('ai-sandbox');
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext('2d');
    var modeBtns = Array.prototype.slice.call(doc.querySelectorAll('[data-sim-mode]'));
    var addObsBtn = doc.querySelector('[data-sim-obstacle]');
    var resetBtn = doc.querySelector('[data-sim-reset]');
    var simStatus = doc.querySelector('[data-sim-status]');

    var W = 640, H = 400;
    var mode = 'rule'; // 'rule' | 'learn'
    var bot, target, obstacles, trail, rafId = 0;

    function setupCanvas() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function resetSim() {
      bot = { x: 110, y: 205, angle: 0, speed: 2.0 };
      target = { x: 525, y: 195 };
      obstacles = [
        { x: 315, y: 155, r: 28 },
        { x: 380, y: 268, r: 24 }
      ];
      trail = [];
      updateStatus('Moving toward the yellow beacon.');
      draw();
    }

    function updateStatus(msg) {
      if (simStatus) simStatus.textContent = msg;
    }

    function castRay(ang, maxDist) {
      var step = 6;
      for (var d = 14; d <= maxDist; d += step) {
        var px = bot.x + Math.cos(ang) * d;
        var py = bot.y + Math.sin(ang) * d;
        if (px < 10 || px > W - 10 || py < 10 || py > H - 10) return { dist: d, hit: true, x: px, y: py };
        for (var i = 0; i < obstacles.length; i++) {
          var o = obstacles[i];
          var dx = px - o.x, dy = py - o.y;
          if (dx * dx + dy * dy <= (o.r + 8) * (o.r + 8)) {
            return { dist: d, hit: true, x: px, y: py };
          }
        }
      }
      return { dist: maxDist, hit: false, x: bot.x + Math.cos(ang) * maxDist, y: bot.y + Math.sin(ang) * maxDist };
    }

    function normAngle(a) {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    }

    function stepBot() {
      var dx = target.x - bot.x;
      var dy = target.y - bot.y;
      var distToTarget = Math.hypot(dx, dy);
      var goalAng = Math.atan2(dy, dx);
      var diff = normAngle(goalAng - bot.angle);

      var rayL = castRay(bot.angle - 0.55, 96);
      var rayC = castRay(bot.angle, 108);
      var rayR = castRay(bot.angle + 0.55, 96);

      if (distToTarget < 24) {
        // Relocate beacon cleanly to keep play flowing
        target.x = 120 + ((target.x + 210) % (W - 220));
        target.y = 85 + ((target.y + 135) % (H - 170));
        for (var k = 0; k < obstacles.length; k++) {
          if (Math.hypot(target.x - obstacles[k].x, target.y - obstacles[k].y) < obstacles[k].r + 42) {
            target.y = target.y > H / 2 ? 95 : H - 95;
          }
        }
        trail = [];
        updateStatus('Beacon reached! New target set.');
        return;
      }

      if (mode === 'rule') {
        // Simple if/then threshold avoidance
        if (rayC.dist < 56) {
          bot.angle += rayL.dist >= rayR.dist ? -0.14 : 0.14;
          bot.speed = 0.9;
          updateStatus('Rule mode: wall close ahead → hard turn.');
        } else if (rayL.dist < 42) {
          bot.angle += 0.1;
          bot.speed = 1.6;
        } else if (rayR.dist < 42) {
          bot.angle -= 0.1;
          bot.speed = 1.6;
        } else {
          bot.angle += Math.max(-0.07, Math.min(0.07, diff));
          bot.speed = 2.05;
          updateStatus('Rule mode: path clear → drive straight to beacon.');
        }
      } else {
        // Adaptive weighted sensor fusion (smooth steering curve)
        var steerGoal = diff * 0.095;
        var wL = (96 - rayL.dist) / 96;
        var wR = (96 - rayR.dist) / 96;
        var wC = (108 - rayC.dist) / 108;
        var steerAvoid = (wL - wR) * 0.16 + (wC > 0.25 ? (rayL.dist >= rayR.dist ? -wC : wC) * 0.14 : 0);
        var turn = Math.max(-0.15, Math.min(0.15, steerGoal + steerAvoid));
        bot.angle += turn;
        bot.speed = 2.35 - wC * 0.95;
        updateStatus('Adaptive mode: blending left/center/right rays to curve smoothly.');
      }

      var nx = bot.x + Math.cos(bot.angle) * bot.speed;
      var ny = bot.y + Math.sin(bot.angle) * bot.speed;
      nx = Math.max(20, Math.min(W - 20, nx));
      ny = Math.max(20, Math.min(H - 20, ny));

      // Gentle push-out if grazing obstacle
      for (var i = 0; i < obstacles.length; i++) {
        var o = obstacles[i];
        var odx = nx - o.x, ody = ny - o.y;
        var od = Math.hypot(odx, ody);
        if (od < o.r + 14) {
          var push = (o.r + 14) / Math.max(od, 0.1);
          nx = o.x + odx * push;
          ny = o.y + ody * push;
        }
      }

      bot.x = nx;
      bot.y = ny;
      trail.push({ x: bot.x, y: bot.y });
      if (trail.length > 56) trail.shift();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      // Blueprint grid
      ctx.strokeStyle = 'rgba(140, 203, 255, 0.08)';
      ctx.lineWidth = 1;
      for (var gx = 40; gx < W; gx += 40) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
      }
      for (var gy = 40; gy < H; gy += 40) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
      }

      // Trail
      if (trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(trail[0].x, trail[0].y);
        for (var t = 1; t < trail.length; t++) ctx.lineTo(trail[t].x, trail[t].y);
        ctx.strokeStyle = mode === 'rule' ? 'rgba(125, 168, 255, 0.45)' : 'rgba(62, 224, 204, 0.58)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      // Obstacles
      obstacles.forEach(function (o) {
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(22, 51, 92, 0.92)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 138, 82, 0.72)';
        ctx.stroke();
      });

      // Beacon target
      ctx.beginPath();
      ctx.arc(target.x, target.y, 19, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 194, 61, 0.2)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(target.x, target.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#FFC23D';
      ctx.fill();

      // Sensor rays
      var rays = [
        castRay(bot.angle - 0.55, 96),
        castRay(bot.angle, 108),
        castRay(bot.angle + 0.55, 96)
      ];
      rays.forEach(function (r) {
        ctx.beginPath();
        ctx.moveTo(bot.x, bot.y);
        ctx.lineTo(r.x, r.y);
        ctx.strokeStyle = r.hit ? 'rgba(255, 138, 82, 0.8)' : 'rgba(62, 224, 204, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        if (r.hit) {
          ctx.beginPath();
          ctx.arc(r.x, r.y, 4, 0, Math.PI * 2);
          ctx.fillStyle = '#FF8A52';
          ctx.fill();
        }
      });

      // Robot car
      ctx.save();
      ctx.translate(bot.x, bot.y);
      ctx.rotate(bot.angle);
      // Wheels
      ctx.fillStyle = '#0A1A33';
      ctx.fillRect(-13, -15, 22, 5);
      ctx.fillRect(-13, 10, 22, 5);
      // Body
      ctx.fillStyle = mode === 'rule' ? '#7DA8FF' : '#3EE0CC';
      ctx.beginPath();
      ctx.roundRect(-16, -11, 32, 22, 6);
      ctx.fill();
      // Ultrasonic eyes
      ctx.fillStyle = '#0A1A33';
      ctx.beginPath();
      ctx.arc(10, -5, 3, 0, Math.PI * 2);
      ctx.arc(10, 5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function loop() {
      if (!isCalm()) {
        stepBot();
        draw();
      }
      rafId = requestAnimationFrame(loop);
    }

    canvas.addEventListener('pointerdown', function (e) {
      var rect = canvas.getBoundingClientRect();
      var x = ((e.clientX - rect.left) / rect.width) * W;
      var y = ((e.clientY - rect.top) / rect.height) * H;
      target.x = Math.max(24, Math.min(W - 24, x));
      target.y = Math.max(24, Math.min(H - 24, y));
      updateStatus('Target moved — watch the sensors recalculate!');
      if (isCalm()) { stepBot(); draw(); }
    });

    modeBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-sim-mode') === 'learn' ? 'learn' : 'rule';
        modeBtns.forEach(function (btn) {
          btn.setAttribute('aria-pressed', btn === b ? 'true' : 'false');
        });
        updateStatus(mode === 'rule'
          ? 'Rule mode: stops and turns at fixed sensor thresholds.'
          : 'Adaptive mode: steers smoothly using blended sensor weights.');
        if (isCalm()) draw();
      });
    });

    if (addObsBtn) {
      addObsBtn.addEventListener('click', function () {
        if (obstacles.length >= 6) obstacles.shift();
        var ox = 150 + Math.floor(Math.random() * 340);
        var oy = 75 + Math.floor(Math.random() * 250);
        if (Math.hypot(ox - bot.x, oy - bot.y) < 60) ox = Math.min(W - 80, ox + 120);
        obstacles.push({ x: ox, y: oy, r: 22 + Math.floor(Math.random() * 10) });
        updateStatus('Obstacle added — watch how the robot adapts.');
        if (isCalm()) draw();
      });
    }

    if (resetBtn) resetBtn.addEventListener('click', resetSim);

    setupCanvas();
    resetSim();
    rafId = requestAnimationFrame(loop);
    window.addEventListener('pagehide', function () { if (rafId) cancelAnimationFrame(rafId); });
  }

  /* ---------- 3. Project Quick-Inspect Modal (#projects) ---------- */
  var modal = doc.getElementById('project-modal');
  var projectCards = Array.prototype.slice.call(doc.querySelectorAll('[data-project-key]'));
  var PROJECTS = {
    'line-car': {
      title: 'Line-Follower Car',
      meta: 'Code & Sense · Ages 8–12',
      img: 'assets/img/projects/line-car.jpg',
      alt: 'A DIY line-follower robot car tracing a curved black-tape track on a sunlit wooden workbench',
      summary: 'Kids wire downward-facing light sensors beneath a micro:bit chassis and tune steering logic so their car hugs curves cleanly without spinning off the track.',
      time: '1–2 lab sessions',
      parts: 'micro:bit car, IR line sensors, tape track',
      badge: 'Sensor Scout',
      demo: 'Complete one full loop around the taped figure-eight track.'
    },
    'train-robot': {
      title: 'Train-a-Robot AI',
      meta: 'Think (AI) · Ages 8–14',
      img: 'assets/img/projects/train-robot.jpg',
      alt: 'Hands holding a gesture beside a webcam, laptop showing colorful AI training bars, and a tiny LED robot',
      summary: 'Kids record their own gesture examples, watch live confidence bars shift, and intentionally test tricky lighting or angles to learn why training data matters.',
      time: '2 lab sessions',
      parts: 'Webcam station, live classifier, LED bot',
      badge: 'AI Trainer',
      demo: 'Show two gestures that work reliably and one example that fools the model.'
    },
    'obstacle-bot': {
      title: 'Obstacle-Stop Bot',
      meta: 'Sense · Ages 8–12',
      img: 'assets/img/photos/robot-car-sensor-4x3-1024.jpg',
      alt: 'A kid\'s hands fitting a sensor board onto a small robot car with a distance sensor on the front',
      summary: 'Mount an ultrasonic distance sensor, read live centimeter measurements, and program smart braking and backup turns before hitting a wall.',
      time: '1 lab session',
      parts: 'Ultrasonic sensor, robot chassis, block code',
      badge: 'Sensor Scout',
      demo: 'Stop cleanly within 15 cm of a foam block without touching it.'
    },
    'maze-mouse': {
      title: 'Robot Mouse Maze',
      meta: 'Build & Code · Ages 5–7',
      img: 'assets/img/projects/maze-mouse.jpg',
      alt: 'A small programmable robot mouse navigating a modular wood maze beside blue directional arrow cards',
      summary: 'No reading needed: Little Builders lay out physical arrow cards to map a path, tap the steps into the robot, and spot bugs whenever it bumps a wall.',
      time: '1 lab session',
      parts: 'Programmable mouse, wooden maze, arrow cards',
      badge: 'Coder',
      demo: 'Plan a route from start to goal and fix one wrong turn together.'
    },
    'remote-car': {
      title: 'Tilt-Remote Car',
      meta: 'Code · Ages 8–14',
      img: 'assets/img/projects/remote-car.jpg',
      alt: 'A teal wrist microcontroller controller steering a DIY robot car along a taped floor course',
      summary: 'Pair two micro:bits over radio waves so tilting a wrist controller steers a robot car around a taped floor course.',
      time: '1–2 lab sessions',
      parts: '2 micro:bits, accelerometer, robot chassis',
      badge: 'Coder',
      demo: 'Drive the car smoothly across the slalom course using wrist tilt only.'
    },
    'gesture-chem': {
      title: 'Gesture Commander Chemistry',
      meta: 'Sense & Think (AI) · All ages',
      img: 'assets/img/projects/gesture.jpg',
      alt: 'Hands pinching in mid-air in front of a monitor showing glowing virtual chemistry beakers',
      summary: 'Pinch in mid-air to grab virtual beakers and pour colors together while exploring how live hand-tracking turns body movement into digital coordinates.',
      time: 'Featured lab station',
      parts: 'TV display, live camera (nothing recorded)',
      badge: 'AI Trainer',
      demo: 'Pick up and pour virtual liquids using pinch gestures only.'
    }
  };

  if (modal && projectCards.length) {
    var pmImg = modal.querySelector('[data-pm="img"]');
    var pmMeta = modal.querySelector('[data-pm="meta"]');
    var pmTitle = modal.querySelector('[data-pm="title"]');
    var pmSummary = modal.querySelector('[data-pm="summary"]');
    var pmTime = modal.querySelector('[data-pm="time"]');
    var pmParts = modal.querySelector('[data-pm="parts"]');
    var pmBadge = modal.querySelector('[data-pm="badge"]');
    var pmDemo = modal.querySelector('[data-pm="demo"]');
    var pmClose = modal.querySelector('[data-pm-close]');

    projectCards.forEach(function (card) {
      card.addEventListener('click', function () {
        var data = PROJECTS[card.getAttribute('data-project-key')];
        if (!data) return;
        if (pmImg) { pmImg.src = data.img; pmImg.alt = data.alt; }
        if (pmMeta) pmMeta.textContent = data.meta;
        if (pmTitle) pmTitle.textContent = data.title;
        if (pmSummary) pmSummary.textContent = data.summary;
        if (pmTime) pmTime.textContent = data.time;
        if (pmParts) pmParts.textContent = data.parts;
        if (pmBadge) pmBadge.textContent = data.badge;
        if (pmDemo) pmDemo.textContent = data.demo;
        if (modal.showModal) modal.showModal();
        else modal.setAttribute('open', '');
      });
    });

    if (pmClose) {
      pmClose.addEventListener('click', function () {
        if (modal.close) modal.close(); else modal.removeAttribute('open');
      });
    }
    modal.addEventListener('click', function (e) {
      if (e.target === modal) {
        if (modal.close) modal.close(); else modal.removeAttribute('open');
      }
    });
  }

  /* ---------- 4. Interactive Sample Dashboard (#dashboard) ---------- */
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

  /* ---------- 5. Sign-up Tabs (#signup) ---------- */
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

  // While reservations are paused, index.html has no "Reserve a spot" tab, so only the interest list shows.
  var bookingOpen = tabs.some(function (b) { return b.getAttribute('data-tab') === 'booking'; });
  show(P.intent === 'interest' || !bookingOpen ? 'interest' : 'booking');

  if (P.intent === 'interest' && P.program && PROGRAM_TO_BOX[P.program]) {
    var box = interest.querySelector('input[name="interested_in"][value="' + PROGRAM_TO_BOX[P.program] + '"]');
    if (box) box.checked = true;
  }
})();
