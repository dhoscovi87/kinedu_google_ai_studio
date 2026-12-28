// Cloudflare Pages Function: POST /api/inquiry
// Captures B2B school bulk quote requests and parent inquiries without exposing
// unauthenticated Firestore writes. Configure ONE of these environment variables
// in Cloudflare Pages -> Settings -> Environment Variables:
//   - FORMSPREE_URL (e.g. https://formspree.io/f/xxxxxxxx)
//   - RESEND_API_KEY (free 3,000 emails/mo at resend.com; optional RESEND_FROM)
//   - INQUIRY_WEBHOOK_URL (any HTTPS Slack/Make/Zapier/Apps Script webhook)

const ALLOWED_ORIGINS = new Set([
  'https://kineticedustem.com',
  'https://www.kineticedustem.com',
  'https://kinedu-google-ai-studio.pages.dev',
]);

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function clean(val, max = 300) {
  return String(val ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const origin = request.headers.get('Origin') || '';
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return json({ ok: false, error: 'Origin not allowed.' }, 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'Invalid JSON payload.' }, 400);
  }

  // Honeypot trap
  if (body && body.website_url) {
    return json({ ok: true, delivered: false });
  }

  const name = clean(body?.name, 100);
  const email = clean(body?.email, 160);
  const organization = clean(body?.organization, 140);
  const role = clean(body?.role, 80);
  const phone = clean(body?.phone, 40);
  const location = clean(body?.location, 80);
  const quantity = clean(body?.quantity, 80);
  const delivery = clean(body?.delivery, 80);
  const notes = clean(body?.notes, 1000);
  const source = clean(body?.source || 'website', 60);
  const kits = Array.isArray(body?.kits)
    ? body.kits.slice(0, 10).map((k) => clean(k, 80)).filter(Boolean)
    : [];

  if (!name || !email || !/^[^@\s]+@[^@\s]+[.][^@\s]+$/.test(email)) {
    return json({ ok: false, error: 'Name and a valid email address are required.' }, 400);
  }

  const toEmail = clean(env?.INQUIRY_TO_EMAIL || 'hello@kineticedustem.com', 160);
  const subject = organization
    ? `Bulk STEM Kit Quote Request — ${organization}`
    : `Kinetic Edu Inquiry — ${name}`;

  const summaryLines = [
    `Source: ${source}`,
    `Name: ${name}`,
    organization ? `Organization: ${organization}` : '',
    role ? `Role: ${role}` : '',
    `Email: ${email}`,
    phone ? `Phone: ${phone}` : '',
    location ? `Shipping State/ZIP: ${location}` : '',
    kits.length ? `Kits: ${kits.join(', ')}` : '',
    quantity ? `Quantity: ${quantity}` : '',
    delivery ? `Delivery Window: ${delivery}` : '',
    notes ? `Notes: ${notes}` : '',
  ].filter(Boolean);
  const textBody = summaryLines.join('\n');

  // 1. Formspree relay (if configured)
  if (env?.FORMSPREE_URL && /^https:\/\/formspree\.io\/f\/[a-zA-Z0-9]+$/.test(env.FORMSPREE_URL.trim())) {
    const res = await fetch(env.FORMSPREE_URL.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ _subject: subject, email, name, organization, role, phone, location, kits: kits.join(', '), quantity, delivery, notes, source }),
    });
    if (res.ok) return json({ ok: true, delivered: true, provider: 'formspree' });
    return json({ ok: false, configured: true, error: 'Upstream Formspree error.' }, 502);
  }

  // 2. Resend API (if configured)
  if (env?.RESEND_API_KEY) {
    const fromAddr = clean(env?.RESEND_FROM || 'Kinetic Edu <hello@kineticedustem.com>', 160);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [toEmail],
        reply_to: email,
        subject,
        text: textBody,
      }),
    });
    if (res.ok) return json({ ok: true, delivered: true, provider: 'resend' });
    return json({ ok: false, configured: true, error: 'Upstream email provider error.' }, 502);
  }

  // 3. Generic HTTPS webhook (if configured)
  if (env?.INQUIRY_WEBHOOK_URL && /^https:\/\/[^\s]+$/i.test(env.INQUIRY_WEBHOOK_URL.trim())) {
    const res = await fetch(env.INQUIRY_WEBHOOK_URL.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, text: textBody, name, email, organization, role, phone, location, kits, quantity, delivery, notes, source }),
    });
    if (res.ok) return json({ ok: true, delivered: true, provider: 'webhook' });
    return json({ ok: false, configured: true, error: 'Upstream webhook error.' }, 502);
  }

  // Not yet configured: signal client to display honest email-draft fallback
  return json({ ok: false, configured: false, error: 'Delivery provider not configured yet.' }, 503);
}
