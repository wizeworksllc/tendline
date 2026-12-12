"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ApiError, PayPeriodDetail, PayPeriodInput } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const BASE = "/billing/payroll";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** PAY-01: open a pay period, then go to it. */
export async function createPeriod(prev: FormState, form: FormData): Promise<FormState> {
  const body: PayPeriodInput = { startsOn: text(form, "startsOn"), endsOn: text(form, "endsOn") };
  const { state, res } = await submit(prev, form, { path: "/payroll", method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}/${((await res.json()) as PayPeriodDetail).id}`);
}

/** Why the API refused, or null once done. Anything else unexpected throws to the error page. */
async function send(path: string, method: string): Promise<string | null> {
  const res = await api(path, { method });
  if (res.status === 400) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`${method} ${path} failed with ${res.status}`);
  revalidatePath(BASE, "layout");
  return null;
}

/** PAY-01, PAY-02: write the period's lines and lock it. */
export async function exportPeriod(id: string): Promise<string | null> {
  const refused = await send(`/payroll/${encodeURIComponent(id)}/export`, "POST");
  if (refused) return refused;
  redirect(`${BASE}/${id}?exported=1`);
}

/** PAY-03: send an exported period straight to the payroll provider. */
export async function pushPeriod(id: string): Promise<string | null> {
  return send(`/payroll/${encodeURIComponent(id)}/push`, "POST");
}

/** Remove an open period made by mistake. An exported one stays. */
export async function deletePeriod(id: string): Promise<string | null> {
  const refused = await send(`/payroll/${encodeURIComponent(id)}`, "DELETE");
  if (refused) return refused;
  redirect(BASE);
}
