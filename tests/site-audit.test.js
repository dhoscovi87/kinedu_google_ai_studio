import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let server;
let baseUrl;

before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe('HTTP Security Headers & Server Hardening', () => {
  it('sets strict security headers and hides x-powered-by', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(res.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
    assert.equal(res.headers.get('cross-origin-resource-policy'), 'same-origin');
    assert.match(res.headers.get('permissions-policy') || '', /camera=\(\)/);

    const csp = res.headers.get('content-security-policy') || '';
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /base-uri 'self'/);
    const scriptSrc = (csp.match(/script-src ([^;]+)/) || [])[1] || '';
    assert.ok(scriptSrc.includes("'self'"), 'script-src should include self');
    assert.ok(!scriptSrc.includes("'unsafe-inline'"), 'script-src must not allow unsafe-inline');
    assert.ok(!scriptSrc.includes("'unsafe-eval'"), 'script-src must not allow unsafe-eval');
  });

  it('allows WebAssembly on the Endless Canopy page only, and never JavaScript eval', async () => {
    const cspOf = async (route) => (await fetch(`${baseUrl}${route}`)).headers.get('content-security-policy') || '';
    const game = await cspOf('/endless-canopy');
    assert.ok(game.includes("'wasm-unsafe-eval'"));
    assert.ok(!game.includes("'unsafe-eval'"));
    for (const route of ['/', '/games', '/portal']) assert.ok(!(await cspOf(route)).includes('wasm-unsafe-eval'), route);

    // Cloudflare: the page's own policy must match the site policy apart from that one permission
    const lines = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split('\n').filter((l) => l.trim().startsWith('Content-Security-Policy:'));
    const own = lines.filter((l) => l.includes("'wasm-unsafe-eval'"));
    assert.equal(own.length, 1);
    assert.equal(own[0].replace(" 'wasm-unsafe-eval'", ''), lines[0]);
  });

  it('sends HSTS when served behind HTTPS reverse proxy', async () => {
    const res = await fetch(`${baseUrl}/`, {
      headers: { 'x-forwarded-proto': 'https' },
    });
    assert.match(res.headers.get('strict-transport-security') || '', /max-age=31536000/);
  });

  it('applies appropriate Cache-Control headers per resource type', async () => {
    const htmlRes = await fetch(`${baseUrl}/index.html`);
    assert.equal(htmlRes.headers.get('cache-control'), 'no-cache');

    const cfgRes = await fetch(`${baseUrl}/firebase-applet-config.json`);
    assert.equal(cfgRes.status, 200);
    assert.equal(cfgRes.headers.get('cache-control'), 'no-store');

    const fontRes = await fetch(`${baseUrl}/assets/fonts/lexend-latin-wght-normal.woff2`);
    assert.equal(fontRes.status, 200);
    assert.match(fontRes.headers.get('cache-control') || '', /immutable/);
  });

  it('rejects unsupported HTTP methods with 405 Method Not Allowed', async () => {
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
      const res = await fetch(`${baseUrl}/`, { method });
      assert.equal(res.status, 405, `Expected 405 for ${method}`);
      assert.equal(res.headers.get('allow'), 'GET, HEAD');
    }
  });
});

describe('Route Allowlisting & Path Traversal Protection', () => {
  it('serves all allowlisted public pages and root files with 200', async () => {
    const routes = [
      '/', '/index.html', '/start', '/projects', '/homeschool', '/privacy',
      '/thank-you', '/curriculum', '/portal', '/games', '/endless-canopy', '/assignments', '/merch',
      '/schools', '/schools.html', '/kit-specs', '/kit-specs.html',
      '/sample-lesson', '/terms', '/shipping', '/returns', '/about',
      '/robots.txt', '/sitemap.xml', '/site.webmanifest', '/firebase-applet-config.json',
    ];
    for (const route of routes) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
    }
  });

  it('blocks access to sensitive repository files and path traversal attempts', async () => {
    const blocked = [
      '/server.js',
      '/package.json',
      '/firestore.rules',
      '/.env.example',
      '/security_spec.md',
      '/firebase-blueprint.json',
      '/README.md',
      '/.git/HEAD',
      '/assets/../server.js',
      '/%2e%2e/server.js',
      '/assets/%2e%2e/package.json',
    ];
    for (const route of blocked) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.ok(res.status === 404 || res.status === 400, `Expected 404/400 for ${route}, got ${res.status}`);
      const text = await res.text();
      assert.ok(!text.includes('createApp'), `Leaked server source on ${route}`);
      assert.ok(!text.includes('rules_version'), `Leaked Firestore rules on ${route}`);
    }
  });

  it('returns branded 404 page with no-store for unknown routes', async () => {
    const res = await fetch(`${baseUrl}/nonexistent-test-route`);
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const body = await res.text();
    assert.match(body, /Error 404/);
  });
});

