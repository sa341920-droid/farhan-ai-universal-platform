export async function onRequestGet() {
  return Response.json({ ok: true, service: "FARHAN AI Pages API", note: "Health endpoint reachable; this does not certify all integrations." });
}
