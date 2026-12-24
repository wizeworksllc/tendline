import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Download, Users } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StatStrip } from "@tendline/ui/stat-strip";
import { IndexList, IndexNumber, IndexViews } from "@/components/index-parts";
import { Pager } from "@/components/pager";
import { CLIENT_ATTENTION, CLIENT_EXPORT_QUERY, CLIENT_LIST_QUERY, CLIENT_LIST_STATUSES, clientScopeOf, roleCan } from "@tendline/contracts";
import { currentUser } from "@/lib/session";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { ClientResults, ClientSearchProvider } from "./client-search";
import { ClientCards } from "./client-cards";
import { ClientsTable } from "./clients-table";
import { listClients, listStaff, type ClientFilters } from "./data";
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
  const status = CLIENT_LIST_STATUSES.find((s) => s === f.status) ?? "active";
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
  // A discharged person needs no authorization or plan, so those flags show only where nobody listed is discharged.
  const open = status === "active" || status === "on_hold";
  // Every client in this tab, with search and Regional Center applied.
  const allInStatus = counts[status];

  // The Show filters with their counts, for the number strip and the Show picker (page review S08).
  const shows = CLIENT_ATTENTION.map((a) => ({ key: a, words: w.attention[a], count: attention[a] }));
  // The line under the title says what a status means; on Active the number strip says it.
  const summary = status === "on_hold" ? w.onHold(counts.on_hold) : status === "discharged" ? w.discharged(counts.discharged) : undefined;
  const view = <IndexViews cards={cards} tableHref={href({ view: undefined, page: f.page })} cardsHref={href({ view: "cards", page: f.page })} words={t.shared.index} />;

  return (
    <ClientSearchProvider>
    <div className="flex flex-col gap-page">
      <PageHeader
        title={w.title}
        description={summary}
        actions={
            <>
              <SetUp page="individuals" />
              {total > 0 && (
                // The filters on screen, never search words: a name in a URL is PHI.
                // On a phone Export sits in the Filters panel, so Add client keeps the row.
                <a href={exportHref} className="btn max-sm:hidden" download>
                  <Download aria-hidden />
                  {w.exportClients}
                </a>
              )}
              {/* D-131: eight fields, so Add individual is a page of its own. */}
              {canAdd && <Link href="/individuals/new" className="btn btn-primary">{t.clients.dialogs.addClient}</Link>}
            </>
        }
      />

      {status === "active" && (
        <StatStrip label={w.numbers}>
          {[
            { key: "all", title: w.activeTitle, count: counts.active, desc: w.numberDesc.active, href: href({ attention: undefined }), current: !f.attention },
            ...shows.map((x) => ({ key: x.key, title: x.words.pill, count: x.count, desc: w.numberDesc[x.key], href: href({ attention: x.key }), current: f.attention === x.key })),
          ].map((n) => (
            // D-131: each number is a link that sets the Show filter; the one in use is marked.
            <IndexNumber key={n.key} href={n.href} title={n.title} count={n.count} desc={n.desc} current={n.current} />
          ))}
        </StatStrip>
      )}

      {/* D-143: the toolbar is the top of the list's card; in Cards view, a card of its own. */}
      <IndexList
        cards={cards}
        toolbar={
      <ClientToolbar
        statuses={CLIENT_LIST_STATUSES.map((s) => ({ value: s, label: s === "all" ? w.all : terms.clientStatus[s], count: counts[s] }))}
        shows={open && allInStatus > 0 ? [{ value: "", label: w.all, count: allInStatus }, ...shows.map((x) => ({ value: x.key, label: x.words.pill, count: x.count }))] : []}
        centers={centerOptions}
        bcbas={everyone ? bcbas.map((b) => ({ id: b.id, name: b.name })) : []}
        mine={mine}
        exportHref={total > 0 ? exportHref : null}
        view={view}
      />
        }
      >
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
      </IndexList>
    </div>
    </ClientSearchProvider>
  );
}

