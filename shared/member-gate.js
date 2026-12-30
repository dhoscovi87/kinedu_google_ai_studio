// Decides on the server whether a request comes from an active Kinetic Edu member.
// Firestore does the checking: it accepts the family's sign-in token only if Google issued it, it has
// not expired and it belongs to this project, and firestore.rules let a family read only its own profile.
// Anything unexpected counts as "no".

const OK_UID = /^[A-Za-z0-9_-]{1,128}$/;

function readClaims(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part));
  } catch {
    return null;
  }
}

/** Returns { ok: true } or { ok: false, status, error }. `error` is a short code the page turns into words. */
export async function checkMember(authorization, config, fetcher = fetch) {
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(authorization || '')?.[1];
  const claims = token && token.length < 4096 ? readClaims(token) : null;
  const uid = claims?.user_id || claims?.sub;
  if (!OK_UID.test(uid || '')) return { ok: false, status: 401, error: 'sign-in' };

  let res;
  let profile;
  try {
    const path = `projects/${config.projectId}/databases/${config.firestoreDatabaseId}/documents/families/${uid}`;
    res = await fetcher(`https://firestore.googleapis.com/v1/${path}`, { headers: { Authorization: `Bearer ${token}` } });
    profile = await res.json();
  } catch {
    return { ok: false, status: 503, error: 'unavailable' };
  }
  if (res.status === 404) return { ok: false, status: 403, error: 'profile' };
  if (res.status === 401 || res.status === 403) return { ok: false, status: 401, error: 'sign-in' };
  if (res.status !== 200) return { ok: false, status: 503, error: 'unavailable' };

  // The claims can be trusted from here on, because Firestore accepted the token.
  if (claims.email_verified !== true) return { ok: false, status: 403, error: 'verify-email' };
  if (profile?.fields?.memberStatus?.stringValue !== 'active') return { ok: false, status: 403, error: 'paused' };
  // The parent must have accepted the portal's consent step (see firestore.rules hasConsent()).
  if (!profile?.fields?.consentVersion?.stringValue) return { ok: false, status: 403, error: 'consent' };
  return { ok: true };
}

export const ENGINE_HEADERS = Object.freeze({
  'Content-Type': 'application/wasm',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
});
