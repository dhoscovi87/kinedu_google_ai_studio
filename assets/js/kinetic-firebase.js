// Kinetic Edu shared Firebase Web Modular SDK helper (zero-build CDN ESM).
// Uses firebase-applet-config.json and passes firestoreDatabaseId explicitly.
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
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

export const ADMIN_EMAILS = [
  'dhoscovi@gmail.com',
  'dhosco+kineticedu@mail.grokbot.com',
];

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
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo: (user?.providerData || []).map((p) => ({
        providerId: p.providerId,
        email: p.email,
      })),
    },
    operationType,
    path: path ?? null,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isAdminUser(user) {
  if (!user || !user.emailVerified || !user.email) return false;
  return ADMIN_EMAILS.includes(user.email.toLowerCase());
}

export async function signInWithGoogle() {
  const { auth, googleProvider } = await initKineticFirebase();
  return signInWithPopup(auth, googleProvider);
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
