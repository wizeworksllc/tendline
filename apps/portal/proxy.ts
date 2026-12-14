// PORTAL-01: a page request without a session cookie goes straight to sign-in.
// This is only a quick first check: the API still checks every request, and a
// cookie that is old or from another agency gets a 401 there.
import { NextResponse, type NextRequest } from "next/server";
import { BARE_HEADER, PATH_HEADER } from "@/lib/bare";
import { withHudTiming } from "@tendline/adapter-hud";

/** The pages that work signed out, drawn without the dock. */
const OPEN = ["/sign-in"]; // slop-ok: this app's own signed-out paths
const COOKIES = ["tendline.session_token", "__Secure-tendline.session_token"]; // slop-ok: the session cookie's two names (plain and Secure)

const under = (path: string, list: string[]) => list.some((p) => path === p || path.startsWith(`${p}/`));

function route(req: NextRequest) {
  const path = req.nextUrl.pathname;
  // The layout reads this to leave the dock off. Set here, never trusted from the browser.
  const headers = new Headers(req.headers);
  headers.delete(BARE_HEADER);
  headers.delete(PATH_HEADER);
  if (under(path, OPEN)) headers.set(BARE_HEADER, "1");
  else headers.set(PATH_HEADER, path + req.nextUrl.search);
  const pass = () => NextResponse.next({ request: { headers } });

  if (under(path, OPEN)) return pass();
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
  // Pages only: not the sign-in calls, the agency's brand images, file downloads, the language switch, Next's own files, or any file with an extension.
  matcher: ["/((?!api/|media/|files/|lessons/|language$|_next/|__nextjs|\\.well-known/|brand/|.*\\..*).*)"],
};
