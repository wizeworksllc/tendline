// The language switch: remembers the choice for a year and goes back to the page.
import { NextResponse, type NextRequest } from "next/server";
import { LANG_COOKIE } from "@/lib/lang";

export function GET(req: NextRequest) {
  const to = req.nextUrl.searchParams.get("to") === "es" ? "es" : "en";
  const back = req.nextUrl.searchParams.get("back") ?? "/";
  // Only a path on this site: never another host.
  const safe = back.startsWith("/") && !back.startsWith("//") && !back.includes("\\") ? back : "/";
  // WEB-02, TEN-02: a relative Location, so the browser stays on the agency's own
  // host. req.nextUrl.origin is the server's bind address, which no agency owns.
  const res = new NextResponse(null, { status: 303, headers: { Location: safe } });
  res.cookies.set(LANG_COOKIE, to, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  return res;
}
