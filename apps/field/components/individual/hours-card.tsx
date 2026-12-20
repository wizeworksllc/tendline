import { Card, CardBody, Progress } from "@wizeworks/silicaui-react";
import type { MyClient } from "@tendline/contracts";
import { CardHead } from "@/components/card-head";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { unitsText } from "@/lib/individual";

/** AUTH-03: what is left on each open authorization, the one that ends first on top. No authorization numbers. */
export function HoursCard({ units, words: { t, f }, className = "" }: { units: MyClient["units"]; words: Words; className?: string }) {
  const w = t.clients.units;
  const rows = units.map((u) => ({ ...u, text: unitsText(u, f) }));
  return (
    <Card className={className}>
      <CardBody className="gap-3">
        <CardHead title={rows.every((r) => r.text.time) ? w.hours : w.units} />
        {rows.length === 0 && (
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold">{w.none}</span>
            <span className="text-sm text-secondary">{w.noneText}</span>
          </div>
        )}
        {rows.map((r, i) => (
          <div key={i} className="flex flex-col gap-2">
            <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-xl font-semibold tabular-nums">{r.text.left}</span>
              <span className="text-sm text-secondary tabular-nums">{w.of(r.text.of)}</span>
              {r.left <= 0 && <StateLabel text={t.home.noUnits} tone="error" />}
            </p>
            <Progress color="primary" size="sm" value={r.left} max={r.authorized} aria-label={`${r.service}: ${r.text.left} ${w.of(r.text.of)}`} />
            <p className="text-sm text-secondary">{w.until(r.service, f.date(r.endDate))}</p>
          </div>
        ))}
      </CardBody>
    </Card>
  );
}
