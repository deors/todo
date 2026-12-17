export function handle(request: Request): Response {
  if (request.method === "GET" && new URL(request.url).pathname === "/health") {
    return Response.json({ status: "ok" });
  }
  return new Response(null, { status: 404 });
}
