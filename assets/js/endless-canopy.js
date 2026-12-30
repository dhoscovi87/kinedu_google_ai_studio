// Member gate and Play button for /endless-canopy.
// This page hides the game until a family is signed in. The real lock is on the server: the game engine
// comes from /api/endless-canopy, which checks the family's membership itself.
import { initKineticFirebase, waitForAuth, doc, getDoc } from './kinetic-firebase.js';
import { engine } from './endless-canopy-engine.js';

const $ = (id) => document.getElementById(id);
const play = $('ec-play');
const note = $('ec-note');

const MESSAGES = {
  'sign-in': ['Sign in with your parent account to play.', '/games', 'Sign in to play'],
  'verify-email': ['Please verify your email address in the Member Portal, then come back to play.', '/portal', 'Go to the Member Portal'],
  profile: ['Finish your family profile in the Member Portal to unlock this game.', '/portal', 'Finish your profile'],
  consent: ['Please accept the parent consent step in the Member Portal to unlock this game.', '/portal', 'Go to the Member Portal'],
  paused: ['Your member access is currently paused. Email hello@kineticedustem.com to reactivate.', '/portal', 'Go to the Member Portal'],
  unavailable: ['We could not check your member access right now. Check your connection and reload to try again.', '/endless-canopy', 'Try again'],
};

let playing = false;

function lock(reason) {
  if (playing) { location.reload(); return; } // signed out mid-flight: stop the game
  const [text, href, label] = MESSAGES[reason] || MESSAGES.unavailable;
  $('ec-loading').hidden = true;
  $('ec-members').hidden = true;
  $('ec-locked').hidden = false;
  $('ec-lock-msg').textContent = text;
  $('ec-lock-link').textContent = label;
  $('ec-lock-link').href = href;
}

function unlock() {
  $('ec-loading').hidden = true;
  $('ec-locked').hidden = true;
  $('ec-members').hidden = false;
}

let member = null;
initKineticFirebase().then((fb) => waitForAuth(async (user) => {
  member = null;
  if (!user) return lock('sign-in');
  if (!user.emailVerified) return lock('verify-email');
  try {
    const snap = await getDoc(doc(fb.db, 'families', user.uid));
    if (!snap.exists()) return lock('profile');
    if (snap.data().memberStatus !== 'active') return lock('paused');
    if (!snap.data().consentVersion) return lock('consent');
    member = user;
    return unlock();
  } catch {
    return lock('unavailable');
  }
})).catch(() => lock('unavailable'));

play?.addEventListener('click', async () => {
  if (!member) return;
  play.disabled = true;
  play.textContent = 'Loading…';
  try {
    if (!engine.bytes) {
      const res = await fetch('/api/endless-canopy', { headers: { Authorization: `Bearer ${await member.getIdToken()}` } });
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({}));
        play.disabled = false;
        play.textContent = 'Play';
        return lock(error);
      }
      engine.bytes = await res.arrayBuffer();
    }
    const game = await import('./endless-canopy-game.js');
    await game.start((p) => { play.textContent = `Growing the jungle… ${Math.floor(p * 100)}%`; });
    playing = true;
  } catch (err) {
    console.error(err);
    play.textContent = 'The game could not start';
    note.textContent = 'It needs a browser with 3D graphics (WebGL 2) turned on. Try reloading, or open this page on another device.';
  }
});
