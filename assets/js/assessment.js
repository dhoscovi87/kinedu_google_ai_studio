/* Kinetic Edu: starting-point assessment (spec section 9). Vanilla JS, no libraries.
   ALL scoring lives in the ONE config object below (CONFIG). Edit values there.
   Nothing is sent anywhere until the parent presses Save. If ASSESSMENT_ENDPOINT
   (in main.js) is empty, Save only shows the result code. */
(function (root) {
  'use strict';

  /* ================= CONFIG: every number, threshold and mapping the scoring uses ================= */
  var CONFIG = {
    VERSION: 'v1',                       // assessment_version
    CODE_PREFIX: 'KE-', CODE_LENGTH: 6,  // result code, e.g. KE-7F3K2P (letters and digits only, no names)
    POLICY_VERSION: 'v1',                // saved with the parent consent
    OPEN_FORMATS: ['saturday'],          // formats families can book now. Everything else shows "Coming soon".
    CONTENT_TYPE: 'text/plain;charset=utf-8', // keeps the POST a "simple request" (no CORS preflight). Use 'application/json' if your endpoint wants it.

    // Age bands (owner decision: 5-7, 8-12, 13-14). Under 5 or over 14: "We'll check fit and reply."
    AGE_BANDS: [
      { id: '5-7',   min: 5,  max: 7,  pathway: 'little' },
      { id: '8-12',  min: 8,  max: 12, pathway: 'robot' },
      { id: '13-14', min: 13, max: 14, pathway: 'pro' }
    ],
    PATHWAYS: {
      little: { name: 'Little Builders',   ladder: 'basic', maxRung: 'code-2.2', kit: 'Code & Go Robot Mouse' },
      robot:  { name: 'Robot Engineers',   ladder: 'basic', maxRung: 'think-4.1' },
      pro:    { name: 'Cutebot Pro Track', ladder: 'pro',   maxRung: 'pt-3', comingSoon: true }
    },

    // Growth-path stages (spec 5.3). "color" is the CSS variable in styles.css.
    STAGES: [
      { id: 'build',  name: 'Build',      badge: 'Builder',      color: '--build',  idea: 'Machines are parts working together.' },
      { id: 'code',   name: 'Code',       badge: 'Coder',        color: '--code',   idea: 'Robots follow instructions in order.' },
      { id: 'sense',  name: 'Sense',      badge: 'Sensor Scout', color: '--sense',  idea: 'Sensors let machines notice the world.' },
      { id: 'think',  name: 'Think (AI)', badge: 'AI Trainer',   color: '--think',  idea: 'Decisions, and learning from examples.' },
      { id: 'create', name: 'Create',     badge: 'Inventor',     color: '--create', idea: 'Invent something new and show it off.' }
    ],

    // Starting points ("rungs") in order. startable:false means it can show on the path but is never a starting point.
    RUNGS: {
      basic: [
        { id: 'build-1.1', stage: 'build', level: 1, label: 'Build, Level 1 (1.1)',
          start: "We'll start with Build: putting a robot together and powering it on safely.",
          can: 'Name the parts of a robot and power it on safely.' },
        { id: 'code-2.1', stage: 'code', level: 2, label: 'Code, Level 2 (2.1)',
          start: "We'll start with Code: making a robot follow a plan, one step after another.",
          can: 'Plan a route and program a robot to follow it.' },
        { id: 'code-2.2', stage: 'code', level: 2, label: 'Code, Level 2 (2.2)',
          start: "We'll start with Code, a step further along: loops and patterns that make a robot dance.",
          can: 'Use loops and patterns to make a robot dance.' },
        { id: 'sense-3.1', stage: 'sense', level: 3, label: 'Sense, Level 3 (3.1)',
          start: "We'll start with Sense: robots that notice the world with sensors.",
          can: 'Make a robot follow a line or stop before a wall.' },
        { id: 'think-4.1', stage: 'think', level: 4, label: 'Think (AI), Level 4 (4.1)',
          start: "We'll start with Think (AI): teaching a computer to learn from examples. A lab lead confirms this at the first session.",
          can: 'Train a simple model and explain where it works and where it needs more examples.' },
        { id: 'create-5', stage: 'create', level: 5, label: 'Create, Level 5', startable: false,
          can: 'Invent something new and show it on Showcase Day.' }
      ],
      pro: [
        { id: 'pt-1', stage: 'code', level: 1, label: 'Track phase 1: micro:bit basics',
          start: "We'll start at phase 1 of the Cutebot Pro Track: micro:bit basics.",
          can: 'Program the micro:bit and use its buttons and display.' },
        { id: 'pt-2', stage: 'sense', level: 2, label: 'Track phase 2: inputs and outputs',
          start: "We'll start at phase 2 of the Cutebot Pro Track: sensors in, motors and lights out.",
          can: 'Read a sensor and control an output with MakeCode.' },
        { id: 'pt-3', stage: 'sense', level: 3, label: 'Track phase 3: motors and driving', python: true,
          start: "We'll start at phase 3 of the Cutebot Pro Track: motors and driving, with Python from day one.",
          can: 'Drive the Cutebot Pro with motors, using MakeCode Python.' },
        { id: 'pt-4', stage: 'create', level: 4, label: 'Track capstone: radio remote and autonomy', startable: false,
          can: 'Design and present an autonomous capstone.' }
      ]
    },

    // Quick mode: experience -> starting point (Little Builders are capped by PATHWAYS.little.maxRung's quick cap below)
    QUICK_EXPERIENCE: {
      none: { basic: 'build-1.1', pro: 'pt-1' },
      some: { basic: 'code-2.1',  pro: 'pt-2' },
      own:  { basic: 'sense-3.1', pro: 'pt-3' }
    },
    QUICK_CAP: { little: 'code-2.1' },    // spec 9.2a: Little Builders cap at Code 2.1 in the quick version

    // Kid play activity points (spec 9.3). KRP = k1+k2+k3+k4+k5+k6+k7, range 0-13.
    POINTS: {
      k1: { maxTries: 2, perPuzzle: 1 },           // 1 per puzzle solved in 2 tries or fewer, 0-3
      k2: { firstTry: 2, secondTry: 1 },           // 0-2
      k3: { perPart: 1 },                          // right on the opening try, 0-2
      k4: { firstTry: 1 }, k5: { firstTry: 1 },    // 0-1 each
      k6: { alone: 2, assisted: 1 },               // 2 = alone in the right order on the opening go; 1 = read-aloud used or a second go
      k7: { some: 1, many: 2, manyAt: 3, strongTiles: ['robotkit', 'scratch'] }  // 0-2
    },
    JUNIOR_MAX_AGE: 7,              // ages 5-7 get the Junior version of K1-K3
    SKIP_K4_K5_UNDER_AGE: 7,        // K4 and K5 skipped (0 points) under this age
    K6_UNSCORED_UNDER_AGE: 7,       // K6 not scored for ages 5-6
    // Parent Experience Points (PEP): take the max, not the sum (spec 9.4)
    PEP: { none: 0, scratch: 1, lego: 1, microbit: 2, python: 3, competition: 3 },

    // Readiness Index RI = KRP + PEP (0-16). The top rule whose max >= RI wins (spec 9.5 Step C).
    PLACEMENT: {
      little: [
        { max: 4,  rung: 'build-1.1' },
        { max: 8,  rung: 'code-2.1' },
        { max: 16, rung: 'code-2.2', flags: ['early_microbit'] }
      ],
      robot: [
        { max: 4,  rung: 'build-1.1' },
        { max: 8,  rung: 'code-2.1' },
        { max: 12, rung: 'sense-3.1' },
        { max: 16, rung: 'think-4.1', flags: ['confirm_at_checkpoint'] }
      ],
      pro: [
        { max: 7,  rung: 'pt-1' },
        { max: 12, rung: 'pt-2' },
        { max: 16, rung: 'pt-3' }
      ]
    },
    LITTLE_K1_BOOST: { minK1: 2, rung: 'code-2.1' },   // Little Builders with K1 >= 2 start at Code 2.1 at least
    PRO_PYTHON_RUNG: 'pt-3',                            // 13-14 with Python experience start at phase 3
    PRO_ALT_MAX_RI: 5,                                  // 13-14 with RI at or under this also see Robot Engineers
    // P9 answer -> starting point (spec 9.5 Step D). The parent's choice always wins on the page.
    PARENT_CHOICE: {
      basic: { build: 'build-1.1', code: 'code-2.1', sense: 'sense-3.1', think: 'think-4.1' },
      pro:   { 'pt-1': 'pt-1', 'pt-2': 'pt-2', 'pt-3': 'pt-3' }
    },
    OVERRIDE_FLAG_AFTER_LEVELS: 1,      // more than this many levels away: add "confirm at the checkpoint"
    ADJUST_RUNG_RANGE: 2,               // the adjust panel offers starting points within this many steps

    // Formats (spec 9.5 Step E). Just OPEN_FORMATS can be booked now.
    FORMATS: {
      saturday:    { name: 'Saturday Lab' },
      afterschool: { name: 'After-School Club' },
      homeschool:  { name: 'Homeschool Workshop' },
      protrack:    { name: 'Cutebot Pro Track' }
    },

    // Hour blocks (spec 5.5; names are owner-editable)
    BLOCKS: {
      spark:      { name: 'Spark',        hours: '1',   rank: 1, shape: 'A short session each week.' },
      superpower: { name: 'Superpower',   hours: '2',   rank: 2, shape: 'One Saturday Lab, or two 1-hour sessions.' },
      plus:       { name: 'Builder Plus', hours: '3-4', rank: 3, shape: 'A Saturday Lab plus a weekday session, for kids who want to go deep.' }
    },
    HOURS_FROM_ANSWER: { '1': 'spark', '2': 'superpower', '3-4': 'plus' },
    HOURS_DEFAULT_BY_BAND: { '5-7': 'spark', '8-12': 'superpower', '13-14': 'superpower' },  // used for "Suggest one" (spec says 2-3 hrs for 13+; we suggest Superpower and offer Builder Plus)
    FOCUS_CAP: { '15': 'spark', '30': 'superpower', '45': 'plus' },                          // P5 caps the hour block

    // Interests. quick: shown in the quick version (9 choices). full: shown in the kid activity K8 (12 choices).
    INTERESTS: [
      { id: 'robots',    label: 'Robots',             emoji: '\uD83E\uDD16', full: true },
      { id: 'games',     label: 'Video games',        emoji: '\uD83C\uDFAE', quick: true, full: true },
      { id: 'chemistry', label: 'Chemistry and potions', emoji: '\uD83E\uDDEA', quick: true, full: true },
      { id: 'art',       label: 'Art and design',     emoji: '\uD83C\uDFA8', quick: true, full: true },
      { id: 'animals',   label: 'Animals',            emoji: '\uD83D\uDC36', quick: true, full: true },
      { id: 'space',     label: 'Space',              emoji: '\uD83D\uDE80', quick: true, full: true },
      { id: 'music',     label: 'Music',              emoji: '\uD83C\uDFB5', quick: true, full: true },
      { id: 'sports',    label: 'Sports and moving',  emoji: '\u26BD',       quick: true, full: true },
      { id: 'cars',      label: 'Cars and racing',    emoji: '\uD83C\uDFCE\uFE0F', quick: true, full: true },
      { id: 'building',  label: 'Building stuff',     emoji: '\uD83E\uDDF1', full: true },
      { id: 'nature',    label: 'Nature',             emoji: '\uD83C\uDF33', full: true },
      { id: 'puzzles',   label: 'Mysteries and puzzles', emoji: '\uD83E\uDDE9', full: true },
      { id: 'ai',        label: 'AI',                 emoji: '\uD83E\uDDE0', quick: true }
    ],

    // Project ideas: THEMES[interest][stage] = [title, one-line description]. Owner: add or reword freely.
    THEMES: {
      robots:    { build: ['Build-a-Bot Garage', 'Put a small robot together and give it a name and a job.'],
                   code: ['Robot Obstacle Dance', 'Program a robot to drive a planned route and finish with a dance.'],
                   sense: ['Wall-Stopper Rover', 'A robot that drives on its own and stops before it bumps a wall.'],
                   think: ['Teach-a-Robot Helper', 'Train a simple model so a robot reacts to your own gestures.'] },
      games:     { build: ['Controller Car', 'Build a little car you can steer like a game character.'],
                   code: ['Level Designer Bot', 'Program a robot to clear a game-style course in the right order.'],
                   sense: ['Sensor Game Arena', 'A robot that follows a line and stops at checkpoints, like a game level.'],
                   think: ['Gesture Game Trainer', 'Train a simple model that turns your moves into game controls.'] },
      chemistry: { build: ['Potion Mixer Machine', 'Build a robot arm model that scoops and pours pretend potions.'],
                   code: ['Potion Delivery Route', 'Program a robot to carry pretend potions along a planned route.'],
                   sense: ['Careful Pour Bot', 'A robot that uses a sensor to stop at just the right spot.'],
                   think: ['Gesture Chemistry', 'Train a model, then brew three virtual potions with your hands.'] },
      art:       { build: ['Drawing-Bot Frame', 'Build a robot with a pen holder that can draw.'],
                   code: ['Drawing-Bot Shapes', 'Program a robot to draw a square, a star and a pattern of your own.'],
                   sense: ['Line-Following Artist', 'A robot that follows a drawn line and adds to your picture as it goes.'],
                   think: ['Style Sorter', 'Train a model to sort drawings, then see where it gets mixed up.'] },
      animals:   { build: ['Pet-Pal Rover', 'Build a small rover that carries treats to a toy pet.'],
                   code: ['Toy Zoo Tour', 'Program a robot to visit each toy animal in order.'],
                   sense: ['Pet-Patrol Bot', 'A robot that follows a line around a toy zoo.'],
                   think: ['Cat or Dog Sorter', 'Train a model to tell pets apart from pictures, then test it.'] },
      space:     { build: ['Mars Rover Frame', 'Build a sturdy rover for a pretend Mars landscape.'],
                   code: ['Moon Mission Route', 'Program a rover to follow a planned mission route.'],
                   sense: ['Mars Rover Course', 'A rover that senses rocks and steers around them.'],
                   think: ['Planet Picture Trainer', 'Train a model to tell planets apart from pictures.'] },
      music:     { build: ['Beat Box Bot', 'Build a robot with a part that taps out a rhythm.'],
                   code: ['Dance Party Robot', 'Program a robot to dance in a pattern, using loops.'],
                   sense: ['Light and Sound Bot', 'A robot that reacts to light or distance with a sound.'],
                   think: ['Tune Trainer', 'Train a model that turns a gesture into a note.'] },
      sports:    { build: ['Goal-Pusher Bot', 'Build a robot that nudges a ball toward a goal.'],
                   code: ['Relay Race Robot', 'Program a robot to run a relay course in the right order.'],
                   sense: ['Goalie Bot', 'A robot that uses a sensor to block the ball.'],
                   think: ['Move-to-Play Trainer', 'Train a model to recognize a pose and use it to control a robot.'] },
      cars:      { build: ['Pit Crew Build', 'Build a robot car and give it racing stripes.'],
                   code: ['Race-Track Robot', 'Program a robot car to drive a lap of a track you design.'],
                   sense: ['Self-Driving Racer', 'A car that follows the track line and stops at the finish.'],
                   think: ['Gesture Steering Car', 'Train a model so your hand moves steer the car.'] },
      building:  { build: ['Bridge-and-Bot City', 'Build a robot and a small city for it to move through.'],
                   code: ['City Delivery Run', 'Program a robot to make deliveries through your city.'],
                   sense: ['Smart Gate Keeper', 'Build a gate that opens when a robot comes close.'],
                   think: ['Builder Helper Bot', 'Train a model that recognizes your building pieces.'] },
      nature:    { build: ['Garden Helper Rover', 'Build a rover that rolls through a pretend garden.'],
                   code: ['Nature Trail Bot', 'Program a robot to follow a trail past stops you choose.'],
                   sense: ['Sunny Spot Finder', 'A robot that uses a light sensor to find the sunniest spot.'],
                   think: ['Leaf Sorter', 'Train a model to sort leaves by their shapes.'] },
      puzzles:   { build: ['Maze Maker', 'Build a robot and a small maze for it to solve.'],
                   code: ['Maze Solver', 'Program a robot to get through a maze in the fewest moves.'],
                   sense: ['Mystery Clue Bot', 'A robot that follows clues using its sensors.'],
                   think: ['Pattern Detective', 'Train a model to find patterns and explain how it decided.'] },
      ai:        { build: ['Smart Bot Starter', 'Build the robot body that will get its AI brain later.'],
                   code: ['Decision Bot', 'Program a robot that makes if-then choices.'],
                   sense: ['Look-and-Choose Bot', 'A robot that senses the world, then picks what to do.'],
                   think: ['Train-a-Robot Lab', 'Train a simple model and show where it works and where it needs more examples.'] }
    },
    THEME_STAGE_FALLBACK: 'code',       // stage used when a rung's stage has no project row (for example Create)

    // Parent goals (P1). "phrase" finishes the sentence "Built around ... , [phrase]".
    GOALS: {
      confidence:  { label: 'Confidence building things',     phrase: 'with a small win in every session' },
      coding:      { label: 'Real coding skills',             phrase: 'with real code at the heart of it' },
      ai:          { label: 'Understanding AI',               phrase: 'with a taste of how machines learn' },
      creativity:  { label: 'Creativity and inventing',       phrase: 'with plenty of room to invent' },
      teamwork:    { label: 'Teamwork and friends',           phrase: 'with a buddy build day' },
      screens:     { label: 'Less passive screen time',       phrase: 'with robots on the floor, not just screens' },
      homeschool:  { label: 'A hands-on STEM add-on to homeschool', phrase: 'to sit alongside a home learning plan' },
      competition: { label: 'Preparing for competitions or teams later', phrase: 'with a demo to practice presenting' }
    },

    // Coaching notes for the lab lead only (spec 9.5 Step H). Neutral, describe what helps. Never shown to the kid.
    COACHING: {
      p6: { help: 'Does well with a lab lead close by at the start of a build.',
            encourage: 'Likes a little encouragement after a try.',
            tinker: 'Enjoys open-ended tinkering time.' },
      p7: { crowd: 'Enjoys whole-group activities.',
            small: 'Pair with a buddy or a small group.',
            warm: 'Give a calm warm-up at the start of the day.' },
      k9: { buddy: 'Prefers building with a buddy.', solo: 'Prefers a solo build.', either: 'Happy solo or paired.' }
    }
  };
  /* ================= end CONFIG ================= */

  /* ================= Scoring (pure functions, no page access; tested with node) ================= */
  function has(arr, v) { return Array.isArray(arr) && arr.indexOf(v) > -1; }
  function bandById(id) {
    for (var i = 0; i < CONFIG.AGE_BANDS.length; i++) if (CONFIG.AGE_BANDS[i].id === id) return CONFIG.AGE_BANDS[i];
    return CONFIG.AGE_BANDS[1];
  }
  function bandForAge(age) {
    var b = CONFIG.AGE_BANDS;
    if (!(age >= b[0].min)) return b[0];
    for (var i = 0; i < b.length; i++) if (age >= b[i].min && age <= b[i].max) return b[i];
    return b[b.length - 1];
  }
  function ageNeedsFitCheck(age) { return typeof age === 'number' && (age < 5 || age > 14); }
  function ladderOf(pathwayKey) { return CONFIG.RUNGS[CONFIG.PATHWAYS[pathwayKey].ladder]; }
  function rungIndex(pathwayKey, id) {
    var l = ladderOf(pathwayKey);
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return i;
    return 0;
  }
  function rungById(pathwayKey, id) { return ladderOf(pathwayKey)[rungIndex(pathwayKey, id)]; }
  function stageById(id) {
    for (var i = 0; i < CONFIG.STAGES.length; i++) if (CONFIG.STAGES[i].id === id) return CONFIG.STAGES[i];
    return CONFIG.STAGES[0];
  }
  // starting points a parent may pick in the adjust panel: within +/-2 steps and under the pathway cap
  function adjustableRungs(pathwayKey, suggestedId) {
    var l = ladderOf(pathwayKey), s = rungIndex(pathwayKey, suggestedId);
    var cap = rungIndex(pathwayKey, CONFIG.PATHWAYS[pathwayKey].maxRung);
    var out = [];
    for (var i = 0; i < l.length; i++) {
      if (l[i].startable === false || i > cap) continue;
      if (Math.abs(i - s) <= CONFIG.ADJUST_RUNG_RANGE) out.push(l[i]);
    }
    return out;
  }

  function kidPoints(k, age) {
    var P = CONFIG.POINTS, out = {}, i, n;
    k = k || {};
    n = 0; var k1 = k.k1 || [];
    for (i = 0; i < k1.length; i++) if (typeof k1[i] === 'number' && k1[i] <= P.k1.maxTries) n += P.k1.perPuzzle;
    out.k1 = Math.min(n, 3);
    out.k2 = k.k2 === 1 ? P.k2.firstTry : (k.k2 === 2 ? P.k2.secondTry : 0);
    var k3 = k.k3 || []; n = 0;
    for (i = 0; i < k3.length; i++) if (k3[i] === 1) n += P.k3.perPart;
    out.k3 = Math.min(n, 2);
    var skip45 = age < CONFIG.SKIP_K4_K5_UNDER_AGE;
    out.k4 = (!skip45 && k.k4 === 1) ? P.k4.firstTry : 0;
    out.k5 = (!skip45 && k.k5 === 1) ? P.k5.firstTry : 0;
    var k6 = k.k6 || {};
    if (age < CONFIG.K6_UNSCORED_UNDER_AGE || !k6.done) out.k6 = 0;
    else if (k6.readAloud) out.k6 = P.k6.assisted;
    else out.k6 = (k6.tries === 1) ? P.k6.alone : P.k6.assisted;
    var tiles = (k.k7 || []).filter(function (t) { return t !== 'none'; });
    var strong = tiles.some(function (t) { return P.k7.strongTiles.indexOf(t) > -1; });
    out.k7 = !tiles.length ? 0 : ((strong || tiles.length >= P.k7.manyAt) ? P.k7.many : P.k7.some);
    out.krp = out.k1 + out.k2 + out.k3 + out.k4 + out.k5 + out.k6 + out.k7;
    return out;
  }
  function parentPoints(p8) {
    var m = 0;
    (p8 || []).forEach(function (id) { if ((CONFIG.PEP[id] || 0) > m) m = CONFIG.PEP[id]; });
    return m;
  }

  function placeFull(pathwayKey, ri, k1pts, p8) {
    var rules = CONFIG.PLACEMENT[pathwayKey], rule = rules[rules.length - 1], i;
    for (i = 0; i < rules.length; i++) if (ri <= rules[i].max) { rule = rules[i]; break; }
    var rung = rule.rung, flags = (rule.flags || []).slice();
    if (pathwayKey === 'little' && k1pts >= CONFIG.LITTLE_K1_BOOST.minK1 &&
        rungIndex('little', rung) < rungIndex('little', CONFIG.LITTLE_K1_BOOST.rung)) rung = CONFIG.LITTLE_K1_BOOST.rung;
    if (pathwayKey === 'pro' && has(p8, 'python') && rungIndex('pro', rung) < rungIndex('pro', CONFIG.PRO_PYTHON_RUNG)) rung = CONFIG.PRO_PYTHON_RUNG;
    return { rung: rung, flags: flags };
  }
  function placeQuick(pathwayKey, experience) {
    var ex = CONFIG.QUICK_EXPERIENCE[experience] || CONFIG.QUICK_EXPERIENCE.none;
    var rung = ex[CONFIG.PATHWAYS[pathwayKey].ladder];
    var cap = CONFIG.QUICK_CAP[pathwayKey];
    if (cap && rungIndex(pathwayKey, rung) > rungIndex(pathwayKey, cap)) rung = cap;
    return { rung: rung, flags: [] };
  }

  function formatFor(band, p2, p3, hoursBlock) {
    var m = [];
    if (p2 === 'homeschool' && has(p3, 'weekday-day')) m.push('homeschool');
    if (has(p3, 'weekday-after')) m.push('afterschool');
    if (has(p3, 'sat-am') || has(p3, 'sat-pm')) m.push('saturday');
    if (band.pathway === 'pro' && CONFIG.BLOCKS[hoursBlock].rank >= 2) m.push('protrack');
    if (!m.length) m.push('saturday');
    return { suggested: m[0], alsoFits: m.slice(1) };
  }
  function hoursFor(band, choice, focus) {
    var block = CONFIG.HOURS_FROM_ANSWER[choice] || CONFIG.HOURS_DEFAULT_BY_BAND[band.id];
    var cap = CONFIG.FOCUS_CAP[focus], capped = false;
    if (cap && CONFIG.BLOCKS[block].rank > CONFIG.BLOCKS[cap].rank) { block = cap; capped = true; }
    return { block: block, capped: capped, parentStay: focus === '15' && band.id === '5-7' };
  }
  function themeFor(interests, stageId, goalId) {
    var interest = (interests && interests[0]) || 'robots';
    var row = CONFIG.THEMES[interest] || CONFIG.THEMES.robots;
    var t = row[stageId] || row[CONFIG.THEME_STAGE_FALLBACK];
    var g = CONFIG.GOALS[goalId];
    return { interest: interest, stage: row[stageId] ? stageId : CONFIG.THEME_STAGE_FALLBACK, title: t[0], line: t[1], goalPhrase: g ? g.phrase : '' };
  }
  function coachingNotes(p, k9) {
    var out = [];
    if (p && CONFIG.COACHING.p6[p.p6]) out.push(CONFIG.COACHING.p6[p.p6]);
    if (p && CONFIG.COACHING.p7[p.p7]) out.push(CONFIG.COACHING.p7[p.p7]);
    if (CONFIG.COACHING.k9[k9]) out.push(CONFIG.COACHING.k9[k9]);
    return out;
  }

  /* computeResult(answers) -> suggested starting point, growth path inputs, format, hours, project.
     answers: { mode:'quick'|'full', ageBand, age, experience, interests[], format, hours,
                k:{k1:[tries|null x3], k2, k3:[t,t], k4, k5, k6:{done,tries,readAloud}, k7:[], k8:[], k9},
                p:{p1[], p2, p3[], p4, p5, p6, p7, p8[], p9, p10} }          */
  function computeResult(ans) {
    var full = ans.mode === 'full', p = ans.p || {}, k = ans.k || {};
    var age = full ? (typeof ans.age === 'number' ? ans.age : 10) : null;
    var band = full ? bandForAge(age) : bandById(ans.ageBand);
    var key = band.pathway, path = CONFIG.PATHWAYS[key];
    var r = { assessmentType: full ? 'full' : 'quick', version: CONFIG.VERSION, band: band.id, age: age,
              pathway: key, pathwayName: path.name, checkFit: full && ageNeedsFitCheck(age), flags: [],
              krp: null, pep: null, ri: null, points: null, altPathway: null };
    var place;
    if (full) {
      r.points = kidPoints(k, age); r.krp = r.points.krp; r.pep = parentPoints(p.p8);
      r.ri = Math.min(r.krp + r.pep, 16);
      place = placeFull(key, r.ri, r.points.k1, p.p8);
      if (key === 'pro' && r.ri <= CONFIG.PRO_ALT_MAX_RI) r.altPathway = 'robot';
    } else {
      place = placeQuick(key, ans.experience);
      if (key === 'pro' && ans.experience === 'none') r.altPathway = 'robot';
    }
    r.suggestedRung = place.rung; r.flags = place.flags.slice();
    // parent override (P9): the parent's choice always wins on the page
    var choiceMap = CONFIG.PARENT_CHOICE[path.ladder];
    r.parentChoiceRung = (full && choiceMap[p.p9]) ? choiceMap[p.p9] : null;
    r.finalRung = r.parentChoiceRung || r.suggestedRung;
    if (r.parentChoiceRung) {
      var dist = Math.abs(rungById(key, r.parentChoiceRung).level - rungById(key, r.suggestedRung).level);
      if (dist > CONFIG.OVERRIDE_FLAG_AFTER_LEVELS && r.flags.indexOf('confirm_at_checkpoint') < 0) r.flags.push('confirm_at_checkpoint');
    }
    // hours and format
    var hrs = hoursFor(band, full ? p.p4 : ans.hours, full ? p.p5 : null);
    r.hours = hrs;
    if (full) r.format = formatFor(band, p.p2, p.p3, hrs.block);
    else r.format = { suggested: (ans.format && CONFIG.FORMATS[ans.format]) ? ans.format : 'saturday', alsoFits: [] };
    r.format.open = CONFIG.OPEN_FORMATS.indexOf(r.format.suggested) > -1;
    // project theme: top interest + top goal, mapped to the starting stage
    r.interests = (full ? k.k8 : ans.interests) || [];
    r.goals = full ? (p.p1 || []) : [];
    r.theme = themeFor(r.interests, rungById(key, r.finalRung).stage, r.goals[0]);
    r.coachingNotes = full ? coachingNotes(p, k.k9) : [];
    return r;
  }

  /* view(result, adjust): what the result page shows after the parent's live adjustments. */
  function view(r, adj) {
    adj = adj || {};
    var key = r.pathway, l = ladderOf(key);
    var rungId = adj.rung || r.finalRung;
    var rung = rungById(key, rungId);
    var interests = (adj.interests && adj.interests.length) ? adj.interests.slice() : r.interests.slice();
    if (adj.main && interests.indexOf(adj.main) > -1) { interests.splice(interests.indexOf(adj.main), 1); interests.unshift(adj.main); }
    var goals = adj.goals || r.goals;
    var block = adj.hours || r.hours.block;
    var fmt = adj.format || r.format.suggested;
    var idx = rungIndex(key, rung.id), next = [];
    for (var i = idx; i < l.length && next.length < 3; i++) next.push(l[i]);
    return {
      pathway: key, pathwayName: r.pathwayName, rung: rung, stage: stageById(rung.stage), next: next,
      interests: interests, goals: goals, days: adj.days || null,
      block: block, blockInfo: CONFIG.BLOCKS[block],
      format: fmt, formatName: CONFIG.FORMATS[fmt].name, formatOpen: CONFIG.OPEN_FORMATS.indexOf(fmt) > -1,
      alsoFits: r.format.alsoFits.filter(function (f) { return f !== fmt; }),
      theme: themeFor(interests, rung.stage, goals[0]),
      changedRung: rung.id !== r.finalRung, parentChose: !!r.parentChoiceRung && rung.id === r.parentChoiceRung,
      flags: r.flags.slice()
    };
  }

  /* Result code: KE- plus letters and digits, random, never built from names. */
  function makeCode(rand) {
    var alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = CONFIG.CODE_PREFIX, i;
    for (i = 0; i < CONFIG.CODE_LENGTH; i++) s += alpha.charAt(Math.floor(rand() * alpha.length));
    return s;
  }
  function cryptoRand() {
    try {
      var c = root.crypto || root.msCrypto;
      if (c && c.getRandomValues) { var a = new Uint32Array(1); return function () { c.getRandomValues(a); return a[0] / 4294967296; }; }
    } catch (e) { /* fall back below */ }
    return Math.random;
  }
  function validCode(c) { return typeof c === 'string' && /^[A-Za-z0-9-]{4,24}$/.test(c); }

  /* Flat record for Save (spec 9.7). Just the fields the spec lists. Kid name and age only in full mode. */
  function buildPayload(r, v, ans, extra, code, nowIso) {
    var full = r.assessmentType === 'full', k = ans.k || {}, p = ans.p || {};
    function j(a) { return (a || []).join(','); }
    var o = {
      assessment_type: r.assessmentType, assessment_id: code, assessment_version: CONFIG.VERSION, created_at: nowIso,
      pathway: r.pathway, suggested_start_level: r.suggestedRung, parent_choice_level: r.parentChoiceRung || '',
      final_start_level: v.rung.id, lab_lead_flag: j(r.flags),
      suggested_format: r.format.suggested, final_format: v.format,
      suggested_hours: r.hours.block, final_hours: v.block,
      days: j(v.days || (full ? p.p3 : [])), goals: j(v.goals), interests: j(v.interests),
      project_theme: v.theme.title, parent_notes: (extra.notes || '').slice(0, 600),
      parent_email: extra.email || '',
      consents: { parent_ok: !!extra.consentParent, privacy_ack: !!extra.consentPrivacy, at: nowIso, policy_version: CONFIG.POLICY_VERSION }
    };
    if (full) {
      o.child_first_name = extra.childName || ''; o.child_age = r.age;
      o.k1 = (k.k1 || []).map(function (t) { return t === null || t === undefined ? '-' : t; }).join(',');
      o.k2 = k.k2 || '-'; o.k3 = (k.k3 || []).join(',');
      o.k4 = k.k4 || '-'; o.k5 = k.k5 || '-';
      o.k6 = k.k6 ? (k.k6.done ? 'done:' + k.k6.tries + (k.k6.readAloud ? ':read' : '') : 'skipped') : '-';
      o.k7 = j(k.k7); o.k8 = j(k.k8); o.k9 = k.k9 || '';
      o.krp = r.krp; o.pep = r.pep; o.ri = r.ri;
      o.coaching_notes = r.coachingNotes.join(' ');
    } else {
      o.child_age_band = r.band;
    }
    return o;
  }

  var API = { CONFIG: CONFIG, computeResult: computeResult, view: view, kidPoints: kidPoints, parentPoints: parentPoints,
              makeCode: makeCode, validCode: validCode, buildPayload: buildPayload, adjustableRungs: adjustableRungs,
              bandForAge: bandForAge, bandById: bandById, rungById: rungById, rungIndex: rungIndex, ladderOf: ladderOf, stageById: stageById };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof document === 'undefined') return;   // node tests stop here

  /* ================= Page code (runs in the browser only) ================= */
  var doc = document;
  var app = doc.getElementById('ka-app');
  if (!app) return;

  var siteConfig = root.KINETIC_CONFIG || {};
  var siteParams = root.KINETIC_PARAMS || {};
  var qs = new URLSearchParams(root.location.search);
  var MODE = qs.get('mode') === 'full' ? 'full' : 'quick';
  // Invited build-day families (build-day.html links here with cohort=build-day): the result
  // goes by email through this site's own /api/build-day, and nothing is stored online.
  var BUILD_DAY = qs.get('cohort') === 'build-day';
  var DRAFT_KEY = 'kinetic-assessment-draft';
  var rand = cryptoRand();
  var tracked = {};

  function track(name) {                       // counts only: never names, emails or answers
    if (tracked[name]) return; tracked[name] = true;
    try { if (typeof root.kineticTrack === 'function') root.kineticTrack(name); } catch (e) { /* never break the page */ }
  }
  function endpoint() {
    if (BUILD_DAY && /^https:$/.test(root.location.protocol)) return root.location.origin + '/api/build-day?kind=quiz';
    var raw = (root.KINETIC_CONFIG && root.KINETIC_CONFIG.ASSESSMENT_ENDPOINT) || siteConfig.ASSESSMENT_ENDPOINT || '';
    return typeof raw === 'string' && /^https:\/\/[^\s]+$/i.test(raw.trim()) ? raw.trim() : '';
  }

  /* small DOM helper: text always goes in as text, never as HTML */
  function el(tag, attrs, kids) {
    var n = doc.createElement(tag), k, v;
    if (attrs) for (k in attrs) {
      v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach(function (c) { if (c !== null && c !== undefined && c !== false) n.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return n;
  }
  function svgEl(markup) { var t = doc.createElement('template'); t.innerHTML = markup.trim(); return t.content.firstChild; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }
  function reduceMotion() {
    try { return root.matchMedia('(prefers-reduced-motion: reduce)').matches || doc.documentElement.getAttribute('data-calm') === 'true'; } catch (e) { return false; }
  }
  function interestById(id) { for (var i = 0; i < CONFIG.INTERESTS.length; i++) if (CONFIG.INTERESTS[i].id === id) return CONFIG.INTERESTS[i]; return null; }
  function interestLabels(ids) { return ids.map(function (i) { var x = interestById(i); return x ? x.label.toLowerCase() : i; }); }
  function joinList(a) { return a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  /* ---------- state ---------- */
  function blankKid() { return { k1: [null, null, null], k2: null, k3: [null, null], k4: null, k5: null, k6: { done: false, tries: 0, readAloud: false }, k7: [], k8: [], k9: '' }; }
  function blankAnswers() {
    return { mode: MODE, ageBand: '', age: null, experience: '', interests: [], format: '', hours: '', name: '',
             k: blankKid(), p: { p1: [], p2: '', p3: [], p4: '', p5: '', p6: '', p7: '', p8: [], p9: '', p10: '' } };
  }
  var S = { screen: MODE === 'full' ? 'intro' : 'quick', step: 0, a: blankAnswers(), code: '', adj: {}, saved: false, resumed: false, ui: {} };

  /* optional session draft (sessionStorage only, wrapped in try/catch; cleared on Save or Start over) */
  function saveDraft() {
    try { root.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ v: 1, mode: MODE, screen: S.screen, step: S.step, a: S.a, code: S.code, adj: S.adj })); } catch (e) { /* storage may be blocked */ }
  }
  function clearDraft() { try { root.sessionStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ } }
  function loadDraft() {
    try {
      var d = JSON.parse(root.sessionStorage.getItem(DRAFT_KEY) || 'null');
      if (!d || d.v !== 1 || d.mode !== MODE || !d.a || d.screen === 'intro' && !d.a.age) return;
      S.a = d.a; S.code = d.code || ''; S.adj = d.adj || {};
      S.screen = d.screen; S.step = d.step || 0;
      if (S.screen === 'handoff' || S.screen === 'kid' || S.screen === 'handback') { S.a.k = blankKid(); S.screen = 'handoff'; S.step = 0; }
      if (S.screen === 'result' && !S.code) S.screen = MODE === 'full' ? 'parent' : 'quick';
      S.resumed = S.screen !== 'intro' && !(S.screen === 'quick' && S.step === 0);
    } catch (e) { /* ignore a bad or blocked draft */ }
  }

  /* ---------- navigation ---------- */
  var SCREENS = {};
  function render(focusHeading) {
    stopSpeaking();
    app.textContent = '';
    app.appendChild(SCREENS[S.screen]());
    if (focusHeading) {
      var h = app.querySelector('[data-focus]');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
    }
  }
  function go(screen, step) {
    S.screen = screen; S.step = step || 0; saveDraft(); render(true);
    var top = app.getBoundingClientRect().top;
    if (top < 0) { try { root.scrollTo({ top: root.pageYOffset + top - 90, behavior: reduceMotion() ? 'auto' : 'smooth' }); } catch (e) { root.scrollTo(0, root.pageYOffset + top - 90); } }
  }
  function startOver() {
    clearDraft(); S.a = blankAnswers(); S.code = ''; S.adj = {}; S.saved = false; S.ui = {}; S.resumed = false;
    go(MODE === 'full' ? 'intro' : 'quick', 0);
  }

  /* ---------- read aloud (speechSynthesis, just when the browser has it, never automatic) ---------- */
  var canSpeak = 'speechSynthesis' in root && typeof root.SpeechSynthesisUtterance === 'function';
  function stopSpeaking() { try { if (canSpeak) root.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
  function speak(text, onUsed) {
    if (!canSpeak) return;
    try {
      root.speechSynthesis.cancel();
      var u = new root.SpeechSynthesisUtterance(text); u.rate = 0.9; u.pitch = 1.05; u.lang = 'en-US';
      root.speechSynthesis.speak(u);
      if (onUsed) onUsed();
    } catch (e) { /* ignore */ }
  }
  function readButton(getText, onUsed) {
    if (!canSpeak) return null;
    return el('button', { type: 'button', class: 'btn btn--secondary ka-read', onclick: function () { speak(getText(), onUsed); } }, [
      svgEl('<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'),
      el('span', { text: 'Read to me' })
    ]);
  }

  /* ---------- shared pieces ---------- */
  function progress(label, now, total, robot) {
    var pct = Math.round((now / total) * 100);
    var bar = el('div', { class: 'ka-track' + (robot ? ' ka-track--robot' : ''), role: 'progressbar', 'aria-label': 'Progress', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(now), 'aria-valuetext': label }, [
      el('span', { class: 'ka-track__fill' }),
      robot ? el('span', { class: 'ka-robot', 'aria-hidden': 'true', text: '\uD83E\uDD16' }) : null
    ]);
    bar.style.setProperty('--p', pct + '%');
    return el('div', { class: 'ka-progress' }, [el('p', { class: 'ka-progress__label', text: label }), bar]);
  }
  function navRow(o) {
    var next = el('button', { type: 'button', class: 'btn btn--teal ka-next', onclick: o.onNext }, [el('span', { text: o.nextLabel || 'Next' }), el('span', { class: 'arrow', 'aria-hidden': 'true', text: '\u2192' })]);
    if (o.disabled) next.disabled = true;
    var kids = [];
    if (o.onBack) kids.push(el('button', { type: 'button', class: 'btn btn--secondary ka-back', onclick: o.onBack }, [el('span', { 'aria-hidden': 'true', text: '\u2190' }), el('span', { text: 'Back' })]));
    kids.push(next);
    return { row: el('div', { class: 'ka-nav' }, kids), next: next };
  }
  var uid = 0;
  /* a group of radios or checkboxes. selected: array of ids (checkbox) or one id (radio). */
  function choiceGroup(o) {
    var id = 'ka-g' + (++uid), max = o.max || 99, isRadio = o.type === 'radio';
    var count = el('p', { class: 'field__help ka-count', 'aria-live': 'polite' });
    var wrap = el('div', { class: 'choices ka-choices' + (o.cols ? ' ka-choices--' + o.cols : '') + (o.big ? ' ka-choices--big' : '') });
    var inputs = [];
    function sel() { return isRadio ? o.get() : o.get().slice(); }
    function refresh() {
      var cur = sel();
      if (!isRadio) {
        var n = cur.length;
        inputs.forEach(function (i) { var lock = n >= max && !i.checked; i.disabled = lock; i.closest('label').classList.toggle('is-locked', lock); });
        count.textContent = o.countText ? o.countText(n, max) : '';
      }
    }
    o.options.forEach(function (op) {
      var inp = el('input', { type: isRadio ? 'radio' : 'checkbox', name: id, value: op.id });
      inp.checked = isRadio ? o.get() === op.id : o.get().indexOf(op.id) > -1;
      inp.addEventListener('change', function () {
        if (isRadio) o.set(op.id);
        else {
          var cur = o.get().slice(), at = cur.indexOf(op.id);
          if (inp.checked && at < 0) cur.push(op.id); else if (!inp.checked && at > -1) cur.splice(at, 1);
          if (op.exclusive && inp.checked) cur = [op.id];
          else if (!op.exclusive && inp.checked) cur = cur.filter(function (x) { return !(o.exclusiveIds || []).some(function (e) { return e === x; }); });
          o.set(cur);
          inputs.forEach(function (i) { i.checked = cur.indexOf(i.value) > -1; });
        }
        refresh(); if (o.onChange) o.onChange(inp.checked, op.id);
      });
      inputs.push(inp);
      wrap.appendChild(el('label', { class: 'choice ka-choice' }, [inp,
        el('span', { class: 'ka-choice__body' }, [
          op.emoji ? el('span', { class: 'ka-choice__emoji', 'aria-hidden': 'true', text: op.emoji }) : null,
          el('span', { class: 'ka-choice__text' }, [el('span', { class: 'ka-choice__label', text: op.label }), op.sub ? el('span', { class: 'ka-choice__sub', text: op.sub }) : null])
        ])]));
    });
    refresh();
    var fs = el('fieldset', { class: 'ka-fieldset' }, [
      el('legend', null, [el(o.h || 'h2', { class: o.kid ? 'ka-kid-q' : (o.h ? 'ka-q' + o.h.charAt(1) : 'ka-q'), 'data-focus': o.noFocus ? null : '1', text: o.q })]),
      o.help ? el('p', { class: 'field__help', text: o.help }) : null, wrap, count
    ]);
    return fs;
  }
  function cheer() { return pick(['Nice thinking!', 'Great job!', 'You got it!', 'Cool choice!', 'Awesome!']); }

  /* ================= Quick starting point (spec 9.2a): five taps, parent only ================= */
  function quickOptsInterests() {
    return CONFIG.INTERESTS.filter(function (i) { return i.quick; }).map(function (i) { return { id: i.id, label: i.label, emoji: i.emoji }; });
  }
  var QUICK = [
    { key: 'ageBand', type: 'radio', q: 'How old is your child?',
      help: "Pick an age group. Younger than 5 or older than 14? We'll check fit and reply.",
      opts: [{ id: '5-7', label: '5 to 7', sub: 'Little Builders' }, { id: '8-12', label: '8 to 12', sub: 'Robot Engineers' }, { id: '13-14', label: '13 to 14', sub: 'Cutebot Pro Track (coming soon)' }] },
    { key: 'experience', type: 'radio', q: 'What has your child done with robots or coding so far?',
      help: 'There is no wrong answer. Every kid starts where they are.',
      opts: [{ id: 'none', label: 'Never built a robot' }, { id: 'some', label: 'Some block coding', sub: 'Scratch, Code.org' }, { id: 'own', label: 'Codes on their own, or has a robot kit' }] },
    { key: 'interests', type: 'checkbox', max: 3, q: 'What does your child love? Pick up to 3.',
      help: 'Their own project will be built around these.', opts: quickOptsInterests },
    { key: 'format', type: 'radio', q: 'What kind of session sounds right?',
      help: 'Saturday Labs are open now. The others are coming soon, and you can join the interest list for them.',
      opts: [{ id: 'saturday', label: 'Saturday Lab', sub: 'Open now' }, { id: 'afterschool', label: 'After-school club', sub: 'Coming soon' },
             { id: 'homeschool', label: 'Homeschool workshop', sub: 'Coming soon' }, { id: 'unsure', label: 'Not sure yet' }] },
    { key: 'hours', type: 'radio', q: 'How many hours a week would you like to add?',
      help: 'Add two hours a week to whatever school they are in. You can change this on the next screen.',
      opts: [{ id: '1', label: '1 hour', sub: 'Spark' }, { id: '2', label: '2 hours', sub: 'Superpower' }, { id: '3-4', label: '3 to 4 hours', sub: 'Builder Plus' }, { id: 'suggest', label: 'Suggest one for me' }] }
  ];
  function quickValid(def) {
    var v = S.a[def.key];
    return def.type === 'checkbox' ? v.length > 0 : !!v;
  }

  SCREENS.quick = function () {
    var i = S.step, def = QUICK[i], last = i === QUICK.length - 1;
    var opts = typeof def.opts === 'function' ? def.opts() : def.opts;
    var nav;
    var group = choiceGroup({
      type: def.type, q: def.q, help: def.help, options: opts, max: def.max, cols: def.key === 'interests' ? 'grid' : '',
      countText: def.max ? function (n, m) { return n + ' of ' + m + ' picked'; } : null,
      get: function () { return S.a[def.key]; },
      set: function (v) { S.a[def.key] = v; },
      onChange: function () { track('assessment_started'); nav.next.disabled = !quickValid(def); saveDraft(); }
    });
    nav = navRow({
      nextLabel: last ? 'See the starting point' : 'Next', disabled: !quickValid(def),
      onBack: i > 0 ? function () { go('quick', i - 1); } : null,
      onNext: function () {
        if (!quickValid(def)) return;
        if (last) { if (!S.code) S.code = makeCode(rand); track('parent_part_done'); go('result', 0); }
        else go('quick', i + 1);
      }
    });
    var kids = [];
    kids.push(progress('Step ' + (i + 1) + ' of ' + QUICK.length, i + 1, QUICK.length, false));
    kids.push(group);
    kids.push(nav.row);
    if (i === 0) kids.push(el('p', { class: 'small muted ka-switch' }, ['Prefer the full version with your child? ', el('a', { href: 'start.html?mode=full' }, ['Do the full starting point (about 12 minutes)'])]));
    if (S.resumed) kids.unshift(resumeNote());
    return el('div', { class: 'ka-screen' }, kids);
  };
  function resumeNote() {
    S.resumed = false;
    return el('p', { class: 'callout callout--info small ka-resume', role: 'status' }, ['We kept your answers from this visit. ',
      el('button', { type: 'button', class: 'ka-linkbtn', onclick: startOver }, ['Start over'])]);
  }

  /* ================= Full mode: intro, hand-off, kid activity frame ================= */
  function kidName() { return S.a.name || 'your child'; }
  function cleanName(s) {
    try { return s.replace(/[^\p{L}\p{M} '\u2019.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24); }
    catch (e) { return s.replace(/[^A-Za-z '.-]/g, '').trim().slice(0, 24); }
  }
  function field(label, help, control, id) {
    return el('div', { class: 'field' }, [el('label', { class: 'field__label', for: id, text: label }), control, help ? el('p', { class: 'field__help', id: id + '-help', text: help }) : null]);
  }

  SCREENS.intro = function () {
    var nameIn = el('input', { type: 'text', id: 'ka-name', name: 'nickname', maxlength: '24', autocomplete: 'off', 'aria-describedby': 'ka-name-help', spellcheck: 'false' });
    nameIn.value = S.a.name || '';
    var ageSel = el('select', { id: 'ka-age', name: 'age', 'aria-describedby': 'ka-age-help ka-fit' });
    ageSel.appendChild(el('option', { value: '', text: 'Choose an age' }));
    ageSel.appendChild(el('option', { value: '4', text: 'Under 5' }));
    for (var a = 5; a <= 15; a++) ageSel.appendChild(el('option', { value: String(a), text: String(a) }));
    if (S.a.age) ageSel.value = String(S.a.age);
    var fit = el('p', { class: 'callout callout--info small', id: 'ka-fit', hidden: true, text: "We'll check fit and reply. You can still do the starting point now." });
    var nav = navRow({ nextLabel: 'Start the kid activity', disabled: !S.a.age, onNext: function () {
      var v = parseInt(ageSel.value, 10); if (!v) return;
      S.a.age = v; S.a.name = cleanName(nameIn.value); track('assessment_started');
      go('handoff', 0);
    } });
    function sync() { var v = parseInt(ageSel.value, 10); nav.next.disabled = !v; fit.hidden = !(v && (v < 5 || v > 14)); }
    ageSel.addEventListener('change', sync); sync();
    var kids = [];
    if (S.resumed) kids.push(resumeNote());
    kids.push(el('h2', { class: 'ka-q', 'data-focus': '1', text: 'A little about your child' }));
    kids.push(el('p', { text: "A play activity for your child, plus a few questions for you. You'll get a suggested growth path that you can change. No account needed." }));
    kids.push(field('Name or nickname (optional)', 'A nickname is fine. We never ask for a last name.', nameIn, 'ka-name'));
    kids.push(field('Age', 'Pick the age your child is now.', ageSel, 'ka-age'));
    kids.push(fit);
    kids.push(nav.row);
    kids.push(el('p', { class: 'small muted ka-switch' }, ['Doing more than one child? Do them one at a time. Short on time? ', el('a', { href: 'start.html' }, ['Try the 2-minute quick version'])]));
    return el('div', { class: 'ka-screen' }, kids);
  };

  SCREENS.handoff = function () {
    var nav = navRow({ nextLabel: "Let's go", onBack: function () { go('intro', 0); }, onNext: function () { go('kid', 0); } });
    return el('div', { class: 'ka-screen ka-center' }, [
      S.resumed ? resumeNote() : null,
      el('p', { class: 'ka-bigemoji', 'aria-hidden': 'true', text: '\uD83E\uDD16' }),
      el('h2', { class: 'ka-q', 'data-focus': '1', text: 'Hand the device to ' + (S.a.name || 'your child') + '!' }),
      el('p', { text: 'Grown-ups, sit nearby. You can help read.' }),
      el('p', { class: 'muted small', text: 'There are no timers and no wrong answers. Tap "Read to me" on any screen to hear it read out loud.' }),
      nav.row
    ]);
  };

  function kidScreens() {
    var age = S.a.age || 10, list = ['k1', 'k2', 'k3'];
    if (age >= CONFIG.SKIP_K4_K5_UNDER_AGE) list.push('k4', 'k5');
    list.push('k6', 'k7', 'k8');
    if (age >= 8) list.push('k9');
    return list;
  }

  /* One question with a few big answer buttons. Wrong picks are never judged: the option just rests and the kid tries another. */
  function askOne(ctx, o) {
    var wrap = el('div', { class: 'ka-ask' });
    var tries = 0, done = o.get() !== null && o.get() !== undefined;
    var list = el('div', { class: 'ka-answers', role: 'group', 'aria-label': o.prompt || 'Answers' });
    var btns = [];
    o.opts.forEach(function (op) {
      var b = el('button', { type: 'button', class: 'ka-answer' }, [
        op.emoji ? el('span', { class: 'ka-answer__emoji', 'aria-hidden': 'true', text: op.emoji }) : null,
        el('span', { class: 'ka-answer__text', text: op.label })]);
      b.addEventListener('click', function () {
        if (done || b.classList.contains('is-tried')) return;
        tries++;
        if (op.id === o.correct) {
          done = true; b.classList.add('is-right'); b.setAttribute('aria-pressed', 'true');
          btns.forEach(function (x) { x.setAttribute('aria-disabled', 'true'); });
          o.set(tries); ctx.say(cheer()); o.onDone();
        } else {
          b.classList.add('is-tried'); b.setAttribute('aria-disabled', 'true');
          ctx.say('Good try! Pick another one.');
        }
      });
      btns.push(b); list.appendChild(b);
      if (done && op.id === o.correct) { b.classList.add('is-right'); b.setAttribute('aria-pressed', 'true'); }
    });
    if (done) btns.forEach(function (x) { x.setAttribute('aria-disabled', 'true'); });
    if (o.prompt) wrap.appendChild(el('p', { class: 'ka-prompt', text: o.prompt }));
    wrap.appendChild(list);
    return { node: wrap, done: done };
  }
  function speakFrom(q, opts, prompt) {
    return q + (prompt ? ' ' + prompt : '') + ' The choices are: ' + opts.map(function (o) { return o.label; }).join('. ') + '.';
  }

  var KID = {};
  SCREENS.kid = function () {
    var list = kidScreens(), id = list[S.step], total = list.length;
    var feedback = el('p', { class: 'ka-feedback', role: 'status', 'aria-live': 'polite' });
    var speakText = '', nav;
    var ctx = {
      age: S.a.age || 10, junior: (S.a.age || 10) <= CONFIG.JUNIOR_MAX_AGE,
      say: function (m) { feedback.textContent = m; },
      ready: function (b) { nav.next.disabled = !b; },
      speak: function (t) { speakText = t; },
      onRead: null
    };
    nav = navRow({
      disabled: true, nextLabel: S.step === total - 1 ? 'All done' : 'Next',
      onBack: function () { if (S.step === 0) go('handoff', 0); else go('kid', S.step - 1); },
      onNext: function () { if (S.step === total - 1) { track('kid_part_done'); go('handback', 0); } else go('kid', S.step + 1); }
    });
    var built = KID[id](ctx);
    var rb = readButton(function () { return speakText; }, function () { if (ctx.onRead) ctx.onRead(); });
    var parts = [
      el('div', { class: 'ka-kid-top' }, [progress('Question ' + (S.step + 1) + ' of ' + total, S.step + 1, total, true), rb]),
      built.ownHeading ? null : el('h2', { class: 'ka-kid-q', 'data-focus': '1', text: built.q }),
      built.body, feedback, nav.row
    ];
    return el('div', { class: 'ka-screen ka-kid' }, parts);
  };

  SCREENS.handback = function () {
    var nav = navRow({ nextLabel: 'Continue to the grown-up questions', onBack: function () { go('kid', kidScreens().length - 1); }, onNext: function () { go('parent', 0); } });
    return el('div', { class: 'ka-screen ka-center' }, [
      el('p', { class: 'ka-bigemoji', 'aria-hidden': 'true', text: '\uD83C\uDF89' }),
      el('h2', { class: 'ka-q', 'data-focus': '1', text: 'Great job, ' + (S.a.name || 'superstar') + '!' }),
      el('p', { text: 'Now pass the device back to a grown-up.' }),
      nav.row
    ]);
  };

  /* ---------- K2 loops, K3 if/then, K4 sensors, K5 AI idea ---------- */
  KID.k2 = function (ctx) {
    var q, prompt, opts, correct;
    if (ctx.junior) {
      q = 'What comes next?'; prompt = 'Star, moon, star, moon, star, then what?';
      opts = [{ id: 'a', label: 'Moon', emoji: '\uD83C\uDF19' }, { id: 'b', label: 'Star', emoji: '\u2B50' }]; correct = 'a';
    } else {
      q = 'Robo dances: forward, spin, forward, spin, forward, spin. What is the shortest way to tell Robo?'; prompt = '';
      opts = [{ id: 'a', label: 'Forward, spin, forward, spin, forward, spin', emoji: '\uD83D\uDCCB' },
              { id: 'b', label: 'Repeat 3 times: forward, spin', emoji: '\uD83D\uDD01' },
              { id: 'c', label: 'Spin forever', emoji: '\uD83C\uDF00' }]; correct = 'b';
    }
    ctx.speak(speakFrom(q, opts, prompt));
    var a = askOne(ctx, { prompt: prompt, opts: opts, correct: correct, get: function () { return S.a.k.k2; },
      set: function (t) { S.a.k.k2 = t; saveDraft(); }, onDone: function () { ctx.ready(true); } });
    if (a.done) ctx.ready(true);
    return { q: q, body: a.node };
  };

  KID.k3 = function (ctx) {
    var q = 'Robo is driving and sees a wall!';
    var optsA = [{ id: 'a', label: 'Stop or turn', emoji: '\uD83D\uDED1' }, { id: 'b', label: 'Speed up', emoji: '\uD83D\uDCA8' }];
    if (!ctx.junior) optsA.push({ id: 'c', label: 'Sing a song', emoji: '\uD83C\uDFA4' });
    var optsB = [{ id: 'a', label: 'Keep driving', emoji: '\uD83D\uDE97' }, { id: 'b', label: 'Stop and wait', emoji: '\u270B' }];
    if (!ctx.junior) optsB.push({ id: 'c', label: 'Turn around', emoji: '\u21A9\uFE0F' });
    var promptA = 'IF the wall is close, THEN Robo should...', promptB = 'What if there is NO wall? Then Robo should...';
    var wrap = el('div', { class: 'ka-stack' });
    var partB = null;
    function showB() {
      if (partB) return;
      var b = askOne(ctx, { prompt: promptB, opts: optsB, correct: 'a', get: function () { return S.a.k.k3[1]; },
        set: function (t) { S.a.k.k3[1] = t; saveDraft(); }, onDone: function () { ctx.ready(true); } });
      partB = b.node; wrap.appendChild(partB);
      ctx.speak(speakFrom(q, optsA, promptA) + ' ' + speakFrom('', optsB, promptB));
      if (b.done) ctx.ready(true);
    }
    ctx.speak(speakFrom(q, optsA, promptA));
    var a = askOne(ctx, { prompt: promptA, opts: optsA, correct: 'a', get: function () { return S.a.k.k3[0]; },
      set: function (t) { S.a.k.k3[0] = t; saveDraft(); }, onDone: showB });
    wrap.appendChild(a.node);
    if (a.done) showB();
    return { q: q, body: wrap };
  };

  KID.k4 = function (ctx) {
    var q = 'How could Robo know it is on a black line?';
    var opts = [{ id: 'a', label: 'A light sensor looks down', emoji: '\uD83D\uDD26' }, { id: 'b', label: 'Robo guesses', emoji: '\uD83C\uDFB2' }, { id: 'c', label: 'Robo listens', emoji: '\uD83D\uDC42' }];
    ctx.speak(speakFrom(q, opts, ''));
    var a = askOne(ctx, { opts: opts, correct: 'a', get: function () { return S.a.k.k4; }, set: function (t) { S.a.k.k4 = t; saveDraft(); }, onDone: function () { ctx.ready(true); } });
    if (a.done) ctx.ready(true);
    return { q: q, body: a.node };
  };

  KID.k5 = function (ctx) {
    var q = 'A computer wants to learn the difference between cats and dogs. What should we do?';
    var opts = [{ id: 'a', label: 'Show it lots of cat and dog pictures', emoji: '\uD83D\uDDBC\uFE0F' }, { id: 'b', label: 'Tell it once', emoji: '\u261D\uFE0F' }, { id: 'c', label: 'It already knows', emoji: '\uD83E\uDD37' }];
    ctx.speak(speakFrom(q, opts, ''));
    var a = askOne(ctx, { opts: opts, correct: 'a', get: function () { return S.a.k.k5; }, set: function (t) { S.a.k.k5 = t; saveDraft(); }, onDone: function () { ctx.ready(true); } });
    if (a.done) ctx.ready(true);
    return { q: q, body: a.node };
  };

  /* ---------- K7 what have you built, K8 favorite things, K9 how you like to work ---------- */
  KID.k7 = function (ctx) {
    var q = 'What have you built before?';
    var opts = [
      { id: 'legoi', label: 'LEGO from instructions', emoji: '\uD83E\uDDF1' }, { id: 'legoo', label: 'LEGO my own way', emoji: '\uD83C\uDFD7\uFE0F' },
      { id: 'marble', label: 'A marble run', emoji: '\uD83C\uDFA2' }, { id: 'robotkit', label: 'A robot kit', emoji: '\uD83E\uDD16' },
      { id: 'minecraft', label: 'A Minecraft or Roblox build', emoji: '\u26CF\uFE0F' }, { id: 'scratch', label: 'A Scratch or Code.org game', emoji: '\uD83D\uDCBB' },
      { id: 'none', label: "None yet. That's OK!", emoji: '\uD83C\uDF31', exclusive: true }];
    ctx.speak(q + ' Tap all that fit. ' + opts.map(function (o) { return o.label; }).join('. ') + '.');
    var g = choiceGroup({ kid: true, type: 'checkbox', q: q, help: 'Tap all that fit.', options: opts, cols: 'grid', exclusiveIds: ['none'],
      get: function () { return S.a.k.k7; }, set: function (v) { S.a.k.k7 = v; saveDraft(); },
      onChange: function () { ctx.ready(S.a.k.k7.length > 0); ctx.say(S.a.k.k7.length ? cheer() : ''); } });
    ctx.ready(S.a.k.k7.length > 0);
    return { ownHeading: true, body: g };
  };

  KID.k8 = function (ctx) {
    var q = 'Pick your 3 favorite things!';
    var opts = CONFIG.INTERESTS.filter(function (i) { return i.full; }).map(function (i) { return { id: i.id, label: i.label, emoji: i.emoji }; });
    ctx.speak(q + ' ' + opts.map(function (o) { return o.label; }).join('. ') + '.');
    var g = choiceGroup({ kid: true, type: 'checkbox', q: q, help: 'Tap exactly 3.', options: opts, cols: 'grid', max: 3,
      countText: function (n, m) { return n + ' of ' + m + ' picked'; },
      get: function () { return S.a.k.k8; }, set: function (v) { S.a.k.k8 = v; saveDraft(); },
      onChange: function () { ctx.ready(S.a.k.k8.length === 3); ctx.say(S.a.k.k8.length === 3 ? cheer() : ''); } });
    ctx.ready(S.a.k.k8.length === 3);
    return { ownHeading: true, body: g };
  };

  KID.k9 = function (ctx) {
    var q = 'How do you like to work?';
    var opts = [{ id: 'buddy', label: 'With a buddy', emoji: '\uD83E\uDDD1\u200D\uD83E\uDD1D\u200D\uD83E\uDDD1' }, { id: 'solo', label: 'On my own', emoji: '\uD83E\uDDCD' }, { id: 'either', label: 'Either one', emoji: '\uD83E\uDD1D' }];
    ctx.speak(q + ' ' + opts.map(function (o) { return o.label; }).join('. ') + '.');
    var g = choiceGroup({ kid: true, type: 'radio', q: q, help: 'You can skip this one.', options: opts, cols: 'grid', big: true,
      get: function () { return S.a.k.k9; }, set: function (v) { S.a.k.k9 = v; saveDraft(); }, onChange: function () { ctx.say(cheer()); } });
    ctx.ready(true);
    return { ownHeading: true, body: g };
  };

  /* ---------- K1 "Help Robo get to the star!" (tap-to-sequence mini-game) ---------- */
  // s = start [row, col], g = star, r = rocks. Row 0 is the top. Unlimited retries. 1 point per puzzle solved in 2 tries or fewer.
  var PUZZLES = {
    junior: { n: 3, list: [{ s: [2, 0], g: [2, 2], r: [] }, { s: [2, 0], g: [1, 2], r: [] }, { s: [2, 0], g: [0, 2], r: [[1, 1]] }] },
    std:    { n: 4, list: [{ s: [3, 0], g: [3, 3], r: [] }, { s: [3, 0], g: [1, 2], r: [] }, { s: [3, 0], g: [0, 3], r: [[2, 0], [1, 1]] }] }
  };
  var DIRS = { up: { d: [-1, 0], g: '\u2191', w: 'Up' }, down: { d: [1, 0], g: '\u2193', w: 'Down' }, left: { d: [0, -1], g: '\u2190', w: 'Left' }, right: { d: [0, 1], g: '\u2192', w: 'Right' } };
  var MAX_STEPS = 14;

  KID.k1 = function (ctx) {
    var set = ctx.junior ? PUZZLES.junior : PUZZLES.std, n = set.n;
    var u = S.ui.k1 || (S.ui.k1 = { i: 0, seq: [], tries: 0, solved: false, fin: [false, false, false] });
    var q = 'Help Robo get to the star!';
    ctx.speak(q + ' Tap the arrow buttons to build a path for Robo. Then press Go to watch Robo drive. Robo cannot drive through rocks.');
    if (S.ui.k1t) clearTimeout(S.ui.k1t);
    var running = false, bump = null;
    var wrap = el('div', { class: 'ka-k1' });
    var label = el('p', { class: 'ka-puzzle-label' });
    var gridEl = el('div', { class: 'ka-grid', role: 'img' });
    gridEl.style.setProperty('--n', String(n));
    var seqEl = el('ol', { class: 'ka-seq', 'aria-label': 'Robo\'s path so far' });
    var pad = el('div', { class: 'ka-pad', role: 'group', 'aria-label': 'Arrow buttons' });
    var arrows = {};
    ['up', 'left', 'right', 'down'].forEach(function (k) {
      var b = el('button', { type: 'button', class: 'ka-arrow ka-arrow--' + k, onclick: function () { add(k); } }, [
        el('span', { class: 'ka-arrow__g', 'aria-hidden': 'true', text: DIRS[k].g }), el('span', { text: DIRS[k].w })]);
      arrows[k] = b; pad.appendChild(b);
    });
    var undoB = el('button', { type: 'button', class: 'btn btn--secondary ka-small-btn', onclick: function () { if (running) return; u.seq.pop(); resetRobot(); } }, ['Undo']);
    var clearB = el('button', { type: 'button', class: 'btn btn--secondary ka-small-btn', onclick: function () { if (running) return; u.seq = []; resetRobot(); } }, ['Clear']);
    var goB = el('button', { type: 'button', class: 'btn btn--teal ka-go', onclick: run }, [el('span', { 'aria-hidden': 'true', text: '\u25B6' }), el('span', { text: 'Go! Watch Robo drive' })]);
    var nextB = el('button', { type: 'button', class: 'btn btn--teal ka-small-btn', onclick: nextPuzzle }, ['Next puzzle']);
    var skipB = el('button', { type: 'button', class: 'btn btn--secondary ka-small-btn', onclick: skip }, ['Try a different puzzle']);
    var againB = el('button', { type: 'button', class: 'btn btn--secondary ka-small-btn', onclick: playAgain }, ['Play again']);
    var controls = el('div', { class: 'ka-controls' }, [undoB, clearB]);
    var after = el('div', { class: 'ka-controls' }, [nextB, skipB, againB]);
    wrap.appendChild(label); wrap.appendChild(gridEl); wrap.appendChild(pad); wrap.appendChild(seqEl);
    wrap.appendChild(controls); wrap.appendChild(goB); wrap.appendChild(after);

    function puzzle() { return set.list[u.i]; }
    function isRock(p, r, c) { return p.r.some(function (x) { return x[0] === r && x[1] === c; }); }
    function done() { return u.fin.every(Boolean); }
    function say(m) { ctx.say(m); }
    function drawGrid(pos) {
      var p = puzzle(); gridEl.textContent = '';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
        var g = '', cls = 'ka-cell';
        if (isRock(p, r, c)) g = '\uD83E\uDEA8';
        if (p.g[0] === r && p.g[1] === c) g = '\u2B50';
        if (pos[0] === r && pos[1] === c) g = '\uD83E\uDD16';
        if (bump && bump[0] === r && bump[1] === c) cls += ' is-bump';
        gridEl.appendChild(el('div', { class: cls, 'aria-hidden': 'true', text: g }));
      }
      var desc = 'A ' + n + ' by ' + n + ' grid. Robo is in row ' + (pos[0] + 1) + ', column ' + (pos[1] + 1) + '. The star is in row ' + (p.g[0] + 1) + ', column ' + (p.g[1] + 1) + '.';
      if (p.r.length) desc += ' Rocks are in ' + p.r.map(function (x) { return 'row ' + (x[0] + 1) + ', column ' + (x[1] + 1); }).join(' and ') + '.';
      gridEl.setAttribute('aria-label', desc);
    }
    function drawSeq() {
      seqEl.textContent = '';
      if (!u.seq.length) seqEl.appendChild(el('li', { class: 'ka-seq__empty', text: "Tap the arrows to build Robo's path." }));
      u.seq.forEach(function (k, i) {
        seqEl.appendChild(el('li', { class: 'ka-seq__step' }, [el('span', { class: 'ka-seq__n', text: String(i + 1) }), el('span', { 'aria-hidden': 'true', text: DIRS[k].g }), el('span', { text: DIRS[k].w })]));
      });
    }
    function paint(at) {
      var fin = done();
      label.textContent = fin ? 'All three puzzles are done!' : 'Puzzle ' + (u.i + 1) + ' of 3';
      gridEl.hidden = pad.hidden = seqEl.hidden = controls.hidden = goB.hidden = fin;
      if (!fin) { drawGrid(at || puzzle().s.slice()); drawSeq(); }
      var lock = running || u.solved;
      Object.keys(arrows).forEach(function (k) { arrows[k].disabled = lock || u.seq.length >= MAX_STEPS; });
      undoB.disabled = clearB.disabled = lock || !u.seq.length;
      goB.disabled = lock || !u.seq.length;
      nextB.hidden = !(u.solved && !fin); skipB.hidden = fin || u.solved || u.tries < 2; againB.hidden = !fin;
      after.hidden = nextB.hidden && skipB.hidden && againB.hidden;
      ctx.ready(fin);
    }
    function resetRobot() { bump = null; paint(); }
    function add(k) { if (running || u.solved || u.seq.length >= MAX_STEPS) return; u.seq.push(k); bump = null; paint(); }
    function nextPuzzle() { u.i++; u.seq = []; u.tries = 0; u.solved = false; bump = null; say(''); paint(); var a = arrows.up; if (a) a.focus(); }
    function skip() { u.fin[u.i] = true; S.a.k.k1[u.i] = null; if (done()) { say('Nice playing!'); paint(); } else nextPuzzle(); }
    function playAgain() { S.ui.k1 = null; S.a.k.k1 = [null, null, null]; go('kid', S.step); }
    function run() {
      if (running || u.solved || !u.seq.length) return;
      var p = puzzle(), pos = p.s.slice(), idx = 0, delay = reduceMotion() ? 120 : 450;
      u.tries++; running = true; bump = null; paint(); drawGrid(pos); say('Robo is driving...');
      function finish(kind, at) {
        running = false;
        if (kind === 'win') {
          u.solved = true; u.fin[u.i] = true; S.a.k.k1[u.i] = u.tries; saveDraft();
          say('Robo got the star! ' + cheer());
          if (done()) { u.solved = false; }
        } else if (kind === 'bump') { bump = at; say('Oops, Robo bumped into something. Try a new path!'); }
        else say('Robo stopped before the star. Try adding more steps!');
        paint(kind === 'win' ? p.g.slice() : pos);
        if (kind === 'win' && !done()) nextB.focus();
      }
      function step() {
        if (idx >= u.seq.length) { finish('short'); return; }
        var d = DIRS[u.seq[idx++]].d, nr = pos[0] + d[0], nc = pos[1] + d[1];
        if (nr < 0 || nc < 0 || nr >= n || nc >= n || isRock(p, nr, nc)) { finish('bump', [pos[0], pos[1]]); return; }
        pos = [nr, nc]; drawGrid(pos);
        if (nr === p.g[0] && nc === p.g[1]) { finish('win'); return; }
        S.ui.k1t = setTimeout(step, delay);
      }
      S.ui.k1t = setTimeout(step, delay);
    }
    paint();
    return { q: q, body: wrap };
  };

  /* ---------- K6 "Read and do!" (multi-step instruction) ---------- */
  function shapeSvg(shape, color) {
    var inner = '';
    if (shape === 'gear') {
      for (var a = 0; a < 360; a += 45) inner += '<rect x="21" y="3" width="6" height="10" rx="1" transform="rotate(' + a + ' 24 24)"/>';
      inner = '<g fill="' + color + '">' + inner + '<circle cx="24" cy="24" r="13"/></g><circle cx="24" cy="24" r="5" fill="#fff"/>';
    } else if (shape === 'wheel') {
      inner = '<circle cx="24" cy="24" r="17" fill="none" stroke="' + color + '" stroke-width="6"/><circle cx="24" cy="24" r="4" fill="' + color + '"/><path d="M24 9v30M9 24h30" stroke="' + color + '" stroke-width="3"/>';
    } else {
      inner = '<polygon fill="' + color + '" points="24,4 29.9,17.6 44.7,19 33.5,28.8 36.9,43.2 24,35.6 11.1,43.2 14.5,28.8 3.3,19 18.1,17.6"/>';
    }
    return svgEl('<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true" focusable="false">' + inner + '</svg>');
  }
  var K6_TILES = [
    { id: 'redstar', shape: 'star', color: '#B42318', label: 'red star' }, { id: 'bluegear', shape: 'gear', color: '#1D5FD1', label: 'blue gear' },
    { id: 'greenstar', shape: 'star', color: '#15803D', label: 'green star' }, { id: 'redwheel', shape: 'wheel', color: '#B42318', label: 'red wheel' },
    { id: 'bluewheel', shape: 'wheel', color: '#1D5FD1', label: 'blue wheel' }, { id: 'redgear', shape: 'gear', color: '#B42318', label: 'red gear' }
  ];
  var K6_WANT = ['bluegear', 'redwheel', 'greenstar'];

  KID.k6 = function (ctx) {
    var q = 'Read and do!', text = 'Tap the blue gear, then the red wheel, then the green star.';
    ctx.speak(q + ' ' + text);
    ctx.onRead = function () { S.a.k.k6.readAloud = true; saveDraft(); };
    var k6 = S.a.k.k6, taps = [], finished = !!k6.done;
    var wrap = el('div', { class: 'ka-k6' });
    wrap.appendChild(el('p', { class: 'ka-prompt ka-instruction', text: text }));
    if (ctx.junior) {
      var hint = el('p', { class: 'ka-hintrow', 'aria-hidden': 'true' });
      K6_WANT.forEach(function (id, i) {
        var t = K6_TILES.filter(function (x) { return x.id === id; })[0];
        if (i) hint.appendChild(doc.createTextNode(' \u2192 '));
        hint.appendChild(shapeSvg(t.shape, t.color));
      });
      wrap.appendChild(hint);
    }
    var grid = el('div', { class: 'ka-tiles', role: 'group', 'aria-label': 'Shapes to tap' });
    var buttons = {};
    K6_TILES.forEach(function (t) {
      var badge = el('span', { class: 'ka-tile__n', 'aria-hidden': 'true' });
      var b = el('button', { type: 'button', class: 'ka-tile', 'aria-pressed': 'false' }, [shapeSvg(t.shape, t.color), el('span', { class: 'ka-tile__label', text: t.label }), badge]);
      b.addEventListener('click', function () { tap(t.id); });
      buttons[t.id] = { b: b, badge: badge }; grid.appendChild(b);
    });
    var startB = el('button', { type: 'button', class: 'btn btn--secondary ka-small-btn', onclick: function () { if (!finished) reset(); } }, ['Start over']);
    wrap.appendChild(grid); wrap.appendChild(el('div', { class: 'ka-controls' }, [startB]));
    function reset() {
      taps = [];
      Object.keys(buttons).forEach(function (id) { buttons[id].b.disabled = finished; buttons[id].b.setAttribute('aria-pressed', 'false'); buttons[id].badge.textContent = ''; });
      startB.disabled = finished;
    }
    function tap(id) {
      if (finished || taps.indexOf(id) > -1) return;
      taps.push(id); buttons[id].b.setAttribute('aria-pressed', 'true'); buttons[id].b.disabled = true; buttons[id].badge.textContent = String(taps.length);
      if (taps.length < 3) return;
      k6.tries = (k6.tries || 0) + 1;
      if (taps.join() === K6_WANT.join()) {
        finished = true; k6.done = true; saveDraft(); ctx.say('You did it! ' + cheer()); ctx.ready(true);
        Object.keys(buttons).forEach(function (x) { buttons[x].b.disabled = true; }); startB.disabled = true;
      } else {
        ctx.say("Good try! Let's tap them again."); reset();
      }
    }
    reset();
    if (finished) { ctx.ready(true); ctx.say('All done!'); }
    return { q: q, body: wrap };
  };

  /* ================= Parent questionnaire (spec 9.4): grouped on four screens, all optional ================= */
  function nm() { return S.a.name || 'your child'; }
  function textArea(id, label, help, value, max, onInput) {
    var ta = el('textarea', { id: id, name: id, maxlength: String(max), rows: '3', autocomplete: 'off', 'aria-describedby': id + '-help' });
    ta.value = value || '';
    var count = el('span', { class: 'ka-tcount', 'aria-hidden': 'true', text: (value || '').length + ' of ' + max });
    ta.addEventListener('input', function () { count.textContent = ta.value.length + ' of ' + max; onInput(ta.value); });
    return el('div', { class: 'field' }, [el('label', { class: 'field__label', for: id, text: label }), ta, el('p', { class: 'field__help', id: id + '-help' }, [help + ' ', count])]);
  }
  function p9Options() {
    var key = bandForAge(S.a.age || 10).pathway;
    var base = [{ id: 'suggest', label: 'Let Kinetic Edu suggest' }];
    if (key === 'pro') return base.concat([{ id: 'pt-1', label: 'Track phase 1', sub: 'micro:bit basics' }, { id: 'pt-2', label: 'Track phase 2', sub: 'inputs and outputs' }, { id: 'pt-3', label: 'Track phase 3', sub: 'motors and driving' }, { id: 'unsure', label: 'Not sure' }]);
    var o = base.concat([{ id: 'build', label: 'Build', sub: 'brand new to robots' }, { id: 'code', label: 'Code' }]);
    if (key === 'robot') o = o.concat([{ id: 'sense', label: 'Sense' }, { id: 'think', label: 'Think (AI)' }]);
    return o.concat([{ id: 'unsure', label: 'Not sure' }]);
  }
  var HOURS_OPTS = [{ id: '1', label: '1 hour', sub: 'Spark' }, { id: '2', label: '2 hours', sub: 'Superpower' }, { id: '3-4', label: '3 to 4 hours', sub: 'Builder Plus' }, { id: 'suggest', label: 'Not sure, suggest one' }];
  var PARENT_SCREENS = [
    { title: function () { return 'What would you love ' + nm() + ' to get out of Kinetic Edu?'; }, build: function (add) {
      add(choiceGroup({ type: 'checkbox', h: 'h3', noFocus: true, q: 'Pick up to 3 goals', max: 3, cols: 'one', countText: function (n, m) { return n + ' of ' + m + ' picked'; },
        options: Object.keys(CONFIG.GOALS).map(function (g) { return { id: g, label: CONFIG.GOALS[g].label }; }),
        get: function () { return S.a.p.p1; }, set: function (v) { S.a.p.p1 = v; saveDraft(); } }));
      add(choiceGroup({ type: 'radio', h: 'h3', noFocus: true, q: 'Learning setup', cols: 'one',
        options: [{ id: 'homeschool', label: 'Homeschool' }, { id: 'traditional', label: 'Traditional school (public, private or charter)' }, { id: 'other', label: 'Other or prefer not to say' }],
        get: function () { return S.a.p.p2; }, set: function (v) { S.a.p.p2 = v; saveDraft(); } }));
    } },
    { title: function () { return 'When and how much time?'; }, build: function (add) {
      add(choiceGroup({ type: 'checkbox', h: 'h3', noFocus: true, q: 'When could ' + nm() + ' usually come?', help: 'Pick all that work.', cols: 'one',
        options: [{ id: 'weekday-day', label: 'Weekday daytime' }, { id: 'weekday-after', label: 'Weekday after school (3 to 6 pm)' }, { id: 'sat-am', label: 'Saturday morning' }, { id: 'sat-pm', label: 'Saturday afternoon' }],
        get: function () { return S.a.p.p3; }, set: function (v) { S.a.p.p3 = v; saveDraft(); } }));
      add(choiceGroup({ type: 'radio', h: 'h3', noFocus: true, q: 'How many hours a week would you like to add?', cols: 'one', options: HOURS_OPTS,
        get: function () { return S.a.p.p4; }, set: function (v) { S.a.p.p4 = v; saveDraft(); } }));
      add(choiceGroup({ type: 'radio', h: 'h3', noFocus: true, q: 'How long does ' + nm() + ' usually stay focused on a hands-on activity they enjoy?', cols: 'one',
        options: [{ id: '15', label: 'About 15 minutes' }, { id: '30', label: 'About 30 minutes' }, { id: '45', label: '45 minutes or more' }],
        get: function () { return S.a.p.p5; }, set: function (v) { S.a.p.p5 = v; saveDraft(); } }));
    } },
    { title: function () { return 'What helps ' + nm() + ' have a great lab day?'; }, build: function (add) {
      add(el('p', { class: 'muted small', text: "There are no right answers. These help the lab lead support " + nm() + '.' }));
      add(choiceGroup({ type: 'radio', h: 'h3', noFocus: true, q: "When something doesn't work right away, " + nm() + ' usually...', cols: 'one',
        options: [{ id: 'help', label: "Wants a grown-up's help" }, { id: 'encourage', label: 'Tries again with a little encouragement' }, { id: 'tinker', label: 'Keeps tinkering until it works' }],
        get: function () { return S.a.p.p6; }, set: function (v) { S.a.p.p6 = v; saveDraft(); } }));
      add(choiceGroup({ type: 'radio', h: 'h3', noFocus: true, q: 'In groups, ' + nm() + ' usually...', cols: 'one',
        options: [{ id: 'crowd', label: 'Loves a crowd' }, { id: 'small', label: 'Prefers small groups or a buddy' }, { id: 'warm', label: 'Warms up after a bit' }],
        get: function () { return S.a.p.p7; }, set: function (v) { S.a.p.p7 = v; saveDraft(); } }));
    } },
    { title: function () { return 'Experience and where to start'; }, build: function (add) {
      add(choiceGroup({ type: 'checkbox', h: 'h3', noFocus: true, q: 'What has ' + nm() + ' tried before?', help: 'Pick all that fit.', cols: 'one', exclusiveIds: ['none'],
        options: [{ id: 'none', label: 'None yet', exclusive: true }, { id: 'scratch', label: 'Scratch, Code.org or Tynker' }, { id: 'lego', label: 'LEGO robotics (WeDo or SPIKE)' },
                  { id: 'microbit', label: 'micro:bit or Arduino' }, { id: 'python', label: 'Python or other text code' }, { id: 'competition', label: 'Competitions or a robotics team' }],
        get: function () { return S.a.p.p8; }, set: function (v) { S.a.p.p8 = v; saveDraft(); } }));
      add(choiceGroup({ type: 'radio', h: 'h3', noFocus: true, q: 'Where do you think ' + nm() + ' should start?', help: 'Your choice always wins. A lab lead confirms it together with you at the first session.', cols: 'one', options: p9Options(),
        get: function () { return S.a.p.p9; }, set: function (v) { S.a.p.p9 = v; saveDraft(); } }));
      add(textArea('ka-p10', 'Anything else that helps ' + nm() + ' have a great lab day? (optional)', "Please don't include medical details, last names or contact details.", S.a.p.p10, 300, function (v) { S.a.p.p10 = v; saveDraft(); }));
    } }
  ];

  SCREENS.parent = function () {
    var i = S.step, def = PARENT_SCREENS[i], last = i === PARENT_SCREENS.length - 1;
    var kids = [progress('Grown-up questions: ' + (i + 1) + ' of ' + PARENT_SCREENS.length, i + 1, PARENT_SCREENS.length, false),
                el('h2', { class: 'ka-q', 'data-focus': '1', text: def.title() })];
    if (S.resumed) kids.unshift(resumeNote());
    var add = function (n) { kids.push(n); };
    def.build(add);
    var nav = navRow({ nextLabel: last ? 'See the starting point' : 'Next',
      onBack: function () { if (i === 0) go('handback', 0); else go('parent', i - 1); },
      onNext: function () {
        if (last) {
          if (!S.code) S.code = (siteParams.rec && validCode(siteParams.rec)) ? siteParams.rec : makeCode(rand);
          track('parent_part_done'); go('result', 0);
        } else go('parent', i + 1);
      } });
    kids.push(nav.row);
    return el('div', { class: 'ka-screen' }, kids);
  };

  /* ================= Result page (spec 9.6) ================= */
  var STAGE_ICONS = {
    build: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    sense: '<circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>',
    think: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/>',
    create: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>'
  };
  function hexIcon(stageId, filled) {
    return svgEl('<svg class="stop-icon ka-hex' + (filled ? ' is-filled' : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<polygon class="ka-hex__bg" points="12,1.5 21.5,6.75 21.5,17.25 12,22.5 2.5,17.25 2.5,6.75"/>' +
      '<g class="ka-hex__ic" transform="translate(5.5 5.5) scale(0.55)" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + STAGE_ICONS[stageId] + '</g></svg>');
  }
  var DAY_LABELS = { 'weekday-day': 'weekday daytime', 'weekday-after': 'weekday after school', 'sat-am': 'Saturday morning', 'sat-pm': 'Saturday afternoon' };
  function card(kind, kids) { return el('section', { class: 'ka-card' + (kind ? ' ka-card--' + kind : '') }, kids); }
  function recLink(path) { return path.replace('{CODE}', encodeURIComponent(S.code)); }
  var URL_INTEREST = 'index.html?intent=interest&rec={CODE}#signup';
  var URL_RESERVE = 'index.html?intent=reserve&program=saturday&rec={CODE}#signup';

  function startCard(r, v, full) {
    var kids = [el('p', { class: 'eyebrow', text: 'Starting point' }),
      el('h3', { text: v.rung.label }),
      el('p', { class: 'ka-chiprow' }, [el('span', { class: 'chip chip--outline', text: v.pathwayName }), v.pathway === 'pro' ? el('span', { class: 'chip', text: 'Coming soon' }) : null]),
      el('p', { text: (full ? 'Based on the play activity and what you told us. ' : 'Based on the five taps you chose. ') + (v.rung.start || '') })];
    if (v.pathway === 'little') kids.push(el('p', { class: 'small muted', text: 'Little Builders use the ' + CONFIG.PATHWAYS.little.kit + '.' }));
    if (v.parentChose) kids.push(el('p', { class: 'callout callout--info', text: 'You chose to start at ' + v.rung.label + "; we'll confirm it together at the first session." }));
    else if (v.changedRung) kids.push(el('p', { class: 'callout callout--info', text: 'You changed the starting point to ' + v.rung.label + ". We'll confirm it together at the first session." }));
    else if (v.flags.indexOf('confirm_at_checkpoint') > -1) kids.push(el('p', { class: 'small muted', text: 'A lab lead will confirm this together with you at the first session.' }));
    if (v.pathway === 'pro') {
      kids.push(el('p', { class: 'small', text: 'The Cutebot Pro Track is coming soon. Saturday Labs are open now, and you can join the interest list to hear when the track opens.' }));
      if (r.altPathway) kids.push(el('p', { class: 'small', text: 'Robot Engineers projects are a fast start before the Pro Track.' }));
    }
    if (r.checkFit) kids.push(el('p', { class: 'small', text: "We'll check fit and reply." }));
    return card('start', kids);
  }

  function pathCard(v) {
    var order = CONFIG.STAGES, here = -1, i;
    for (i = 0; i < order.length; i++) if (order[i].id === v.stage.id) here = i;
    var track = el('div', { class: 'path-track', 'aria-hidden': 'true' }, [el('span', { class: 'dot' })]);
    var list = el('ol', { class: 'path ka-path', 'aria-label': 'Growth path: Build, Code, Sense, Think (AI), Create' });
    order.forEach(function (s, idx) {
      var status = idx === here ? 'You start here' : (idx < here ? 'Revisit any time' : 'Coming up');
      list.appendChild(el('li', { class: 'stage--' + s.id + (idx === here ? ' is-here' : '') }, [
        hexIcon(s.id, idx === here),
        el('span', { class: 'stage-name', text: s.name }),
        el('span', { class: 'stage-badge', text: s.badge + ' badge' }),
        el('span', { class: 'stage-out small', text: s.idea }),
        el('span', { class: 'ka-status' + (idx === here ? ' is-here' : ''), text: status })
      ]));
    });
    var next = el('ol', { class: 'ka-next', 'aria-label': 'Next steps on the path' });
    v.next.forEach(function (rg) {
      next.appendChild(el('li', null, [el('strong', { text: rg.label }), el('span', { text: ': ' + rg.can })]));
    });
    return card('', [el('p', { class: 'eyebrow', text: 'Growth path' }), el('h3', { text: 'Build, Code, Sense, Think (AI), Create' }), track, list,
      el('h4', { class: 'ka-sub', text: 'Next on the path' }), next]);
  }

  function projectCard(v) {
    var list = joinList(interestLabels(v.interests.slice(0, 3)));
    var built = 'Built around ' + (list || 'what your child loves') + (v.theme.goalPhrase ? ', ' + v.theme.goalPhrase : '') + '.';
    return card('project', [el('p', { class: 'eyebrow', text: (S.a.name ? S.a.name + "'s" : "Your child's") + ' own project idea' }),
      el('h3', { text: v.theme.title }),
      el('p', { text: v.theme.line + ' Your child builds it, codes it, and shows it at a checkpoint demo.' }),
      el('p', { class: 'small muted', text: built })]);
  }

  function formatCard(r, v) {
    var open = v.formatOpen, kids = [el('p', { class: 'eyebrow', text: 'Format and hours' })];
    kids.push(el('h3', { text: (S.adj.format ? 'Your choice: ' : 'Suggested: ') + v.formatName }));
    kids.push(el('p', { class: 'ka-chiprow' }, [el('span', { class: 'chip ' + (open ? 'chip--teal' : 'chip--outline'), text: open ? 'Open now' : 'Coming soon' })]));
    if (!open) kids.push(el('p', {}, ['Saturday Labs are open now, and ' + v.formatName + ' is coming soon. ', el('a', { href: recLink(URL_INTEREST), 'data-cta': 'assessment-interest-inline' }, ['Join the interest list']), '.']));
    if (v.alsoFits.length) kids.push(el('p', { class: 'small', text: 'Also fits: ' + v.alsoFits.map(function (f) { return CONFIG.FORMATS[f].name + (CONFIG.OPEN_FORMATS.indexOf(f) > -1 ? '' : ' (coming soon)'); }).join(', ') + '.' }));
    var hours = el('div', { class: 'hours ka-hours' });
    Object.keys(CONFIG.BLOCKS).forEach(function (id) {
      var b = CONFIG.BLOCKS[id], on = id === v.block;
      hours.appendChild(el('div', { class: 'card' + (on ? ' card--rec' : '') }, [
        on ? el('span', { class: 'chip chip--teal', text: S.adj.hours ? 'Your choice' : 'Suggested' }) : null,
        el('span', { class: 'hrs', text: b.hours }), el('span', { class: 'small', text: 'hours a week' }),
        el('strong', { text: b.name }), el('span', { class: 'small', text: b.shape })]));
    });
    kids.push(hours);
    var days = v.days || (r.assessmentType === 'full' ? S.a.p.p3 : null);
    if (days && days.length) kids.push(el('p', { class: 'small', text: 'Times that work: ' + days.map(function (d) { return DAY_LABELS[d] || d; }).join(', ') + '.' }));
    if (r.hours.capped && !S.adj.hours) kids.push(el('p', { class: 'small muted', text: 'Because ' + nm() + ' does best in shorter bursts, we kept the hours to ' + CONFIG.BLOCKS[v.block].name + '.' }));
    if (r.hours.parentStay) kids.push(el('p', { class: 'small muted', text: 'For ages 5 to 7, a grown-up staying nearby is a good fit.' }));
    kids.push(el('p', { class: 'small muted', text: "Right now, Saturday Labs are how kids start. We'll plan the rest of the hours with you." }));
    return card('', kids);
  }

  function selectField(id, label, options, value, onChange) {
    var s = el('select', { id: id, name: id });
    options.forEach(function (o) { s.appendChild(el('option', { value: o.id, text: o.label })); });
    s.value = value; s.addEventListener('change', function () { onChange(s.value); });
    return { wrap: el('div', { class: 'field' }, [el('label', { class: 'field__label', for: id, text: label }), s]), select: s };
  }

  function ptIso() {
    var d = new Date();
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'shortOffset' }).formatToParts(d), m = {};
      parts.forEach(function (p) { m[p.type] = p.value; });
      var off = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(m.timeZoneName || 'GMT-8');
      var hh = ('0' + (m.hour === '24' ? '00' : m.hour)).slice(-2);
      return m.year + '-' + m.month + '-' + m.day + 'T' + hh + ':' + m.minute + ':' + m.second + off[1] + ('0' + off[2]).slice(-2) + ':' + (off[3] || '00');
    } catch (e) { return d.toISOString(); }
  }

  SCREENS.result = function () {
    var full = S.a.mode === 'full', r = computeResult(S.a);
    if (!S.code) S.code = makeCode(rand);
    var name = S.a.name;
    var dyn = el('div', { class: 'ka-dyn' });
    var updated = el('p', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite' });
    var timer = null;
    function paint() {
      var v = view(r, S.adj);
      dyn.textContent = '';
      dyn.appendChild(startCard(r, v, full)); dyn.appendChild(pathCard(v)); dyn.appendChild(projectCard(v)); dyn.appendChild(formatCard(r, v));
      return v;
    }
    function changed() {
      saveDraft(); paint();
      clearTimeout(timer); timer = setTimeout(function () { updated.textContent = 'Plan updated.'; }, 250);
    }
    var v0 = paint();

    /* ----- live adjust panel ----- */
    var adjKids = [el('p', { class: 'small muted', text: 'Change anything. The plan above updates as you go.' })];
    var rungOpts = adjustableRungs(r.pathway, r.suggestedRung).map(function (g) { return { id: g.id, label: g.label }; });
    var rungSel = selectField('ka-adj-rung', 'Starting point', rungOpts, v0.rung.id, function (x) { S.adj.rung = x; changed(); });
    adjKids.push(rungSel.wrap);
    var fmtIds = ['saturday', 'afterschool', 'homeschool'].concat(r.pathway === 'pro' ? ['protrack'] : []);
    adjKids.push(selectField('ka-adj-format', 'Format', fmtIds.map(function (f) { return { id: f, label: CONFIG.FORMATS[f].name + (CONFIG.OPEN_FORMATS.indexOf(f) > -1 ? ' (open now)' : ' (coming soon)') }; }), v0.format, function (x) { S.adj.format = x; changed(); }).wrap);
    adjKids.push(selectField('ka-adj-hours', 'Hours a week', Object.keys(CONFIG.BLOCKS).map(function (b) { return { id: b, label: CONFIG.BLOCKS[b].hours + ' hours: ' + CONFIG.BLOCKS[b].name }; }), v0.block, function (x) { S.adj.hours = x; changed(); }).wrap);
    if (full) {
      adjKids.push(choiceGroup({ type: 'checkbox', h: 'h4', noFocus: true, q: 'Days and times that work', cols: 'one',
        options: [{ id: 'weekday-day', label: 'Weekday daytime' }, { id: 'weekday-after', label: 'Weekday after school' }, { id: 'sat-am', label: 'Saturday morning' }, { id: 'sat-pm', label: 'Saturday afternoon' }],
        get: function () { return S.adj.days || S.a.p.p3; }, set: function (x) { S.adj.days = x; }, onChange: changed }));
      adjKids.push(choiceGroup({ type: 'checkbox', h: 'h4', noFocus: true, q: 'Goals (up to 3)', max: 3, cols: 'one', countText: function (n, m) { return n + ' of ' + m + ' picked'; },
        options: Object.keys(CONFIG.GOALS).map(function (g) { return { id: g, label: CONFIG.GOALS[g].label }; }),
        get: function () { return S.adj.goals || S.a.p.p1; }, set: function (x) { S.adj.goals = x; }, onChange: changed }));
    }
    var mainWrap = el('div');
    function drawMain() {
      mainWrap.textContent = '';
      var cur = view(r, S.adj).interests;
      var ms = selectField('ka-adj-main', 'Build the project around', cur.map(function (i) { return { id: i, label: (interestById(i) || { label: i }).label }; }), cur[0], function (x) { S.adj.main = x; changed(); });
      mainWrap.appendChild(ms.wrap);
    }
    adjKids.push(choiceGroup({ type: 'checkbox', h: 'h4', noFocus: true, q: 'Add an interest (up to 5)', max: 5, cols: 'grid', countText: function (n, m) { return n + ' of ' + m + ' picked'; },
      options: CONFIG.INTERESTS.map(function (i) { return { id: i.id, label: i.label, emoji: i.emoji }; }),
      get: function () { return S.adj.interests || r.interests; }, set: function (x) { S.adj.interests = x; if (S.adj.main && x.indexOf(S.adj.main) < 0) S.adj.main = null; },
      onChange: function () { drawMain(); changed(); } }));
    drawMain(); adjKids.push(mainWrap);
    adjKids.push(textArea('ka-adj-wishes', 'What would you like this growth path to include? (optional)', "Please don't include medical details, last names or contact details.", S.adj.wishes || '', 300, function (x) { S.adj.wishes = x; saveDraft(); }));
    var adjust = el('details', { class: 'ka-adjust', open: true }, [el('summary', null, [el('h3', { text: 'Adjust this plan' })]), el('div', { class: 'ka-adjust__body stack' }, adjKids)]);

    /* ----- save (optional) and next steps ----- */
    var emailIn = el('input', { type: 'email', id: 'ka-email', name: 'email', autocomplete: 'email', 'aria-describedby': 'ka-email-help' });
    var c1 = el('input', { type: 'checkbox', id: 'ka-c1' }), c2 = el('input', { type: 'checkbox', id: 'ka-c2' });
    var err = el('p', { class: 'field__error ka-error', role: 'alert' });
    var status = el('p', { class: 'form-status ka-status-msg', role: 'status', 'aria-live': 'polite' });
    var saveB = el('button', { type: 'button', class: 'btn btn--teal', onclick: save }, [el('span', { text: 'Save this plan' })]);
    function setErr(m) { err.textContent = m; err.classList.toggle('is-on', !!m); }
    function save() {
      setErr('');
      if (!c1.checked || !c2.checked) { setErr('Please tick both boxes so we can save this plan.'); (c1.checked ? c2 : c1).focus(); return; }
      var email = emailIn.value.trim();
      if (email && !emailIn.checkValidity()) { setErr('That email does not look right. Fix it, or leave it empty.'); emailIn.focus(); return; }
      var v = view(r, S.adj);
      var notes = [S.a.p.p10, S.adj.wishes].filter(Boolean).join(' | ');
      var payload = buildPayload(r, v, S.a, { email: email, notes: notes, childName: S.a.name, consentParent: c1.checked, consentPrivacy: c2.checked }, S.code, ptIso());
      var ep = endpoint();
      if (!ep) {
        status.className = 'form-status ka-status-msg is-ok';
        status.textContent = 'Your code is ' + S.code + '. Results are not stored online yet, so nothing was sent. The code is already added to the buttons below.';
        return;
      }
      saveB.disabled = true; status.className = 'form-status ka-status-msg'; status.textContent = 'Saving...';
      var sent = root.fetch(ep, { method: 'POST', headers: { 'Content-Type': CONFIG.CONTENT_TYPE }, body: JSON.stringify(payload) });
      sent.then(function (res) {
        if (!res || (res.type !== 'opaque' && !res.ok)) throw new Error('bad status');
        S.saved = true; track('assessment_saved'); clearDraft();
        status.className = 'form-status ka-status-msg is-ok'; status.textContent = BUILD_DAY ? 'Saved! Komlan has the result. Your code is ' + S.code + '. You are all set for January 16.' : 'Saved! Your code is ' + S.code + '. Next: reserve a spot below.';
      }).catch(function () {
        saveB.disabled = false; status.className = 'form-status ka-status-msg is-error';
        status.textContent = 'We could not save this just now. Your code is still ' + S.code + ', and you can reserve a spot without saving.';
      });
    }
    var savePanel = card('save', [el('h3', { text: 'Save this plan (optional)' }),
      el('p', { class: 'small', text: 'Saving stores these answers and this plan so a lab lead can see them. Nothing is sent unless you press Save. You can reserve a spot without saving.' }),
      field('Your email (optional)', 'Just so we can match this plan to your sign-up.', emailIn, 'ka-email'),
      el('label', { class: 'check', for: 'ka-c1' }, [c1, el('span', { text: "I'm the parent or guardian, and I'm OK with Kinetic Edu saving these answers to suggest a growth path." })]),
      el('label', { class: 'check', for: 'ka-c2' }, [c2, el('span', {}, ['I have read the ', el('a', { href: 'privacy.html' }, ['Privacy & Photo Policy']), '.'])]),
      err, saveB, status]);

    var ctas = [el('h3', { text: 'Next steps' }),
      el('p', { class: 'small', text: 'Your starting-point code is ' + S.code + '. It is already added to the buttons below.' }),
      el('div', { class: 'ka-ctas' }, [
        el('a', { class: 'btn btn--primary', href: recLink(URL_RESERVE), 'data-cta': 'assessment-reserve' }, [el('span', { text: 'Reserve a spot' }), el('span', { class: 'arrow', 'aria-hidden': 'true', text: '\u2192' })]),
        el('a', { class: 'btn btn--secondary', href: recLink(URL_INTEREST), 'data-cta': 'assessment-interest' }, ['Join the interest list'])])];
    if (!full) ctas.push(el('div', { class: 'ka-fullcta' }, [
      el('a', { class: 'btn btn--teal', href: 'start.html?mode=full&rec=' + encodeURIComponent(S.code), 'data-cta': 'assessment-full' }, ['Do the full starting point now']),
      el('p', { class: 'small muted', text: 'About 12 minutes, with your child. It sets the growth path you will review before choosing a module.' })]));
    else ctas.push(el('p', { class: 'small' }, [el('button', { type: 'button', class: 'ka-linkbtn', onclick: startOver }, ['Assess another child'])]));
    if (BUILD_DAY) ctas = [el('h3', { text: 'Next steps' }),
      el('p', { class: 'small', text: 'Press Save above so Komlan gets the result. Komlan will text you the project choices.' }),
      el('div', { class: 'ka-ctas' }, [el('a', { class: 'btn btn--secondary', href: '/build-day' }, ['Back to the build day page'])])];
    var next = card('next', ctas);

    var foot = el('p', { class: 'small muted ka-foot', text: full
      ? "A lab lead confirms the starting point at the first session with a short, fun checkpoint. This is enrichment that sits alongside your child's regular learning."
      : "This is a provisional starting point. The full version (your child's play activity plus your input) sets the growth path you'll review before choosing a module. A lab lead confirms it at the first session." });
    var kids = [];
    if (S.resumed) kids.push(resumeNote());
    kids.push(el('h2', { class: 'ka-q', 'data-focus': '1', text: name ? name + "'s starting point and growth path" : "Your child's starting point and growth path" }));
    kids.push(el('p', { class: 'lede', text: 'This is a starting point and a suggested growth path that you can review and adjust, and that a lab lead confirms at the first session.' }));
    kids.push(updated, dyn, adjust, savePanel, next, foot);
    return el('div', { class: 'ka-screen ka-result' }, kids);
  };

  /* ================= start ================= */
  loadDraft();
  render(false);
  if (MODE === 'full') {
    var lede = doc.querySelector('[data-ka-lede]'), tm = doc.querySelector('[data-ka-time]');
    if (lede) lede.textContent = 'A play activity for your child, plus a few questions for you. You get a starting point, a suggested growth path, and a project idea built around what your child loves. You can change anything.';
    if (tm) tm.textContent = 'Takes about 12 minutes';
  }
  var loading = doc.querySelector('.ka-loading'); if (loading) loading.hidden = true;
})(typeof window !== 'undefined' ? window : this);
