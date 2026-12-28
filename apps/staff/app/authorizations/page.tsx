import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { AUTHORIZATION_SORT_START, AUTHORIZATION_SORTS, AUTHORIZATION_VIEW_START, AUTHORIZATION_VIEWS, clientScopeOf, listsAuthorizations, listSort, pickAuthorizations, sortRows, type AuthorizationView } from "@tendline/contracts";
import { PageAlerts } from "@tendline/ui/alerts";
import { Download, Plus, ShieldCheck } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import type { ListTile } from "@tendline/ui/list-tiles";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexFilters, ListRows, ListTiles } from "@/components/list-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { askedFrom, authorizationFilters, columnsFor, endingGroups, LIST, listHref, rowText, sortsBy } from "./authorizations";
import { AuthorizationsTable } from "./authorizations-table";
import { listAuthorizations } from "./data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.authorizations.title };
}

/**
 * AUTH-08 (D-171): what every Regional Center approved, so nobody has to know the individual or the center first. The
 * index page standard (D-159): it starts on Open with what ends first on top, and a row opens beside the list. A BCBA
 * has their own individuals; only those who write authorizations can add one.
 */
export default async function AuthorizationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const roles = (await currentUser())?.roles ?? [];
  if (!listsAuthorizations(roles)) notFound();
  const [raw, list, can, { t, terms, f }] = await Promise.all([searchParams, listAuthorizations(), rights(), getWords()]);
  const w = t.authorizations;
  const everyone = clientScopeOf(roles) === "all";
  const asked = askedFrom(raw);
  const view = AUTHORIZATION_VIEWS.find((v) => v === asked.view) ?? AUTHORIZATION_VIEW_START;
  const shown = sortRows(pickAuthorizations(list.items, asked), listSort(raw.sort, AUTHORIZATION_SORTS, AUTHORIZATION_SORT_START), sortsBy(list.today));
  const columns = columnsFor(shown, t);
  const tile = (key: Exclude<AuthorizationView, "all" | "ended">, tone: ListTile["tone"], more: Partial<ListTile> = {}): ListTile => {
    const value = pickAuthorizations(list.items, { ...asked, view: key }).length;
    return { key, label: w.view[key], value, sub: key === "open" ? w.tile.open(value) : w.tile[key], tone, href: listHref(asked, key), on: view === key, ...more };
  };
  // Billing alone can't ask for a renewal, and whose individuals they are is not theirs to follow up.
  const follows = can.authorizations || roles.includes("bcba");
  const empty = (title: string, text: string) => (
    <Card>
      <CardBody>
        <EmptyState icon={<ShieldCheck aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <PageHeader
          title={w.title}
          description={everyone ? w.lede : w.ledeOwn}
          actions={
            <>
              {shown.length > 0 && (
                // The filters on screen, never words typed: a name in an address is PHI. On a phone it is in Filters.
                <a href={listHref(asked, view, `${LIST}/export`)} className="btn max-sm:hidden" download>
                  <Download aria-hidden />
                  {t.common.export}
                </a>
              )}
              {can.authorizations && (
                <Link href={`${LIST}/new`} scroll={false} className="btn btn-primary">
                  <Plus aria-hidden />
                  {w.add}
                </Link>
              )}
            </>
          }
        />
        {follows && <PageAlerts name="authorizations" groups={endingGroups(list.items, list.today, can.authorizations ? w.one.write : w.open, t, f)} />}
        {list.items.length ? (
          <IndexList
            toolbar={<IndexFilters filters={authorizationFilters(list.items, asked, everyone, t, terms)} sorts={{ columns: Object.values(columns), start: AUTHORIZATION_SORT_START }} find="findAuthorization" exportHref={shown.length ? listHref(asked, view, `${LIST}/export`) : null} />}
            numbers={<ListTiles label={w.title} tiles={[tile("open", "main"), tile("ending", "short", { short: w.endingShort }), tile("low", "short"), tile("requested", "step", { short: w.requestedShort })]} />}
          >
            {shown.length ? (
              <ListRows rows={shown.map((a) => ({ id: a.id, text: rowText(a) }))} empty={empty(w.noMatch, w.noMatchText)}>
                <AuthorizationsTable items={shown} columns={columns} today={list.today} />
              </ListRows>
            ) : (
              empty(w.noMatch, w.noMatchText)
            )}
          </IndexList>
        ) : (
          empty(w.none, can.authorizations ? w.noneText : w.noneTextRead)
        )}
      </div>
    </ListSearch>
  );
}
