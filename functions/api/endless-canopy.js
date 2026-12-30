// GET /api/endless-canopy: hands the Endless Canopy game engine to signed-in, active members only.
// The engine is packed inside this function and is never part of the public site files.
import engine from '../../games/endless-canopy/engine.bin';
import config from '../../firebase-applet-config.json';
import { checkMember, ENGINE_HEADERS } from '../../shared/member-gate.js';

export async function onRequestGet({ request }) {
  const member = await checkMember(request.headers.get('Authorization'), config);
  if (!member.ok) {
    return Response.json({ error: member.error }, { status: member.status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
  return new Response(engine, { headers: ENGINE_HEADERS });
}
