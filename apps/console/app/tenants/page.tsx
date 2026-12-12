import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Stat, StatDesc, StatTitle, StatValue, Stats, Table } from "@wizeworks/silicaui-react";
import type { TenantList } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { Building2 } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { StateLabel } from "@/components/state-label";
import { currentOperator, getJson } from "@/lib/api";
import { clock, num } from "@/lib/format";
import { STACK_PAIR } from "@/lib/stack";
import { tenantState } from "@/lib/tenant-state";
import { NewTenantDialog } from "./new-tenant";

export const metadata: Metadata = { title: "Tenants" };

const t = consoleWords;
/** TEN-02: every address it has is a name under Tendline's. */
const NO_CUSTOM_DOMAIN = "Custom domain not set";

/** TEN-06: every agency on the platform, with counts only. Never a client's name. */
export default async function TenantsPage() {
  const [list, me, c] = await Promise.all([getJson<TenantList>("/platform/tenants"), currentOperator(), clock()]);
  if (!list) throw new Error("GET /platform/tenants returned nothing");
  const isAdmin = me?.roles.includes("platform_admin") ?? false;

  return (
    <div className="@container flex flex-col gap-6">
      <PageHeader
        title="Tenants"
        description="Every agency on Tendline. Counts only: client records stay inside each agency."
        actions={isAdmin && <NewTenantDialog />}
      />

      <Stats className="grid w-full grid-cols-2 bg-base-100 @3xl:grid-cols-4">
        <Stat>
          <StatTitle>Live tenants</StatTitle>
          <StatValue className="font-mono tabular-nums">{num(list.live)}</StatValue>
          <StatDesc>Staff can sign in now</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>Setting up</StatTitle>
          <StatValue className="font-mono tabular-nums">{num(list.settingUp)}</StatValue>
          <StatDesc>{list.settingUp ? "Not live yet" : "None waiting to go live"}</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>Active staff</StatTitle>
          <StatValue className="font-mono tabular-nums">{num(list.activeStaff7d)}</StatValue>
          <StatDesc>Signed in, last 7 days</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>Open break-glass</StatTitle>
          <StatValue className={`font-mono tabular-nums ${list.openBreakGlass ? "text-warning-content" : ""}`}>{num(list.openBreakGlass)}</StatValue>
          <StatDesc>
            <Link href="/break-glass" className="link link-hover">{list.openBreakGlass ? "Support access running now" : "No support access running"}</Link>
          </StatDesc>
        </Stat>
      </Stats>

      {list.items.length ? (
        <Card className="@container overflow-hidden">
          <Table stack="lg" hover>
            <caption className="sr-only">Tenants, {list.items.length} in all</caption>
            <thead>
              <tr>
                <th scope="col">Tenant</th>
                <th scope="col">Status</th>
                <th scope="col" className="hidden @4xl:table-cell">Address</th>
                <th scope="col" className="hidden @5xl:table-cell">Data</th>
                <th scope="col" className="text-end">Staff</th>
                <th scope="col" className="text-end">Active clients</th>
                <th scope="col">Last activity</th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((x) => {
                const s = tenantState(x.status);
                return (
                  // The name's link covers the whole row, so the row is one big target on a phone.
                  <tr key={x.id} className="relative">
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link href={`/tenants/${x.slug}`} className="link link-hover font-semibold after:absolute after:inset-0">{x.name}</Link>
                        <span className="font-mono text-sm text-secondary @4xl:hidden">{x.host ?? x.slug}</span>
                        {x.host && !x.customDomain && <span className="text-sm text-secondary @4xl:hidden">{NO_CUSTOM_DOMAIN}</span>}
                        <span className="hidden font-mono text-sm text-secondary @4xl:inline">{x.slug}</span>
                      </span>
                    </th>
                    <td data-label="Status" className={STACK_PAIR}><StateLabel text={s.text} tone={s.tone} /></td>
                    <td data-label="Address" className="hidden @4xl:table-cell">
                      {x.host ? (
                        <span className="flex flex-col gap-0.5">
                          <span className="font-mono text-sm break-all">{x.host}</span>
                          {x.otherHosts > 0 && <span className="text-sm text-secondary">and {x.otherHosts} more</span>}
                          {!x.customDomain && <span className="text-sm text-secondary">{NO_CUSTOM_DOMAIN}</span>}
                        </span>
                      ) : (
                        <span className="text-secondary">None yet</span>
                      )}
                    </td>
                    <td data-label="Data" className="hidden text-sm @5xl:table-cell">{x.placement === "shared" ? "Shared" : "Own database"}</td>
                    <td data-label="Staff" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(x.activeStaff)}</span></td>
                    <td data-label="Active clients" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(x.activeClients)}</span></td>
                    <td data-label="Last activity" className={`whitespace-nowrap text-sm ${STACK_PAIR}`}>{x.lastActivity ? c.ago(x.lastActivity) : <span className="text-secondary">No sign-ins yet</span>}</td>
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
      <p className="text-sm text-secondary">{t.noClientData}</p>
    </div>
  );
}