describe('HTML, Asset, SEO, Accessibility & CSP Hash Integrity', () => {
  const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
  const serverSource = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');

  it('verifies every local link/asset reference exists on disk', () => {
    const missing = [];
    for (const file of htmlFiles) {
      const raw = fs.readFileSync(path.join(ROOT, file), 'utf8');
      const noComments = raw.replace(/<!--[\s\S]*?-->/g, '');
      for (const m of noComments.matchAll(/(?:src|href|poster)="([^"]+)"/g)) {
        const url = m[1];
        if (/^(https?:|mailto:|sms:|tel:|data:|#)/i.test(url)) continue;
        const clean = url.split('?')[0].split('#')[0].replace(/^\//, '');
        if (!clean) continue;
        if (!fs.existsSync(path.join(ROOT, clean)) && !fs.existsSync(path.join(ROOT, `${clean}.html`))) {
          missing.push(`${file} -> ${url}`);
        }
      }
    }
    assert.deepEqual(missing, []);
  });

  it('verifies every <img> has an alt attribute and every target=_blank has noopener noreferrer', () => {
    const missingAlt = [];
    const unsafeBlank = [];
    for (const file of htmlFiles) {
      const noComments = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
      for (const m of noComments.matchAll(/<img\b[^>]*>/gi)) {
        if (!/\balt=/i.test(m[0])) missingAlt.push(`${file}: ${m[0]}`);
      }
      for (const m of noComments.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)) {
        const rel = (m[0].match(/\brel="([^"]+)"/i) || [])[1] || '';
        if (!rel.includes('noopener') || !rel.includes('noreferrer')) {
          unsafeBlank.push(`${file}: ${m[0]}`);
        }
      }
    }
    assert.deepEqual(missingAlt, []);
    assert.deepEqual(unsafeBlank, []);
  });

  it('verifies consistent SEO metadata, single H1, and unified navigation across all pages', () => {
    for (const file of htmlFiles) {
      const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
      const h1Count = (html.match(/<h1\b/gi) || []).length;
      assert.equal(h1Count, 1, `${file} should have exactly 1 <h1>, found ${h1Count}`);
      assert.match(html, /<link[^>]+rel="canonical"/i, `${file} missing canonical link`);
      assert.match(html, /<meta[^>]+property="og:title"/i, `${file} missing og:title`);
      assert.match(html, /<link[^>]+rel="manifest"/i, `${file} missing webmanifest`);
      for (const navPath of ['/schools', '/curriculum', '/assignments', '/games', '/merch', '/projects', '/portal']) {
        assert.ok(html.includes(`href="${navPath}"`), `${file} missing unified nav link ${navPath}`);
      }
    }
  });

  it('verifies all inline scripts are allowlisted by SHA-256 hash in server.js and no inline event handlers exist', () => {
    for (const file of htmlFiles) {
      const noComments = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
      const eventHandlers = noComments.match(/\son[a-z]+\s*=/gi) || [];
      assert.deepEqual(eventHandlers, [], `${file} contains inline event handler(s)`);
      for (const m of noComments.matchAll(/<script(?![^>]*src=)(?![^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/gi)) {
        const hash = crypto.createHash('sha256').update(m[1], 'utf8').digest('base64');
        assert.ok(
          serverSource.includes(`sha256-${hash}`),
          `Inline script in ${file} has hash sha256-${hash} missing from server.js CSP`
        );
      }
    }
  });

  it('verifies merch.html, assignments.html, schools.html, and privacy.html have no placeholders and zero exposed Google Drive links exist', () => {
    const merchHtml = fs.readFileSync(path.join(ROOT, 'merch.html'), 'utf8');
    assert.ok(!merchHtml.includes('Swap in your final print-on-demand links'));

    const assignHtml = fs.readFileSync(path.join(ROOT, 'assignments.html'), 'utf8');
    assert.ok(assignHtml.includes('4-question check'));
    assert.ok(!assignHtml.includes('5-question check'));

    const schoolsHtml = fs.readFileSync(path.join(ROOT, 'schools.html'), 'utf8');
    assert.ok(schoolsHtml.includes('Kinetic Edu LLC'));
    assert.ok(schoolsHtml.includes('Pre-Ship Quality Tested'));
    assert.ok(schoolsHtml.includes('Full Post-Shipping Support'));
    assert.ok(!schoolsHtml.includes('[TBD'));
    assert.ok(!schoolsHtml.includes('[PLACEHOLDER'));
    assert.ok(!schoolsHtml.includes('Connecticut'));

    const privacyHtml = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
    assert.ok(!privacyHtml.includes('v1 (draft)'));
    assert.ok(privacyHtml.includes('Firebase Authentication'));

    // P0 regression guard: never expose internal Google Drive links in public HTML or JS
    const publicJs = fs.readdirSync(path.join(ROOT, 'assets/js')).map((f) => path.join('assets/js', f));
    for (const rel of [...htmlFiles, ...publicJs]) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(!content.includes('drive.google.com'), `Public file ${rel} must not contain internal Google Drive URLs`);
    }
  });
});

describe('Client-Side & Firestore Security Regressions', () => {
  it('ensures games.js fails closed on verification errors and requires emailVerified', () => {
    const src = fs.readFileSync(path.join(ROOT, 'assets/js/games.js'), 'utf8');
    assert.match(src, /!user\s*\|\|\s*!user\.emailVerified/);
    assert.match(src, /catch\s*\{\s*elLocked\.hidden\s*=\s*false;\s*elUnlocked\.hidden\s*=\s*true;/);
  });

  it('supports any-email sign-in, account creation, password reset, and email verification gate', () => {
    const fbSrc = fs.readFileSync(path.join(ROOT, 'assets/js/kinetic-firebase.js'), 'utf8');
    for (const fn of ['signUpWithEmail', 'signInWithEmail', 'resendVerificationEmail', 'resetPassword', 'refreshAuthUser', 'friendlyAuthError']) {
      assert.ok(fbSrc.includes(`export async function ${fn}`) || fbSrc.includes(`export function ${fn}`), `Missing ${fn} export`);
    }
    assert.match(fbSrc, /getIdToken\(true\)/, 'refreshAuthUser should force ID token refresh after verification');

    const portalHtml = fs.readFileSync(path.join(ROOT, 'portal.html'), 'utf8');
    assert.ok(portalHtml.includes('id="email-auth-form"'));
    assert.ok(portalHtml.includes('id="portal-verify-email"'));
    assert.ok(portalHtml.includes('id="btn-forgot-password"'));

    const portalJs = fs.readFileSync(path.join(ROOT, 'assets/js/portal.js'), 'utf8');
    assert.match(portalJs, /if\s*\(!user\.emailVerified\)/);

    const gamesHtml = fs.readFileSync(path.join(ROOT, 'games.html'), 'utf8');
    assert.ok(gamesHtml.includes('id="games-email-form"'));
  });

  it('ensures firestore.rules enforces verified deletes, email ownership, null-doc get guards, and bounded list limits', () => {
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    assert.match(rules, /allow read, write: if false;/);
    const deleteLines = rules.split('\n').filter((l) => l.includes('allow delete:'));
    assert.ok(deleteLines.length >= 5);
    for (const line of deleteLines) {
      assert.ok(
        line.includes('isVerified()') || line.includes('isAdmin()'),
        `Delete rule missing verification check: ${line.trim()}`
      );
    }
    const emailMatches = rules.match(/incoming\(\)\.email == request\.auth\.token\.email/g) || [];
    assert.ok(emailMatches.length >= 3, 'Expected email ownership checks on families, bookings, and merchRequests');
    const listLimits = rules.match(/request\.query\.limit <= 100/g) || [];
    assert.ok(listLimits.length >= 5, 'Expected bounded query limits on all list rules');
    assert.ok(rules.includes('resource == null') && rules.includes('resource != null'), 'Expected null-resource guards on deterministic-ID gets');
  });

  it('passes ESLint Firebase security rules validation', () => {
    const out = execFileSync('npx', ['eslint', 'firestore.rules'], { cwd: ROOT, encoding: 'utf8' });
    assert.ok(typeof out === 'string');
  });
});

describe('Assessment Engine Profiles', () => {
  it('runs all 19 starting-point assessment profiles without errors', () => {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'docs/run-assessment-tests.js')], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    const lines = out.trim().split('\n');
    assert.equal(lines.length, 19);
    for (const id of ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'F13']) {
      assert.ok(lines.some((l) => l.startsWith(`${id} |`)), `Missing profile output for ${id}`);
    }
  });
});

