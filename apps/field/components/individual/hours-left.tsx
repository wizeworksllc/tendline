import { Card, CardBody, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { MyClient } from "@tendline/contracts";
import { FACT_LINES } from "@/components/facts";
import { RecordSection } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/next-card";
import { unitsText, unitsUsed } from "@/lib/individual";

/** AUTH-03, D-161: what is used of each open authorization, the one that ends first on top. No authorization numbers. */
export function HoursLeft({ units, words: { t, f } }: { units: MyClient["units"]; words: Words }) {
  const w = t.clients.units;
  return (
    <RecordSection id="hours-left" title={units.every((u) => unitsText(u, f).time) ? w.hours : w.units} card={false}>
      <Card>
        <CardBody className="gap-3">
          {units.length === 0 && (
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold">{w.none}</span>
              <span className="text-sm text-secondary">{w.noneText}</span>
            </div>
          )}
          {units.map((u, i) => {
            const { used, total } = unitsUsed(u, f);
            return (
              <MetadataList key={i} className={FACT_LINES}>
                {units.length > 1 && <MetadataItem label={w.service}>{u.service}</MetadataItem>}
                <MetadataItem label={w.used}>
                  <span className="flex flex-wrap items-center justify-end gap-2 tabular-nums">
                    {u.left <= 0 && <StateLabel text={t.home.noUnits} tone="error" size="sm" />}
                    {u.unitsPeriod === "month" ? t.clients.thisMonth(w.usedOf(used, total)) : w.usedOf(used, total)}
                  </span>
                </MetadataItem>
                <MetadataItem label={w.ends}>{f.date(u.endDate)}</MetadataItem>
              </MetadataList>
            );
          })}
        </CardBody>
      </Card>
    </RecordSection>
  );
}
