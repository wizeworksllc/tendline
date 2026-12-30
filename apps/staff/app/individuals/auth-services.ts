// AUTH-02, D-179: what an authorization may be on: a service of the individual's own
// Regional Center, or one a community partner pays for. Server only.
import type { ClientDetail, VendorService } from "@tendline/contracts";
import { getPartnerServiceList } from "@/app/community-partners/data";
import { getRegionalCenter } from "@/app/regional-centers/data";
import { getWords } from "@/lib/lang";
import type { ServiceOption } from "./dialogs";

/** The active services, the center's first, then each partner's, named after the partner. */
export async function authorizationServices(client: Pick<ClientDetail, "regionalCenter">): Promise<{ options: ServiceOption[]; services: VendorService[] }> {
  const [center, partners, { t, terms }] = await Promise.all([getRegionalCenter(client.regionalCenter.id), getPartnerServiceList(), getWords()]);
  const w = t.clients.dialogs;
  const option = (s: VendorService) => w.serviceOption(s.name, `${s.serviceCode}${s.subCode ? `-${s.subCode}` : ""}`, terms.unit[s.unit]);
  const own = (center?.services ?? []).filter((s) => s.active);
  const theirs = partners.items.filter((s) => s.active && s.partner.active);
  return {
    services: [...own, ...theirs],
    options: [
      ...own.map((s) => ({ id: s.id, label: option(s), unit: s.unit, unitsPeriod: center!.unitsPeriod })),
      // A partner's units are for each month (D-179).
      ...theirs.map((s) => ({ id: s.id, label: w.partnerServiceOption(s.partner.name, option(s)), unit: s.unit, unitsPeriod: "month" as const })),
    ],
  };
}
