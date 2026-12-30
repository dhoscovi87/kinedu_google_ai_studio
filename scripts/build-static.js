// Builds a clean, allowlisted static output directory (dist/) for Cloudflare Pages.
// Prevents internal repo files (server.js, firestore.rules, emails/, docs/, tests/, etc.)
// from ever being published publicly.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

export const PUBLIC_ROOT_FILES = [
  'index.html',
  'start.html',
  'projects.html',
  'homeschool.html',
  'privacy.html',
  'thank-you.html',
  'build-day.html',
  'curriculum.html',
  'portal.html',
  'games.html',
  'endless-canopy.html',
  'kinetic-galaxy.html',
  'assignments.html',
  'merch.html',
  'schools.html',
  'kit-specs.html',
  'sample-lesson.html',
  'terms.html',
  'about.html',
  '404.html',
  'robots.txt',
  'sitemap.xml',
  'site.webmanifest',
  'firebase-applet-config.json',
  '_headers',
  '_redirects',
];

export function buildStaticSite(outDir = path.join(ROOT, 'dist')) {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  for (const rel of PUBLIC_ROOT_FILES) {
    const src = path.join(ROOT, rel);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required public file: ${rel}`);
    }
    fs.copyFileSync(src, path.join(outDir, rel));
  }

  fs.cpSync(path.join(ROOT, 'assets'), path.join(outDir, 'assets'), {
    recursive: true,
    filter: (srcPath) => !path.basename(srcPath).startsWith('.'),
  });

  return outDir;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const outDir = buildStaticSite();
  console.log(`Built allowlisted Cloudflare Pages output in ${path.relative(ROOT, outDir)}/ (${PUBLIC_ROOT_FILES.length} root files + assets/)`);
}
