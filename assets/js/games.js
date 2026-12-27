import {
  initKineticFirebase,
  signInWithGoogle,
  signInWithEmail,
  logOut,
  friendlyAuthError,
  waitForAuth,
  doc,
  getDoc,
} from './kinetic-firebase.js';

const $ = (id) => document.getElementById(id);

const elLoading = $('games-loading');
const elLocked = $('games-locked');
const elUnlocked = $('games-unlocked');
const elLockMsg = $('games-lock-msg');
const elSignoutBtn = $('games-signout-btn');

$('games-signin-btn')?.addEventListener('click', async () => {
  try {
    await signInWithGoogle();
  } catch (err) {
    elLockMsg.className = 'status-err';
    elLockMsg.textContent = friendlyAuthError(err);
  }
});

$('games-email-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('games-email')?.value?.trim() || '';
  const password = $('games-password')?.value || '';
  const btn = $('games-email-submit');
  if (!email || !password) {
    elLockMsg.className = 'status-err';
    elLockMsg.textContent = 'Enter your email and password, or create a free account in the Member Portal.';
    return;
  }
  if (btn) btn.disabled = true;
  elLockMsg.className = 'status-muted';
  elLockMsg.textContent = 'Signing in…';
  try {
    await signInWithEmail(email, password);
  } catch (err) {
    elLockMsg.className = 'status-err';
    elLockMsg.textContent = friendlyAuthError(err);
  } finally {
    if (btn) btn.disabled = false;
  }
});

elSignoutBtn?.addEventListener('click', async () => {
  await logOut();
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

// Gate games behind Firebase Auth + verified email + active member status (fail-closed)
initKineticFirebase().then((fb) => {
  waitForAuth(async (user) => {
    elLoading.hidden = true;
    if (elSignoutBtn) elSignoutBtn.hidden = !user;
    if (!user || !user.emailVerified) {
      elLocked.hidden = false;
      elUnlocked.hidden = true;
      if (user && !user.emailVerified) {
        elLockMsg.className = 'status-err';
        elLockMsg.textContent = 'Please verify your email address in the Member Portal before accessing member games.';
      } else {
        elLockMsg.className = 'small muted';
        elLockMsg.textContent = 'Sign in with Google or any verified family email account.';
      }
      return;
    }
    try {
      const snap = await getDoc(doc(fb.db, 'families', user.uid));
      const data = snap.exists() ? snap.data() : null;
      if (!data || typeof data.consentVersion !== 'string') {
        elLocked.hidden = false;
        elUnlocked.hidden = true;
        elLockMsg.className = 'status-err';
        elLockMsg.innerHTML = 'A parent or guardian needs to finish the family profile in the <a href="portal.html" style="color:#8CF0E3">Member Portal</a> before games unlock.';
        return;
      }
      if (data.memberStatus === 'paused') {
        elLocked.hidden = false;
        elUnlocked.hidden = true;
        elLockMsg.className = 'status-err';
        elLockMsg.textContent = 'Your member access is currently paused. Email dhosco+kineticedu@mail.grokbot.com to reactivate.';
        return;
      }
      elLocked.hidden = true;
      elUnlocked.hidden = false;
      $('games-welcome').textContent = `Welcome, ${data?.childNickname || user.displayName || 'Maker'}!`;
      loadLevel(0);
    } catch {
      elLocked.hidden = false;
      elUnlocked.hidden = true;
      elLockMsg.className = 'status-err';
      elLockMsg.textContent = 'Could not verify your member access right now. Check your connection and reload to try again.';
    }
  });
}).catch(() => {
  elLoading.hidden = true;
  elLocked.hidden = false;
  elUnlocked.hidden = true;
  elLockMsg.className = 'status-err';
  elLockMsg.textContent = 'Unable to connect to member services right now. Please reload and try again.';
});
