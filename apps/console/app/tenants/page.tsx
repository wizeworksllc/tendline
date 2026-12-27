import { PageAlerts } from "@tendline/ui/alerts";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { TENANT_STATUSES, listSort, sortRows, type BreakGlassPage, type TenantList, type TenantRow } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { Building2 } from "@tendline/ui/icons";
import { IndexList, OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import type { ListTile } from "@tendline/ui/list-tiles";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexFilters, ListRows, ListTiles, SortHead } from "@/components/list-parts";
import { StateLabel } from "@/components/state-label";
import { currentOperator, getJson } from "@/lib/api";
import { clock, num } from "@/lib/format";
import { openRequests, openRequestsLine } from "@/lib/requests";
import { tenantState } from "@/lib/tenant-state";
import { NewTenantDialog } from "./new-tenant";

export const metadata: Metadata = { title: "Tenants" };

const t = consoleWords;
const w = consoleWords.tenantList;

const START = "name";
const COLUMNS = {
  name: { key: "name", label: "Tenant", holds: "text" },
  status: { key: "status", label: "Status", holds: "status" },
  host: { key: "host", label: "Address", holds: "text" },
  database: { key: "database", label: "Database", holds: "text" },
  staff: { key: "staff", label: "Staff", holds: "number" },
  clients: { key: "clients", label: "Active clients", holds: "number" },
  activity: { key: "activity", label: "Last activity", holds: "date" },
} satisfies Record<string, SortColumn>;
type Sort = keyof typeof COLUMNS;
const SORTS = Object.keys(COLUMNS) as Sort[];
const head = (key: Sort, className?: string) => <SortHead column={COLUMNS[key]} start={START} {...(className ? { className } : {})} />;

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

/**
 * TEN-06: every agency on the platform, with counts only. Never a client's name.
 * D-159, the index page standard: the search bar, the tiles, then the list.
 */
export default async function TenantsPage({ searchParams }: { searchParams: Promise<{ status?: string; sort?: string }> }) {
  const [asked, list, breakGlass, me, c] = await Promise.all([
    searchParams,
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
  const status = TENANT_STATUSES.find((s) => s === asked.status) ?? null;
  const rows = sortRows(status ? list.items.filter((x) => x.status === status) : list.items, listSort(asked.sort, SORTS, START), {
    name: (x) => x.name,
    status: (x) => TENANT_STATUSES.indexOf(x.status),
    host: (x) => x.host,
    database: (x) => t.placementShort[x.placement],
    staff: (x) => x.activeStaff,
    clients: (x) => x.activeClients,
    activity: (x) => x.lastActivity,
  });
  const tiles: ListTile[] = [
    { key: "live", label: w.live, value: num(list.live), sub: w.liveText, tone: "main", href: "/tenants?status=active", on: status === "active" },
    { key: "setup", label: w.settingUp, value: num(list.settingUp), empty: !list.settingUp, sub: w.settingUpText, tone: "step", href: "/tenants?status=onboarding", on: status === "onboarding" },
    { key: "staff", label: w.staff, value: num(list.activeStaff7d), empty: !list.activeStaff7d, sub: w.staffText, tone: "approved", href: "/tenants?sort=-staff" },
    { key: "open", label: w.breakGlass, short: w.breakGlassShort, value: num(open.total), empty: !open.total, sub: openRequestsLine(open), tone: "short", href: "/break-glass" },
  ];

  return (
    <ListSearch>
    <div className="flex flex-col gap-page">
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

      {list.items.length ? (
        <IndexList
          toolbar={
            <IndexFilters
              find="findAgency"
              filters={[
                {
                  key: "status",
                  label: "Status",
                  icon: "status",
                  options: [{ value: "", label: w.all, count: list.items.length }, ...TENANT_STATUSES.map((v) => ({ value: v, label: t.tenantStatus[v], count: list.items.filter((x) => x.status === v).length }))],
                },
              ]}
              sorts={{ columns: Object.values(COLUMNS), start: START }}
            />
          }
          numbers={<ListTiles label={w.numbers} tiles={tiles} />}
        >
        <ListRows
          rows={rows.map((x) => ({ id: x.id, text: [x.name, x.slug, x.host, ...x.otherHosts].filter(Boolean).join(" ") }))}
          empty={
            <Card>
              <CardBody>
                <EmptyState icon={<Building2 aria-hidden />} title={w.none} description={w.noneText} actions={status && <Link href="/tenants" className="btn">{t.auditFilters.clear}</Link>} />
              </CardBody>
            </Card>
          }
        >
        <Card className="@container overflow-hidden">
          <Table size="sm" stack="xl">
            <caption className="sr-only">Tenants, {rows.length} in all</caption>
            <thead>
              <tr>
                {head("name")}
                {head("status", "hidden @xl:table-cell")}
                {head("host", "hidden @4xl:table-cell")}
                {head("database", "hidden @5xl:table-cell")}
                {head("staff", "hidden text-end @xl:table-cell")}
                {head("clients", "hidden text-end @xl:table-cell")}
                {head("activity", "hidden @xl:table-cell")}
                <OpenHead label="Open" />
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => {
                const s = tenantState(x.status);
                return (
                  // The name's link covers the whole row, so the row is one big target on a phone.
                  <RowShown key={x.id} id={x.id}>
                  <tr className="row-link-host">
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
                    <OpenCell />
                  </tr>
                  </RowShown>
                );
              })}
            </tbody>
          </Table>
        </Card>
        </ListRows>
        </IndexList>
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
    </ListSearch>
  );
}
