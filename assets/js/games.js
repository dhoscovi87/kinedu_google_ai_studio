import {
  initKineticFirebase,
  signInWithGoogle,
  waitForAuth,
  doc,
  getDoc,
} from './kinetic-firebase.js';

const $ = (id) => document.getElementById(id);

const elLoading = $('games-loading');
const elLocked = $('games-locked');
const elUnlocked = $('games-unlocked');
const elLockMsg = $('games-lock-msg');

$('games-signin-btn')?.addEventListener('click', async () => {
  try {
    await signInWithGoogle();
  } catch (err) {
    elLockMsg.textContent = err?.message || 'Sign-in cancelled. Try again anytime.';
  }
});

// ===== Playable Game 1: Robo-Maze Path Builder =====
const LEVELS = [
  { start: [0, 0], goal: [4, 4], walls: ['1,0', '1,1', '3,2', '3,3', '1,3'] },
  { start: [0, 4], goal: [4, 0], walls: ['1,4', '1,3', '1,2', '3,0', '3,1', '3,2'] },
  { start: [0, 2], goal: [4, 2], walls: ['2,0', '2,1', '2,2', '1,3', '3,3'] },
];
const ARROWS = { U: '↑', D: '↓', L: '←', R: '→' };

let lvlIdx = 0;
let queue = [];
let bot = { x: 0, y: 0 };
let running = false;

const gridEl = $('maze-grid');
const queueEl = $('cmd-queue');
const statusEl = $('maze-status');

function renderMaze() {
  if (!gridEl) return;
  const lvl = LEVELS[lvlIdx];
  const wallSet = new Set(lvl.walls);
  let html = '';
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      const key = `${x},${y}`;
      const isBot = bot.x === x && bot.y === y;
      const isGoal = lvl.goal[0] === x && lvl.goal[1] === y;
      const isWall = wallSet.has(key);
      const cls = isBot ? 'is-bot' : isGoal ? 'is-goal' : isWall ? 'is-wall' : '';
      const sym = isBot ? '🤖' : isGoal ? '★' : isWall ? '■' : '';
      html += `<div class="maze-cell ${cls}">${sym}</div>`;
    }
  }
  gridEl.innerHTML = html;
}

function renderQueue() {
  if (!queueEl) return;
  queueEl.textContent = queue.length ? queue.map((c) => ARROWS[c]).join('  ') : 'Empty — add arrows';
}

function loadLevel(idx) {
  lvlIdx = idx;
  queue = [];
  bot = { x: LEVELS[lvlIdx].start[0], y: LEVELS[lvlIdx].start[1] };
  running = false;
  document.querySelectorAll('[data-maze-lvl]').forEach((b) => {
    b.setAttribute('aria-pressed', Number(b.dataset.mazeLvl) === idx ? 'true' : 'false');
  });
  statusEl.textContent = `Level ${idx + 1}: plan a path from the robot to the golden star.`;
  renderMaze();
  renderQueue();
}

document.querySelectorAll('[data-maze-lvl]').forEach((b) => {
  b.addEventListener('click', () => {
    if (!running) loadLevel(Number(b.dataset.mazeLvl));
  });
});

document.querySelectorAll('[data-cmd]').forEach((b) => {
  b.addEventListener('click', () => {
    if (running || queue.length >= 16) return;
    queue.push(b.dataset.cmd);
    renderQueue();
  });
});

$('btn-maze-clear')?.addEventListener('click', () => {
  if (running) return;
  queue = [];
  bot = { x: LEVELS[lvlIdx].start[0], y: LEVELS[lvlIdx].start[1] };
  statusEl.textContent = 'Queue cleared. Try a new sequence!';
  renderMaze();
  renderQueue();
});

$('btn-maze-run')?.addEventListener('click', () => {
  if (running || !queue.length) {
    if (!queue.length) statusEl.textContent = 'Add at least one arrow command first!';
    return;
  }
  running = true;
  const lvl = LEVELS[lvlIdx];
  const wallSet = new Set(lvl.walls);
  bot = { x: lvl.start[0], y: lvl.start[1] };
  renderMaze();

  let step = 0;
  function tick() {
    if (step >= queue.length) {
      running = false;
      const won = bot.x === lvl.goal[0] && bot.y === lvl.goal[1];
      statusEl.textContent = won
        ? `Mission complete in ${queue.length} steps! Try the next level.`
        : 'So close! Debug your path and press Run again.';
      return;
    }
    const c = queue[step++];
    let nx = bot.x + (c === 'R' ? 1 : c === 'L' ? -1 : 0);
    let ny = bot.y + (c === 'D' ? 1 : c === 'U' ? -1 : 0);
    if (nx < 0 || nx > 4 || ny < 0 || ny > 4 || wallSet.has(`${nx},${ny}`)) {
      running = false;
      statusEl.textContent = `Bump on step ${step}! Clear the wall and try again.`;
      return;
    }
    bot = { x: nx, y: ny };
    renderMaze();
    if (bot.x === lvl.goal[0] && bot.y === lvl.goal[1]) {
      running = false;
      statusEl.textContent = `Mission complete in ${step} steps! Nice debugging.`;
      return;
    }
    setTimeout(tick, 280);
  }
  setTimeout(tick, 180);
});

// Gate games behind Firebase Auth + active member status
initKineticFirebase().then((fb) => {
  waitForAuth(async (user) => {
    elLoading.hidden = true;
    if (!user) {
      elLocked.hidden = false;
      elUnlocked.hidden = true;
      return;
    }
    try {
      const snap = await getDoc(doc(fb.db, 'families', user.uid));
      const data = snap.exists() ? snap.data() : null;
      if (data && data.memberStatus === 'paused') {
        elLocked.hidden = false;
        elUnlocked.hidden = true;
        elLockMsg.textContent = 'Your member access is currently paused. Email dhosco+kineticedu@mail.grokbot.com to reactivate.';
        return;
      }
      elLocked.hidden = true;
      elUnlocked.hidden = false;
      $('games-welcome').textContent = `Welcome, ${data?.childNickname || user.displayName || 'Maker'}!`;
      loadLevel(0);
    } catch {
      elLocked.hidden = true;
      elUnlocked.hidden = false;
      loadLevel(0);
    }
  });
});
