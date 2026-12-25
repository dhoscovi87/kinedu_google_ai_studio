import {
  initKineticFirebase,
  handleFirestoreError,
  OperationType,
  waitForAuth,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from './kinetic-firebase.js';

const $ = (id) => document.getElementById(id);

const LESSONS = {
  'obstacle-bot': {
    id: 'obstacle-bot',
    title: 'Obstacle-Stop Bot Components',
    components: [
      {
        id: 'ultrasonic',
        name: 'Ultrasonic Sensor',
        role: 'Eyes (Distance)',
        icon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#3EE0CC" stroke-width="2"><circle cx="8" cy="12" r="4"/><circle cx="16" cy="12" r="4"/></svg>',
        what: 'Sends out tiny sound waves you cannot hear and times how fast they bounce back from a wall or hand. That timing tells your robot exactly how many centimeters away an obstacle is.',
        project: 'Mounted on the front bumper of Obstacle-Stop Bot so it brakes cleanly before tapping a block.',
        safety: 'Keep fingers away from spinning wheels while testing close-range stops.'
      },
      {
        id: 'microbit',
        name: 'micro:bit Brain',
        role: 'Controller',
        icon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#7DA8FF" stroke-width="2"><rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="8" cy="12" r="1.5"/><circle cx="16" cy="12" r="1.5"/><path d="M11 10h2M11 14h2"/></svg>',
        what: 'The tiny pocket computer that runs your block or Python code. It reads signals from sensors, makes if/then decisions, and sends commands to motors and LEDs.',
        project: 'Slotted into the expansion board on every Robot Engineers car and wrist tilt controller.',
        safety: 'Hold boards by the plastic edges and never touch pins when plugged into power.'
      },
      {
        id: 'motors',
        name: 'DC Motors & Wheels',
        role: 'Muscles (Motion)',
        icon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FF8A52" stroke-width="2"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 5v2M12 17v2M5 12h2M17 12h2"/></svg>',
        what: 'Convert electrical power into spinning motion. By spinning the left and right wheels at different speeds, your robot can drive straight, curve, or spin in place.',
        project: 'Drives the chassis across taped floor tracks and slalom cones.',
        safety: 'Tie back loose hair or lanyards near fast-spinning axles.'
      },
      {
        id: 'battery',
        name: 'Battery Pack',
        role: 'Energy Supply',
        icon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFC23D" stroke-width="2"><rect x="3" y="7" width="16" height="10" rx="2"/><path d="M19 10h2v4h-2"/><path d="M10 9l-2 3h4l-2 3"/></svg>',
        what: 'Supplies steady voltage so the brain, sensors, and motors can all work together without being tethered to a laptop cable.',
        project: 'Mounted low on the chassis to keep the robot balanced around sharp turns.',
        safety: 'Lab leads handle all lithium battery charging. Always switch OFF before unplugging wires.'
      }
    ],
    questions: [
      {
        q: 'Which component measures how far away a wall is using sound echoes?',
        opts: ['Ultrasonic Sensor', 'Battery Pack', 'Wheels'],
        ans: 0
      },
      {
        q: 'What does the micro:bit board do inside your robot car?',
        opts: ['Holds snacks', 'Runs your code & makes decisions', 'Charges batteries automatically'],
        ans: 1
      },
      {
        q: 'Who handles charging lithium battery packs in Kinetic Edu labs?',
        opts: ['Whoever finishes first', 'The lab leads only', 'Nobody — leave them on all night'],
        ans: 1
      },
      {
        q: 'How does a 2-wheel robot car turn right?',
        opts: ['Left wheel turns faster than right wheel', 'Turn off the ultrasonic sensor', 'Add heavier stickers'],
        ans: 0
      }
    ]
  },
  'line-car': {
    id: 'line-car',
    title: 'Line-Follower Car Components',
    components: [
      {
        id: 'ir-sensor',
        name: 'IR Line Sensor',
        role: 'Surface Reader',
        icon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#4ADE9E" stroke-width="2"><path d="M4 18h16"/><path d="M8 6l4 8 4-8"/><circle cx="12" cy="14" r="1.5"/></svg>',
        what: 'Shines invisible infrared light at the floor. White poster board bounces lots of light back, while black electrical tape absorbs it — telling the robot when it is on the line.',
        project: 'Pointed downward under the front nose of Line-Follower Car.',
        safety: 'Bright sunlight can confuse IR light — test tracks indoors first.'
      },
      {
        id: 'servo',
        name: 'Micro Servo Motor',
        role: 'Precision Angle Arm',
        icon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#B79CFF" stroke-width="2"><rect x="4" y="10" width="12" height="8" rx="2"/><circle cx="14" cy="14" r="2"/><path d="M14 12L19 6"/></svg>',
        what: 'Unlike normal wheels that spin forever, a servo moves to an exact angle between 0° and 180° — perfect for grippers, steering flags, and sorting arms.',
        project: 'Used on the Create-stage Robot Sorting Arm and Drawing Bot.',
        safety: 'Do not force the plastic horn by hand while the servo is powered.'
      },
      {
        id: 'jumper',
        name: 'Color-Coded Jumper Wires',
        role: 'Signal & Power Paths',
        icon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#F58AC0" stroke-width="2"><path d="M4 16c4-8 12-8 16 0"/><circle cx="4" cy="16" r="2"/><circle cx="20" cy="16" r="2"/></svg>',
        what: 'Carry electricity and sensor messages between parts. Red usually marks power, black/brown marks ground, and yellow/blue carry data signals.',
        project: 'Connects sensors cleanly to numbered pins on the expansion board.',
        safety: 'Unplug by holding the plastic connector, never by yanking the thin wire.'
      },
      {
        id: 'chassis',
        name: 'Chassis & Standoffs',
        role: 'Skeleton (Structure)',
        icon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#3EE0CC" stroke-width="2"><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 8v8M17 8v8"/></svg>',
        what: 'The frame that keeps sensors pointed straight and wheels lined up evenly so your code behaves predictably.',
        project: 'Foundation of every mobile robot build.',
        safety: 'Snug screws gently — overtightening can crack acrylic plates.'
      }
    ],
    questions: [
      {
        q: 'Why does an IR Line Sensor detect black tape on a white floor?',
        opts: ['Black tape absorbs light while white reflects it', 'Black tape plays music', 'White floor is magnetic'],
        ans: 0
      },
      {
        q: 'What makes a Servo Motor different from a regular wheel motor?',
        opts: ['It moves to an exact angle (0° to 180°)', 'It only works underwater', 'It never needs electricity'],
        ans: 0
      },
      {
        q: 'How should you unplug a jumper wire safely?',
        opts: ['Pull hard from the middle of the wire', 'Hold the plastic connector end gently', 'Use scissors'],
        ans: 1
      },
      {
        q: 'What usually represents the ground wire in color-coded circuits?',
        opts: ['Black or brown', 'Sparkly gold', 'Clear tape'],
        ans: 0
      }
    ]
  }
};

const LESSON_PARAM_MAP = {
  'build-parts': 'obstacle-bot',
  'obstacle-bot': 'obstacle-bot',
  'sense-parts': 'line-car',
  'line-car': 'line-car',
};
const initialLessonParam = new URLSearchParams(window.location.search).get('lesson') || '';
let activeLessonKey = LESSON_PARAM_MAP[initialLessonParam] || 'obstacle-bot';
let selectedCompIdx = 0;
let answers = {};
let fb = null;
let currentUser = null;

function renderLesson() {
  const lesson = LESSONS[activeLessonKey];
  document.querySelectorAll('[data-lesson-btn]').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.lessonBtn === activeLessonKey ? 'true' : 'false');
  });
  selectedCompIdx = 0;
  answers = {};

  const grid = $('comp-grid');
  grid.innerHTML = lesson.components.map((c, i) => `
    <button type="button" class="comp-card" data-comp-idx="${i}" aria-pressed="${i === 0 ? 'true' : 'false'}">
      <span class="comp-card__icon">${c.icon}</span>
      <span class="small muted">${c.role}</span>
      <strong style="font-size:18px;color:#fff">${c.name}</strong>
    </button>
  `).join('');

  grid.querySelectorAll('[data-comp-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedCompIdx = Number(btn.dataset.compIdx);
      grid.querySelectorAll('[data-comp-idx]').forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      renderCompDetail();
    });
  });

  renderCompDetail();
  renderQuiz();
  $('quiz-result').textContent = '';
  $('quiz-result').className = 'status-muted';
}

