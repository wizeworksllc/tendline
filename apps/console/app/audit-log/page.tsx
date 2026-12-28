import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { OPERATOR_EVENT_ACTIONS, OPERATOR_EVENT_QUERY, OPERATOR_EVENT_SORT_START, type OperatorEventSort, type OperatorEvent, type OperatorEventPage, type OperatorEventQuery } from "@tendline/contracts";
import { consoleWords, domainSetupWords, terms } from "@tendline/i18n";
import { ScrollText } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import type { SortColumn } from "@tendline/ui/list-sort";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexFilters, ListFoot, SortHead } from "@/components/list-parts";
import { getJson } from "@/lib/api";
import { clock, monthName, plainDay } from "@/lib/format";

export const metadata: Metadata = { title: "Audit log" };

const t = consoleWords;
const domainKind = terms("en").domainKind;
/** Addresses shown in a row before the rest fold into "and 2 more". */
const HOSTS_SHOWN = 3;

const COLUMNS: Record<OperatorEventSort, SortColumn<OperatorEventSort>> = {
  when: { key: "when", label: "When", holds: "date" },
  operator: { key: "operator", label: t.auditFilters.operator, holds: "text" },
  action: { key: "action", label: t.auditFilters.action, holds: "text" },
  tenant: { key: "tenant", label: t.auditFilters.tenant, holds: "text" },
};
const head = (key: OperatorEventSort, className?: string) => <SortHead column={COLUMNS[key]} start={OPERATOR_EVENT_SORT_START} {...(className ? { className } : {})} />;

/** The addresses an agency was made with or went live on, the first few by name. */
function Hosts({ hosts }: { hosts: string[] }) {
  const rest = hosts.slice(HOSTS_SHOWN);
  return (
    <span className="flex flex-col gap-0.5">
      {hosts.slice(0, HOSTS_SHOWN).map((h) => <span key={h} className="font-mono text-sm break-all">{h}</span>)}
      {rest.length > 0 && (
        <span className="text-sm text-secondary" title={rest.join("\n")}>
          <span aria-hidden>{t.moreHosts(rest.length)}</span>
          <span className="sr-only">, also {rest.join(", ")}</span>
        </span>
      )}
    </span>
  );
}

/**
 * The facts of one change, in words, or null when the event holds none. Rows logged
 * before an event kept its facts (C10) show nothing rather than a guess.
 */
function detail(e: OperatorEvent): ReactNode {
  const d = e.detail;
  switch (e.action) {
    case "tenant_created":
    case "went_live":
      return d.hosts?.length ? <Hosts hosts={d.hosts} /> : null;
    case "tenant_renamed":
      return <>From “{d.from}” to “{d.to}”</>;
    case "plan_changed":
      return <>From {d.from ?? "no plan"} to {d.to ?? "no plan"}</>;
    case "flag_changed":
      return <>{d.flag ? t.tenantFlag[d.flag].label : "An add-on"} turned {d.on ? "on" : "off"}</>;
    case "owner_invited":
      if (!d.name) return null;
      return (
        <span className="flex flex-col gap-0.5">
          <span>{d.name}</span>
          {d.email && <span className="text-sm text-secondary break-all">{d.email}</span>}
        </span>
      );
    case "domain_added":
    case "domain_verified":
    case "domain_checked":
    case "domain_steps_sent":
    case "domain_made_main":
    case "domain_removed":
      return (
        <span className="flex flex-col gap-0.5">
          <span className="font-mono text-sm break-all">{d.host}</span>
          {d.domainKind && <span className="text-sm text-secondary">{domainKind[d.domainKind]}</span>}
          {d.state && <span className="text-sm text-secondary">{domainSetupWords("en").badge[d.state]}</span>}
        </span>
      );
    case "request_made":
    case "request_approved":
    case "request_declined":
    case "request_withdrawn":
    case "request_expired":
    case "access_ended":
    case "support_opened":
      if (!d.requestKind) return null;
      return (
        <>
          {t.requestKind[d.requestKind]}
          {d.requestKind === "break_glass" && d.access && `, ${t.access[d.access].toLowerCase()}, ${d.hours} h`}
        </>
      );
    case "restore_test_logged":
      return <>Test of {d.testedOn ? plainDay(d.testedOn) : "an unknown day"}: {d.passed ? t.restoreResult.passed.toLowerCase() : t.restoreResult.failed.toLowerCase()}</>;
    case "walkthrough_answered":
      return d.agency ? <>{d.agency}</> : null;
    case "release_notes_sent":
      return (
        <span className="flex flex-col gap-0.5">
          <span>{d.version}</span>
          {d.email && <span className="text-sm text-secondary break-all">{d.email}</span>}
        </span>
      );
    case "usage_downloaded":
      return d.month ? <>{monthName(d.month)}</> : null;
    case "course_published":
    case "course_sent":
    case "course_taken_back":
    case "course_retired":
    case "course_restored":
    case "course_edited":
      if (!d.course) return null;
      return (
        <span className="flex flex-col gap-0.5">
          <span>{d.course}</span>
          {d.agencies !== undefined && <span className="text-sm text-secondary">{t.training.sentTo(d.agencies, d.people ?? 0)}</span>}
        </span>
      );
    case "signed_out":
      return d.idle ? <>Not in use</> : null;
    case "two_step_changed":
      return d.twoStep ? <>{{ on: "Turned on", off: "Turned off", codes: "New backup codes" }[d.twoStep]}</> : null;
    case "signed_in":
    case "sign_in_failed":
    case "password_set":
      return null;
  }
}

