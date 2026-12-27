import { PageAlerts } from "@tendline/ui/alerts";
import type { Metadata } from "next";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { AUDIT_RANGES, AUDIT_SORT_START, AUDIT_VIEWS, type AuditLog } from "@tendline/contracts";
import { Download, ShieldCheck } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { shiftDay } from "@/lib/visits";
import { auditQuery, getAuditLog } from "./data";
import { AuditResults } from "./results";
import { AuditTable } from "./audit-table";
import { auditColumns } from "./sorts";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["audit-log"].label };
}

const BASE = "/settings/audit-log";

/**
 * PLAT-03: every view, change, export and sign-in, newest first. Read-only.
 * D-131, D-159: the search bar has the period, the kind of action and the person; the individual is one of its
 * filters once their record opened the log. Words typed find a person, a record or an individual, in a request's
 * body: only IDs and codes reach the address.
 */
export default async function AuditLogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = auditQuery(await searchParams);
  const [log, { lang, t, terms, f }] = await Promise.all([getAuditLog(query), getWords()]);
  const s = t.settings;
  const w = s.audit;
  const href = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams({ ...query, ...changes } as Record<string, string>);
    for (const [k, v] of [...next.entries()]) if (!v) next.delete(k);
    next.delete("page");
    if (next.get("view") === "all") next.delete("view");
    if (next.get("days") === "7") next.delete("days");
    return next.size ? `${BASE}?${next}` : BASE;
  };
  const exportQuery = new URLSearchParams(Object.entries(query).filter(([k]) => k !== "page" && k !== "size"));
  const people = [...log.people, ...(log.staff && !log.people.some((p) => p.id === log.staff!.id) ? [log.staff] : [])];
  const start = !log.range && log.days === 7;
  const shown = log.range ? w.range.shown(f.dateShort(log.range.from), f.dateShort(log.range.to)) : null;

  return (
    <SettingsPage
      title={t.shared.settingsNav.pages["audit-log"].label}
      description={w.lede}
      actions={
        <a href={`${BASE}/export${exportQuery.size ? `?${exportQuery}` : ""}`} className="btn" download>
          <Download aria-hidden />
          {w.exportCsv}
        </a>
      }
    >
      {log.breakGlass.count > 0 && <BreakGlass log={log} href={href({ view: "break_glass", days: String(Math.max(log.days, log.breakGlass.days)), from: undefined, to: undefined })} />}

      <ListSearch>
      <section aria-label={w.entries}>
        <IndexList
          toolbar={
            <IndexFilters
              find="findEntry"
              period={{
                label: w.period,
                value: shown ?? w.lastDays(log.days),
                choices: AUDIT_RANGES.map((d) => ({ label: w.lastDays(d), changes: { days: d === 7 ? "" : String(d), from: "", to: "" }, on: !log.range && log.days === d })),
                dates: { from: log.range?.from ?? shiftDay(log.today, 1 - log.days), to: log.range?.to ?? log.today, max: log.today, lang, drops: ["days"] },
                ...(start ? {} : { reset: { days: "", from: "", to: "" } }),
              }}
              filters={[
                { key: "view", label: w.action, icon: "status", start: "all", options: AUDIT_VIEWS.map((v) => ({ value: v, label: terms.auditView[v], count: log.counts[v] })) },
                // Only the individual's ID and initials: never a name in the address.
                ...(log.client ? [{ key: "client", label: w.individual, icon: "people" as const, options: [{ value: "", label: w.allClients }, { value: log.client.id, label: w.client(log.client.initials) }] }] : []),
                { key: "staff", label: w.person, icon: "staff", options: [{ value: "", label: t.common.everyone }, ...people.map((p) => ({ value: p.id, label: p.name }))] },
              ]}
              sorts={{ columns: Object.values(auditColumns(t)), start: AUDIT_SORT_START }}
            />
          }
        >
        <AuditResults filters={query}>
        {log.items.length ? (
          <>
            <AuditTable log={log} filters={query} />
            <ListFoot page={log.page} total={log.total} />
          </>
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<ShieldCheck aria-hidden />} title={w.noEntries} description={log.range ? w.range.none(f.dateShort(log.range.from), f.dateShort(log.range.to)) : w.noEntriesText(log.days)} />
            </CardBody>
          </Card>
        )}
        </AuditResults>
        </IndexList>
      </section>
      </ListSearch>
    </SettingsPage>
  );
}

/** PLAT-03: Tendline support's emergency access, in the pill when it happened. */
async function BreakGlass({ log, href }: { log: AuditLog; href: string }) {
  const { t, f } = await getWords();
  const w = t.settings.audit;
  const { count, last, days } = log.breakGlass;
  return (
    <PageAlerts
      name="audit-log"
      groups={[
        {
          key: "break-glass",
          tone: "warning",
          ids: [`${count}:${last?.day ?? ""}T${last?.time ?? ""}`],
          items: [
            {
              id: "uses",
              title: w.breakGlass(count, days),
              text: `${last ? w.lastUse(f.dateShort(last.day), f.clock(last.time)).replace(/^, /, "") : ""}${w.eachUse}`,
              ...(log.view !== "break_glass" ? { act: { label: w.showUses(count), href } } : {}),
            },
          ],
        },
      ]}
    />
  );
}
