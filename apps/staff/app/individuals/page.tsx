import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Download, Users } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { PageAlerts } from "@tendline/ui/alerts";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import type { ListTile } from "@tendline/ui/list-tiles";
import { IndexFilters, IndexViews, ListFoot, ListTiles } from "@/components/list-parts";
import { authState, fullName } from "@/lib/clients";
import { CLIENT_ATTENTION, CLIENT_EXPORT_QUERY, CLIENT_LIST_QUERY, CLIENT_LIST_STATUSES, CLIENT_SORT_START, clientScopeOf, roleCan } from "@tendline/contracts";
import { currentUser } from "@/lib/session";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { staffFormat } from "@tendline/i18n";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { ClientResults } from "./client-search";
import { ClientCards } from "./client-cards";
import { ClientsTable } from "./clients-table";
import { listClients, listStaff, type ClientFilters } from "./data";
import { clientColumns, clientFilters } from "./filters";

/** What each flag's number means: red can't be billed, amber runs out soon, blue is on its way. */
const TONE = { ending: "short", unauthorized: "over", intake: "step" } as const;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.list.title };
}

/**
 * CLIENT-01: everyone the agency serves, by status, with the authorization that ends next.
 * D-131, D-159, the index page standard: the header, the search bar, the tiles (each sets the Show filter), then the list and its foot.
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
  const [list, ending, centers, bcbas] = await Promise.all([
    listClients({ ...f, status }),
    // The pill: the authorizations that end next, whatever the list shows.
    everyone || mine ? listClients({ attention: "ending", sort: "ending", size: "100" }) : Promise.resolve(null),
    listRegionalCenters(),
    // Billing sees every client but not the staff list, so it gets no BCBA filter.
    everyone && roleCan(roles, "staff_records", "read") ? listStaff("bcba") : Promise.resolve([]),
  ]);
  const { items, counts, attention, total, page, today } = list;
  const fmt = staffFormat(lang);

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

  const shows = CLIENT_ATTENTION.map((a) => ({ value: a, label: w.attention[a].pill, count: attention[a] }));
  const tiles: ListTile[] = [
    { key: "active", label: w.activeTitle, value: counts.active, sub: w.numberDesc.active, tone: "main", href: href({ attention: undefined }), on: !f.attention },
    ...CLIENT_ATTENTION.map((a): ListTile => ({ key: a, label: w.attention[a].pill, short: w.attentionShort[a], value: attention[a], sub: w.numberDesc[a], tone: TONE[a], href: href({ attention: a }), on: f.attention === a })),
  ];
  // The line under the title says what a status means; on Active the number strip says it.
  const summary = status === "on_hold" ? w.onHold(counts.on_hold) : status === "discharged" ? w.discharged(counts.discharged) : w.lede;
  const soon = ending?.items.filter((c) => c.nextAuthorization) ?? [];

  return (
    <ListSearch>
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

      {ending && (
        <PageAlerts
          name="individuals"
          groups={[
            {
              key: "ending",
              title: w.endingSoon(ending.total),
              short: w.endingShort(ending.total),
              text: w.endingText,
              tone: "warning",
              // Each page of it has the ones that end first; the count says when one more came in.
              ids: ending.total ? [`${ending.total}`, ...soon.map((c) => c.nextAuthorization!.id)] : [],
              items: soon.map((c) => ({
                id: c.nextAuthorization!.id,
                title: fullName(c),
                text: c.nextAuthorization!.serviceName,
                aside: fmt.dateShort(c.nextAuthorization!.endDate),
                facts: [
                  { label: w.authorization, value: authState(c.nextAuthorization!, today, lang).text, warn: true },
                  { label: w.center, value: c.regionalCenter.shortName ?? c.regionalCenter.name },
                ],
                act: { label: t.shared.index.open, href: `/individuals/${c.id}` },
              })),
              list: { href: "/individuals?attention=ending&sort=ending", label: w.endingList },
              over: true,
            },
          ]}
        />
      )}

      <IndexList
        cards={cards}
        toolbar={
          <IndexFilters
            filters={clientFilters(t, {
              statuses: CLIENT_LIST_STATUSES.map((s) => ({ value: s, label: s === "all" ? w.all : terms.clientStatus[s], count: counts[s] })),
              shows: open && counts[status] > 0 ? [{ value: "", label: w.all }, ...shows] : [],
              centers: centerOptions,
              bcbas: everyone ? bcbas.map((b) => ({ id: b.id, name: b.name })) : [],
              mine,
            })}
            sorts={{ columns: Object.values(clientColumns(t)), start: CLIENT_SORT_START }}
            exportHref={total > 0 ? exportHref : null}
          >
            <IndexViews cards={cards} tableHref={href({ view: undefined, page: f.page })} cardsHref={href({ view: "cards", page: f.page })} />
          </IndexFilters>
        }
        numbers={status === "active" ? <ListTiles label={w.numbers} tiles={tiles} /> : undefined}
      >
      <ClientResults filters={{ ...f, status }} flagMissing={open} cards={cards}>
      {items.length ? (
        <>
          {cards ? (
            <ClientCards clients={items} flagMissing={open} today={today} lang={lang} />
          ) : (
            <ClientsTable clients={items} flagMissing={open} today={today} lang={lang} />
          )}
          <ListFoot page={page} total={total} />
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
    </ListSearch>
  );
}

