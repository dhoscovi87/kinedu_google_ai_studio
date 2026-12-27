// Kinetic Edu shared Firebase Web Modular SDK helper (zero-build CDN ESM).
// Uses firebase-applet-config.json and passes firestoreDatabaseId explicitly.
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  reload,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  orderBy,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

// Admin access comes only from a document at /admins/{uid} in Firestore (see README, "Add the first admin").
// No email address is listed in browser code.

// Version of the parent consent wording in portal.html. Change it when that wording changes.
export const CONSENT_VERSION = '2026-12-27';

// Reservations stay paused until the launch gate checklist in README.md is done.
// To open them, set this to true AND change bookingOpen() in firestore.rules to return true.
export const BOOKING_OPEN = false;

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

let initPromise = null;
let cached = null;

export async function initKineticFirebase() {
  if (cached) return cached;
  if (!initPromise) {
    initPromise = (async () => {
      const res = await fetch('/firebase-applet-config.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load Firebase configuration.');
      const cfg = await res.json();
      const app = getApps().length ? getApp() : initializeApp(cfg);
      const auth = getAuth(app);
      // CRITICAL: always pass firestoreDatabaseId explicitly
      const db = getFirestore(app, cfg.firestoreDatabaseId);
      const googleProvider = new GoogleAuthProvider();
      cached = { app, auth, db, cfg, googleProvider };

      // Startup connectivity check (matching error-handling-and-sdk.md)
      if (typeof window !== 'undefined') {
        try {
          await getDocFromServer(doc(db, 'test', 'connection'));
        } catch (error) {
          if (error instanceof Error && error.message.includes('the client is offline')) {
            console.error('Please check your Firebase configuration.');
          }
        }
      }
      return cached;
    })();
  }
  return initPromise;
}

export function handleFirestoreError(auth, error, operationType, path) {
  const user = auth?.currentUser;
  const errCode = error && typeof error === 'object' && 'code' in error ? error.code : null;
  const errMsg = error instanceof Error ? error.message : String(error);
  const safeErrInfo = {
    code: errCode,
    error: errMsg,
    operationType,
    path: path ?? null,
    authenticated: Boolean(user),
    emailVerified: Boolean(user?.emailVerified),
  };
  console.error('Firestore Error:', JSON.stringify(safeErrInfo));
  throw new Error(errCode ? `Firestore ${operationType} failed (${errCode})` : `Firestore ${operationType} failed`);
}

export async function checkIsAdmin(db, user) {
  if (!user || !user.emailVerified) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function signInWithGoogle() {
  const { auth, googleProvider } = await initKineticFirebase();
  return signInWithPopup(auth, googleProvider);
}

export async function signUpWithEmail(email, password, displayName = '') {
  const { auth } = await initKineticFirebase();
  const cleanEmail = sanitizeText(email, 160).toLowerCase();
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  const cleanName = sanitizeText(displayName, 80);
  if (cleanName.length >= 2) {
    try {
      await updateProfile(cred.user, { displayName: cleanName });
    } catch {
      // Non-fatal: profile name will also be saved in Firestore after verification
    }
  }
  await sendEmailVerification(cred.user);
  return cred;
}

export async function signInWithEmail(email, password) {
  const { auth } = await initKineticFirebase();
  const cleanEmail = sanitizeText(email, 160).toLowerCase();
  return signInWithEmailAndPassword(auth, cleanEmail, password);
}

export async function resendVerificationEmail() {
  const { auth } = await initKineticFirebase();
  if (!auth.currentUser) throw new Error('Please sign in first.');
  return sendEmailVerification(auth.currentUser);
}

export async function resetPassword(email) {
  const { auth } = await initKineticFirebase();
  const cleanEmail = sanitizeText(email, 160).toLowerCase();
  return sendPasswordResetEmail(auth, cleanEmail);
}

export async function refreshAuthUser() {
  const { auth } = await initKineticFirebase();
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  // Force a fresh ID token so Firestore rules immediately see email_verified == true
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

export function friendlyAuthError(err) {
  const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your details or use "Forgot password?".';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in or resetting your password.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 8 characters).';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled. You can try again or sign in with any email below.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Allow popups or sign in with email below.';
    case 'auth/operation-not-allowed':
      return 'Email sign-in is not enabled yet in Firebase Console. Ask the site admin to enable Email/Password under Firebase Authentication.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication settings.';
    case 'auth/network-request-failed':
      return 'Network error — please check your connection and try again.';
    default:
      return 'Could not complete sign-in right now. Please try again.';
  }
}

export async function logOut() {
  const { auth } = await initKineticFirebase();
  return signOut(auth);
}

export async function waitForAuth(callback) {
  const { auth } = await initKineticFirebase();
  return onAuthStateChanged(auth, callback);
}

export function sanitizeText(val, maxLen) {
  return String(val || '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  orderBy,
  runTransaction,
  serverTimestamp,
  writeBatch,
};
