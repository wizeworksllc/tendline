// Files the API serves to the portal (shared documents, lesson videos), passed
// through to the browser so the sign-in cookie stays on the portal's address.

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The headers a file answer keeps on its way through. */
const PASS = ["content-type", "content-length", "content-disposition", "content-range", "accept-ranges", "cache-control", "x-content-type-options"]; // slop-ok: response headers passed through

/** The API's file answer for the browser: the bytes and their headers, a part (206) as a part, sign-in when signed out. */
export function passThrough(res: Response, back: string): Response {
  if (res.status === 401) return new Response(null, { status: 303, headers: { Location: `/sign-in?next=${encodeURIComponent(back)}` } });
  if (res.status !== 200 && res.status !== 206 && res.status !== 416) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  for (const name of PASS) {
    const v = res.headers.get(name);
    if (v) headers.set(name, v);
  }
  return new Response(res.body, { status: res.status, headers });
}
