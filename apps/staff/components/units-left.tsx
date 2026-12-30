import type { AuthorizationRow } from "@tendline/contracts";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { Progress } from "@wizeworks/silicaui-react";

type Units = Pick<AuthorizationRow, "unitsAuthorized" | "unitsUsed" | "unitsPeriod"> & { service: Pick<AuthorizationRow["service"], "unit"> };

/** "14 hours left", or "3 hours over" once more was used than approved. */
export function leftText(a: Units, t: StaffWords, f: StaffFormat): { text: string; of: string; over: boolean } {
  const w = t.authorizations;
  const left = a.unitsAuthorized - a.unitsUsed;
  const n = Math.abs(left);
  const of = w.of(f.number(a.unitsAuthorized, 2));
  // D-177: units for each month are this month's.
  return { text: (left < 0 ? w.over : w.left)(f.number(n, 2), a.service.unit, n === 1), of: a.unitsPeriod === "month" ? t.shared.thisMonth(of) : of, over: left < 0 };
}

/** AUTH-03, AUTH-08: what is left of an authorization, in words, with a bar of what is used. low: under a fifth is left. */
export function UnitsLeft({ of: a, low, t, f }: { of: Units; low: boolean; t: StaffWords; f: StaffFormat }) {
  const { text, of, over } = leftText(a, t, f);
  return (
    <span className="flex min-w-36 flex-col gap-1.5">
      <span className="whitespace-nowrap tabular-nums">
        <span className={`font-semibold ${over ? "text-error" : low ? "text-warning" : ""}`}>{text}</span> <span className="text-secondary">{of}</span>
      </span>
      <Progress value={Math.min(a.unitsUsed, a.unitsAuthorized)} max={a.unitsAuthorized} size="xs" color={over ? "error" : low ? "warning" : "primary"} aria-label={`${text} ${of}`} className="@xl:max-w-40" />
    </span>
  );
}
