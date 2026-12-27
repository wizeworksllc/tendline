import { PageAlerts } from "@tendline/ui/alerts";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Stat, StatDesc, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import { StatStrip } from "@tendline/ui/stat-strip";
import type { BreakGlassPage, TenantList, TenantRow } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { Building2 } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StateLabel } from "@/components/state-label";
import { currentOperator, getJson } from "@/lib/api";
import { clock, num } from "@/lib/format";
import { openRequests, openRequestsLine } from "@/lib/requests";
import { tenantState } from "@/lib/tenant-state";
import { NewTenantDialog } from "./new-tenant";

export const metadata: Metadata = { title: "Tenants" };

const t = consoleWords;

/** The main address on one line, and "+3" for the others; their names are read out and shown on hover. */
function Address({ row }: { row: Pick<TenantRow, "host" | "otherHosts"> }) {
  const others = row.otherHosts;
  return (
    <span className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
      <span className="truncate font-mono text-sm">{row.host}</span>
      {others.length > 0 && (
        <span className="flex-none text-sm text-secondary" title={others.join("\n")}>
          <span aria-hidden>+{others.length}</span>
          <span className="sr-only">, also {others.join(", ")}</span>
        </span>
      )}
    </span>
  );
}

/** TEN-06: every agency on the platform, with counts only. Never a client's name. */
export default async function TenantsPage() {
  const [list, breakGlass, me, c] = await Promise.all([
    getJson<TenantList>("/platform/tenants"),
    getJson<BreakGlassPage>("/platform/break-glass"),
    currentOperator(),
    clock(),
  ]);
  if (!list) throw new Error("GET /platform/tenants returned nothing");
  if (!breakGlass) throw new Error("GET /platform/break-glass returned nothing");
  const open = openRequests(breakGlass);
  const waiting = breakGlass.open.filter((r) => r.state === "waiting");
  const isAdmin = me?.roles.includes("platform_admin") ?? false;

  return (
    <div className="@container flex flex-col gap-page">
      <PageHeader
        title="Tenants"
        description="Every agency on Tendline. Counts only: client records stay inside each agency."
        actions={isAdmin && <NewTenantDialog />}
      />
      <PageAlerts
        name="tenants"
        groups={[
          {
            key: "requests",
            tone: "warning",
            ids: waiting.map((r) => r.id),
            items: waiting.map((r) => ({ id: r.id, title: `${consoleWords.requestKind[r.kind]}: ${r.tenant.name}`, text: consoleWords.breakGlass.by(r.requestedBy.name), act: { label: consoleWords.breakGlass.open, href: "/break-glass" } })),
          },
        ]}
      />

      <StatStrip>
        <Stat>
          <StatTitle>Live tenants</StatTitle>
          <StatValue className="tabular-nums">{num(list.live)}</StatValue>
          <StatDesc>Staff can sign in now</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>Setting up</StatTitle>
          <StatValue className="tabular-nums">{num(list.settingUp)}</StatValue>
          <StatDesc>{list.settingUp ? "Not live yet" : "None waiting to go live"}</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>Active staff</StatTitle>
          <StatValue className="tabular-nums">{num(list.activeStaff7d)}</StatValue>
          <StatDesc>Signed in, last 7 days</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>Open break-glass</StatTitle>
          <StatValue className="tabular-nums">{num(open.total)}</StatValue>
          <StatDesc>
            <Link href="/break-glass" className="link link-hover">{openRequestsLine(open)}</Link>
          </StatDesc>
        </Stat>
      </StatStrip>

      {list.items.length ? (
        <Card className="@container overflow-hidden">
          <Table size="sm" stack="xl">
            <caption className="sr-only">Tenants, {list.items.length} in all</caption>
            <thead>
              <tr>
                <th scope="col">Tenant</th>
                <th scope="col" className="hidden @xl:table-cell">Status</th>
                <th scope="col" className="hidden @4xl:table-cell">Address</th>
                <th scope="col" className="hidden @5xl:table-cell">Database</th>
                <th scope="col" className="hidden text-end @xl:table-cell">Staff</th>
                <th scope="col" className="hidden text-end @xl:table-cell">Active clients</th>
                <th scope="col" className="hidden @xl:table-cell">Last activity</th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((x) => {
                const s = tenantState(x.status);
                return (
                  // The name's link covers the whole row, so the row is one big target on a phone.
                  <tr key={x.id} className="row-link-host">
                    <th scope="row" className="font-normal">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        {/* A phone: the badge beside the name, the counts on one muted line, then the address. */}
                        <span className="flex min-w-0 items-center justify-between gap-2">
                          <Link href={`/tenants/${x.slug}`} className="link link-hover font-semibold row-link">{x.name}</Link>
                          <span className="flex-none @xl:hidden"><StateLabel text={s.text} tone={s.tone} /></span>
                        </span>
                        <span className="text-sm text-secondary tabular-nums @xl:hidden">
                          {[`${num(x.activeStaff)} staff`, `${num(x.activeClients)} ${x.activeClients === 1 ? "client" : "clients"}`, x.lastActivity ? c.ago(x.lastActivity) : "No sign-ins yet"].join(" · ")}
                        </span>
                        <span className="text-secondary @4xl:hidden">
                          {x.host ? <Address row={x} /> : <span className="font-mono text-sm">{x.slug}</span>}
                        </span>
                        <span className="hidden font-mono text-sm text-secondary @4xl:inline">{x.slug}</span>
                      </span>
                    </th>
                    <td className="hidden @xl:table-cell"><StateLabel text={s.text} tone={s.tone} /></td>
                    <td className="hidden @4xl:table-cell">
                      {x.host ? <Address row={x} /> : <span className="text-secondary">None yet</span>}
                    </td>
                    <td className="hidden whitespace-nowrap text-sm @5xl:table-cell">{t.placementShort[x.placement]}</td>
                    <td className="hidden text-end tabular-nums @xl:table-cell">{num(x.activeStaff)}</td>
                    <td className="hidden text-end tabular-nums @xl:table-cell">{num(x.activeClients)}</td>
                    <td className="hidden whitespace-nowrap text-sm @xl:table-cell">{x.lastActivity ? c.ago(x.lastActivity) : <span className="text-secondary">No sign-ins yet</span>}</td>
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
              icon={<Building2 aria-hidden />}
              title="No tenants yet"
              description="Each agency on Tendline shows here once it is created, with its address, staff count and last sign-in."
              actions={isAdmin && <NewTenantDialog />}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
