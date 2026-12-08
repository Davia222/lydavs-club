// Liveness probe for Docker healthchecks and uptime monitors. Public, reveals nothing.
export function GET() {
  return Response.json({ ok: true });
}
