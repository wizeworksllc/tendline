import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Download, Users } from "@tendline/ui/icons";
import { FilterPills } from "@/components/filter-pills";
import { PageHeader } from "@tendline/ui/page-header";
import { Pager } from "@/components/pager";
import { StatusTabs } from "@/components/status-tabs";
import { CLIENT_ATTENTION, CLIENT_EXPORT_QUERY, CLIENT_LIST_QUERY, CLIENT_STATUSES, clientScopeOf, roleCan } from "@tendline/contracts";
import { currentUser } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { ClientResults, ClientSearchProvider } from "./client-search";
import { ClientsTable } from "./clients-table";
import { listClients, listStaff, type ClientFilters } from "./data";
import { AddClientDialog } from "./dialogs";
import { ClientFiltersBar } from "./filters";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.list.title };
}

/** CLIENT-01: everyone the agency serves, by status, with the authorization that ends next. */
export default async function ClientsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const { lang, t, terms } = await getWords();
  const w = t.clients.list;
  const f: ClientFilters = Object.fromEntries(CLIENT_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const status = CLIENT_STATUSES.find((s) => s === f.status) ?? "active";
  const roles = (await currentUser())?.roles ?? [];
  // Opening a record is intake (Owner, Operations); the API refuses it for anyone else.
  const canAdd = roleCan(roles, "referrals", "write");
  // CLIENT-01: someone who sees every client picks any BCBA; a BCBA picks their own caseload.
  const everyone = clientScopeOf(roles) === "all";
  const mine = roles.includes("bcba");
  const [list, centers, bcbas] = await Promise.all([
    listClients({ ...f, status }),
    listRegionalCenters(),
    // Billing sees every client but not the staff list, so it gets no BCBA filter.
    everyone && roleCan(roles, "staff_records", "read") ? listStaff("bcba") : Promise.resolve([]),
  ]);
  const { items, counts, attention, total, page, pageSize, today } = list;

  const centerOptions = centers.filter((c) => c.active).map((c) => ({ id: c.id, label: c.shortName ?? c.name }));
  const href = (changes: Partial<ClientFilters>) => {
    const next = { ...f, page: undefined, ...changes };
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/individuals${p.size ? `?${p}` : ""}`;
  };
  const filtering = Boolean(f.rc || f.bcba);
  const exportQuery = new URLSearchParams(CLIENT_EXPORT_QUERY.flatMap((k) => (k === "status" ? (status === "active" ? [] : [[k, status]]) : f[k] ? [[k, f[k]!]] : [])));
  const exportHref = `/individuals/export${exportQuery.size ? `?${exportQuery}` : ""}`;
  const open = status !== "discharged";
  // Every client in this tab, with search and Regional Center applied.
  const allInStatus = counts[status];

  // The Show filters, in one list for the pills and the line under the title, so each count
  // there uses its pill's words and opens the same filter (page review S08).
  const shows = CLIENT_ATTENTION.map((a) => ({
    key: a,
    words: w.attention[a],
    href: href({ attention: a }),
    count: attention[a],
    current: f.attention === a,
    // A client with no plan yet is ordinary intake work, not a warning.
    warn: a !== "intake",
  }));

  // The counts only, as on Approvals ("49 active · 3 ending in 30 days · 9 with no open authorization · 8 with no plan").
  // Each count but the total opens its pill's filter.
  const summary =
    status === "active" ? (
      <>
        {w.activeCount(counts.active)}
        {shows
          .filter((s) => s.count > 0)
          .map((s) => (
            <Fragment key={s.key}>
              {" · "}
              <Link href={s.href} className="link link-primary">{s.words.count(s.count)}</Link>
            </Fragment>
          ))}
      </>
    ) : status === "on_hold" ? (
      w.onHold(counts.on_hold)
    ) : (
      w.discharged(counts.discharged)
    );

  return (
    <ClientSearchProvider>
    <div className="flex flex-col gap-6">
      <PageHeader
        title={w.title}
        description={summary}
        actions={
          total > 0 || canAdd ? (
            <>
              {total > 0 && (
                // The filters on screen, never search words: a name in a URL is PHI.
                // On a phone Export sits in the Filters panel, so Add client keeps the row.
                <a href={exportHref} className="btn max-sm:hidden" download>
                  <Download aria-hidden />
                  {w.exportClients}
                </a>
              )}
              {canAdd && <AddClientDialog centers={centerOptions} bcbas={bcbas} />}
            </>
          ) : undefined
        }
      />

      <StatusTabs
        label={w.statusTabs}
        tabs={CLIENT_STATUSES.map((s) => ({
          label: terms.clientStatus[s],
          href: href({ status: s === "active" ? undefined : s, attention: undefined }),
          count: counts[s],
          current: s === status,
        }))}
      >
        <ClientFiltersBar
          centers={centerOptions}
          bcbas={everyone ? bcbas.map((b) => ({ id: b.id, name: b.name })) : []}
          mine={mine}
          exportHref={total > 0 ? exportHref : null}
        />
      </StatusTabs>

      {open && allInStatus > 0 && (
        <FilterPills
          label={w.show}
          pills={[
            { label: w.all, href: href({ attention: undefined }), count: allInStatus, current: !f.attention },
            ...shows.map((s) => ({ label: s.words.pill, href: s.href, count: s.count, current: s.current, warn: s.warn })),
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
            title={filtering || f.attention ? w.noMatch : w.noneInStatus[status]}
            description={
              filtering
                ? w.noneFiltered
                : f.attention
                  ? w.noneAttention
                  : status === "active"
                    ? canAdd
                      ? w.noneAdd
                      : w.noneTeam
                    : w.noneStatus
            }
            actions={
              filtering || f.attention ? (
                <Link href={href({ rc: undefined, bcba: undefined, attention: undefined })} className="btn">{w.clearFilters}</Link>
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

