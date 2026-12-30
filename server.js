import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { checkMember, ENGINE_HEADERS } from './shared/member-gate.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_FILES = new Map([
  ['/', { file: 'index.html', type: 'text/html; charset=utf-8' }],
  ['/index.html', { file: 'index.html', type: 'text/html; charset=utf-8' }],
  ['/start.html', { file: 'start.html', type: 'text/html; charset=utf-8' }],
  ['/start', { file: 'start.html', type: 'text/html; charset=utf-8' }],
  ['/projects.html', { file: 'projects.html', type: 'text/html; charset=utf-8' }],
  ['/projects', { file: 'projects.html', type: 'text/html; charset=utf-8' }],
  ['/homeschool.html', { file: 'homeschool.html', type: 'text/html; charset=utf-8' }],
  ['/homeschool', { file: 'homeschool.html', type: 'text/html; charset=utf-8' }],
  ['/privacy.html', { file: 'privacy.html', type: 'text/html; charset=utf-8' }],
  ['/privacy', { file: 'privacy.html', type: 'text/html; charset=utf-8' }],
  ['/thank-you.html', { file: 'thank-you.html', type: 'text/html; charset=utf-8' }],
  ['/thank-you', { file: 'thank-you.html', type: 'text/html; charset=utf-8' }],
  ['/build-day.html', { file: 'build-day.html', type: 'text/html; charset=utf-8' }],
  ['/build-day', { file: 'build-day.html', type: 'text/html; charset=utf-8' }],
  ['/curriculum.html', { file: 'curriculum.html', type: 'text/html; charset=utf-8' }],
  ['/curriculum', { file: 'curriculum.html', type: 'text/html; charset=utf-8' }],
  ['/portal.html', { file: 'portal.html', type: 'text/html; charset=utf-8' }],
  ['/portal', { file: 'portal.html', type: 'text/html; charset=utf-8' }],
  ['/games.html', { file: 'games.html', type: 'text/html; charset=utf-8' }],
  ['/games', { file: 'games.html', type: 'text/html; charset=utf-8' }],
  ['/endless-canopy.html', { file: 'endless-canopy.html', type: 'text/html; charset=utf-8' }],
  ['/endless-canopy', { file: 'endless-canopy.html', type: 'text/html; charset=utf-8' }],
  ['/assignments.html', { file: 'assignments.html', type: 'text/html; charset=utf-8' }],
  ['/assignments', { file: 'assignments.html', type: 'text/html; charset=utf-8' }],
  ['/merch.html', { file: 'merch.html', type: 'text/html; charset=utf-8' }],
  ['/merch', { file: 'merch.html', type: 'text/html; charset=utf-8' }],
  ['/schools.html', { file: 'schools.html', type: 'text/html; charset=utf-8' }],
  ['/schools', { file: 'schools.html', type: 'text/html; charset=utf-8' }],
  ['/kit-specs.html', { file: 'kit-specs.html', type: 'text/html; charset=utf-8' }],
  ['/kit-specs', { file: 'kit-specs.html', type: 'text/html; charset=utf-8' }],
  ['/sample-lesson.html', { file: 'sample-lesson.html', type: 'text/html; charset=utf-8' }],
  ['/sample-lesson', { file: 'sample-lesson.html', type: 'text/html; charset=utf-8' }],
  ['/terms.html', { file: 'terms.html', type: 'text/html; charset=utf-8' }],
  ['/terms', { file: 'terms.html', type: 'text/html; charset=utf-8' }],
  ['/shipping', { file: 'terms.html', type: 'text/html; charset=utf-8' }],
  ['/returns', { file: 'terms.html', type: 'text/html; charset=utf-8' }],
  ['/about.html', { file: 'about.html', type: 'text/html; charset=utf-8' }],
  ['/about', { file: 'about.html', type: 'text/html; charset=utf-8' }],
  ['/firebase-applet-config.json', { file: 'firebase-applet-config.json', type: 'application/json; charset=utf-8', cache: 'no-store' }],
  ['/404.html', { file: '404.html', type: 'text/html; charset=utf-8' }],
  ['/robots.txt', { file: 'robots.txt', type: 'text/plain; charset=utf-8', cache: 'public, max-age=3600' }],
  ['/sitemap.xml', { file: 'sitemap.xml', type: 'application/xml; charset=utf-8', cache: 'public, max-age=3600' }],
  ['/site.webmanifest', { file: 'site.webmanifest', type: 'application/manifest+json; charset=utf-8', cache: 'public, max-age=3600' }],
]);

