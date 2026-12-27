import {
  initKineticFirebase,
  handleFirestoreError,
  OperationType,
  checkIsAdmin,
  signInWithGoogle,
  signUpWithEmail,
  signInWithEmail,
  resendVerificationEmail,
  resetPassword,
  refreshAuthUser,
  friendlyAuthError,
  logOut,
  waitForAuth,
  sanitizeText,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  limit,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from './kinetic-firebase.js';

const $ = (id) => document.getElementById(id);

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const elLoading = $('portal-loading');
const elOut = $('portal-logged-out');
const elVerify = $('portal-verify-email');
const elApp = $('portal-app');
const elAuthErr = $('auth-error');
const elAuthInfo = $('auth-info');
const elSlotList = $('slot-list');
const elSlotFeedback = $('slot-feedback');
const elTabAdmin = $('tab-admin');

let fb = null;
let currentUser = null;
let currentProfile = null;
let currentAdmin = false;
let sessionsCache = [];
let myBookingsMap = new Map();
let authMode = 'signin'; // 'signin' | 'signup'
let lastResendAt = 0;

function showAuthFeedback(msg, isError = true) {
  if (isError) {
    if (elAuthInfo) elAuthInfo.hidden = true;
    if (elAuthErr) {
      elAuthErr.textContent = msg;
      elAuthErr.hidden = !msg;
    }
  } else {
    if (elAuthErr) elAuthErr.hidden = true;
    if (elAuthInfo) {
      elAuthInfo.textContent = msg;
      elAuthInfo.hidden = !msg;
    }
  }
}

// Tab switching with ARIA keyboard navigation
const tabs = Array.from(document.querySelectorAll('[data-ptab]'));
const panels = Array.from(document.querySelectorAll('[data-ppanel]'));
function showTab(name, moveFocus = false) {
  tabs.forEach((t) => {
    const active = t.dataset.ptab === name;
    t.setAttribute('aria-selected', active ? 'true' : 'false');
    t.setAttribute('tabindex', active ? '0' : '-1');
    if (active && moveFocus) t.focus();
  });
  panels.forEach((p) => { p.hidden = p.dataset.ppanel !== name; });
}
tabs.forEach((t) => {
  t.addEventListener('click', () => showTab(t.dataset.ptab));
  t.addEventListener('keydown', (e) => {
    const visibleTabs = tabs.filter((btn) => !btn.hidden);
    const idx = visibleTabs.indexOf(t);
    if (idx < 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      showTab(visibleTabs[(idx + 1) % visibleTabs.length].dataset.ptab, true);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      showTab(visibleTabs[(idx - 1 + visibleTabs.length) % visibleTabs.length].dataset.ptab, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      showTab(visibleTabs[0].dataset.ptab, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      showTab(visibleTabs[visibleTabs.length - 1].dataset.ptab, true);
    }
  });
});

// Email Sign-In / Create Account mode switcher
function setAuthMode(mode) {
  authMode = mode === 'signup' ? 'signup' : 'signin';
  document.querySelectorAll('[data-auth-mode]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.authMode === authMode ? 'true' : 'false');
  });
  const isSignup = authMode === 'signup';
  const nameWrap = $('auth-name-wrap');
  const nameInput = $('auth-name');
  const passInput = $('auth-password');
  const submitBtn = $('btn-email-submit');
  const forgotBtn = $('btn-forgot-password');
  if (nameWrap) nameWrap.hidden = !isSignup;
  if (nameInput) nameInput.required = isSignup;
  if (passInput) passInput.setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
  if (submitBtn) submitBtn.textContent = isSignup ? 'Create account with email' : 'Sign in with email';
  if (forgotBtn) forgotBtn.hidden = isSignup;
  showAuthFeedback('', true);
  showAuthFeedback('', false);
}
document.querySelectorAll('[data-auth-mode]').forEach((btn) => {
  btn.addEventListener('click', () => setAuthMode(btn.dataset.authMode));
});

// Auth actions
$('btn-google-signin')?.addEventListener('click', async () => {
  showAuthFeedback('', true);
  try {
    await signInWithGoogle();
  } catch (err) {
    showAuthFeedback(friendlyAuthError(err), true);
  }
});

$('email-auth-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = sanitizeText($('auth-email')?.value, 160);
  const password = $('auth-password')?.value || '';
  const name = sanitizeText($('auth-name')?.value, 80);
  const submitBtn = $('btn-email-submit');

  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    showAuthFeedback('Please enter a valid email address.', true);
    $('auth-email')?.focus();
    return;
  }
  if (password.length < 8) {
    showAuthFeedback('Password must be at least 8 characters.', true);
    $('auth-password')?.focus();
    return;
  }
  if (authMode === 'signup' && name.length < 2) {
    showAuthFeedback('Please enter the parent or guardian name (at least 2 characters).', true);
    $('auth-name')?.focus();
    return;
  }

  if (submitBtn) submitBtn.disabled = true;
  showAuthFeedback(authMode === 'signup' ? 'Creating your family account…' : 'Signing in…', false);
  try {
    if (authMode === 'signup') {
      await signUpWithEmail(email, password, name);
      $('auth-password').value = '';
    } else {
      await signInWithEmail(email, password);
      $('auth-password').value = '';
    }
  } catch (err) {
    showAuthFeedback(friendlyAuthError(err), true);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

$('btn-forgot-password')?.addEventListener('click', async () => {
  const email = sanitizeText($('auth-email')?.value, 160);
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    showAuthFeedback('Enter your email address above first, then click "Forgot password?".', true);
    $('auth-email')?.focus();
    return;
  }
  try {
    await resetPassword(email);
    showAuthFeedback('If an account exists for that email, a password reset link has been sent.', false);
  } catch (err) {
    showAuthFeedback(friendlyAuthError(err), true);
  }
});

$('btn-verify-refresh')?.addEventListener('click', async () => {
  const st = $('verify-status');
  const btn = $('btn-verify-refresh');
  if (btn) btn.disabled = true;
  if (st) { st.className = 'status-muted'; st.textContent = 'Checking verification status…'; }
  try {
    const refreshed = await refreshAuthUser();
    if (refreshed && refreshed.emailVerified) {
      await enterVerifiedPortal(refreshed);
    } else if (st) {
      st.className = 'status-err';
      st.textContent = 'Not verified yet — click the link in your email inbox (check spam too), then try again.';
    }
  } catch (err) {
    if (st) { st.className = 'status-err'; st.textContent = friendlyAuthError(err); }
  } finally {
    if (btn) btn.disabled = false;
  }
});

$('btn-verify-resend')?.addEventListener('click', async () => {
  const st = $('verify-status');
  const now = Date.now();
  if (now - lastResendAt < 60000) {
    if (st) { st.className = 'status-muted'; st.textContent = 'Verification email was just sent — please wait a minute before resending.'; }
    return;
  }
  try {
    await resendVerificationEmail();
    lastResendAt = now;
    if (st) { st.className = 'status-ok'; st.textContent = 'Verification link resent! Please check your inbox and spam folder.'; }
  } catch (err) {
    if (st) { st.className = 'status-err'; st.textContent = friendlyAuthError(err); }
  }
});

$('btn-verify-signout')?.addEventListener('click', async () => {
  await logOut();
});

$('btn-signout')?.addEventListener('click', async () => {
  await logOut();
});

async function ensureProfile(user) {
  const path = `families/${user.uid}`;
  try {
    const snap = await getDoc(doc(fb.db, 'families', user.uid));
    if (snap.exists()) return snap.data();
    const rawName = sanitizeText(user.displayName || 'Parent', 80);
    const safeName = rawName.length >= 2 ? rawName : 'Parent';
    const initial = {
      ownerId: user.uid,
      parentName: safeName,
      email: sanitizeText(user.email, 160),
      childNickname: 'Explorer',
      ageTrack: '8-12',
      memberStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(fb.db, 'families', user.uid), initial);
    const created = await getDoc(doc(fb.db, 'families', user.uid));
    return created.exists() ? created.data() : initial;
  } catch (err) {
    console.error('ensureProfile failed:', err);
    return {
      ownerId: user.uid,
      parentName: sanitizeText(user.displayName || 'Parent', 80).length >= 2 ? sanitizeText(user.displayName, 80) : 'Parent',
      email: sanitizeText(user.email, 160),
      childNickname: 'Explorer',
      ageTrack: '8-12',
      memberStatus: 'active',
    };
  }
}

function renderProfileForm(profile) {
  if (!profile) return;
  $('p_parent_name').value = profile.parentName || '';
  $('p_child_nick').value = profile.childNickname || '';
  $('p_age_track').value = profile.ageTrack || '8-12';
  $('who-name').textContent = `Welcome, ${profile.parentName || 'Family'}`;
  $('who-meta').textContent = `${profile.email || ''} · Child: ${profile.childNickname || 'Explorer'} (${profile.ageTrack || '8-12'})${currentAdmin ? ' · Admin' : ''}`;
  $('kpi-status').textContent = profile.memberStatus === 'paused' ? 'Paused' : 'Active';
}

function renderSlots() {
  if (!sessionsCache.length) {
    elSlotList.innerHTML = currentAdmin
      ? `<div class="card"><div class="cluster" style="justify-content:space-between;align-items:center"><div><h3 style="font-size:20px;margin-bottom:4px">No lab time slots published yet</h3><p class="small muted">Add your 3 starter Saturday cohorts with one click, or create custom slots in the Admin Console.</p></div><button type="button" class="btn btn--primary" id="btn-seed-slots-inline">Seed 3 Sample Slots</button></div></div>`
      : `<div class="card"><h3 style="font-size:20px;margin-bottom:4px">No upcoming lab time slots yet</h3><p class="small muted">New Saturday sessions are being scheduled. Email <a href="mailto:dhosco+kineticedu@mail.grokbot.com">dhosco+kineticedu@mail.grokbot.com</a> or check back soon.</p></div>`;
    $('btn-seed-slots-inline')?.addEventListener('click', () => seedStarterSlots(elSlotFeedback));
    return;
  }
  const sorted = [...sessionsCache].sort((a, b) => (a.dateIso || '').localeCompare(b.dateIso || ''));
  elSlotList.innerHTML = sorted
    .map((s) => {
      const remaining = Math.max(0, Number(s.capacity || 0) - Number(s.bookedCount || 0));
      const existing = myBookingsMap.get(s.id);
      const isConfirmed = existing && existing.status === 'confirmed';
      const isCancelled = existing && existing.status === 'cancelled';
      const isFull = s.status === 'full' || remaining <= 0;
      let actionHtml = '';
      if (isConfirmed) {
        actionHtml = `
          <span class="status-ok">Reserved ✓</span>
          <button type="button" class="btn btn--secondary" data-cancel-slot="${esc(s.id)}">Cancel spot</button>
        `;
      } else if (isCancelled) {
        actionHtml = `<span class="status-muted">Cancelled (email us to rebook)</span>`;
      } else if (isFull || s.status === 'closed') {
        actionHtml = `<span class="status-err">${s.status === 'closed' ? 'Closed' : 'Full'}</span>`;
      } else {
        actionHtml = `<button type="button" class="btn btn--primary" data-book-slot="${esc(s.id)}">Reserve spot</button>`;
      }

      return `
        <div class="slot-card">
          <div>
            <div class="slot-card__date">${esc(s.dateLabel)}</div>
            <div class="slot-card__meta">${esc(s.timeLabel)}</div>
          </div>
          <div>
            <h3 style="font-size:20px;margin-bottom:4px">${esc(s.title)}</h3>
            <p class="small muted">${esc(s.location)} · Pathway: ${esc(s.ageTrack)} · <strong>${esc(s.priceLabel)}</strong></p>
            <p class="slot-card__seats ${isFull ? 'is-full' : ''}" style="margin-top:6px">
              ${isFull ? '0 spots left (Full)' : `${remaining} of ${Number(s.capacity)} spots left`}
            </p>
          </div>
          <div class="slot-actions">${actionHtml}</div>
        </div>
      `;
    })
    .join('');

  elSlotList.querySelectorAll('[data-book-slot]').forEach((btn) => {
    btn.addEventListener('click', () => bookSlot(btn.dataset.bookSlot, btn));
  });
  elSlotList.querySelectorAll('[data-cancel-slot]').forEach((btn) => {
    btn.addEventListener('click', () => cancelSlot(btn.dataset.cancelSlot, btn));
  });
}

async function bookSlot(sessionId, btn) {
  if (!currentUser || !currentProfile) return;
  btn.disabled = true;
  elSlotFeedback.className = 'status-muted';
  elSlotFeedback.textContent = 'Reserving your spot…';

  const bookingId = `${sessionId}_${currentUser.uid}`;
  const sessionRef = doc(fb.db, 'sessions', sessionId);
  const bookingRef = doc(fb.db, 'bookings', bookingId);

  try {
    await runTransaction(fb.db, async (tx) => {
      const sSnap = await tx.get(sessionRef);
      if (!sSnap.exists()) throw new Error('This session is no longer available.');
      const s = sSnap.data();
      const booked = Number(s.bookedCount || 0);
      const cap = Number(s.capacity || 0);
      if (s.status !== 'open' || booked >= cap) throw new Error('Sorry, this slot is already full.');

      const bSnap = await tx.get(bookingRef);
      if (bSnap.exists()) throw new Error('You already have a record for this session.');

      const nextCount = booked + 1;
      tx.set(bookingRef, {
        ownerId: currentUser.uid,
        sessionId,
        sessionTitle: sanitizeText(s.title, 100),
        sessionDate: sanitizeText(`${s.dateLabel} · ${s.timeLabel}`, 60),
        parentName: sanitizeText(currentProfile.parentName || 'Parent', 80),
        email: sanitizeText(currentUser.email, 160),
        childNickname: sanitizeText(currentProfile.childNickname || 'Explorer', 30),
        ageTrack: currentProfile.ageTrack || '8-12',
        notes: '',
        status: 'confirmed',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(sessionRef, {
        bookedCount: nextCount,
        status: nextCount >= cap ? 'full' : 'open',
        updatedAt: serverTimestamp(),
      });
    });

    elSlotFeedback.className = 'status-ok';
    elSlotFeedback.textContent = 'Spot confirmed! Check "My Activity" anytime for details.';
    await loadAllMemberData();
  } catch (err) {
    elSlotFeedback.className = 'status-err';
    elSlotFeedback.textContent = err?.message || 'Could not reserve this slot.';
    btn.disabled = false;
  }
}

async function cancelSlot(sessionId, btn) {
  if (!currentUser) return;
  btn.disabled = true;
  elSlotFeedback.className = 'status-muted';
  elSlotFeedback.textContent = 'Cancelling reservation…';

  const bookingId = `${sessionId}_${currentUser.uid}`;
  const sessionRef = doc(fb.db, 'sessions', sessionId);
  const bookingRef = doc(fb.db, 'bookings', bookingId);

  try {
    await runTransaction(fb.db, async (tx) => {
      const sSnap = await tx.get(sessionRef);
      const bSnap = await tx.get(bookingRef);
      if (!sSnap.exists() || !bSnap.exists()) throw new Error('Booking not found.');
      const s = sSnap.data();
      const b = bSnap.data();
      if (b.status !== 'confirmed') throw new Error('Already cancelled.');

      const nextCount = Math.max(0, Number(s.bookedCount || 0) - 1);
      tx.update(bookingRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      tx.update(sessionRef, {
        bookedCount: nextCount,
        status: s.status === 'closed' ? 'closed' : 'open',
        updatedAt: serverTimestamp(),
      });
    });
    elSlotFeedback.className = 'status-ok';
    elSlotFeedback.textContent = 'Reservation cancelled and your seat was released.';
    await loadAllMemberData();
  } catch (err) {
    elSlotFeedback.className = 'status-err';
    elSlotFeedback.textContent = err?.message || 'Could not cancel this booking.';
    btn.disabled = false;
  }
}

async function loadAllMemberData() {
  let slotError = '';

  // 1. Public sessions — MUST include status filter to satisfy Firestore allow list rule
  try {
    const sSnap = await getDocs(
      query(
        collection(fb.db, 'sessions'),
        where('status', 'in', ['open', 'full', 'closed']),
        limit(50)
      )
    );
    sessionsCache = sSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    slotError = err?.message || 'Could not load lab time slots.';
    console.error('sessions load failed:', err);
    sessionsCache = [];
  }

  // Render slots right away so the user never stares at "Loading..."
  if (slotError) {
    elSlotFeedback.className = 'status-err';
    elSlotFeedback.textContent = slotError;
    elSlotList.innerHTML = `<div class="card"><div class="cluster" style="justify-content:space-between"><div><p class="status-err">Could not load upcoming lab slots.</p><p class="small muted">${esc(slotError)}</p></div><button type="button" class="btn btn--secondary" id="btn-retry-slots">Retry</button></div></div>`;
    $('btn-retry-slots')?.addEventListener('click', () => loadAllMemberData());
  } else {
    elSlotFeedback.className = 'small muted';
    elSlotFeedback.textContent = sessionsCache.length
      ? 'Choose a lab session below. Seat counts update live and no payment is collected on this tester MVP.'
      : 'No slots published yet.';
  }

  // 2. My bookings
  let bookings = [];
  try {
    const bSnap = await getDocs(
      query(collection(fb.db, 'bookings'), where('ownerId', '==', currentUser.uid), limit(50))
    );
    bookings = bSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error('bookings load failed:', err);
  }
  myBookingsMap = new Map(bookings.map((b) => [b.sessionId, b]));
  const confirmedBookings = bookings.filter((b) => b.status === 'confirmed');
  $('kpi-bookings').textContent = String(confirmedBookings.length);

  const mbEl = $('my-bookings-list');
  mbEl.innerHTML = bookings.length
    ? bookings.map((b) => `<div style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,.1)"><strong>${esc(b.sessionTitle)}</strong><br><span class="small muted">${esc(b.sessionDate)} · ${esc(b.childNickname)} · ${esc(b.status)}</span></div>`).join('')
    : '<p class="status-muted">No reservations yet. Pick a slot in Book Time Slots.</p>';

  // 3. My assignments
  let assigns = [];
  try {
    const aSnap = await getDocs(
      query(collection(fb.db, 'assignments'), where('ownerId', '==', currentUser.uid), limit(50))
    );
    assigns = aSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error('assignments load failed:', err);
  }
  const doneCount = assigns.filter((a) => a.completed).length;
  $('kpi-assignments').textContent = String(doneCount);
  $('my-assignments-list').innerHTML = assigns.length
    ? assigns.map((a) => `<div style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,.1)"><strong>${esc(a.lessonTitle)}</strong><br><span class="small muted">Score: ${Number(a.score)}/${Number(a.total)} · ${a.completed ? 'Completed ✓' : 'In progress'}</span></div>`).join('')
    : '<p class="status-muted">Complete a component quiz to see it here.</p>';

  // 4. My merch requests
  let merch = [];
  try {
    const mSnap = await getDocs(
      query(collection(fb.db, 'merchRequests'), where('ownerId', '==', currentUser.uid), limit(50))
    );
    merch = mSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error('merchRequests load failed:', err);
  }
  $('kpi-merch').textContent = String(merch.length);
  $('my-merch-list').innerHTML = merch.length
    ? merch.map((m) => `<div style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,.1)"><strong>${esc(m.itemName)}</strong> (${esc(m.size)} × ${Number(m.quantity)})<br><span class="small muted">Status: ${esc(m.status)}</span></div>`).join('')
    : '<p class="status-muted">No merch pre-order requests yet.</p>';

  if (!slotError) renderSlots();
  if (currentAdmin) await loadAdminTables();
}

async function loadAdminTables() {
  try {
    const [bSnap, mSnap, fSnap] = await Promise.all([
      getDocs(query(collection(fb.db, 'bookings'), limit(50))),
      getDocs(query(collection(fb.db, 'merchRequests'), limit(50))),
      getDocs(query(collection(fb.db, 'families'), limit(50))),
    ]);

    $('admin-bookings-body').innerHTML = bSnap.docs.length
      ? bSnap.docs.map((d) => {
          const b = d.data();
          return `<tr><td>${esc(b.sessionTitle)}<br><span class="small muted">${esc(b.sessionDate)}</span></td><td>${esc(b.parentName)}</td><td>${esc(b.childNickname)}</td><td>${esc(b.ageTrack)}</td><td>${esc(b.status)}</td></tr>`;
        }).join('')
      : '<tr><td colspan="5" class="muted">No bookings yet.</td></tr>';

    $('admin-merch-body').innerHTML = mSnap.docs.length
      ? mSnap.docs.map((d) => {
          const m = d.data();
          return `<tr><td>${esc(m.itemName)}</td><td>${esc(m.size)}</td><td>${Number(m.quantity)}</td><td>${esc(m.email)}</td><td>${esc(m.status)}</td></tr>`;
        }).join('')
      : '<tr><td colspan="5" class="muted">No merch requests yet.</td></tr>';

    $('admin-families-body').innerHTML = fSnap.docs.length
      ? fSnap.docs.map((d) => {
          const f = d.data();
          const nextStatus = f.memberStatus === 'paused' ? 'active' : 'paused';
          return `<tr><td>${esc(f.parentName)}</td><td>${esc(f.childNickname)}</td><td>${esc(f.email)}</td><td>${esc(f.ageTrack)}</td><td><button type="button" class="sandbox__btn" data-toggle-fam="${esc(d.id)}" data-next-status="${nextStatus}">${esc(f.memberStatus)}</button></td></tr>`;
        }).join('')
      : '<tr><td colspan="5" class="muted">No families yet.</td></tr>';

    document.querySelectorAll('[data-toggle-fam]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          await updateDoc(doc(fb.db, 'families', btn.dataset.toggleFam), {
            memberStatus: btn.dataset.nextStatus,
            updatedAt: serverTimestamp(),
          });
          await loadAdminTables();
        } catch (err) {
          btn.disabled = false;
          const st = $('admin-status');
          if (st) {
            st.className = 'status-err';
            st.textContent = 'Could not update family status. Please try again.';
          }
          try {
            handleFirestoreError(fb.auth, err, OperationType.UPDATE, `families/${btn.dataset.toggleFam}`);
          } catch {
            // Logged safely
          }
        }
      });
    });
  } catch (err) {
    try {
      handleFirestoreError(fb.auth, err, OperationType.LIST, 'admin');
    } catch {
      // Logged safely
    }
  }
}

