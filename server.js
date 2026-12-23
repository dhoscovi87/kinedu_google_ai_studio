import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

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
  ['/curriculum.html', { file: 'curriculum.html', type: 'text/html; charset=utf-8' }],
  ['/curriculum', { file: 'curriculum.html', type: 'text/html; charset=utf-8' }],
  ['/portal.html', { file: 'portal.html', type: 'text/html; charset=utf-8' }],
  ['/portal', { file: 'portal.html', type: 'text/html; charset=utf-8' }],
  ['/games.html', { file: 'games.html', type: 'text/html; charset=utf-8' }],
  ['/games', { file: 'games.html', type: 'text/html; charset=utf-8' }],
  ['/assignments.html', { file: 'assignments.html', type: 'text/html; charset=utf-8' }],
  ['/assignments', { file: 'assignments.html', type: 'text/html; charset=utf-8' }],
  ['/merch.html', { file: 'merch.html', type: 'text/html; charset=utf-8' }],
  ['/merch', { file: 'merch.html', type: 'text/html; charset=utf-8' }],
  ['/firebase-applet-config.json', { file: 'firebase-applet-config.json', type: 'application/json; charset=utf-8' }],
  ['/404.html', { file: '404.html', type: 'text/html; charset=utf-8' }],
  ['/robots.txt', { file: 'robots.txt', type: 'text/plain; charset=utf-8' }],
  ['/sitemap.xml', { file: 'sitemap.xml', type: 'application/xml; charset=utf-8' }],
  ['/site.webmanifest', { file: 'site.webmanifest', type: 'application/manifest+json; charset=utf-8' }],
]);

app.disable('x-powered-by');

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
    },
  })
);

// Serve only explicitly allowlisted public root files and HTML pages
app.get('*', (req, res) => {
  const entry = PUBLIC_FILES.get(req.path);
  if (entry) {
    res.type(entry.type);
    return res.sendFile(path.join(__dirname, entry.file));
  }
  return res.status(404).type('text/html; charset=utf-8').sendFile(path.join(__dirname, '404.html'));
});

// Handle missing files under /assets with the branded 404 page
app.use((err, _req, res, next) => {
  if (err && err.status === 404) {
    return res.status(404).type('text/html; charset=utf-8').sendFile(path.join(__dirname, '404.html'));
  }
  return next(err);
});

app.listen(PORT, HOST, () => {
  console.log(`Kinetic Edu server listening on http://${HOST}:${PORT}`);
});
