/* Re-runs the sample profiles through the real scoring code in assets/js/assessment.js.
   Usage (from the site folder):
     node docs/run-assessment-tests.js           prints the results table
     node docs/run-assessment-tests.js --write   rewrites docs/assessment-test-cases.md
   Edit CONFIG in assessment.js, run this, and read the new expected values before you publish. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const assessmentPath = path.join(__dirname, '..', 'assets', 'js', 'assessment.js');
const sandbox = { module: { exports: {} }, exports: {}, console };
vm.runInNewContext(fs.readFileSync(assessmentPath, 'utf8'), sandbox, { filename: assessmentPath });
var A = sandbox.module.exports;
var C = A.CONFIG;

function kid(o) { return Object.assign({ k1: [null, null, null], k2: null, k3: [null, null], k4: null, k5: null, k6: { done: false, tries: 0, readAloud: false }, k7: [], k8: [], k9: '' }, o); }
function par(o) { return Object.assign({ p1: [], p2: '', p3: [], p4: '', p5: '', p6: '', p7: '', p8: [], p9: '', p10: '' }, o); }
function quick(band, exp, interests, format, hours) { return { mode: 'quick', ageBand: band, experience: exp, interests: interests, format: format, hours: hours }; }
function full(age, k, p) { return { mode: 'full', age: age, k: kid(k), p: par(p) }; }

var PROFILES = [
  ['Q1', 'Quick, ages 5-7, new to robots', quick('5-7', 'none', ['animals', 'art'], 'saturday', 'suggest')],
  ['Q2', 'Quick, ages 5-7, codes on their own (Little Builders cap)', quick('5-7', 'own', ['cars'], 'saturday', '2')],
  ['Q3', 'Quick, ages 8-12, some block coding', quick('8-12', 'some', ['animals', 'space'], 'saturday', 'suggest')],
  ['Q4', 'Quick, ages 8-12, codes on their own, wants an after-school club', quick('8-12', 'own', ['games', 'ai', 'sports'], 'afterschool', '3-4')],
  ['Q5', 'Quick, ages 13-14, new to robots', quick('13-14', 'none', ['chemistry', 'music'], 'saturday', 'suggest')],
  ['Q6', 'Quick, ages 13-14, codes on their own, format not sure', quick('13-14', 'own', ['ai', 'cars'], 'unsure', '3-4')],
  ['F1', 'Full, age 6, short focus, traditional school, Saturday mornings',
    full(6, { k1: [1, 1, 1], k2: 1, k3: [1, 1], k6: { done: true, tries: 1, readAloud: false }, k7: ['none'], k8: ['animals', 'art', 'nature'] },
         { p1: ['confidence', 'creativity'], p2: 'traditional', p3: ['sat-am'], p4: '1', p5: '15', p8: ['none'], p9: 'suggest' })],
  ['F2', 'Full, age 5, needed second tries, no prior experience',
    full(5, { k1: [null, null, null], k2: 2, k3: [2, 2], k7: ['none'], k8: ['space', 'robots', 'cars'] },
         { p1: ['confidence'], p2: 'traditional', p3: ['sat-pm'], p4: 'suggest', p5: '30', p8: ['none'], p9: 'unsure' })],
  ['F3', 'Full, age 6, low points but solved two puzzles (K1 rule lifts the start)',
    full(6, { k1: [1, 2, null], k2: 2, k3: [2, 2], k7: ['legoi'], k8: ['cars', 'building', 'music'] },
         { p1: ['coding'], p2: 'traditional', p3: ['sat-am'], p4: '2', p5: '30', p8: ['none'], p9: 'suggest' })],
  ['F4', 'Full, age 7, strong play activity plus Scratch (early micro:bit flag)',
    full(7, { k1: [1, 1, 2], k2: 1, k3: [1, 1], k4: 1, k5: 1, k6: { done: true, tries: 1, readAloud: false }, k7: ['robotkit', 'scratch'], k8: ['robots', 'games', 'space'] },
         { p1: ['coding', 'ai'], p2: 'traditional', p3: ['sat-am', 'sat-pm'], p4: '2', p5: '45', p8: ['scratch'], p9: 'suggest' })],
  ['F5', 'Full, age 9, mid-range points, LEGO robotics experience (Sense)',
    full(9, { k1: [1, 2, null], k2: 1, k3: [1, 2], k4: 2, k5: 1, k6: { done: true, tries: 2, readAloud: false }, k7: ['legoi', 'legoo'], k8: ['sports', 'music', 'puzzles'], k9: 'buddy' },
         { p1: ['teamwork', 'screens'], p2: 'traditional', p3: ['weekday-after', 'sat-am'], p4: '2', p5: '30', p6: 'encourage', p7: 'small', p8: ['lego'], p9: 'suggest' })],
  ['F6', 'Full, age 10, a few points, read-aloud used on K6',
    full(10, { k1: [2, null, null], k2: null, k3: [1, null], k4: 1, k5: null, k6: { done: true, tries: 1, readAloud: true }, k7: ['minecraft'], k8: ['chemistry', 'animals', 'nature'], k9: 'solo' },
         { p1: ['creativity'], p2: 'other', p3: ['sat-am'], p4: '1', p5: '30', p6: 'help', p7: 'warm', p8: ['none'], p9: 'suggest' })],
  ['F7', 'Full, age 11, top points plus Python (Think, confirm at the checkpoint)',
    full(11, { k1: [1, 1, 1], k2: 1, k3: [1, 1], k4: 1, k5: 1, k6: { done: true, tries: 1, readAloud: false }, k7: ['robotkit', 'scratch', 'minecraft'], k8: ['ai', 'robots', 'games'].filter(function (x) { return x !== 'ai'; }).concat(['puzzles']), k9: 'either' },
         { p1: ['ai', 'competition'], p2: 'traditional', p3: ['sat-am'], p4: '3-4', p5: '45', p6: 'tinker', p7: 'crowd', p8: ['python', 'competition'], p9: 'suggest' })],
  ['F8', 'Full, age 11, same play activity as F7 but parent chooses Build (more than one level away)',
    full(11, { k1: [1, 1, 1], k2: 1, k3: [1, 1], k4: 1, k5: 1, k6: { done: true, tries: 1, readAloud: false }, k7: ['robotkit', 'scratch', 'minecraft'], k8: ['robots', 'games', 'puzzles'], k9: 'either' },
         { p1: ['confidence'], p2: 'traditional', p3: ['sat-am'], p4: '2', p5: '30', p8: ['python'], p9: 'build' })],
  ['F9', 'Full, age 8, homeschool, weekday daytime, 3-4 hours asked but focus caps it',
    full(8, { k1: [1, 1, null], k2: 1, k3: [1, 1], k4: 1, k5: 2, k6: { done: true, tries: 1, readAloud: false }, k7: ['legoi'], k8: ['space', 'robots', 'art'], k9: 'solo' },
         { p1: ['homeschool', 'coding'], p2: 'homeschool', p3: ['weekday-day', 'sat-am'], p4: '3-4', p5: '30', p8: ['scratch'], p9: 'code' })],
  ['F10', 'Full, age 13, few points (Pro Track phase 1, Robot Engineers noted)',
    full(13, { k1: [1, null, null], k2: 2, k3: [1, 2], k4: 2, k5: 2, k6: { done: true, tries: 2, readAloud: false }, k7: ['legoi'], k8: ['cars', 'sports', 'music'], k9: 'solo' },
         { p1: ['competition'], p2: 'traditional', p3: ['sat-am'], p4: '2', p5: '45', p8: ['none'], p9: 'suggest' })],
  ['F11', 'Full, age 14, Python experience lifts the start to phase 3',
    full(14, { k1: [1, 1, 1], k2: 1, k3: [1, 1], k4: 1, k5: 1, k6: { done: true, tries: 1, readAloud: false }, k7: ['robotkit'], k8: ['ai', 'games', 'cars'].filter(function (x) { return x !== 'ai'; }).concat(['robots']), k9: 'solo' },
         { p1: ['coding', 'competition'], p2: 'traditional', p3: ['weekday-after'], p4: '3-4', p5: '45', p8: ['python'], p9: 'suggest' })],
  ['F12', 'Full, age 15 (we will check fit and reply)',
    full(15, { k1: [1, 1, null], k2: 1, k3: [1, 1], k4: 1, k5: 1, k6: { done: true, tries: 1, readAloud: false }, k7: ['marble'], k8: ['space', 'robots', 'puzzles'] },
         { p1: ['ai'], p2: 'traditional', p3: ['sat-pm'], p4: 'suggest', p5: '45', p8: ['microbit'], p9: 'suggest' })],
  ['F13', 'Full, "Under 5" age option (we will check fit and reply)',
    full(4, { k1: [1, null, null], k2: 1, k3: [2, 2], k7: ['none'], k8: ['animals', 'music', 'nature'] },
         { p1: ['confidence'], p2: 'other', p3: ['sat-am'], p4: 'suggest', p5: '15', p8: ['none'], p9: 'suggest' })]
];

function names(ids) { return ids.map(function (i) { return (C.INTERESTS.filter(function (x) { return x.id === i; })[0] || { label: i }).label; }).join(', '); }
function run(p) {
  var r = A.computeResult(p[2]), v = A.view(r, {});
  return { id: p[0], title: p[1], ans: p[2], r: r, v: v };
}
var rows = PROFILES.map(run);

function fmtFormat(x) { return x.formatName + (x.formatOpen ? ' (open now)' : ' (coming soon)') + (x.alsoFits.length ? '; also fits ' + x.alsoFits.map(function (f) { return C.FORMATS[f].name; }).join(', ') : ''); }
function hoursTxt(b) { return C.BLOCKS[b].hours + ' hrs/week (' + C.BLOCKS[b].name + ')'; }
function pathTxt(v) { return v.next.map(function (g) { return g.label; }).join(' -> '); }

if (process.argv.indexOf('--write') < 0) {
  rows.forEach(function (x) { console.log(x.id, '|', x.r.krp === null ? 'quick' : 'KRP ' + x.r.krp + ' PEP ' + x.r.pep + ' RI ' + x.r.ri, '|', x.v.pathwayName, '|', x.v.rung.label, '|', fmtFormat(x.v), '|', hoursTxt(x.v.block), '|', x.v.theme.title); });
  process.exit(0);
}

var md = [];
md.push('# Starting-point assessment: test cases');
md.push('');
md.push('Generated by running the real scoring code (`assets/js/assessment.js`, `assessment_version` ' + C.VERSION + ') with node. Do not edit the results by hand. After you change `CONFIG` in `assessment.js`, run:');
md.push('');
md.push('```');
md.push('node docs/run-assessment-tests.js --write');
md.push('```');
md.push('');
md.push('Rules these cases exercise (spec section 9.5, with the owner overrides: age bands 5-7 / 8-12 / 13-14):');
md.push('- Kid Readiness Points (KRP) = K1 to K7, range 0-13. Parent Experience Points (PEP) = the highest single experience (none 0, Scratch or LEGO robotics 1, micro:bit or Arduino 2, Python or competitions 3). Readiness Index (RI) = KRP + PEP, range 0-16.');
md.push('- Ages under 7 skip K4 and K5 (0 points). K6 is not counted under age 7. Ages 5-7 use the Junior K1 to K3.');
md.push('- Little Builders: RI 0-4 Build 1.1; RI 5-8 or K1 of 2 or more Code 2.1; RI 9 or more Code 2.2 plus an early micro:bit flag. Robot Engineers: RI 0-4 Build 1.1; 5-8 Code 2.1; 9-12 Sense 3.1; 13-16 Think 4.1 plus a "confirm at the checkpoint" flag. Cutebot Pro Track: RI 0-7 phase 1; 8-12 phase 2; 13 or more, or Python experience, phase 3.');
md.push('- The parent\'s choice (P9) always wins on the page. More than one level away from the suggestion adds a lab-lead flag.');
md.push('- Hours: the parent\'s choice, or by age when "suggest" (5-7 Spark, 8-12 Superpower, 13-14 Superpower). The focus answer caps it (about 15 minutes: Spark; about 30: Superpower; 45 or more: no cap).');
md.push('- Quick mode: experience sets the start (never = Build 1.1 or phase 1; some = Code 2.1 or phase 2; own = Sense 3.1 or phase 3), and Little Builders cap at Code 2.1.');
md.push('- Only Saturday Labs are open now. Any other suggested format is labelled "coming soon".');
md.push('');
md.push('## Summary');
md.push('');
md.push('| ID | Profile | Points | Pathway | Starting point | Lab-lead flags | Format | Recommended hours | Project theme | Next 3 on the path |');
md.push('|---|---|---|---|---|---|---|---|---|---|');
rows.forEach(function (x) {
  var pts = x.r.krp === null ? 'quick (no points)' : 'KRP ' + x.r.krp + ', PEP ' + x.r.pep + ', RI ' + x.r.ri;
  md.push('| ' + [x.id, x.title, pts, x.v.pathwayName, x.v.rung.label + (x.r.parentChoiceRung ? ' (parent chose)' : ''), x.r.flags.join(', ') || 'none', fmtFormat(x.v), hoursTxt(x.v.block) + (x.r.hours.capped ? ', capped by focus' : ''), x.v.theme.title, pathTxt(x.v)].join(' | ') + ' |');
});
md.push('');
md.push('## Exact inputs and outputs');
rows.forEach(function (x) {
  md.push('');
  md.push('### ' + x.id + '. ' + x.title);
  md.push('');
  md.push('Inputs (this exact object goes to `computeResult`):');
  md.push('');
  md.push('```json');
  md.push(JSON.stringify(x.ans));
  md.push('```');
  md.push('');
  if (x.r.points) md.push('- Points: K1 ' + x.r.points.k1 + ', K2 ' + x.r.points.k2 + ', K3 ' + x.r.points.k3 + ', K4 ' + x.r.points.k4 + ', K5 ' + x.r.points.k5 + ', K6 ' + x.r.points.k6 + ', K7 ' + x.r.points.k7 + ' = KRP ' + x.r.krp + '; PEP ' + x.r.pep + '; RI ' + x.r.ri);
  md.push('- Pathway: ' + x.v.pathwayName + (x.r.checkFit ? ' (we will check fit and reply)' : '') + (x.r.altPathway ? '; Robot Engineers also noted as a fast start' : ''));
  md.push('- Suggested starting point: ' + A.rungById(x.r.pathway, x.r.suggestedRung).label + (x.r.parentChoiceRung ? '; parent chose ' + A.rungById(x.r.pathway, x.r.parentChoiceRung).label + ', so the page shows that one' : ''));
  md.push('- Lab-lead flags: ' + (x.r.flags.join(', ') || 'none'));
  md.push('- Growth path (next three): ' + pathTxt(x.v));
  md.push('- Format: ' + fmtFormat(x.v));
  md.push('- Recommended hours per week: ' + hoursTxt(x.v.block) + (x.r.hours.capped ? ' (capped by the focus answer)' : '') + (x.r.hours.parentStay ? '; grown-up stays nearby for ages 5-7' : ''));
  md.push('- Project theme: ' + x.v.theme.title + ' (' + x.v.theme.line + ') built around ' + names(x.v.interests) + (x.v.theme.goalPhrase ? ', ' + x.v.theme.goalPhrase : ''));
  if (x.r.coachingNotes.length) md.push('- Lab-lead coaching notes (never shown to the kid): ' + x.r.coachingNotes.join(' '));
});
md.push('');
fs.writeFileSync(path.join(__dirname, 'assessment-test-cases.md'), md.join('\n'));
console.log('wrote docs/assessment-test-cases.md with ' + rows.length + ' profiles');