function renderCompDetail() {
  const c = LESSONS[activeLessonKey].components[selectedCompIdx];
  $('cd-meta').textContent = `${c.role} · Component ${selectedCompIdx + 1} of ${LESSONS[activeLessonKey].components.length}`;
  $('cd-title').textContent = c.name;
  $('cd-what').textContent = c.what;
  $('cd-project').textContent = c.project;
  $('cd-safety').textContent = c.safety;
}

function renderQuiz() {
  const lesson = LESSONS[activeLessonKey];
  const wrap = $('quiz-questions');
  wrap.innerHTML = lesson.questions.map((item, qi) => `
    <div class="quiz-q" data-qi="${qi}">
      <p style="font-weight:600;color:#fff">${qi + 1}. ${item.q}</p>
      <div class="quiz-opts">
        ${item.opts.map((opt, oi) => `<button type="button" class="quiz-opt" data-qi="${qi}" data-oi="${oi}">${opt}</button>`).join('')}
      </div>
    </div>
  `).join('');

  wrap.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qi = Number(btn.dataset.qi);
      const oi = Number(btn.dataset.oi);
      answers[qi] = oi;
      wrap.querySelectorAll(`.quiz-opt[data-qi="${qi}"]`).forEach((b) => {
        b.classList.remove('is-selected', 'is-correct', 'is-wrong');
      });
      btn.classList.add('is-selected');
    });
  });
}

