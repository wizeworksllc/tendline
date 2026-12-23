import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { STAFF_ATTENTION, STAFF_LIST_QUERY, STAFF_LIST_STATUSES } from "@tendline/contracts";
import { Download, IdCard } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StatStrip } from "@tendline/ui/stat-strip";
import { IndexList, IndexNumber, IndexViews } from "@/components/index-parts";
import { Pager } from "@/components/pager";
import { SettingsLinks } from "@/components/settings/settings-links";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { listStaffPage, type StaffFilters } from "./data";
import { StaffToolbar } from "./filters";
import { StaffCards } from "./staff-cards";
import { StaffResults, StaffSearchProvider } from "./staff-search";
import { StaffTable } from "./staff-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.staff.title };
}

/**
 * STAFF-01, STAFF-03: everyone on the team, with the credential that needs attention first.
 * D-131, the index page standard: the header, the number strip (each number sets the Show filter), the row
 * of filters with the search and the Table/Cards switch, then the list and its pager. The search words stay
 * out of the address: they go to the API from the browser, under the filters on screen.
 */
export default async function StaffPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  // Search words are not read from the address any more (D-131); an old link with ?q= opens the whole list.
  const f: StaffFilters = Object.fromEntries(STAFF_LIST_QUERY.filter((k) => k !== "q").map((k) => [k, raw[k] || undefined]));
  const status = STAFF_LIST_STATUSES.find((s) => s === f.status) ?? "active";
  const [can, { lang, t: words }] = await Promise.all([rights(), getWords()]);
  const t = words.visits.staff;
  const list = await listStaffPage({ ...f, status });
  const { items, month, counts, attention, total, page, pageSize } = list;

  const cards = raw.view === "cards";
  const href = (changes: Partial<StaffFilters> & { view?: string }) => {
    const next = { ...f, view: cards ? "cards" : undefined, page: undefined, ...changes };
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/staff${p.size ? `?${p}` : ""}`;
  };
  const filtering = Boolean(f.role);
  // STAFF-01: the export keeps the filters shown, and holds every match, not just this page. Never search words.
  const exportQuery = new URLSearchParams(Object.entries({ status: f.status, role: f.role, attention: f.attention }).filter(([, v]) => v) as [string, string][]);
  const exportHref = `/staff/export${exportQuery.size ? `?${exportQuery}` : ""}`;
  const pills = { lapsed: t.lapsedPill, expiring: t.expiringPill };
  const shows = status === "active" && counts.active > 0 ? STAFF_ATTENTION.map((a) => ({ key: a, label: pills[a], count: attention[a] })) : [];
  // The line under the title stays on Inactive; on Active the number strip says how many and how they stand.
  const summary = status === "inactive" ? t.former(counts.inactive) : undefined;
  const view = <IndexViews cards={cards} tableHref={href({ view: undefined, page: f.page })} cardsHref={href({ view: "cards", page: f.page })} words={words.shared.index} />;

  return (
    <StaffSearchProvider>
      <div className="flex flex-col gap-page">
        <PageHeader
          title={t.title}
          description={summary}
          actions={
            items.length > 0 || can.staff ? (
              <>
                {/* D-104: accounts and roles live in Settings; the office gets there from here. */}
                <SettingsLinks slugs={["users"]} />
                {items.length > 0 && (
                  // On a phone Export sits in the Filters panel, so Add staff keeps the row.
                  <a href={exportHref} className="btn max-sm:hidden" download>
                    <Download aria-hidden />
                    {t.exportStaff}
                  </a>
                )}
                {/* D-131: eight fields, so Add staff is a page of its own. */}
                {can.staff && <Link href="/staff/new" className="btn btn-primary">{words.visits.staff.add}</Link>}
              </>
            ) : undefined
          }
        />

        {shows.length > 0 && (
          <StatStrip label={t.numbers}>
            {[
              { key: "all", title: t.activeTab, count: counts.active, href: href({ attention: undefined }), current: !f.attention },
              ...shows.map((x) => ({ key: x.key, title: x.label, count: x.count, href: href({ attention: x.key }), current: f.attention === x.key })),
            ].map((n) => (
              // D-131: each number is a link that sets the Show filter; the one in use is marked.
              <IndexNumber key={n.key} href={n.href} title={n.title} count={n.count} current={n.current} />
            ))}
          </StatStrip>
        )}

        {/* D-143: the toolbar is the top of the list's card; in Cards view, a card of its own. */}
        <IndexList
          cards={cards}
          toolbar={
        <StaffToolbar
          statuses={STAFF_LIST_STATUSES.map((s) => ({ value: s, label: { active: t.activeTab, inactive: t.inactiveTab, all: t.all }[s], count: counts[s] }))}
          shows={shows.length ? [{ value: "", label: t.all, count: counts.active }, ...shows.map((x) => ({ value: x.key, label: x.label, count: x.count }))] : []}
          exportHref={items.length > 0 ? exportHref : null}
          view={view}
        />
          }
        >
        <StaffResults filters={{ ...f, status }} cards={cards}>
          {items.length ? (
            <>
              {cards ? <StaffCards people={items} month={month} lang={lang} /> : <StaffTable people={items} month={month} lang={lang} />}
              <Pager page={page} pageSize={pageSize} total={total} />
            </>
          ) : (
            <Card>
              <CardBody>
                <EmptyState
                  icon={<IdCard aria-hidden />}
                  title={filtering || f.attention ? t.nobodyMatches : status === "inactive" ? t.noFormer : t.noStaff}
                  description={filtering ? t.checkSpelling : f.attention ? t.groupCurrent : status === "inactive" ? t.appearWhen : t.addEach}
                  actions={
                    filtering || f.attention ? (
                      <Link href={href({ role: undefined, attention: undefined })} className="btn">{t.clearFilters}</Link>
                    ) : undefined
                  }
                />
              </CardBody>
            </Card>
          )}
        </StaffResults>
        </IndexList>
      </div>
    </StaffSearchProvider>
  );
}
