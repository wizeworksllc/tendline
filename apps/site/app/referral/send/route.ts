// REF-01: passes the public form to the API with the agency's host and the
// sender's address. On success it keeps the reference, the due time and the
// coordinator's email in a short-lived cookie for the confirmation page, so
// none of them goes in a URL.
import { NextResponse } from "next/server";
import type { PublicReferralSent } from "@tendline/contracts";
import { api } from "@/lib/api";
import { SENT_COOKIE } from "@/lib/referral";



export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: { code: "VALIDATION", message: "Send the form again" } }, { status: 400 });
  const res = await api("/public/referrals", { method: "POST", body: form });
  const body = (await res.json().catch(() => null)) as PublicReferralSent | { error: { message: string } } | null;
  if (!res.ok || !body || "error" in body) {
    return NextResponse.json(body ?? { error: { code: "INTERNAL", message: "The referral did not send" } }, { status: res.ok ? 500 : res.status });
  }
  const email = form.get("coordinatorEmail");
  const out = NextResponse.json(body, { status: 201 });
  out.cookies.set(SENT_COOKIE, JSON.stringify({ ...body, email: typeof email === "string" ? email.trim() : null }), {
    path: "/referral",
    maxAge: 15 * 60,
    httpOnly: true,
    sameSite: "lax",
    // It holds the coordinator's email: never sent over plain HTTP outside local development.
    secure: process.env.NODE_ENV === "production",
  });
  return out;
}