// Save profile
$('profile-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const st = $('profile-status');
  const submitBtn = e.target.querySelector('[type="submit"]');
  const parentName = sanitizeText($('p_parent_name').value, 80);
  const childNickname = sanitizeText($('p_child_nick').value, 30);
  const ageTrack = $('p_age_track').value;
  if (parentName.length < 2 || childNickname.length < 1) {
    st.className = 'status-err';
    st.textContent = 'Please enter a valid parent name (2+ chars) and child nickname.';
    return;
  }
  if (submitBtn) submitBtn.disabled = true;
  st.className = 'status-muted';
  st.textContent = 'Saving…';
  try {
    await updateDoc(doc(fb.db, 'families', currentUser.uid), {
      parentName,
      childNickname,
      ageTrack,
      updatedAt: serverTimestamp(),
    });
    currentProfile = { ...currentProfile, parentName, childNickname, ageTrack };
    renderProfileForm(currentProfile);
    st.className = 'status-ok';
    st.textContent = 'Profile saved.';
  } catch (err) {
    st.className = 'status-err';
    st.textContent = 'Could not save profile. Please try again.';
    try {
      handleFirestoreError(fb.auth, err, OperationType.UPDATE, `families/${currentUser.uid}`);
    } catch {
      // Logged safely
    }
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

// Admin: seed 3 starter Saturday slots explicitly on click (never on mount)
async function seedStarterSlots(statusTarget) {
  const st = statusTarget || $('admin-status');
  st.className = 'status-muted';
  st.textContent = 'Seeding 3 sample slots…';
  const starter = [
    {
      id: 'sat_jan_16_am',
      title: 'Pilot Day 1 · Founding Cohort',
      dateIso: '2027-01-16',
      dateLabel: 'Sat, Jan 16, 2027',
      timeLabel: '9:30 am – 12:30 pm',
      ageTrack: 'all',
      location: 'Tracy / Mountain House area, CA',
      priceLabel: '$75 Pilot',
      capacity: 8,
    },
    {
      id: 'sat_jan_23_am',
      title: 'Build & Code · Robot Car Lab',
      dateIso: '2027-01-23',
      dateLabel: 'Sat, Jan 23, 2027',
      timeLabel: '9:30 am – 12:30 pm',
      ageTrack: '8-12',
      location: 'Tracy / Mountain House area, CA',
      priceLabel: '$85 Drop-in',
      capacity: 8,
    },
    {
      id: 'sat_jan_30_am',
      title: 'Sense & Think (AI) · Gesture Lab',
      dateIso: '2027-01-30',
      dateLabel: 'Sat, Jan 30, 2027',
      timeLabel: '9:30 am – 12:30 pm',
      ageTrack: 'all',
      location: 'Tracy / Mountain House area, CA',
      priceLabel: '$85 Drop-in',
      capacity: 8,
    },
  ];
  try {
    const batch = writeBatch(fb.db);
    starter.forEach((s) => {
      batch.set(doc(fb.db, 'sessions', s.id), {
        title: s.title,
        dateIso: s.dateIso,
        dateLabel: s.dateLabel,
        timeLabel: s.timeLabel,
        ageTrack: s.ageTrack,
        location: s.location,
        priceLabel: s.priceLabel,
        capacity: s.capacity,
        bookedCount: 0,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    st.className = 'status-ok';
    st.textContent = '3 sample Saturday slots published!';
    await loadAllMemberData();
  } catch (err) {
    st.className = 'status-err';
    st.textContent = 'Could not seed slots. Check admin permissions and try again.';
    console.error('seed failed:', err);
  }
}
$('btn-seed-slots')?.addEventListener('click', () => seedStarterSlots($('admin-status')));

// Admin: add custom slot
$('admin-slot-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const st = $('admin-status');
  const submitBtn = e.target.querySelector('[type="submit"]');
  const title = sanitizeText($('s_title').value, 100);
  const dateIso = sanitizeText($('s_date_iso').value, 10);
  const dateLabel = sanitizeText($('s_date_label').value, 40);
  const timeLabel = sanitizeText($('s_time_label').value, 40);
  const ageTrack = $('s_track').value;
  const priceLabel = sanitizeText($('s_price').value, 30);
  const capacity = Math.max(1, Math.min(40, parseInt($('s_cap').value, 10) || 8));
  const location = sanitizeText($('s_loc').value, 120);

  if (title.length < 3 || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || dateLabel.length < 3 || timeLabel.length < 3) {
    st.className = 'status-err';
    st.textContent = 'Please check title, YYYY-MM-DD date, display date, and time window.';
    return;
  }

  const randPart = (typeof crypto !== 'undefined' && crypto.getRandomValues)
    ? Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 6)
    : Math.random().toString(36).slice(2, 8);
  const id = `slot_${dateIso.replace(/-/g, '')}_${randPart}`;

  if (submitBtn) submitBtn.disabled = true;
  st.className = 'status-muted';
  st.textContent = 'Adding time slot…';
  try {
    await setDoc(doc(fb.db, 'sessions', id), {
      title, dateIso, dateLabel, timeLabel, ageTrack, location, priceLabel,
      capacity, bookedCount: 0, status: 'open',
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    e.target.reset();
    $('s_loc').value = 'Tracy / Mountain House area, CA';
    $('s_price').value = '$75 Pilot';
    $('s_cap').value = '8';
    st.className = 'status-ok';
    st.textContent = 'New time slot added.';
    await loadAllMemberData();
  } catch (err) {
    st.className = 'status-err';
    st.textContent = 'Could not create slot. Check fields and permissions.';
    try {
      handleFirestoreError(fb.auth, err, OperationType.CREATE, `sessions/${id}`);
    } catch {
      // Logged safely
    }
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

async function enterVerifiedPortal(user) {
  currentUser = user;
  elOut.hidden = true;
  if (elVerify) elVerify.hidden = true;
  elApp.hidden = false;
  currentAdmin = await checkIsAdmin(fb.db, user);
  elTabAdmin.hidden = !currentAdmin;
  try {
    currentProfile = await ensureProfile(user);
    renderProfileForm(currentProfile);
    await loadAllMemberData();
  } catch (err) {
    console.error('Portal boot error:', err);
    elSlotFeedback.className = 'status-err';
    elSlotFeedback.textContent = 'Unable to load portal data right now. Please try again.';
    renderSlots();
  }
}

// Boot
initKineticFirebase().then((instance) => {
  fb = instance;
  waitForAuth(async (user) => {
    currentUser = user;
    elLoading.hidden = true;
    if (!user) {
      elOut.hidden = false;
      if (elVerify) elVerify.hidden = true;
      elApp.hidden = true;
      elTabAdmin.hidden = true;
      return;
    }
    if (!user.emailVerified) {
      elOut.hidden = true;
      elApp.hidden = true;
      elTabAdmin.hidden = true;
      if (elVerify) {
        const addr = $('verify-email-addr');
        if (addr) addr.textContent = user.email || 'your email';
        const st = $('verify-status');
        if (st) { st.className = 'status-muted'; st.textContent = ''; }
        elVerify.hidden = false;
      }
      return;
    }
    await enterVerifiedPortal(user);
  });
}).catch(() => {
  elLoading.innerHTML = '<p class="status-err">Unable to connect to portal services right now. Please refresh and try again.</p>';
});
