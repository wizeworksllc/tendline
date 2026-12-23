import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, StatDesc, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import { Download, LayoutGrid, List, Users } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StatStrip } from "@tendline/ui/stat-strip";
import { ViewSwitch } from "@tendline/ui/view-switch";
import { Pager } from "@/components/pager";
import { CLIENT_ATTENTION, CLIENT_EXPORT_QUERY, CLIENT_LIST_QUERY, CLIENT_STATUSES, clientScopeOf, roleCan } from "@tendline/contracts";
import { currentUser } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { ClientResults, ClientSearchProvider } from "./client-search";
import { ClientCards } from "./client-cards";
import { ClientsTable } from "./clients-table";
import { listClients, listStaff, type ClientFilters } from "./data";
import { AddClientDialog } from "./dialogs";
import { ClientToolbar } from "./filters";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.list.title };
}

/**
 * CLIENT-01: everyone the agency serves, by status, with the authorization that ends next.
 * D-131, the index page standard: the header, the number strip (each number sets the Show filter), the row
 * of filters with the search and the Table/Cards switch, then the list and its pager.
 */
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
  // D-131: the view lives in the address beside the filters, so a shared link opens the same way.
  const cards = raw.view === "cards";
  const href = (changes: Partial<ClientFilters> & { view?: string }) => {
    const next = { ...f, view: cards ? "cards" : undefined, page: undefined, ...changes };
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/individuals${p.size ? `?${p}` : ""}`;
  };
  const filtering = Boolean(f.rc || f.bcba);
  const exportQuery = new URLSearchParams(CLIENT_EXPORT_QUERY.flatMap((k) => (k === "status" ? (status === "active" ? [] : [[k, status]]) : f[k] ? [[k, f[k]!]] : [])));
  const exportHref = `/individuals/export${exportQuery.size ? `?${exportQuery}` : ""}`;
  const open = status !== "discharged";
  // Every client in this tab, with search and Regional Center applied.
  const allInStatus = counts[status];

  // The Show filters with their counts, for the number strip and the Show picker (page review S08).
  const shows = CLIENT_ATTENTION.map((a) => ({ key: a, words: w.attention[a], count: attention[a] }));
  // The line under the title says what a status means; on Active the number strip says it.
  const summary = status === "on_hold" ? w.onHold(counts.on_hold) : status === "discharged" ? w.discharged(counts.discharged) : undefined;
  const view = (
    <ViewSwitch
      label={w.views}
      current={cards ? "cards" : "table"}
      link={Link}
      iconOnly
      views={[
        { key: "table", text: w.asTable, href: href({ view: undefined, page: f.page }), icon: <List aria-hidden /> },
        { key: "cards", text: w.asCards, href: href({ view: "cards", page: f.page }), icon: <LayoutGrid aria-hidden /> },
      ]}
    />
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

      {status === "active" && (
        <StatStrip label={w.numbers}>
          {[
            { key: "all", title: w.activeTitle, count: counts.active, desc: w.numberDesc.active, href: href({ attention: undefined }), current: !f.attention },
            ...shows.map((x) => ({ key: x.key, title: x.words.pill, count: x.count, desc: w.numberDesc[x.key], href: href({ attention: x.key }), current: f.attention === x.key })),
          ].map((n) => (
            // D-131: each number is a link that sets the Show filter; the one in use is marked.
            <Link
              key={n.key}
              href={n.href}
              aria-current={n.current ? "true" : undefined}
              className={`stat relative hover:bg-base-200 ${n.current ? "after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-primary" : ""}`}
            >
              <StatTitle className={n.current ? "font-semibold text-primary" : undefined}>{n.title}</StatTitle>
              <StatValue className={`tabular-nums ${n.current ? "text-primary" : ""}`}>{n.count}</StatValue>
              <StatDesc>{n.desc}</StatDesc>
            </Link>
          ))}
        </StatStrip>
      )}

      <ClientToolbar
        statuses={CLIENT_STATUSES.map((s) => ({ value: s, label: terms.clientStatus[s], count: counts[s] }))}
        shows={open && allInStatus > 0 ? [{ value: "", label: w.all, count: allInStatus }, ...shows.map((x) => ({ value: x.key, label: x.words.pill, count: x.count }))] : []}
        centers={centerOptions}
        bcbas={everyone ? bcbas.map((b) => ({ id: b.id, name: b.name })) : []}
        mine={mine}
        exportHref={total > 0 ? exportHref : null}
        view={view}
      />

      <ClientResults filters={{ ...f, status }} flagMissing={open} cards={cards}>
      {items.length ? (
        <>
          {cards ? (
            <ClientCards clients={items} flagMissing={open} today={today} lang={lang} />
          ) : (
            <ClientsTable clients={items} flagMissing={open} today={today} lang={lang} />
          )}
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
                <Link href={href({ status: undefined, rc: undefined, bcba: undefined, attention: undefined })} className="btn">{w.clearFilters}</Link>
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

