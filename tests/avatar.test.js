import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Child avatar on the family profile', () => {
  const rules = () => fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
  const portalJs = () => fs.readFileSync(path.join(ROOT, 'assets/js/portal.js'), 'utf8');

  it('keeps avatars private, behind consent, small and marked as cartoons', () => {
    const r = rules();
    const block = r.slice(r.indexOf('match /avatars/{userId}'), r.indexOf('// ===== /sessions/{sessionId}'));
    assert.match(block, /allow get: if isValidId\(userId\) && isSignedIn\(\) && \(isAdmin\(\) \|\| request\.auth\.uid == userId\)/);
    assert.match(block, /allow create: if [^;]*hasConsent\(\)/);
    assert.match(block, /allow update: if [^;]*hasConsent\(\)/);
    assert.match(r, /d\.image\.size\(\) <= 140000/);
    assert.match(r, /d\.cartoonConfirmed == true/);
    assert.match(r, /\^data:image\/\(webp\|jpeg\|png\);base64,/);
  });

  it('shrinks the picture in the browser to the size the rules allow and never uses Firebase Storage', () => {
    const js = portalJs();
    assert.match(js, /const AVATAR_SIZE = 256;/);
    assert.match(js, /const AVATAR_MAX_CHARS = 140000;/);
    assert.match(js, /canvas\.toDataURL/);
    assert.ok(!/firebase-storage|getStorage/.test(js + fs.readFileSync(path.join(ROOT, 'assets/js/kinetic-firebase.js'), 'utf8')));
  });

  it('asks for a cartoon, not a photo, and the privacy policy says how avatars are kept', () => {
    const html = fs.readFileSync(path.join(ROOT, 'portal.html'), 'utf8');
    assert.match(html, /id="avatar-cartoon" required/);
    assert.match(html, /never a photo of your child/);
    assert.match(fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8'), /<strong>Avatars:<\/strong>/);
  });
});
