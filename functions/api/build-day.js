// Cloudflare Pages Function: POST /api/build-day
// Takes the two invited families' sign-up (interest + signed participation agreement)
// and their quiz results, and emails them to Kinetic Edu with the same delivery settings
// as /api/inquiry (RESEND_API_KEY, INQUIRY_WEBHOOK_URL or FORMSPREE_URL).
// Nothing is stored here: the email is the record.
import { AGREEMENT_VERSION, agreementText } from '../../shared/build-day-agreement.js';

const ALLOWED_ORIGINS = new Set([
  'https://kineticedustem.com',
  'https://www.kineticedustem.com',
  'https://kinedu-google-ai-studio.pages.dev',
]);
const SESSION = '2027-01-16';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function clean(val, max = 300) {
  return String(val ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function originAllowed(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  // Cloudflare Pages branch previews of this project
  return /^https:\/\/[a-z0-9-]+\.kinedu-google-ai-studio\.pages\.dev$/.test(origin);
}

function pacificNow() {
  const now = new Date();
  const pt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles', dateStyle: 'medium', timeStyle: 'long',
  }).format(now);
  return { iso: now.toISOString(), pt };
}

async function deliver(env, { subject, text, replyTo }) {
  const toEmail = clean(env?.INQUIRY_TO_EMAIL || 'hello@kineticedustem.com', 160);
  if (env?.RESEND_API_KEY) {
    const fromAddr = clean(env?.RESEND_FROM || 'Kinetic Edu <hello@kineticedustem.com>', 160);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: fromAddr, to: [toEmail], reply_to: replyTo || undefined, subject, text }),
    });
    return res.ok ? { ok: true } : { ok: false, status: 502 };
  }
  if (env?.INQUIRY_WEBHOOK_URL && /^https:\/\/[^\s]+$/i.test(env.INQUIRY_WEBHOOK_URL.trim())) {
    const res = await fetch(env.INQUIRY_WEBHOOK_URL.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, text, source: 'build-day' }),
    });
    return res.ok ? { ok: true } : { ok: false, status: 502 };
  }
  if (env?.FORMSPREE_URL && /^https:\/\/formspree\.io\/f\/[a-zA-Z0-9]+$/.test(env.FORMSPREE_URL.trim())) {
    const res = await fetch(env.FORMSPREE_URL.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ _subject: subject, email: replyTo || '', message: text }),
    });
    return res.ok ? { ok: true } : { ok: false, status: 502 };
  }
  return { ok: false, status: 503, configured: false };
}

export function buildSignup(body, now) {
  const parentName = clean(body?.parent_name, 80);
  const email = clean(body?.email, 160);
  const phone = clean(body?.phone, 40);
  const childName = clean(body?.child_name, 30);
  const childAge = clean(body?.child_age, 3);
  const session = clean(body?.session, 10);
  const signature = clean(body?.signature, 80);
  const agreed = body?.agree === true || body?.agree === 'yes';

  const errors = [];
  if (parentName.length < 2) errors.push('parent name');
  if (!/^[^@\s]+@[^@\s]+[.][^@\s]+$/.test(email)) errors.push('email');
  if (childName.length < 1) errors.push('child first name');
  if (!/^(5|6|7|8|9|10|11|12|13|14|15)$/.test(childAge)) errors.push('child age');
  if (session !== SESSION) errors.push('session');
  if (!agreed) errors.push('agreement');
  if (signature.length < 2) errors.push('typed signature');
  if (errors.length) return { errors };

  const subject = `Build day Jan 16 sign-up and signed agreement: ${childName} (${parentName})`;
  const text = [
    'KINETIC EDU BUILD DAY SIGN-UP',
    `Received: ${now.pt} (${now.iso})`,
    '',
    `Session: Saturday, January 16, 2027, 10:30 AM to 1:30 PM, lunch included`,
    `Parent or guardian: ${parentName}`,
    `Email: ${email}`,
    phone ? `Phone: ${phone}` : 'Phone: (not given)',
    `Child first name or nickname: ${childName}`,
    `Child age: ${childAge}`,
    `Interest: I want my child to be part of this program.`,
    '',
    'SIGNED AGREEMENT',
    `Agreed: yes (box ticked). Signed electronically by typing the name: ${signature}`,
    `Signed at: ${now.pt}`,
    `Agreement version: ${AGREEMENT_VERSION}`,
    '',
    agreementText(),
  ].join('\n');
  return { subject, text, replyTo: email };
}

