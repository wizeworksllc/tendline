"use server";

import { redirect } from "next/navigation";
import type { ReferralAcceptInput, ReferralDetail, ReferralInput, ReferralMove, ReferralMoveInput } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { acknowledged, submit } from "@/lib/submit";

const BASE = "/referrals";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const orNull = (v: string) => v || null;

/** REF-03: a referral that came by email or phone. It opens in the panel once logged. */
export async function addReferral(prev: FormState, form: FormData): Promise<FormState> {
  const body: ReferralInput = {
    source: text(form, "source") as ReferralInput["source"],
    receivedAt: { day: text(form, "day"), time: text(form, "time") },
    regionalCenterId: text(form, "regionalCenterId"),
    coordinatorName: text(form, "coordinatorName"),
    coordinatorEmail: orNull(text(form, "coordinatorEmail")),
    coordinatorPhone: orNull(text(form, "coordinatorPhone")),
    firstName: text(form, "firstName"),
    lastName: text(form, "lastName"),
    dob: text(form, "dob"),
    uci: orNull(text(form, "uci")),
    language: text(form, "language") as ReferralInput["language"],
    service: text(form, "service") as ReferralInput["service"],
    reason: text(form, "reason"),
    // REF-02: the rest of the crisis referral form, all optional.
    diagnosis: orNull(text(form, "diagnosis")),
    behaviors: orNull(text(form, "behaviors")),
    risks: form.getAll("risks").map((v) => String(v)) as ReferralInput["risks"],
    living: orNull(text(form, "living")) as ReferralInput["living"],
    school: orNull(text(form, "school")),
    guardianName: orNull(text(form, "guardianName")),
    guardianRole: orNull(text(form, "guardianRole")) as ReferralInput["guardianRole"],
    guardianPhone: orNull(text(form, "guardianPhone")),
    interpreter: form.get("interpreter") === "yes",
  };
  const { state, res } = await submit(prev, form, { path: "/referrals", method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  const made = (await res.json()) as ReferralDetail;
  redirect(`${BASE}?referral=${made.id}`);
}

/** REF-05: log a contact, waitlist or decline. A waitlist or a decline says why. */
export async function moveReferral(id: string, status: ReferralMove, prev: FormState, form: FormData): Promise<FormState> {
  const body: ReferralMoveInput = { status, note: text(form, "note") };
  return (await submit(prev, form, { path: `/referrals/${encodeURIComponent(id)}/status`, method: "POST", body, refresh: BASE })).state;
}

/** REF-06: accept, which makes the client from the referral. Then the accepted referral opens, with its link to the client. */
/** `linked`: the person was already a client, so the referral added to their record. It only picks the confirmation's words. */
export async function acceptReferral(id: string, linked: boolean, prev: FormState, form: FormData): Promise<FormState> {
  const body: ReferralAcceptInput = {
    bcbaId: orNull(text(form, "bcbaId")),
    services: form.getAll("services").map((v) => String(v)) as ReferralAcceptInput["services"],
    note: text(form, "note"),
    acknowledge: acknowledged(form),
  };
  const { state } = await submit(prev, form, { path: `/referrals/${encodeURIComponent(id)}/accept`, method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}?view=accepted&referral=${id}&accepted=${linked ? "added" : "new"}`);
}
