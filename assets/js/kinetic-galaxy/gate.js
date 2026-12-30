// Member check for /kinetic-galaxy, a Kinetic Edu member game. It loads the game only for a signed-in
// family with a verified email, active membership and the parent consent step done. The game keeps only
// its settings and best score in this browser (localStorage) and sends nothing about the child.
import { initKineticFirebase, waitForAuth, doc, getDoc } from '../kinetic-firebase.js';

const gate = document.getElementById('kg-gate');
const msg = document.getElementById('kg-gate-msg');
const link = document.getElementById('kg-gate-link');

const MESSAGES = {
  'sign-in': ['Kinetic Galaxy is a member game. Sign in with your parent account to play.', '/games', 'Sign in to play'],
  'verify-email': ['Please verify your email address in the Member Portal, then come back to play.', '/portal', 'Go to the Member Portal'],
  profile: ['Finish your family profile in the Member Portal to unlock this game.', '/portal', 'Finish your profile'],
  paused: ['Your member access is currently paused. Email hello@kineticedustem.com to reactivate.', '/portal', 'Go to the Member Portal'],
  consent: ['Please accept the parent consent step in the Member Portal to unlock this game.', '/portal', 'Go to the Member Portal'],
  unavailable: ['We could not check your member access right now. Check your connection and reload to try again.', '/kinetic-galaxy', 'Try again'],
};

let started = false;

function lock(reason) {
  if (started) { location.reload(); return; } // signed out while playing
  const [text, href, label] = MESSAGES[reason] || MESSAGES.unavailable;
  msg.textContent = text;
  link.textContent = label;
  link.href = href;
  link.hidden = false;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.body.appendChild(s);
  });
}

async function start() {
  if (started) return;
  started = true;
  msg.textContent = 'Loading the galaxy…';
  try {
    await loadScript('/assets/js/kinetic-galaxy/narration.js');
    await import('./game.js');
    gate.remove();
  } catch (err) {
    console.error(err);
    msg.textContent = 'The game could not start. It needs a browser with 3D graphics (WebGL) turned on. Try reloading.';
  }
}

initKineticFirebase().then((fb) => waitForAuth(async (user) => {
  if (!user) return lock('sign-in');
  if (!user.emailVerified) return lock('verify-email');
  try {
    const snap = await getDoc(doc(fb.db, 'families', user.uid));
    if (!snap.exists()) return lock('profile');
    const family = snap.data();
    if (family.memberStatus !== 'active') return lock('paused');
    if (typeof family.consentVersion !== 'string' || !family.consentAt) return lock('consent');
    return start();
  } catch {
    return lock('unavailable');
  }
})).catch(() => lock('unavailable'));
