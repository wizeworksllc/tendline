// PLAT-01: a page request without a session cookie goes straight to sign-in.
// This is only a quick first check: the API still checks every request, and a
// cookie that is old or from another agency gets a 401 there.
import { NextResponse, type NextRequest } from "next/server";
import { BARE_HEADER, PATH_HEADER } from "@/lib/bare";
import { plainPage } from "@/lib/plain-pages";
import { withHudTiming } from "@tendline/adapter-hud";

const devNoAuth = process.env.NODE_ENV !== "production" && process.env.TENDLINE_DEV_NO_AUTH === "1";

/** The pages that work signed out. */
const OPEN = ["/sign-in", "/forgot-password", "/set-password", "/support", "/language"]; // slop-ok: this app's own signed-out paths
/** Pages drawn without the sidebar, signed in or not: the open pages and two-step setup. */
const BARE = [...OPEN, "/two-step"]; // slop-ok: this app's own paths
const COOKIES = [
  "tendline.session_token",
  "__Secure-tendline.session_token",
  // TEN-10: Tendline support, let in for a time by a running grant.
  "tendline.support",
  "__Secure-tendline.support",
]; // slop-ok: the session and support cookies' names (plain and Secure)

const under = (path: string, list: string[]) => list.some((p) => path === p || path.startsWith(`${p}/`));

function route(req: NextRequest) {
  const path = req.nextUrl.pathname;
  // The layout reads this to leave the sidebar off. Set here, never trusted from the browser.
  const headers = new Headers(req.headers);
  headers.delete(BARE_HEADER);
  headers.delete(PATH_HEADER);
  if (under(path, BARE)) headers.set(BARE_HEADER, "1");
  else headers.set(PATH_HEADER, path + req.nextUrl.search);
  const plain = plainPage(path, req.headers.get("next-url"));
  const pass = () => {
    if (!plain) return NextResponse.next({ request: { headers } });
    const at = req.nextUrl.clone();
    at.pathname = plain;
    return NextResponse.rewrite(at, { request: { headers } });
  };

  if (devNoAuth || under(path, OPEN)) return pass();
  if (COOKIES.some((name) => req.cookies.has(name))) return pass();
  const to = req.nextUrl.clone();
  to.pathname = "/sign-in";
  to.search = path === "/" ? "" : `?next=${encodeURIComponent(path + req.nextUrl.search)}`;
  return NextResponse.redirect(to);
}

// D-37: in dev, tells the HUD which trace drew the page.
export function proxy(req: NextRequest) {
  return withHudTiming(route(req));
}

export const config = {
  // Pages only: not the sign-in calls, the agency's brand images, Next's own files and dev tools, or any file with an extension.
  matcher: ["/((?!api/|media/|_next/|__nextjs|\\.well-known/|brand/|.*\\..*).*)"],
};