/** The agency a change was made to, as a link to it, or "Platform". */
function Agency({ e }: { e: OperatorEvent }) {
  return e.tenant ? (
    <Link href={`/tenants/${e.tenant.slug}`} className="link link-hover">{e.tenant.name}</Link>
  ) : (
    <span className="text-secondary">Platform</span>
  );
}

/**
 * TEN-06, TEN-10: every change an operator made through the console, newest
 * first. Every operator reads it; nobody changes it. What an operator did inside
 * an agency under support access is in that agency's own audit log.
 */
export default async function AuditLogPage({ searchParams }: { searchParams: Promise<OperatorEventQuery> }) {
  const raw = await searchParams;
  // The API checks each filter and ignores one it doesn't know.
  const q = new URLSearchParams();
  for (const k of OPERATOR_EVENT_QUERY) {
    const v = raw[k];
    if (typeof v === "string" && v && !(k === "page" && v === "1")) q.set(k, v);
  }
  const [log, c] = await Promise.all([getJson<OperatorEventPage>(`/platform/audit${q.size ? `?${q}` : ""}`), clock()]);
  if (!log) throw new Error("GET /platform/audit returned nothing");
  const chosen = log.tenants.find((x) => x.id === log.tenantId) ?? null;
  const filtered = Boolean(log.tenantId || log.action || log.operatorId);

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title="Audit log"
        description="Every change an operator made in the console: agencies, addresses, add-ons, training courses, two-person requests and restore tests. What support did inside an agency is in that agency's own audit log, which its Owners read."
      />

      {/* C10: the choices are in the address, so a view can be shared; the API applies them together. */}
      <IndexList
        toolbar={
          <IndexFilters
            filters={[
              { key: "action", label: t.auditFilters.action, icon: "kind", options: [{ value: "", label: t.auditFilters.allActions }, ...OPERATOR_EVENT_ACTIONS.map((a) => ({ value: a, label: t.operatorEvent[a] }))] },
              { key: "tenant", label: t.auditFilters.tenant, icon: "partner", options: [{ value: "", label: t.auditFilters.allTenants }, ...log.tenants.map((x) => ({ value: x.id, label: x.name }))] },
              { key: "operator", label: t.auditFilters.operator, icon: "staff", options: [{ value: "", label: t.auditFilters.allOperators }, ...log.operators.map((o) => ({ value: o.id, label: o.name }))] },
            ]}
            sorts={{ columns: Object.values(COLUMNS), start: OPERATOR_EVENT_SORT_START }}
          />
        }
      >
      {log.items.length ? (
        <Card className="@container overflow-hidden">
          <Table size="sm" stack="xl">
            <caption className="sr-only">Operator changes{chosen ? ` to ${chosen.name}` : ""}</caption>
            <thead>
              <tr>
                {head("when")}
                {head("operator", "hidden @4xl:table-cell")}
                {head("action", "hidden @xl:table-cell")}
                {head("tenant", "hidden @xl:table-cell")}
                <th scope="col" className="hidden @xl:table-cell">Detail</th>
              </tr>
            </thead>
            <tbody>
              {log.items.map((e) => {
                const facts = detail(e);
                return (
                  <tr key={e.id}>
                    <th scope="row" className="font-normal">
                      {/* A phone: what happened, then who, where and when on one muted line, then the detail. */}
                      <span className="flex min-w-0 flex-col gap-0.5 @xl:hidden">
                        <span className="font-semibold">{t.operatorEvent[e.action]}</span>
                        <span className="text-sm text-secondary">
                          {e.operator.name} · <Agency e={e} /> · {c.at(e.at)}
                        </span>
                        {facts && <span className="mt-1">{facts}</span>}
                      </span>
                      <span className="hidden flex-col gap-0.5 whitespace-nowrap @xl:flex">
                        <span>{c.day(e.at)}</span>
                        <span className="text-sm text-secondary">{c.time(e.at)}</span>
                      </span>
                    </th>
                    <td className="hidden @4xl:table-cell">{e.operator.name}</td>
                    <td className="hidden @xl:table-cell">
                      <span className="font-semibold">{t.operatorEvent[e.action]}</span>
                      {/* Below 56rem the operator goes under what they did, so a long address in the detail keeps room. */}
                      <span className="block text-sm text-secondary @4xl:hidden">{e.operator.name}</span>
                    </td>
                    <td className="hidden @xl:table-cell"><Agency e={e} /></td>
                    <td className="hidden @xl:table-cell @5xl:max-w-md">{facts ?? <span className="text-secondary">{t.detailNotRecorded}</span>}</td>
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
              icon={<ScrollText aria-hidden />}
              title={filtered ? t.auditFilters.none : "No operator changes yet"}
              description="Each change made here shows in this log: who made it, when, and to which agency."
              actions={filtered && <Link href="/audit-log" className="btn">{t.auditFilters.clear}</Link>}
            />
          </CardBody>
        </Card>
      )}
      <ListFoot page={log.page} total={log.total} />
      </IndexList>
    </div>
  );
}
