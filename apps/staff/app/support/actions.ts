"use server";

// TEN-10, D-32: Tendline support comes into this agency's staff app with a
// one-time ticket from the console, and leaves again. The API checks the grant
// on every request; these actions only move the cookie.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SUPPORT_COOKIE, type ApiError, type SupportEntered } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { apiRaw } from "@/lib/api";
import { staffLang } from "@/lib/lang";

const secure = process.env.NODE_ENV === "production";
/** Production cookies carry the __Secure- prefix, like the sign-in cookie. */
const NAME = secure ? `__Secure-${SUPPORT_COOKIE}` : SUPPORT_COOKIE;

/** Trade the ticket for a support cookie. Returns why it was refused; on success it goes to Today. */
export async function enterSupport(ticket: string): Promise<string> {
  const unusable = staffWords(await staffLang()).visits.support.unusable;
  if (!/^[\w-]{20,100}$/.test(ticket)) return unusable;
  const res = await apiRaw("/support/enter", { method: "POST", body: JSON.stringify({ ticket }) });
  if (!res.ok) return ((await res.json().catch(() => null)) as ApiError | null)?.error.message ?? unusable;
  const { token, access } = (await res.json()) as SupportEntered;
  // The cookie ends with the grant. The API refuses it sooner if the grant is ended early.
  (await cookies()).set(NAME, token, { httpOnly: true, secure, sameSite: "lax", path: "/", expires: new Date(access.endsAt) });
  redirect("/today");
}

/** End this support session now. The grant itself stays until it ends in the console. */
export async function leaveSupport(): Promise<void> {
  await apiRaw("/support/leave", { method: "POST" });
  (await cookies()).delete(NAME);
  redirect("/support?left=1");
}
