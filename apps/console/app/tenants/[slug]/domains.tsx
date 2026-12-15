"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { DOMAIN_KINDS, type TenantDomainRow } from "@tendline/contracts";
import { domainSetupWords, terms } from "@tendline/i18n";
import { DomainManager } from "@tendline/ui/domain-setup";
import { addDomain, checkDomain, makePrimary, removeDomain, sendDomainSteps } from "@/app/actions";

const words = domainSetupWords("en");
const kindNames = terms("en").domainKind;
const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/** TEN-02, TEN-06: the agency's addresses with the same guided steps its Owner sees on Settings: Domains. */
export function TenantDomains({ tenantId, slug, domains, canEdit, selected }: { tenantId: string; slug: string; domains: TenantDomainRow[]; canEdit: boolean; selected: string | null }) {
  const router = useRouter();
  const hrefFor = (id: string | null) => (id ? `/tenants/${slug}?domain=${id}` : `/tenants/${slug}`);
  return (
    <DomainManager
      words={words}
      kindNames={kindNames}
      kinds={DOMAIN_KINDS}
      domains={domains}
      canEdit={canEdit}
      selected={selected}
      link={Link}
      hrefFor={hrefFor}
      formatTime={(iso) => time.format(new Date(iso))}
      add={(input) => addDomain(tenantId, input)}
      check={checkDomain}
      sendToIt={sendDomainSteps}
      remove={removeDomain}
      makeMain={makePrimary}
      onChanged={(id) => {
        router.replace(hrefFor(id), { scroll: false });
        router.refresh();
      }}
    />
  );
}
