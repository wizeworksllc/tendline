import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { OperatorEvent, OperatorEventPage } from "@tendline/contracts";
import { consoleWords, domainSetupWords, terms } from "@tendline/i18n";
import { ScrollText } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { Pager } from "@/components/pager";
import { getJson } from "@/lib/api";
import { clock, monthName, plainDay } from "@/lib/format";
import { TenantFilter } from "./tenant-filter";

export const metadata: Metadata = { title: "Audit log" };

const t = consoleWords;
const domainKind = terms("en").domainKind;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The facts of one change, in words. Empty when the action says it all. */
function Detail({ e }: { e: OperatorEvent }) {
  const d = e.detail;
  switch (e.action) {
    case "tenant_renamed":
      return <>From “{d.from}” to “{d.to}”</>;
    case "plan_changed":
      return <>From {d.from ?? "no plan"} to {d.to ?? "no plan"}</>;
    case "flag_changed":
      return <>{d.flag ? t.tenantFlag[d.flag].label : "An add-on"} turned {d.on ? "on" : "off"}</>;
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
      if (!d.requestKind) return null;
      return (
        <>
          {t.requestKind[d.requestKind]}
          {d.requestKind === "break_glass" && d.access && `, ${t.access[d.access].toLowerCase()}, ${d.hours} h`}
        </>
      );
    case "restore_test_logged":
      return <>Test of {d.testedOn ? plainDay(d.testedOn) : "an unknown day"}: {d.passed ? t.restoreResult.passed.toLowerCase() : t.restoreResult.failed.toLowerCase()}</>;
    case "usage_downloaded":
      return d.month ? <>{monthName(d.month)}</> : null;
    default:
      return null;
  }
}

/**
 * TEN-06, TEN-10: every change an operator made through the console, newest
 * first. Every operator reads it; nobody changes it. What an operator did inside
 * an agency under support access is in that agency's own audit log.
 */
export default async function AuditLogPage({ searchParams }: { searchParams: Promise<{ tenant?: string; page?: string }> }) {
  const { tenant, page } = await searchParams;
  const q = new URLSearchParams();
  if (tenant && UUID.test(tenant)) q.set("tenant", tenant);
  if (page && /^\d{1,5}$/.test(page) && page !== "1") q.set("page", page);
  const [log, c] = await Promise.all([getJson<OperatorEventPage>(`/platform/audit${q.size ? `?${q}` : ""}`), clock()]);
  if (!log) throw new Error("GET /platform/audit returned nothing");
  const chosen = log.tenants.find((x) => x.id === log.tenantId) ?? null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Audit log"
        description="Every change an operator made in the console: agencies, addresses, add-ons, two-person requests and restore tests. What support did inside an agency is in that agency's own audit log, which its Owners read."
        actions={<TenantFilter tenantId={log.tenantId} tenants={log.tenants} />}
      />

      {log.items.length ? (
        <Card className="@container overflow-hidden">
          <Table size="sm" stack="xl">
            <caption className="sr-only">Operator changes{chosen ? ` to ${chosen.name}` : ""}, newest first</caption>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col" className="hidden @4xl:table-cell">Operator</th>
                <th scope="col">What</th>
                <th scope="col">Tenant</th>
                <th scope="col">Detail</th>
              </tr>
            </thead>
            <tbody>
              {log.items.map((e) => (
                <tr key={e.id}>
                  <th scope="row" className="font-normal whitespace-nowrap">
                    <span className="flex flex-col gap-0.5">
                      <span>{c.day(e.at)}</span>
                      <span className="text-sm text-secondary">{c.time(e.at)}</span>
                    </span>
                  </th>
                  {/* Below 56rem the operator goes under what they did, so a long address in the detail keeps room. */}
                  <td data-label="Operator" className="hidden @4xl:table-cell">{e.operator.name}</td>
                  <td data-label="What">
                    <span className="font-semibold">{t.operatorEvent[e.action]}</span>
                    <span className="block text-sm text-secondary @4xl:hidden">{e.operator.name}</span>
                  </td>
                  <td data-label="Tenant">
                    {e.tenant ? (
                      <Link href={`/tenants/${e.tenant.slug}`} className="link link-hover">{e.tenant.name}</Link>
                    ) : (
                      <span className="text-secondary">Platform</span>
                    )}
                  </td>
                  {/* Stacked on a phone, Silica pushes the last cell to the end like a row button; the detail is text, so it starts at the left. */}
                  <td data-label="Detail" className="ms-0! @5xl:max-w-md"><Detail e={e} /></td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<ScrollText aria-hidden />}
              title={chosen ? `No changes to ${chosen.name} yet` : "No operator changes yet"}
              description="Each change made here shows in this log: who made it, when, and to which agency."
              actions={chosen && <Link href="/audit-log" className="btn">Show all tenants</Link>}
            />
          </CardBody>
        </Card>
      )}

      <Pager page={log.page} pageSize={log.pageSize} total={log.total} />
      <p className="text-sm text-secondary">{t.noClientData}</p>
    </div>
  );
}
