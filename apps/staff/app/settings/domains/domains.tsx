"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { OWNER_DOMAIN_KINDS, type DomainSetupRow } from "@tendline/contracts";
import { domainSetupWords } from "@tendline/i18n";
import { DomainManager } from "@tendline/ui/domain-setup";
import { useWords } from "@/components/lang";
import { addDomain, checkDomain, removeDomain, sendDomainSteps } from "./actions";

const hrefFor = (id: string | null) => (id ? `/settings/domains?domain=${id}` : "/settings/domains");

/** TEN-02: the agency's addresses and the guided steps to connect its own (the console uses the same). */
export function Domains({ domains, canEdit, selected }: { domains: DomainSetupRow[]; canEdit: boolean; selected: string | null }) {
  const { lang, terms, f } = useWords();
  const router = useRouter();
  return (
    <DomainManager
      words={domainSetupWords(lang)}
      kindNames={terms.domainKind}
      kinds={OWNER_DOMAIN_KINDS}
      domains={domains}
      canEdit={canEdit}
      selected={selected}
      link={Link}
      hrefFor={hrefFor}
      formatTime={(iso) => f.stamp(iso)}
      add={addDomain}
      check={checkDomain}
      sendToIt={sendDomainSteps}
      remove={removeDomain}
      keepTendlineAddresses
      onChanged={(id) => {
        router.replace(hrefFor(id), { scroll: false });
        router.refresh();
      }}
    />
  );
}
