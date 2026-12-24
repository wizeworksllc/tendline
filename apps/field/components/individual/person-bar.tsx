import Link from "next/link";
import { Button } from "@wizeworks/silicaui-react";
import type { MyClient } from "@tendline/contracts";
import { AlertTriangle, ShieldAlert } from "@tendline/ui/icons";
import type { Words } from "@/components/today/top-card";
import { AddLogLink } from "@/components/service-logs/add-log-link";
import { CrisisLine } from "@/components/visit/visit-bar";

const crisisPlanOf = (k: MyClient) => `/plans/${k.crisisPlanId}?from=/individuals/${k.client.id}`;
const reportAbout = (k: MyClient) => `/incidents?report=new&about=${k.client.id}`;

/**
 * VISIT-23, D-131: the buttons in an individual's header, on every tab: Add
 * service log (D-148), the crisis plan and Report incident, sharing the width on a phone. From 1024 px
 * the crisis line joins them; below that it is in the bar, always in reach.
 */
export function PersonActions({ k, crisisLine, words: { t } }: { k: MyClient; crisisLine: string | null; words: Words }) {
  return (
    <>
      <AddLogLink start={{ client: k.client.id }} label={t.serviceLogs.add} className="max-sm:w-full" />
      {k.crisisPlanId && (
        <Button render={<Link href={crisisPlanOf(k)} />} className="whitespace-nowrap max-sm:px-2 max-[24rem]:text-sm">
          <ShieldAlert aria-hidden />
          {t.home.crisisPlan}
        </Button>
      )}
      <Button render={<Link href={reportAbout(k)} />} className="whitespace-nowrap max-sm:px-2 max-[24rem]:text-sm">
        <AlertTriangle aria-hidden />
        {t.home.reportIncident}
      </Button>
      <CrisisLine number={crisisLine} label={t.home.crisisLine} className="max-lg:hidden" />
    </>
  );
}
