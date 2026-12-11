// PORTAL-05: the language switch. Remembers the choice for a year and goes back to the page.
import type { NextRequest } from "next/server";
import { LANG_COOKIE } from "@/lib/lang";

export function GET(req: NextRequest) {
  const to = req.nextUrl.searchParams.get("to") === "es" ? "es" : "en";
  const back = req.nextUrl.searchParams.get("back") ?? "/";
  // Only a path on this site: never another host.
  const safe = back.startsWith("/") && !back.startsWith("//") && !back.includes("\\") ? back : "/";
  // A relative Location keeps the agency's own address, whatever host Next listens on.
  return new Response(null, {
    status: 303,
    headers: { Location: safe, "Set-Cookie": `${LANG_COOKIE}=${to}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax` },
  });
}
