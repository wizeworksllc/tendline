import type { ElementType } from "react";
import type { VisitGroup } from "@tendline/contracts";
import { fieldFormat, terms as termsOf, visitFormWords, type Lang } from "@tendline/i18n";

/**
 * VISIT-38 (D-180): the other visits of a day at one location, on a visit of it, in the office and the consultant app.
 * Each row opens its visit; the visit open now is marked and has no link. `linkAs`: the app's link (Next's Link).
 */
export function VisitDay({ lang, group, current, href, linkAs: Link = "a" }: { lang: Lang; group: VisitGroup; current: string; href: (visitId: string) => string; linkAs?: ElementType }) {
  const w = visitFormWords(lang);
  const f = fieldFormat(lang);
  const terms = termsOf(lang);
  const first = group.visits[0];
  const last = group.visits.at(-1);
  return (
    <div className="flex flex-col gap-2">
      {first && last && <p className="text-sm text-secondary">{w.dayLine(group.visits.length, f.clockRange(first.start, last.end))}</p>}
      <ul className="flex flex-col divide-y divide-base-300 border-t border-base-300">
        {group.visits.map((v) => {
          const name = `${v.client.firstName} ${v.client.lastName}`;
          const here = v.id === current;
          return (
            <li key={v.id} className={`flex items-baseline gap-3 py-2.5 ${here ? "" : "row-link-host"}`} aria-current={here || undefined}>
              <span className="w-32 shrink-0 text-sm whitespace-nowrap tabular-nums text-secondary">{f.clockRange(v.start, v.end)}</span>
              {here ? (
                <span className="min-w-0 flex-auto truncate font-semibold">{name}</span>
              ) : (
                <Link href={href(v.id)} className="row-link min-w-0 flex-auto truncate font-normal">{name}</Link>
              )}
              {v.status !== "scheduled" && <span className="shrink-0 text-sm text-secondary">{terms.visitStatus[v.status]}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