export function buildQuiz(body, now) {
  const r = body && typeof body === 'object' ? body : {};
  const pick = (k, max = 300) => clean(r[k], max);
  const email = pick('parent_email', 160);
  const child = pick('child_first_name', 30) || '(not given)';
  const lines = [
    'KINETIC EDU BUILD DAY QUIZ RESULT',
    `Received: ${now.pt} (${now.iso})`,
    '',
    `Child: ${child}${r.child_age ? `, age ${pick('child_age', 3)}` : ''}${r.child_age_band ? `, age band ${pick('child_age_band', 10)}` : ''}`,
    `Parent email: ${email || '(not given)'}`,
    `Result code: ${pick('assessment_id', 40)}`,
    `Quiz type: ${pick('assessment_type', 10)}`,
    `Pathway: ${pick('pathway', 60)}`,
    `Start level: ${pick('final_start_level', 20)} (suggested ${pick('suggested_start_level', 20)})`,
    `Interests: ${pick('interests')}`,
    `Goals: ${pick('goals')}`,
    `Project theme: ${pick('project_theme', 120)}`,
    `Hours: ${pick('final_hours', 40)}`,
    `Parent notes: ${pick('parent_notes', 600)}`,
    `Parent consent to save: ${r.consents && r.consents.parent_ok ? 'yes' : 'no'}; privacy read: ${r.consents && r.consents.privacy_ack ? 'yes' : 'no'}`,
  ];
  if (r.assessment_type === 'full') {
    lines.push(
      `Child answers: k1 ${pick('k1', 60)} | k2 ${pick('k2', 20)} | k3 ${pick('k3', 60)} | k4 ${pick('k4', 20)} | k5 ${pick('k5', 20)} | k6 ${pick('k6', 40)} | k7 ${pick('k7', 120)} | k8 ${pick('k8', 120)} | k9 ${pick('k9', 200)}`,
      `Scores: KRP ${pick('krp', 6)}, PEP ${pick('pep', 6)}, RI ${pick('ri', 6)}`,
      `Coaching notes: ${pick('coaching_notes', 1000)}`,
    );
  }
  return {
    subject: `Build day Jan 16 quiz result: ${child}`,
    text: lines.join('\n'),
    replyTo: /^[^@\s]+@[^@\s]+[.][^@\s]+$/.test(email) ? email : '',
  };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!originAllowed(request.headers.get('Origin') || '')) {
    return json({ ok: false, error: 'Origin not allowed.' }, 403);
  }
  const url = new URL(request.url);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 50000) return json({ ok: false, error: 'Payload too large.' }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'Invalid JSON payload.' }, 400);
  }
  if (body && body.website_url) return json({ ok: true, delivered: false });

  const now = pacificNow();
  const kind = url.searchParams.get('kind') === 'quiz' ? 'quiz' : clean(body?.kind, 10) || 'signup';
  const msg = kind === 'quiz' ? buildQuiz(body, now) : buildSignup(body, now);
  if (msg.errors) {
    return json({ ok: false, error: `Please check: ${msg.errors.join(', ')}.` }, 400);
  }
  const sent = await deliver(env, msg);
  if (sent.ok) return json({ ok: true, delivered: true, received_at: now.pt, agreement_version: AGREEMENT_VERSION });
  if (sent.configured === false) {
    return json({ ok: false, configured: false, error: 'Delivery is not set up yet.' }, 503);
  }
  return json({ ok: false, configured: true, error: 'Could not deliver right now.' }, 502);
}
