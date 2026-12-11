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
import { formatShortDay } from "@/lib/format";
import { clock } from "@/lib/visits";
import { words } from "@/lib/words";
import { auditQuery, getAuditLog } from "./data";
import { actionText, what, when, who } from "./format";

export const metadata: Metadata = { title: "Audit log" };

const BASE = "/settings/audit-log";

/** PLAT-03: every view, change, export and sign-in, newest first. Read-only. */
export default async function AuditLogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = auditQuery(await searchParams);
  const log = await getAuditLog(query);
  const href = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams({ ...query, ...changes } as Record<string, string>);
    for (const [k, v] of [...next.entries()]) if (!v) next.delete(k);
    next.delete("page");
    if (next.get("view") === "all") next.delete("view");
    if (next.get("days") === "7") next.delete("days");
    return next.size ? `${BASE}?${next}` : BASE;
  };
  const exportQuery = new URLSearchParams(Object.entries(query).filter(([k]) => k !== "page"));

  return (
    <SettingsPage
      title="Audit log"
      description="Every view and change of client data, and every sign-in and export, kept for at least 6 years. Entries can't be changed or removed."
      actions={
        <a href={`${BASE}/export${exportQuery.size ? `?${exportQuery}` : ""}`} className="btn" download>
          <Download aria-hidden />
          Export CSV
        </a>
      }
    >
      {log.breakGlass.count > 0 && <BreakGlass log={log} href={href({ view: "break_glass", days: String(Math.max(log.days, log.breakGlass.days)) })} />}

      <section aria-label="Entries" className="flex flex-col gap-3">
        <StatusTabs
          label="Action"
          tabs={AUDIT_VIEWS.map((v) => ({ label: words.auditView[v], href: href({ view: v }), count: log.counts[v], current: v === log.view }))}
        />
        <div className="flex flex-wrap items-center gap-2.5">
          <RangeSelect
            label="Person"
            param="staff"
            value={log.staff?.id ?? ""}
            fallback=""
            reset={["page"]}
            options={[
              { value: "", label: "Everyone" },
              ...log.people.map((p) => ({ value: p.id, label: p.name })),
              ...(log.staff && !log.people.some((p) => p.id === log.staff!.id) ? [{ value: log.staff.id, label: log.staff.name }] : []),
            ]}
          />
          <RangeSelect
            label="Period"
            param="days"
            value={String(log.days)}
            fallback="7"
            reset={["page"]}
            options={AUDIT_RANGES.map((d) => ({ value: String(d), label: `Last ${d} days` }))}
          />
          {log.client && (
            <span className="flex items-center gap-2">
              <span>Client {log.client.initials}</span>
              <Link href={href({ client: undefined })} className="link link-primary">Show every client</Link>
            </span>
          )}
        </div>

        {log.items.length ? (
          <Card>
            <Table stack="2xl">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Who</th>
                  <th scope="col">Action</th>
                  <th scope="col">What</th>
                  <th scope="col">From</th>
                </tr>
              </thead>
              <tbody>
                {log.items.map((e) => {
                  const w = what(e);
                  return (
                    <tr key={e.id}>
                      <th scope="row" className="whitespace-nowrap font-normal tabular-nums">{when(e.at, log.today)}</th>
                      <td data-label="Who">
                        {e.actor ? (
                          <Link href={href({ staff: e.actor.id })} className="link link-hover" title={`Only ${e.actor.name}'s entries`}>
                            {who(e)}
                          </Link>
                        ) : (
                          who(e)
                        )}
                      </td>
                      <td data-label="Action">
                        {e.action === "break_glass" ? <StateLabel text={words.auditAction[e.action]} tone="error" /> : actionText(e)}
                      </td>
                      <td data-label="What">
                        {w.href ? <Link href={w.href} className="link link-primary">{w.text}</Link> : w.text}
                      </td>
                      <td data-label="From" className="text-secondary">{words.auditSource[e.source]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState
                size="sm"
                icon={<ShieldCheck aria-hidden />}
                title="No entries"
                description={`Nothing matches in the last ${log.days} days. Try a longer period or another action.`}
              />
            </CardBody>
          </Card>
        )}
        <Pager page={log.page} pageSize={log.pageSize} total={log.total} />
      </section>
    </SettingsPage>
  );
}

/** PLAT-03: Tendline support's emergency access, always in view when it happened. */
function BreakGlass({ log, href }: { log: AuditLog; href: string }) {
  const { count, last, days } = log.breakGlass;
  const times = count === 1 ? "once" : `${count} times`;
  return (
    <Alert color="warning" variant="soft" role="status">
      <span>
        Tendline support used break-glass access {times} in the last {days} days
        {last ? `, most recently on ${formatShortDay(last.day)} at ${clock(last.time)}` : ""}. Each use is in this log with its reason.{" "}
        {log.view !== "break_glass" && <Link href={href} className="link">Show {count === 1 ? "it" : "them"}</Link>}
      </span>
    </Alert>
  );
}
