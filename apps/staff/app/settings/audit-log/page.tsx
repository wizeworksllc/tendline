import type { Metadata } from "next";
import Link from "next/link";
import { Alert, Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { AUDIT_RANGES, AUDIT_VIEWS, type AuditLog } from "@tendline/contracts";
import { Download, ShieldCheck } from "@tendline/ui/icons";
import { Pager } from "@/components/pager";
import { RangeSelect } from "@/components/range-select";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { getWords } from "@/lib/lang";
import { AuditSearch } from "./audit-search";
import { auditQuery, getAuditLog } from "./data";
import { PickDatesDialog } from "./range-dialog";
import { actionText, what, when, who } from "./format";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["audit-log"].label };
}

const BASE = "/settings/audit-log";

/** PLAT-03: every view, change, export and sign-in, newest first. Read-only. */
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
  const exportQuery = new URLSearchParams(Object.entries(query).filter(([k]) => k !== "page"));
  // The filters a picked range keeps: everything but the period and the page.
  const keep = new URLSearchParams(Object.entries(query).filter(([k]) => !["days", "from", "to", "page"].includes(k))).toString();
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

      <section aria-label={w.entries} className="flex flex-col gap-3">
        <StatusTabs
          label={w.action}
          tabs={AUDIT_VIEWS.map((v) => ({ label: terms.auditView[v], href: href({ view: v }), count: log.counts[v], current: v === log.view }))}
        />
        <div className="flex flex-wrap items-center gap-2.5">
          <AuditSearch people={log.people} />
          <RangeSelect
            label={w.person}
            param="staff"
            value={log.staff?.id ?? ""}
            fallback=""
            reset={["page"]}
            options={[
              { value: "", label: t.common.everyone },
              ...log.people.map((p) => ({ value: p.id, label: p.name })),
              ...(log.staff && !log.people.some((p) => p.id === log.staff!.id) ? [{ value: log.staff.id, label: log.staff.name }] : []),
            ]}
          />
          {log.range ? (
            <span className="flex flex-wrap items-center gap-2">
              <span>{shown}</span>
              <Link href={href({ from: undefined, to: undefined, days: undefined })} className="link link-primary">{w.range.clear}</Link>
            </span>
          ) : (
            <RangeSelect
              label={w.period}
              param="days"
              value={String(log.days)}
              fallback="7"
              reset={["page"]}
              options={AUDIT_RANGES.map((d) => ({ value: String(d), label: w.lastDays(d) }))}
            />
          )}
          <PickDatesDialog keep={keep} from={log.range?.from ?? ""} to={log.range?.to ?? log.today} />
          {log.client && (
            <span className="flex items-center gap-2">
              <span>{w.client(log.client.initials)}</span>
              <Link href={href({ client: undefined })} className="link link-primary">{w.everyClient}</Link>
            </span>
          )}
        </div>

        {log.items.length ? (
          <Card>
            <Table size="sm" stack="2xl">
              <thead>
                <tr>
                  <th scope="col">{s.when}</th>
                  <th scope="col">{s.who}</th>
                  <th scope="col">{w.action}</th>
                  <th scope="col">{w.what}</th>
                  <th scope="col">{w.from}</th>
                </tr>
              </thead>
              <tbody>
                {log.items.map((e) => {
                  const it = what(e, lang);
                  return (
                    <tr key={e.id}>
                      <th scope="row" className="whitespace-nowrap font-normal tabular-nums">{when(e.at, log.today, lang)}</th>
                      <td data-label={s.who}>
                        {e.actor ? (
                          <Link href={href({ staff: e.actor.id })} className="link link-hover" title={w.onlyEntries(e.actor.name)}>
                            {who(e, lang)}
                          </Link>
                        ) : (
                          who(e, lang)
                        )}
                      </td>
                      <td data-label={w.action}>
                        {e.action === "break_glass" ? <StateLabel text={terms.auditAction[e.action]} tone="error" /> : actionText(e, lang)}
                      </td>
                      <td data-label={w.what}>
                        {it.href ? <Link href={it.href} className="link link-primary">{it.text}</Link> : it.text}
                      </td>
                      <td data-label={w.from} className="text-secondary">{terms.auditSource[e.source]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<ShieldCheck aria-hidden />} title={w.noEntries} description={log.range ? w.range.none(f.dateShort(log.range.from), f.dateShort(log.range.to)) : w.noEntriesText(log.days)} />
            </CardBody>
          </Card>
        )}
        <Pager page={log.page} pageSize={log.pageSize} total={log.total} />
      </section>
    </SettingsPage>
  );
}

/** PLAT-03: Tendline support's emergency access, always in view when it happened. */
async function BreakGlass({ log, href }: { log: AuditLog; href: string }) {
  const { t, f } = await getWords();
  const w = t.settings.audit;
  const { count, last, days } = log.breakGlass;
  return (
    <Alert color="warning" variant="soft" role="status">
      <span>
        {w.breakGlass(count, days)}
        {last ? w.lastUse(f.dateShort(last.day), f.clock(last.time)) : ""}
        {w.eachUse}{" "}
        {log.view !== "break_glass" && <Link href={href} className="link">{w.showUses(count)}</Link>}
      </span>
    </Alert>
  );
}
