"use server";

import type {
  ReferralAcceptInput,
  ReferralContactInput,
  ReferralDeclineInput,
  ReferralDetailsInput,
  ReferralWaitlistInput,
  SamePerson,
  SamePersonInput,
} from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
import { acknowledged, fieldRefused, submit } from "@/lib/submit";

const PAGE = "/referrals";
const referral = (id: string) => `/referrals/${encodeURIComponent(id)}`;
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const orNull = (v: string) => v || null;
const words = async () => staffWords(await staffLang()).clients.referrals;

const send = async (path: string, method: "POST" | "PATCH", body: unknown, prev: FormState, form: FormData) => (await submit(prev, form, { path, method, body, refresh: PAGE })).state;

/** REF-05 (D-117): who was reached, what was agreed and what comes next. */
export async function logContact(id: string, prev: FormState, form: FormData): Promise<FormState> {
  // An email to the family has no answer to give; every other contact says if they talked.
  const asked = text(form, "who") === "coordinator" || text(form, "how") !== "email";
  if (asked && !text(form, "reached")) return fieldRefused(prev, form, { reached: (await words()).contact.chooseTalked });
  const body: ReferralContactInput = {
    who: text(form, "who") as ReferralContactInput["who"],
    how: text(form, "how") as ReferralContactInput["how"],
    reached: text(form, "reached") === "yes",
    note: text(form, "note"),
    next: { step: text(form, "step") as ReferralContactInput["next"]["step"], on: text(form, "on"), staffId: orNull(text(form, "staffId")) },
  };
  return send(`${referral(id)}/contact`, "POST", body, prev, form);
}

/** REF-06: accept, which makes the individual from the referral, or adds to the record of someone already here. */
export async function acceptReferral(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const w = await words();
  const same = text(form, "same");
  if (form.has("askSame") && !same) return fieldRefused(prev, form, { same: w.accept.chooseSame });
  const body: ReferralAcceptInput = {
    bcbaId: orNull(text(form, "bcbaId")),
    services: form.getAll("services").map(String) as ReferralAcceptInput["services"],
    note: "",
    sameAs: same === "no" ? null : orNull(same),
    task: form.has("task") ? w.accept.taskTitle : null,
    email: form.has("email"),
    acknowledge: acknowledged(form),
  };
  return send(`${referral(id)}/accept`, "POST", body, prev, form);
}

/** REF-05 (D-117): the waitlist, with the reason and the day to look again. */
export async function waitlistReferral(id: string, prev: FormState, form: FormData): Promise<FormState> {
  if (!text(form, "reason")) return fieldRefused(prev, form, { reason: (await words()).chooseReason });
  const body: ReferralWaitlistInput = {
    reason: text(form, "reason") as ReferralWaitlistInput["reason"],
    note: text(form, "note"),
    lookAgainOn: text(form, "lookAgainOn"),
    staffId: orNull(text(form, "staffId")),
    email: form.has("email"),
  };
  return send(`${referral(id)}/waitlist`, "POST", body, prev, form);
}

export async function declineReferral(id: string, prev: FormState, form: FormData): Promise<FormState> {
  if (!text(form, "reason")) return fieldRefused(prev, form, { reason: (await words()).chooseReason });
  const body: ReferralDeclineInput = { reason: text(form, "reason") as ReferralDeclineInput["reason"], note: text(form, "note"), email: form.has("email") };
  return send(`${referral(id)}/decline`, "POST", body, prev, form);
}

/** D-117: fix the details. How, when and why it came stay as they arrived. */
export async function saveDetails(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: ReferralDetailsInput = {
    firstName: text(form, "firstName"),
    lastName: text(form, "lastName"),
    dob: text(form, "dob"),
    uci: orNull(text(form, "uci")),
    language: text(form, "language") as ReferralDetailsInput["language"],
    service: text(form, "service") as ReferralDetailsInput["service"],
    regionalCenterId: text(form, "regionalCenterId"),
    coordinatorName: text(form, "coordinatorName"),
    coordinatorEmail: orNull(text(form, "coordinatorEmail")),
    coordinatorPhone: orNull(text(form, "coordinatorPhone")),
    city: orNull(text(form, "city")),
    diagnosis: orNull(text(form, "diagnosis")),
    behaviors: orNull(text(form, "behaviors")),
    risks: form.getAll("risks").map(String) as ReferralDetailsInput["risks"],
    living: orNull(text(form, "living")) as ReferralDetailsInput["living"],
    school: orNull(text(form, "school")),
    guardianName: orNull(text(form, "guardianName")),
    guardianRole: orNull(text(form, "guardianRole")) as ReferralDetailsInput["guardianRole"],
    guardianPhone: orNull(text(form, "guardianPhone")),
    interpreter: form.has("interpreter"),
  };
  return send(referral(id), "PATCH", body, prev, form);
}

export async function saveUci(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return send(referral(id), "PATCH", { uci: orNull(text(form, "uci")) } satisfies ReferralDetailsInput, prev, form);
}

/**
 * D-117: is this person here already? Asked while a referral is typed. A half-typed
 * date or UCI is no answer yet, so the form shows nothing.
 */
export async function findSamePerson(who: SamePersonInput): Promise<SamePerson | null> {
  const res = await api("/referrals/same-person", { method: "POST", body: JSON.stringify(who) });
  if (res.status === 400) return null;
  if (!res.ok) throw new Error(`POST /referrals/same-person failed with ${res.status}`);
  return (await res.json()) as SamePerson;
}
