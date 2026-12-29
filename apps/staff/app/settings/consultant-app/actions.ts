"use server";

import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const send = async (prev: FormState, form: FormData, body: unknown) =>
  (await submit(prev, form, { path: "/settings/rules", method: "PATCH", body, refresh: "/settings/consultant-app" })).state;

/** D-175: whether the consultant app shows drive times and when to leave. */
export async function setDriveTimes(prev: FormState, form: FormData): Promise<FormState> {
  return send(prev, form, { driveTimes: form.get("on") === "true" });
}

/** D-175: whether the agency pays for miles. */
export async function setPayMiles(prev: FormState, form: FormData): Promise<FormState> {
  return send(prev, form, { payMiles: form.get("on") === "true" });
}
