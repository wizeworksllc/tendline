import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { PARTNER_KINDS, type PartnerKind } from "@tendline/contracts";
import { Building2, Plus } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { getCustomers } from "@/app/billing/private-pay/data";
import { ActAlerts } from "@/components/act-list";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, IndexViews, ListRows } from "@/components/list-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPartners } from "./data";
import { PARTNER_SORT_START, PARTNER_SORTS, partnerColumns, sortPartners } from "./filters";
import { PartnerCards } from "./partner-cards";
import { PartnersTable } from "./partners-table";
import { inKind, listTodo, partnerId, partnersOf, partnerText } from "./partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.facilities.list };
}

/**
 * VISIT-17 (D-111): group homes, day programs, supported living and everyone
 * billed directly, in one list: what to fix first, then who goes where, when
 * and who pays.
 * D-131, D-159, the index page standard: the header, the search bar (Kind is its filter; words find a name, a city or
 * staff), then the list.
 */
export default async function CommunityPartnersPage({ searchParams }: { searchParams: Promise<{ kind?: string; view?: string; sort?: string; size?: string; page?: string }> }) {
  const [{ kind: asked, view: viewAsked, sort, size, page }, { items }, { customers }, { lang, t, terms }, can] = await Promise.all([searchParams, getPartners(), getCustomers(), getWords(), rights()]);
  const w = t.settings.facilities;
  const kind = PARTNER_KINDS.find((k) => k === asked) ?? null;
  const partners = partnersOf(items, customers);
  const shown = sortPartners(kind ? partners.filter((p) => inKind(p, kind)) : partners, sort);
  // Billing sees neither who is assigned nor the schedule: those columns are left out, not shown empty.
  const assigned = partners.some((p) => p.place?.assigned);
  const schedule = partners.some((p) => p.place?.schedule);
  const columns = partnerColumns(t);
  const label = (k: PartnerKind) => (k === "private_pay" ? w.privatePay : terms.facilityType[k]);
  const count = (k: PartnerKind) => partners.filter((p) => inKind(p, k)).length;
  // D-131: seven fields or more, so Add partner is a page of its own.
  const add = can.settings && (
    <Link href="/community-partners/new" className="btn btn-primary">
      <Plus aria-hidden />
      {w.add}
    </Link>
  );
  // D-131: the view lives in the address beside the kind, so a shared link opens the same way.
  const cards = viewAsked === "cards";
  const href = (view?: string) => {
    const p = new URLSearchParams(Object.entries({ kind: kind ?? undefined, sort, size, page, view }).filter(([, v]) => v) as [string, string][]);
    return `/community-partners${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={w.list} description={t.office.partners.lede} actions={partners.length > 0 && add} />
      <ActAlerts name="partners" lines={listTodo(items, can, lang)} />
      {partners.length ? (
        <ListSearch>
          <IndexList
            cards={cards}
            toolbar={
              <IndexFilters
                filters={[
                  {
                    key: "kind",
                    label: w.kinds,
                    icon: "kind",
                    options: [
                      { value: "", label: t.office.partners.allKinds },
                      // A kind with nobody in it is no filter, unless it is the one asked for.
                      ...PARTNER_KINDS.filter((k) => k === kind || count(k) > 0).map((k) => ({ value: k, label: label(k), count: count(k) })),
                    ],
                  },
                ]}
                sorts={{ columns: PARTNER_SORTS.filter((k) => (k !== "assigned" || assigned) && (k !== "next" || schedule)).map((k) => columns[k]), start: PARTNER_SORT_START }}
                find="findPartner"
              >
                <IndexViews cards={cards} tableHref={href()} cardsHref={href("cards")} />
              </IndexFilters>
            }
          >
            {shown.length ? (
              <ListRows
                rows={shown.map((p) => ({ id: partnerId(p), text: partnerText(p) }))}
                empty={
                  <Card>
                    <EmptyState size="sm" title={t.office.partners.noMatch} description={t.office.partners.noMatchText} />
                  </Card>
                }
              >
                {cards ? <PartnerCards partners={shown} assigned={assigned} schedule={schedule} /> : <PartnersTable partners={shown} assigned={assigned} schedule={schedule} />}
              </ListRows>
            ) : (
              <Card>
                <CardBody>
                  <EmptyState icon={<Building2 aria-hidden />} title={w.noneOfKind} description={w.noneOfKindText} />
                </CardBody>
              </Card>
            )}
          </IndexList>
        </ListSearch>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Building2 aria-hidden />} title={w.none} description={w.noneText} actions={add} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
