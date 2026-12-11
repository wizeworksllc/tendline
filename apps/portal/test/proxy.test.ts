// PORTAL-01: the proxy sends a signed-out page request to sign-in, keeps the
// page to come back to, and leaves the dock off sign-in.
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { BARE_HEADER } from "@/lib/bare";
import { config, proxy } from "@/proxy";

const HOST = "http://portal.demo.localhost:3003";
const request = (path: string, cookie?: string) => new NextRequest(`${HOST}${path}`, cookie ? { headers: { cookie } } : {});

/** Next reads the matcher as a pattern for the whole path. */
const runsOn = (path: string) => config.matcher.some((m) => new RegExp(`^${m}$`).test(path));

describe("portal proxy (PORTAL-01)", () => {
  it("PORTAL-01 runs on pages, and not on files, sign-in calls or the language switch", () => {
    for (const page of ["/", "/documents", "/plans/4719e7a1-d082-4b0d-ad6e-65647b13639b/sign", "/help", "/sign-in"]) expect(runsOn(page), page).toBe(true);
    for (const other of ["/api/v1/auth/sign-in/email-otp", "/files/4719e7a1", "/lessons/4719e7a1/file", "/language", "/brand/favicon.svg", "/_next/static/chunk.js"]) expect(runsOn(other), other).toBe(false);
  });

  it("PORTAL-01 sends a signed-out page to sign-in and keeps where they were going", () => {
    const res = proxy(request("/documents?x=1"));
    expect(res.status).toBe(307);
    const to = new URL(res.headers.get("location")!);
    expect(to.pathname).toBe("/sign-in");
    expect(to.searchParams.get("next")).toBe("/documents?x=1");
    // Home needs no "next".
    expect(new URL(proxy(request("/")).headers.get("location")!).search).toBe("");
  });

  it("PORTAL-01 lets a page with a session cookie through, and marks sign-in to draw without the dock", () => {
    expect(proxy(request("/documents", "tendline.session_token=abc")).headers.get("location")).toBeNull();
    const signIn = proxy(request("/sign-in"));
    expect(signIn.headers.get("location")).toBeNull();
    expect(signIn.headers.get(`x-middleware-request-${BARE_HEADER}`)).toBe("1");
    // A browser can't send the header itself to hide the dock.
    const forged = proxy(new NextRequest(`${HOST}/documents`, { headers: { cookie: "tendline.session_token=abc", [BARE_HEADER]: "1" } }));
    expect(forged.headers.get(`x-middleware-request-${BARE_HEADER}`)).toBeNull();
  });
});
