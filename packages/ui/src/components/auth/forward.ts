// PLAT-01: the server half of the sign-in calls. Each app has a route at
// /api/v1/auth/[...path] that hands the browser's request to forwardAuth.
// The API sets the session cookie; it comes back unchanged, so it belongs to
// the agency's address only. Web-standard Request and Response, so no
// framework is needed here.

const PASS_UP = ["cookie", "content-type", "origin", "user-agent", "x-forwarded-for", "x-tendline-lang", "x-tendline-idle"] as const; // slop-ok: HTTP header names passed on, not a value list
const PASS_DOWN = ["content-type", "location", "cache-control"] as const; // slop-ok: HTTP header names passed back

export async function forwardAuth(req: Request, { api, host, path }: { api: string; host: string; path: string[] }): Promise<Response> {
  const url = new URL(req.url);
  const up = new Headers({ "x-forwarded-host": host, "x-forwarded-proto": url.protocol.replace(":", "") });
  for (const name of PASS_UP) {
    const value = req.headers.get(name);
    if (value) up.set(name, value);
  }
  const res = await fetch(`${api}/auth/${path.map(encodeURIComponent).join("/")}${url.search}`, {
    method: req.method,
    headers: up,
    body: req.method === "GET" ? null : await req.text(),
    redirect: "manual",
    cache: "no-store",
  });
  const down = new Headers();
  for (const name of PASS_DOWN) {
    const value = res.headers.get(name);
    if (value) down.set(name, value);
  }
  for (const cookie of res.headers.getSetCookie()) down.append("set-cookie", cookie);
  return new Response(res.body, { status: res.status, headers: down });
}