document.querySelectorAll('[data-lesson-btn]').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeLessonKey = btn.dataset.lessonBtn;
    renderLesson();
  });
});

$('btn-quiz-reset')?.addEventListener('click', () => {
  answers = {};
  renderQuiz();
  $('quiz-result').textContent = '';
});

$('quiz-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const lesson = LESSONS[activeLessonKey];
  const resEl = $('quiz-result');
  let score = 0;
  lesson.questions.forEach((item, qi) => {
    const picked = answers[qi];
    document.querySelectorAll(`.quiz-opt[data-qi="${qi}"]`).forEach((b) => {
      const oi = Number(b.dataset.oi);
      b.classList.remove('is-correct', 'is-wrong', 'is-selected');
      if (oi === item.ans) b.classList.add('is-correct');
      else if (oi === picked) b.classList.add('is-wrong');
    });
    if (picked === item.ans) score++;
  });

  const total = lesson.questions.length;
  const passed = score >= Math.ceil(total * 0.75);
  resEl.className = passed ? 'status-ok' : 'status-muted';
  resEl.textContent = `You scored ${score}/${total}! ${passed ? 'Awesome work — component check complete!' : 'Review the highlighted parts and try again.'}`;

  if (fb && currentUser && currentUser.emailVerified) {
    const progressId = `${currentUser.uid}_${lesson.id}`;
    const ref = doc(fb.db, 'assignments', progressId);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          lessonTitle: lesson.title,
          score,
          total,
          completed: passed,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: currentUser.uid,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          score,
          total,
          completed: passed,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      resEl.textContent += ' Saved to your Member Portal ✓';
    } catch (err) {
      resEl.textContent += ' (Could not sync to Member Portal right now.)';
      try {
        handleFirestoreError(fb.auth, err, OperationType.WRITE, `assignments/${progressId}`);
      } catch {
        // Logged by handleFirestoreError; keep UI state intact without unhandled rejection
      }
    }
  }
});

renderLesson();

initKineticFirebase().then((instance) => {
  fb = instance;
  waitForAuth((user) => {
    currentUser = user;
    const note = $('assign-auth-note');
    if (!note) return;
    if (user && user.emailVerified) {
      note.textContent = `Signed in (${user.email}) — quiz results save automatically.`;
    } else if (user && !user.emailVerified) {
      note.textContent = 'Signed in — verify your email in the Member Portal to save quiz scores.';
    } else {
      note.textContent = 'Tip: sign in at Member Portal (Google or any email) to save quiz scores.';
    }
  });
}).catch(() => {});
