// MKT-05: only production is indexed. Dev and staging answer every request
// with X-Robots-Tag, so a search engine that finds a nonprod address drops it
// even where robots.txt is not read. TENDLINE_ENV comes from the environment's
// telemetry-settings (deploy/k8s/overlays/<env>).
import { NextResponse } from "next/server";
import { indexable } from "@/lib/site";

export function proxy() {
  const res = NextResponse.next();
  if (!indexable()) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = {
  // Photos are served from /_next/static/media, so that path is not skipped.
  matcher: ["/((?!__nextjs).*)"],
};