// SHA-256 hashes of the two minimal inline bootstrap scripts (js class flag + 404 base helper)
// so Content-Security-Policy blocks arbitrary inline script injection without 'unsafe-inline'.
const INLINE_SCRIPT_HASHES = [
  "'sha256-G50p3OQJdzmNSHgmrckkRv9E5DVGNkEspwW0gLrWXBE='",
  "'sha256-tToyI98uj7JWcHVhurVvN7z8LjfosYrnj39qBHL4V+s='",
];

// Pages that run a WebAssembly game. Only these may compile WebAssembly; JavaScript eval stays blocked.
const WASM_PAGES = new Set(['/endless-canopy', '/endless-canopy.html']);

function buildContentSecurityPolicy({ wasm = false } = {}) {
  const frameAncestors = process.env.CSP_FRAME_ANCESTORS || "'self'";
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self' https://formspree.io https://docs.google.com",
    `frame-ancestors ${frameAncestors}`,
    `script-src 'self'${wasm ? " 'wasm-unsafe-eval'" : ''} ${INLINE_SCRIPT_HASHES.join(' ')} https://www.gstatic.com https://apis.google.com https://accounts.google.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.googleusercontent.com https://www.google.com/images/cleardot.gif",
    "font-src 'self'",
    "media-src 'self'",
    "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss://*.firebaseio.com https://formspree.io",
    "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://docs.google.com",
  ].join('; ');
}

export function createApp({ memberFetch = fetch } = {}) {
  const app = express();
  const cspHeader = buildContentSecurityPolicy();
  const wasmCspHeader = buildContentSecurityPolicy({ wasm: true });

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Enforce strict HTTP security headers on every response
  app.use((req, res, next) => {
    res.setHeader('Content-Security-Policy', WASM_PAGES.has(req.path) ? wasmCspHeader : cspHeader);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!process.env.CSP_FRAME_ANCESTORS) {
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    }
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()');
    // Required so Firebase Google signInWithPopup can communicate across windows while keeping COOP protection
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Restrict this static + client-side Firebase app to read-only HTTP methods
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      return res.status(405).type('text/plain; charset=utf-8').send('Method Not Allowed');
    }
    return next();
  });

  // Endless Canopy engine: members only. Same check as functions/api/endless-canopy.js on Cloudflare.
  app.get('/api/endless-canopy', async (req, res) => {
    const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8'));
    const member = await checkMember(req.headers.authorization, config, memberFetch);
    if (!member.ok) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(member.status).json({ error: member.error });
    }
    res.set(ENGINE_HEADERS);
    return res.send(fs.readFileSync(path.join(__dirname, 'games/endless-canopy/engine.bin')));
  });

  // Serve static assets (CSS, JS, fonts, images, videos, captions, vendor libraries)
  app.use(
    '/assets',
    express.static(path.join(__dirname, 'assets'), {
      dotfiles: 'ignore',
      index: false,
      fallthrough: false,
      setHeaders(res, filePath) {
        if (filePath.endsWith('.vtt')) {
          res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
        }
        if (filePath.includes(`${path.sep}fonts${path.sep}`) || filePath.includes(`${path.sep}vendor${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (filePath.endsWith('.css') || filePath.endsWith('.js')) {
          res.setHeader('Cache-Control', 'public, no-cache');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
      },
    })
  );

  // Serve only explicitly allowlisted public root files and HTML pages
  app.get('*', (req, res) => {
    const entry = PUBLIC_FILES.get(req.path);
    if (entry) {
      res.type(entry.type);
      res.setHeader('Cache-Control', entry.cache || 'no-cache');
      return res.sendFile(path.join(__dirname, entry.file));
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).type('text/html; charset=utf-8').sendFile(path.join(__dirname, '404.html'));
  });

  // Handle missing files under /assets and unexpected errors without leaking stack traces
  app.use((err, _req, res, _next) => {
    if (err && (err.status === 404 || err.statusCode === 404)) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).type('text/html; charset=utf-8').sendFile(path.join(__dirname, '404.html'));
    }
    if (err && (err.status === 400 || err.statusCode === 400)) {
      return res.status(400).type('text/plain; charset=utf-8').send('Bad Request');
    }
    console.error('Unhandled server error:', err?.message || err);
    return res.status(500).type('text/plain; charset=utf-8').send('Internal Server Error');
  });

  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = '0.0.0.0';
  const app = createApp();
  app.listen(PORT, HOST, () => {
    console.log(`Kinetic Edu server listening on http://${HOST}:${PORT}`);
  });
}