describe('Cloudflare Pages Static Build & _headers', () => {
  it('builds allowlisted dist/ output without leaking internal repository files', async () => {
    const { buildStaticSite, PUBLIC_ROOT_FILES } = await import('../scripts/build-static.js');
    const tmpOut = path.join(ROOT, 'dist');
    buildStaticSite(tmpOut);

    for (const file of PUBLIC_ROOT_FILES) {
      assert.ok(fs.existsSync(path.join(tmpOut, file)), `dist/ missing public file ${file}`);
    }
    assert.ok(fs.existsSync(path.join(tmpOut, 'assets/css/styles.css')));
    assert.ok(fs.existsSync(path.join(tmpOut, 'assets/js/portal.js')));

    for (const privatePath of ['server.js', 'package.json', 'firestore.rules', 'security_spec.md', '.env.example', 'docs', 'emails', 'tests', 'src', 'scripts']) {
      assert.ok(!fs.existsSync(path.join(tmpOut, privatePath)), `dist/ must not expose ${privatePath}`);
    }
  });

  it('keeps Cloudflare _headers strict CSP synced with all inline script SHA-256 hashes', () => {
    const headersFile = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8');
    const cspLine = headersFile.split('\n').find((l) => l.trim().startsWith('Content-Security-Policy:')) || '';
    assert.ok(cspLine, '_headers missing Content-Security-Policy');
    const scriptSrc = (cspLine.match(/script-src ([^;]+)/) || [])[1] || '';
    assert.ok(!scriptSrc.includes("'unsafe-inline'"), '_headers script-src must not allow unsafe-inline');
    assert.ok(!scriptSrc.includes("'unsafe-eval'"), '_headers script-src must not allow unsafe-eval');

    const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
    for (const file of htmlFiles) {
      const noComments = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
      for (const m of noComments.matchAll(/<script(?![^>]*src=)(?![^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/gi)) {
        const hash = crypto.createHash('sha256').update(m[1], 'utf8').digest('base64');
        assert.ok(headersFile.includes(`sha256-${hash}`), `_headers missing CSP hash sha256-${hash} for ${file}`);
      }
    }
  });
});

describe('Members-only game engine', () => {
  const token = (claims) => `e30.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.c2ln`;
  const good = token({ user_id: 'family1', email_verified: true });
  const profile = (memberStatus) => Response.json({ fields: { memberStatus: { stringValue: memberStatus } } });

  async function ask(authorization, answer) {
    const asked = [];
    const app = createApp({ memberFetch: async (url, init) => { asked.push([url, init.headers.Authorization]); return answer(); } });
    const srv = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    try {
      const res = await fetch(`http://127.0.0.1:${srv.address().port}/api/endless-canopy`, { headers: authorization ? { authorization } : {} });
      return { res, asked, body: Buffer.from(await res.arrayBuffer()) };
    } finally {
      await new Promise((resolve) => srv.close(resolve));
    }
  }

  it('gives the engine to an active member, after Firestore has accepted their token', async () => {
    const { res, asked, body } = await ask(`Bearer ${good}`, () => profile('active'));
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control'), /private, no-store/);
    assert.equal(body.subarray(0, 4).toString('latin1'), '\0asm');
    assert.ok(asked[0][0].startsWith('https://firestore.googleapis.com/v1/projects/') && asked[0][0].endsWith('/documents/families/family1'));
    assert.equal(asked[0][1], `Bearer ${good}`);
  });

  it('refuses everyone else', async () => {
    const no = [
      ['no token', undefined, () => profile('active'), 401],
      ['not a token', 'Bearer hello', () => profile('active'), 401],
      ['path tricks in the user id', `Bearer ${token({ user_id: '../sessions/x', email_verified: true })}`, () => profile('active'), 401],
      ['forged or expired token', `Bearer ${good}`, () => Response.json({}, { status: 401 }), 401],
      ['rules say no', `Bearer ${good}`, () => Response.json({}, { status: 403 }), 401],
      ['unverified email', `Bearer ${token({ user_id: 'family1', email_verified: false })}`, () => profile('active'), 403],
      ['no family profile', `Bearer ${good}`, () => Response.json({}, { status: 404 }), 403],
      ['paused member', `Bearer ${good}`, () => profile('paused'), 403],
      ['Firestore trouble', `Bearer ${good}`, () => Response.json({}, { status: 500 }), 503],
      ['no connection', `Bearer ${good}`, () => { throw new Error('offline'); }, 503],
    ];
    for (const [name, auth, answer, status] of no) {
      const { res, body } = await ask(auth, answer);
      assert.equal(res.status, status, name);
      assert.ok(!body.includes('\0asm'), name);
    }
  });

  it('never publishes the engine with the public files', async () => {
    const { buildStaticSite } = await import('../scripts/build-static.js');
    const files = fs.readdirSync(buildStaticSite(path.join(ROOT, 'dist')), { recursive: true }).map(String);
    assert.deepEqual(files.filter((f) => /\.wasm$|engine\.bin$|^games\//.test(f)), []);
    for (const route of ['/games/endless-canopy/engine.bin', '/assets/games/endless-canopy.wasm']) {
      assert.equal((await fetch(`${baseUrl}${route}`)).status, 404, route);
    }
  });
});
