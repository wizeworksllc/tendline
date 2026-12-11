import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Users } from "@tendline/ui/icons";
import { FilterPills } from "@/components/filter-pills";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusTabs } from "@/components/status-tabs";
import { CLIENT_LIST_QUERY, CLIENT_STATUSES, roleCan } from "@tendline/contracts";
import { currentUser } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { words } from "@/lib/words";
import { listRegionalCenters } from "@/app/settings/regional-centers/data";
import { ClientResults, ClientSearchProvider } from "./client-search";
import { ClientsTable } from "./clients-table";
import { listClients, listStaff, type ClientFilters } from "./data";
import { AddClientDialog } from "./dialogs";
import { ClientFiltersBar } from "./filters";

export const metadata: Metadata = { title: "Clients" };


const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** CLIENT-01: everyone the agency serves, by status, with the authorization that ends next. */
export default async function ClientsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const { lang } = await getWords();
  const f: ClientFilters = Object.fromEntries(CLIENT_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const status = CLIENT_STATUSES.find((t) => t === f.status) ?? "active";
  const roles = (await currentUser())?.roles ?? [];
  // Opening a record is intake (Owner, Operations); the API refuses it for anyone else.
  const canAdd = roleCan(roles, "referrals", "write");
  const [list, centers, bcbas] = await Promise.all([
    listClients({ ...f, status }),
    listRegionalCenters(),
    canAdd ? listStaff("bcba") : Promise.resolve([]),
  ]);
  const { items, counts, attention, total, page, pageSize, today } = list;

  const centerOptions = centers.filter((c) => c.active).map((c) => ({ id: c.id, label: c.shortName ?? c.name }));
  const href = (changes: Partial<ClientFilters>) => {
    const next = { ...f, page: undefined, ...changes };
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/clients${p.size ? `?${p}` : ""}`;
  };
  const filtering = Boolean(f.rc);
  const open = status !== "discharged";
  // Every client in this tab, with search and Regional Center applied.
  const allInStatus = counts[status];

  const summary =
    status === "active"
      ? [
          `${plural(counts.active, "active client", "active clients")}.`,
          attention.ending ? `${plural(attention.ending, "authorization ends", "authorizations end")} within 30 days.` : "",
          attention.unauthorized ? `${plural(attention.unauthorized, "client has", "clients have")} no open authorization, so their visits can't be billed.` : "",
        ]
          .filter(Boolean)
          .join(" ")
      : status === "on_hold"
        ? `${plural(counts.on_hold, "client is", "clients are")} on hold. Their records and authorizations stay as they are.`
        : `${plural(counts.discharged, "discharged client", "discharged clients")}. Records are kept and can be made active again.`;

  return (
    <ClientSearchProvider>
    <div className="flex flex-col gap-5">
      <PageHeader title="Clients" description={summary} actions={canAdd ? <AddClientDialog centers={centerOptions} bcbas={bcbas} /> : undefined} />

      <StatusTabs
        label="Client status"
        tabs={CLIENT_STATUSES.map((t) => ({
          label: words.clientStatus[t],
          href: href({ status: t === "active" ? undefined : t, attention: undefined }),
          count: counts[t],
          current: t === status,
        }))}
      >
        <ClientFiltersBar centers={centerOptions} />
      </StatusTabs>

      {open && allInStatus > 0 && (
        <FilterPills
          label="Show"
          pills={[
            { label: "All", href: href({ attention: undefined }), count: allInStatus, current: !f.attention },
            { label: "Ending in 30 days", href: href({ attention: "ending" }), count: attention.ending, current: f.attention === "ending", warn: true },
            { label: "No open authorization", href: href({ attention: "unauthorized" }), count: attention.unauthorized, current: f.attention === "unauthorized", warn: true },
          ]}
        />
      )}

      <ClientResults filters={{ ...f, status }} flagMissing={open}>
      {items.length ? (
        <>
          <ClientsTable clients={items} flagMissing={open} today={today} lang={lang} />
          <Pager page={page} pageSize={pageSize} total={total} />
        </>
      ) : (
        <Card>
          <CardBody>
          <EmptyState
            icon={<Users aria-hidden />}
            title={filtering || f.attention ? "No clients match" : `No ${words.clientStatus[status].toLowerCase()} clients`}
            description={
              filtering
                ? "No client here is served through that Regional Center. Clear the filters to see everyone."
                : f.attention
                  ? "Nothing needs attention here right now."
                  : status === "active"
                    ? canAdd
                      ? "Add a client, or accept a referral, to start their record."
                      : "Clients you work with appear here once you are on their team."
                    : "Clients appear here when their status changes."
            }
            actions={
              filtering || f.attention ? (
                <Link href={href({ rc: undefined, attention: undefined })} className="btn">Clear filters</Link>
              ) : undefined
            }
          />
          </CardBody>
        </Card>
      )}
      </ClientResults>
    </div>
    </ClientSearchProvider>
  );
}

