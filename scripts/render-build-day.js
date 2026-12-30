// Copies the participation agreement from shared/build-day-agreement.js into build-day.html,
// between the agreement:start and agreement:end markers. Run: node scripts/render-build-day.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGREEMENT_TITLE, AGREEMENT_INTRO, AGREEMENT_EVENT, AGREEMENT_ITEMS, AGREEMENT_CLOSING } from '../shared/build-day-agreement.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'build-day.html');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderAgreement() {
  const items = AGREEMENT_ITEMS.map((it) =>
    `<li${it.suggested ? ' data-suggested' : ''}><strong>${esc(it.title)}</strong> ${esc(it.body)}</li>`).join('\n');
  return [
    '<!-- agreement:start (generated from shared/build-day-agreement.js; do not edit by hand) -->',
    `<h2>2. ${esc(AGREEMENT_TITLE)}</h2>`,
    `<p>${esc(AGREEMENT_INTRO)}</p>`,
    `<p><strong>Event:</strong> ${esc(AGREEMENT_EVENT)}</p>`,
    '<ol class="bd__agreement" id="bd-agreement">',
    items,
    '</ol>',
    `<p>${esc(AGREEMENT_CLOSING)}</p>`,
    '<!-- agreement:end -->',
  ].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = fs.readFileSync(file, 'utf8');
  const re = /<!-- agreement:start[\s\S]*?<!-- agreement:end -->/;
  if (!re.test(html)) throw new Error('agreement markers not found in build-day.html');
  fs.writeFileSync(file, html.replace(re, renderAgreement()));
  console.log('build-day.html agreement updated');
}
