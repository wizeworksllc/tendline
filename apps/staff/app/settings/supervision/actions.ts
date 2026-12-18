"use server";

import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

/** SUP-02: the monthly target. Numbers go as typed; the API says what is wrong with them. */
export async function updateSupervisionTarget(prev: FormState, form: FormData): Promise<FormState> {
  const num = (k: string) => {
    const v = String(form.get(k) ?? "").trim().replace(",", ".");
    return v === "" ? null : Number(v);
  };
  return (await submit(prev, form, { path: "/settings/supervision", method: "PATCH", body: { percent: num("percent"), meetings: num("meetings") }, refresh: "/settings/supervision" })).state;
}
