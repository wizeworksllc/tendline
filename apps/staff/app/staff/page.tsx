import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { STAFF_ATTENTION, STAFF_LIST_QUERY, STAFF_LIST_STATUSES, STAFF_SORT_START } from "@tendline/contracts";
import { Download, IdCard } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { PageAlerts } from "@tendline/ui/alerts";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, IndexViews, ListFoot, ListTiles } from "@/components/list-parts";
import { monthShort } from "@/lib/billing";
import { credentialLine } from "@/lib/staff";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { listStaffPage, type StaffFilters } from "./data";
import { staffColumns, staffFilters } from "./filters";
import { StaffCards } from "./staff-cards";
import { StaffResults } from "./staff-search";
import { StaffTable } from "./staff-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.staff.title };
}

/**
 * STAFF-01, STAFF-03: everyone on the team, with the credential that needs attention first.
 * D-131, D-159, the index page standard: the header, the search bar, the tiles (each sets the Show filter), then the
 * list and its foot. The search words stay out of the address: they go to the API under the filters on screen.
 */
export default async function StaffPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  // Search words are not read from the address any more (D-131); an old link with ?q= opens the whole list.
  const f: StaffFilters = Object.fromEntries(STAFF_LIST_QUERY.filter((k) => k !== "q").map((k) => [k, raw[k] || undefined]));
  const status = STAFF_LIST_STATUSES.find((s) => s === f.status) ?? "active";
  const [can, { lang, t: words, terms }] = await Promise.all([rights(), getWords()]);
  const t = words.visits.staff;
  const [list, lapsed] = await Promise.all([listStaffPage({ ...f, status }), listStaffPage({ status: "active", attention: "lapsed", sort: "credentials", page: "1" })]);
  const { items, month, counts, attention, total, page } = list;

  const cards = raw.view === "cards";
  const href = (changes: Partial<StaffFilters> & { view?: string }) => {
    const next = { ...f, view: cards ? "cards" : undefined, page: undefined, ...changes };
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/staff${p.size ? `?${p}` : ""}`;
  };
  const filtering = Boolean(f.role);
  // STAFF-01: the export keeps the filters shown, and holds every match, not just this page. Never search words.
  const exportQuery = new URLSearchParams(Object.entries({ status: f.status, role: f.role, attention: f.attention, sort: f.sort }).filter(([, v]) => v) as [string, string][]);
  const exportHref = `/staff/export${exportQuery.size ? `?${exportQuery}` : ""}`;
  const pills = { lapsed: t.lapsedPill, expiring: t.expiringPill };
  const shows = status === "active" && counts.active > 0 ? STAFF_ATTENTION.map((a) => ({ value: a, label: pills[a], count: attention[a] })) : [];
  const summary = status === "inactive" ? t.former(counts.inactive) : t.lede;

  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <PageHeader
          title={t.title}
          description={summary}
          actions={
            items.length > 0 || can.staff ? (
              <>
                {/* D-104, D-147: accounts and roles live in Settings; the office gets there from here. */}
                <SetUp page="staff" />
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

        <PageAlerts
          name="staff"
          groups={[
            {
              key: "lapsed",
              title: t.lapsedSoon(lapsed.total),
              short: t.lapsedShort(lapsed.total),
              text: t.lapsedText,
              tone: "warning",
              ids: lapsed.total ? [`${lapsed.total}`, ...lapsed.items.map((p) => p.id)] : [],
              items: lapsed.items.map((p) => {
                const line = credentialLine(p.credentials, lang);
                return { id: p.id, title: p.name, text: line.name ? t.credentialDetail(line.name, line.when) : line.text, aside: line.text, act: { label: words.shared.index.open, href: `/staff/${p.id}` } };
              }),
              list: { href: "/staff?attention=lapsed", label: t.lapsedList },
              over: true,
            },
          ]}
        />

        <IndexList
          cards={cards}
          toolbar={
            <IndexFilters
              filters={staffFilters(words, terms, {
                statuses: STAFF_LIST_STATUSES.map((s) => ({ value: s, label: { active: t.activeTab, inactive: t.inactiveTab, all: t.all }[s], count: counts[s] })),
                shows: shows.length ? [{ value: "", label: t.all }, ...shows] : [],
              })}
              sorts={{ columns: Object.values(staffColumns(words, monthShort(month, lang))), start: STAFF_SORT_START }}
              exportHref={items.length > 0 ? exportHref : null}
            >
              <IndexViews cards={cards} tableHref={href({ view: undefined, page: f.page })} cardsHref={href({ view: "cards", page: f.page })} />
            </IndexFilters>
          }
          numbers={
            shows.length > 0 ? (
              <ListTiles
                label={t.numbers}
                tiles={[
                  { key: "active", label: t.activeTitle, value: counts.active, sub: t.activeSub, tone: "main", href: href({ attention: undefined }), on: !f.attention },
                  { key: "lapsed", label: t.lapsedPill, short: t.lapsedTile, value: attention.lapsed, sub: t.lapsedSub, tone: "over", href: href({ attention: "lapsed" }), on: f.attention === "lapsed" },
                  { key: "expiring", label: t.expiringTitle, short: t.expiringTile, value: attention.expiring, sub: t.expiringSub, tone: "short", href: href({ attention: "expiring" }), on: f.attention === "expiring" },
                ]}
              />
            ) : undefined
          }
        >
        <StaffResults filters={{ ...f, status }} cards={cards}>
          {items.length ? (
            <>
              {cards ? <StaffCards people={items} month={month} lang={lang} /> : <StaffTable people={items} month={month} lang={lang} />}
              <ListFoot page={page} total={total} />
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
    </ListSearch>
  );
}
