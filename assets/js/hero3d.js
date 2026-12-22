/* Kinetic Edu: 3D hero scene.
   A friendly robot built from simple shapes, five orbs for the five growth-path stages, and a drifting
   network of nodes with signals travelling along it.

   - Loads three.js lazily (assets/vendor/three.min.js) after the page is idle, so it never delays the first paint.
   - The poster image inside [data-hero3d] shows first, and stays for good when WebGL is missing or JavaScript is off.
   - When the visitor asks for less motion (Calm mode or the system setting) the scene draws one still frame and does not move.
     If Calm mode is on when the page loads and is switched off later, the scene starts moving after the next page load.
   - Pauses when the hero is off screen or the tab is hidden.
   - data-still="1.6" renders one frame at that time and stops (used to make the poster image).

   Everything you may want to tweak is in the SETTINGS block. */
(function () {
  'use strict';

  var stage = document.querySelector('[data-hero3d]');
  if (!stage) return;
  var canvas = stage.querySelector('canvas');
  if (!canvas) return;

  /* ===== SETTINGS ===== */
  var SETTINGS = {
    nodeCount: 64,          // network nodes (reduced automatically on small or slow devices)
    signalCount: 18,        // glowing dots travelling along the network
    maxPixelRatio: 1.75,    // cap for sharpness vs speed
    eye: 0x5ff3de,          // robot eye color
    stage: [0xff7a3d, 0x4c8dff, 0x34d399, 0xa78bfa, 0xf472b6]  // build, code, sense, think, create
  };

  var doc = document.documentElement;
  var stillAt = stage.getAttribute('data-still');
  var still = stillAt !== null;

  function wantsLess() {
    return still || doc.getAttribute('data-calm') === 'true' ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function webglOK() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  function loadThree(cb) {
    if (window.THREE) { cb(); return; }
    var s = document.createElement('script');
    s.src = stage.getAttribute('data-three') || 'assets/vendor/three.min.js';
    s.onload = cb;
    s.onerror = function () { /* poster stays */ };
    document.head.appendChild(s);
  }

  function start() {
    if (!webglOK()) return;
    var reduced = wantsLess();
    loadThree(function () { try { build(reduced); } catch (e) { if (window.console) console.warn('3D hero unavailable', e); } });
  }

  if (still) { start(); }
  else if (document.readyState === 'complete') { idle(start); }
  else { window.addEventListener('load', function () { idle(start); }); }
  function idle(fn) { if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 1500 }); else setTimeout(fn, 300); }

  /* ===================================================================== */
  function build(reduced) {
    var THREE = window.THREE;
    var small = window.innerWidth < 640 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : SETTINGS.maxPixelRatio));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);

    /* ---------- environment (soft studio reflections for the glossy shell) ---------- */
    (function () {
      var env = new THREE.Scene();
      var g = document.createElement('canvas'); g.width = 4; g.height = 256;
      var gx = g.getContext('2d'), grad = gx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#2c5f9e'); grad.addColorStop(0.5, '#17365f'); grad.addColorStop(1, '#0a1c36');
      gx.fillStyle = grad; gx.fillRect(0, 0, 4, 256);
      var tex = new THREE.CanvasTexture(g); tex.colorSpace = THREE.SRGBColorSpace;
      env.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })));
      function panel(w, h, color, k, x, y, z) {
        var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
        m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
      }
      panel(12, 7, 0xffffff, 7, -7, 8, 9);        // key softbox
      panel(3, 12, 0x6ff0dd, 5, 10, 1, -4);       // teal strip, right back
      panel(3, 12, 0xff8a45, 5, -10, 0, -5);      // orange strip, left back
      panel(16, 3, 0xffffff, 2.2, 0, -7, 7);      // floor bounce
      var pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(env, 0.02).texture;
      pm.dispose();
    })();

    /* ---------- lights ---------- */
    scene.add(new THREE.HemisphereLight(0xcfeaff, 0x0a1a33, 0.9));
    var key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-3, 5, 6); scene.add(key);
    var rimO = new THREE.PointLight(0xff7a2f, 55, 18, 2); rimO.position.set(-4.5, 1.5, -2.5); scene.add(rimO);
    var rimT = new THREE.PointLight(0x2fd4c2, 55, 18, 2); rimT.position.set(4.5, 0.5, -2.5); scene.add(rimT);

    /* ---------- helpers ---------- */
    function glowTexture(inner, outer) {
      var c = document.createElement('canvas'); c.width = c.height = 128;
      var x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    }
    var glowTex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)');
    function glow(color, size, opacity) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: color, transparent: true, opacity: opacity,
        blending: THREE.AdditiveBlending, depthWrite: false }));
      s.scale.set(size, size, 1); return s;
    }
    var white = new THREE.MeshPhysicalMaterial({ color: 0xf3f7fc, roughness: 0.27, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.15 });
    var visorMat = new THREE.MeshPhysicalMaterial({ color: 0x07142a, roughness: 0.07, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.7 });
    var orange = new THREE.MeshPhysicalMaterial({ color: 0xff7a2f, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2 });
    var joint = new THREE.MeshStandardMaterial({ color: 0x1b2a44, roughness: 0.45, metalness: 0.55 });
    var eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(SETTINGS.eye).multiplyScalar(1.4), toneMapped: false });

    /* ---------- robot ---------- */
    var world = new THREE.Group(); scene.add(world);
    var robot = new THREE.Group(); world.add(robot);

    var body = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), white);
    body.scale.set(0.68, 0.82, 0.62); body.position.y = -0.62; robot.add(body);

    var neck = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 16, 48), joint);
    neck.rotation.x = Math.PI / 2; neck.position.y = 0.16; robot.add(neck);

    // chest display: shows the five growth-path stages lighting up one by one
    var chestCanvas = document.createElement('canvas'); chestCanvas.width = 512; chestCanvas.height = 256;
    var cx = chestCanvas.getContext('2d');
    var chestTex = new THREE.CanvasTexture(chestCanvas); chestTex.colorSpace = THREE.SRGBColorSpace;
    function hex(n) { return '#' + ('000000' + n.toString(16)).slice(-6); }
    function drawChest(active) {
      cx.fillStyle = '#06122a'; cx.fillRect(0, 0, 512, 256);
      var i, x0 = 64, step = 96, y = 100;
      cx.lineWidth = 9; cx.strokeStyle = 'rgba(255,255,255,0.18)';
      cx.beginPath(); cx.moveTo(x0, y); cx.lineTo(x0 + step * 4, y); cx.stroke();
      for (i = 0; i < 5; i++) {
        var on = i <= active, col = hex(SETTINGS.stage[i]);
        if (on && i < active) { cx.strokeStyle = col; cx.beginPath(); cx.moveTo(x0 + step * i, y); cx.lineTo(x0 + step * (i + 1), y); cx.stroke(); }
        cx.beginPath(); cx.arc(x0 + step * i, y, i === active ? 34 : 24, 0, Math.PI * 2);
        cx.fillStyle = on ? col : 'rgba(255,255,255,0.16)';
        if (i === active) { cx.shadowColor = col; cx.shadowBlur = 36; }
        cx.fill(); cx.shadowBlur = 0;
      }
      cx.fillStyle = 'rgba(255,255,255,0.25)'; cx.fillRect(64, 190, 384, 14);
      cx.fillStyle = hex(SETTINGS.stage[active]); cx.fillRect(64, 190, 384 * (active + 1) / 5, 14);
      chestTex.needsUpdate = true;
    }
    drawChest(0);
    var chest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.665, 0.665, 0.4, 40, 1, true, -0.5, 1.0),
      new THREE.MeshBasicMaterial({ map: chestTex, toneMapped: false, side: THREE.FrontSide }));
    chest.position.y = -0.6; robot.add(chest);
    var chestRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.655, 0.655, 0.47, 40, 1, true, -0.58, 1.16),
      new THREE.MeshStandardMaterial({ color: 0x1b2a44, roughness: 0.4, metalness: 0.5 }));
    chestRim.position.y = -0.6; robot.add(chestRim);

    // thruster glow under the body
    var thrust = glow(0xff9a4d, 1.3, 0.75); thrust.position.set(0, -1.5, 0); robot.add(thrust);

    var head = new THREE.Group(); head.position.y = 1.04; robot.add(head);
    var skull = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 56), white);
    skull.scale.set(1.18, 0.9, 1.0); head.add(skull);
    var visor = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), visorMat);
    visor.scale.set(0.93, 0.62, 0.5); visor.position.set(0, 0.02, 0.58); head.add(visor);
    var rim = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshStandardMaterial({ color: 0x1b2a44, roughness: 0.4, metalness: 0.5 }));
    rim.scale.set(0.97, 0.66, 0.5); rim.position.set(0, 0.02, 0.555); head.add(rim);

    var eyes = new THREE.Group(); eyes.position.set(0, 0.05, 1.045); head.add(eyes);
    var eyeL = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 8, 20), eyeMat); eyeL.position.x = -0.34;
    var eyeR = eyeL.clone(); eyeR.position.x = 0.34;
    eyes.add(eyeL, eyeR);
    var hL = glow(SETTINGS.eye, 0.8, 0.5); hL.position.set(-0.34, 0, 0.08);
    var hR = glow(SETTINGS.eye, 0.8, 0.5); hR.position.set(0.34, 0, 0.08);
    eyes.add(hL, hR);

    [-1, 1].forEach(function (s) {
      var pod = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.17, 40), orange);
      pod.rotation.z = Math.PI / 2; pod.position.set(s * 1.17, 0, 0); head.add(pod);
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.035, 12, 40), joint);
      ring.rotation.y = Math.PI / 2; ring.position.set(s * 1.26, 0, 0); head.add(ring);
    });
    var ant = new THREE.Group(); ant.position.set(0.38, 0.84, 0); ant.rotation.z = -0.22; head.add(ant);
    var stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.5, 12), joint); stalk.position.y = 0.2; ant.add(stalk);
    var tip = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa24d).multiplyScalar(1.3), toneMapped: false }));
    tip.position.y = 0.5; ant.add(tip);
    var tipGlow = glow(0xff8a2f, 0.7, 0.8); tipGlow.position.y = 0.5; ant.add(tipGlow);

    // floating hands (no arms, so they can wave)
    function makeHand(side) {
      var g = new THREE.Group();
      var palm = new THREE.Mesh(new THREE.SphereGeometry(0.22, 40, 28), white); g.add(palm);
      var cuff = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 14, 36), orange);
      cuff.position.x = -side * 0.2; cuff.rotation.y = Math.PI / 2; g.add(cuff);
      return g;
    }
    var handL = makeHand(-1), handR = makeHand(1);
    robot.add(handL, handR);

    // soft shadow + hover ring on the floor
    var floorY = -1.95;
    var shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({ map: glowTexture('rgba(0,0,0,0.65)', 'rgba(0,0,0,0.3)'), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = floorY; world.add(shadow);
    var radar = (function () {
      var c = document.createElement('canvas'); c.width = c.height = 512; var x = c.getContext('2d');
      x.translate(256, 256); x.strokeStyle = 'rgba(111,240,221,0.9)';
      [250, 190, 130].forEach(function (r, i) { x.lineWidth = i === 0 ? 3 : 2; x.globalAlpha = i === 0 ? 0.9 : 0.5; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); });
      x.globalAlpha = 0.8; x.lineWidth = 3;
      for (var a = 0; a < 72; a++) { x.rotate(Math.PI / 36); x.beginPath(); x.moveTo(236, 0); x.lineTo(a % 6 === 0 ? 216 : 226, 0); x.stroke(); }
      var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      var m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2; m.position.y = floorY + 0.01; return m;
    })();
    world.add(radar);

    // five stage orbs on a tilted ring
    var orbit = new THREE.Group(); orbit.rotation.set(1.28, 0, 0.22); orbit.position.y = -0.1; world.add(orbit);
    var ringMesh = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.012, 8, 160),
      new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.35 }));
    orbit.add(ringMesh);
    var orbs = SETTINGS.stage.map(function (col, i) {
      var g = new THREE.Group();
      var core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.25), toneMapped: false }));
      g.add(core); g.add(glow(col, 0.95, 0.9));
      g.userData.a = i / 5 * Math.PI * 2;
      orbit.add(g); return g;
    });

    /* ---------- network of nodes and signals ---------- */
    var net = new THREE.Group(); scene.add(net);
    var N = small ? 38 : SETTINGS.nodeCount;
    var pts = [], i, j;
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    for (i = 0; i < N; i++) {
      var front = rnd() < 0.18;
      var px = (rnd() * 2 - 1) * 7.4, py = (rnd() * 2 - 1) * 3.8, pz = front ? 1.2 + rnd() * 1.6 : -1.2 - rnd() * 7;
      if (front && Math.abs(px) < 3.4) px = (px < 0 ? -1 : 1) * (3.4 + rnd() * 3);
      pts.push(new THREE.Vector3(px, py, pz));
    }
    var edges = [], adj = pts.map(function () { return []; }), seen = {};
    pts.forEach(function (p, a) {
      var near = pts.map(function (q, b) { return { b: b, d: p.distanceToSquared(q) }; })
        .filter(function (o) { return o.b !== a; }).sort(function (u, v) { return u.d - v.d; }).slice(0, 2);
      near.forEach(function (o) {
        var k = a < o.b ? a + '-' + o.b : o.b + '-' + a;
        if (seen[k]) return; seen[k] = 1;
        edges.push([a, o.b]); adj[a].push(edges.length - 1); adj[o.b].push(edges.length - 1);
      });
    });
    var lp = new Float32Array(edges.length * 6);
    edges.forEach(function (e, k) {
      var A = pts[e[0]], B = pts[e[1]];
      lp.set([A.x, A.y, A.z, B.x, B.y, B.z], k * 6);
    });
    var lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    net.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x7fe6da, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })));
    var pg = new THREE.BufferGeometry(), pp = new Float32Array(N * 3), pc = new Float32Array(N * 3), tmp = new THREE.Color();
    pts.forEach(function (p, k) {
      pp.set([p.x, p.y, p.z], k * 3);
      tmp.set(SETTINGS.stage[k % 5]).lerp(new THREE.Color(0xffffff), 0.35); pc.set([tmp.r, tmp.g, tmp.b], k * 3);
    });
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
    net.add(new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.5, map: glowTex, vertexColors: true, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })));
    var sigs = [];
    for (i = 0; i < (small ? 10 : SETTINGS.signalCount); i++) {
      var sp = glow(SETTINGS.stage[i % 5], 0.42, 0.95); net.add(sp);
      var e0 = Math.floor(rnd() * edges.length);
      sigs.push({ s: sp, e: e0, t: rnd(), dir: rnd() < 0.5 ? 1 : -1, v: 0.18 + rnd() * 0.22 });
    }
    function stepSignals(dt) {
      sigs.forEach(function (g) {
        g.t += g.dir * g.v * dt;
        var done = g.t > 1 || g.t < 0;
        if (done) {
          var node = g.t > 1 ? edges[g.e][1] : edges[g.e][0];
          var opts = adj[node]; g.e = opts[Math.floor(Math.random() * opts.length)];
          g.dir = edges[g.e][0] === node ? 1 : -1; g.t = g.dir === 1 ? 0 : 1;
        }
        var A = pts[edges[g.e][0]], B = pts[edges[g.e][1]];
        g.s.position.set(A.x + (B.x - A.x) * g.t, A.y + (B.y - A.y) * g.t, A.z + (B.z - A.z) * g.t);
      });
    }

    /* ---------- sizing ---------- */
    var camBase = 9.4, aspect = 1;
    function resize() {
      var w = stage.clientWidth || 600, h = stage.clientHeight || 600;
      renderer.setSize(w, h, false);
      aspect = w / h; camera.aspect = aspect;
      var halfW = 3.05, tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camBase = Math.max(8.2, halfW / (tanH * aspect));
      camera.updateProjectionMatrix();
    }
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);

    /* ---------- interaction ---------- */
    var mouse = { x: 0, y: 0, tx: 0, ty: 0, active: false, last: 0 };
    window.addEventListener('pointermove', function (e) {
      mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
      mouse.active = true; mouse.last = performance.now();
    }, { passive: true });
    var hello = 0, jump = 0, jumpV = 0, happy = 0;
    function cheer() { hello = 1; jumpV = 3.2; happy = 1; }
    canvas.style.touchAction = 'pan-y';
    stage.addEventListener('pointerdown', cheer);

    var stageIdx = 0, stageClock = 0, blinkAt = 2.4, blink = 0;
    var progress = 0;

    function frame(t, dt) {
      // pointer easing, with a gentle auto-look when the pointer is idle (or on touch screens)
      var idle = !mouse.active || performance.now() - mouse.last > 4000;
      var ax = idle ? Math.sin(t * 0.45) * 0.55 : mouse.tx, ay = idle ? Math.sin(t * 0.31 + 1) * 0.25 : mouse.ty;
      mouse.x += (ax - mouse.x) * Math.min(1, dt * 4); mouse.y += (ay - mouse.y) * Math.min(1, dt * 4);

      // scroll progress while the hero leaves the screen
      var r = stage.getBoundingClientRect();
      progress = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));

      // robot
      var bob = Math.sin(t * 1.6) * 0.07;
      jumpV -= 9 * dt; jump = Math.max(0, jump + jumpV * dt); if (jump === 0 && jumpV < 0) jumpV = 0;
      robot.position.y = bob + jump + progress * 0.6;
      robot.rotation.y = mouse.x * 0.2 + progress * 0.7;
      robot.rotation.z = Math.sin(t * 1.1) * 0.025 - mouse.x * 0.04;
      head.rotation.y = mouse.x * 0.55; head.rotation.x = mouse.y * 0.28;
      head.rotation.z = Math.sin(t * 0.8) * 0.03;
      eyes.position.x = mouse.x * 0.07; eyes.position.y = 0.05 - mouse.y * 0.05;
      ant.rotation.z = -0.22 + Math.sin(t * 2.2) * 0.08;
      var pulse = 0.65 + Math.sin(t * 4) * 0.25 + happy * 0.5;
      tipGlow.material.opacity = Math.min(1, pulse); thrust.material.opacity = 0.55 + Math.sin(t * 6) * 0.15 + jump * 0.3;
      thrust.scale.setScalar(1.25 + jump * 0.5);

      // blink and happy eyes
      blinkAt -= dt; if (blinkAt < 0) { blink = 0.14; blinkAt = 2.4 + Math.random() * 3.2; }
      blink = Math.max(0, blink - dt); happy = Math.max(0, happy - dt * 0.8);
      var sy = blink > 0 ? 0.12 : 1 + happy * 0.25;
      eyeL.scale.set(1 + happy * 0.2, sy, 1); eyeR.scale.copy(eyeL.scale);
      hL.material.opacity = hR.material.opacity = 0.5 + happy * 0.4;

      // hands
      hello = Math.max(0, hello - dt * 0.35);
      var w = Math.sin(t * 9) * hello;
      handL.position.set(-1.38 - hello * 0.1, -0.32 + Math.sin(t * 1.9 + 1) * 0.06 + hello * 0.85 + w * 0.08, 0.28);
      handL.rotation.z = w * 0.5;
      handR.position.set(1.38, -0.32 + Math.sin(t * 1.9) * 0.07, 0.28);
      var follow = Math.max(0, 1 - progress * 3);
      shadow.scale.setScalar(1 - (bob + jump) * 0.35); shadow.material.opacity = 0.9 * follow;
      radar.rotation.z = t * 0.12;

      // chest display steps through the growth path
      stageClock += dt;
      if (stageClock > 1.5) { stageClock = 0; stageIdx = (stageIdx + 1) % 5; drawChest(stageIdx); }

      // orbit
      var spin = t * (0.28 + happy * 0.8);
      orbs.forEach(function (o) {
        var a = o.userData.a + spin;
        o.position.set(Math.cos(a) * 2.35, Math.sin(a) * 2.35, 0);
        var near = (Math.sin(a - spin * 0) > 0) ? 1 : 0.85; o.scale.setScalar(near * (0.9 + (orbs.indexOf(o) === stageIdx ? 0.35 : 0)));
      });
      orbit.rotation.y = mouse.x * 0.25; orbit.rotation.x = 1.28 + mouse.y * 0.12;

      // network
      net.rotation.y = Math.sin(t * 0.08) * 0.12 - mouse.x * 0.09;
      net.rotation.x = -mouse.y * 0.05;
      net.position.y = progress * 0.9;
      stepSignals(dt);

      // camera
      camera.position.set(mouse.x * 0.35, 0.25 - mouse.y * 0.2 + progress * 0.3, camBase - progress * 0.8);
      camera.lookAt(0, 0.05 + progress * 0.3, 0);
      renderer.render(scene, camera);
    }

    /* ---------- loop ---------- */
    stage.classList.add('is-live');
    if (reduced) {
      frame(still ? parseFloat(stillAt) || 1.6 : 1.6, 0.016);
      window.__heroReady = true;
      return;
    }
    var running = false, visible = true, last = 0, clock = 0;
    function tick(now) {
      if (!running) return;
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; clock += dt;
      frame(clock + 1.2, dt);
      requestAnimationFrame(tick);
    }
    function sync() {
      var should = visible && !document.hidden && wantsLess() === false;
      if (should && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
      else if (!should && running) { running = false; }
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; sync(); }, { rootMargin: '120px' }).observe(stage);
    }
    document.addEventListener('visibilitychange', sync);
    new MutationObserver(function () { if (wantsLess()) { running = false; frame(1.6, 0.016); } else sync(); })
      .observe(doc, { attributes: true, attributeFilter: ['data-calm'] });
    sync();
    // cheer once, shortly after the scene appears
    setTimeout(function () { hello = 1; }, 900);
    window.__heroReady = true;
  }
})();
