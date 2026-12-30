"use server";

import type { ServiceUnit, UnitsPeriod } from "@tendline/contracts";
import { addAuthorization } from "@/app/individuals/actions";
import { authorizationServices } from "@/app/individuals/auth-services";
import { getClient } from "@/app/individuals/data";
import { fieldRefused, type FormState } from "@/lib/form-state";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";

export interface CenterServices {
  center: string;
  services: { id: string; label: string; unit: ServiceUnit; unitsPeriod: UnitsPeriod }[];
}

/** AUTH-02: what the individual's own Regional Center pays for, and every partner's services (D-179), once the form knows whose authorization it is. */
export async function servicesFor(clientId: string): Promise<CenterServices | null> {
  const [client, can] = await Promise.all([getClient(clientId), rights()]);
  if (!client || !can.authorizations) return null;
  return { center: client.regionalCenter.shortName ?? client.regionalCenter.name, services: (await authorizationServices(client)).options };
}

/** AUTH-01: the same save as on the individual's record, for the person the form names. */
export async function addAuthorizationFor(prev: FormState, form: FormData): Promise<FormState> {
  const w = (await getWords()).t.authorizations.form;
  const clientId = String(form.get("clientId") ?? "");
  if (!clientId) return fieldRefused(prev, form, { clientId: w.chooseError });
  if (!form.get("vendorServiceId")) return fieldRefused(prev, form, { vendorServiceId: w.chooseService });
  return addAuthorization(clientId, prev, form);
}
