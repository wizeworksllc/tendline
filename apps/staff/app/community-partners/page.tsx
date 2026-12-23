import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { PARTNER_KINDS, type PartnerKind } from "@tendline/contracts";
import { Building2, Plus } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { getCustomers } from "@/app/billing/private-pay/data";
import { ActList } from "@/components/act-list";
import { IndexList, IndexViews } from "@/components/index-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPartners } from "./data";
import { PartnersToolbar } from "./filters";
import { PartnerCards } from "./partner-cards";
import { PartnerSearch, PartnersTable } from "./partners-table";
import { inKind, listTodo, partnersOf } from "./partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.facilities.list };
}

/**
 * VISIT-17 (D-111): group homes, day programs, supported living and everyone
 * billed directly, in one list: what to fix first, then who goes where, when
 * and who pays.
 * D-131, the index page standard: the header, To do, then the toolbar (Kind with its counts, the search, the
 * Table/Cards switch) and the list.
 */
export default async function CommunityPartnersPage({ searchParams }: { searchParams: Promise<{ kind?: string; view?: string }> }) {
  const [{ kind: asked, view: viewAsked }, { items }, { customers }, { lang, t, terms }, can] = await Promise.all([searchParams, getPartners(), getCustomers(), getWords(), rights()]);
  const w = t.settings.facilities;
  const kind = PARTNER_KINDS.find((k) => k === asked) ?? null;
  const partners = partnersOf(items, customers);
  const shown = kind ? partners.filter((p) => inKind(p, kind)) : partners;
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
    const p = new URLSearchParams(Object.entries({ kind: kind ?? undefined, view }).filter(([, v]) => v) as [string, string][]);
    return `/community-partners${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={w.list} description={t.office.partners.lede} actions={partners.length > 0 && add} />
      <ActList title={t.office.billing.home.todo.title} lines={listTodo(items, can, lang)} />
      {partners.length ? (
        <PartnerSearch>
          {/* D-143: the toolbar is the top of the list's card; in Cards view, a card of its own. */}
          <IndexList
            cards={cards}
            toolbar={
            <PartnersToolbar
              kinds={[
                { value: "", label: t.office.partners.allKinds, count: partners.length },
                // A kind with nobody in it is no filter, unless it is the one asked for.
                ...PARTNER_KINDS.filter((k) => k === kind || count(k) > 0).map((k) => ({ value: k, label: label(k), count: count(k) })),
              ]}
              view={<IndexViews cards={cards} tableHref={href()} cardsHref={href("cards")} words={t.shared.index} />}
            />
            }
          >
            {shown.length ? (
              cards ? <PartnerCards partners={shown} /> : <PartnersTable partners={shown} />
            ) : (
              <Card>
                <CardBody>
                  <EmptyState icon={<Building2 aria-hidden />} title={w.noneOfKind} description={w.noneOfKindText} />
                </CardBody>
              </Card>
            )}
          </IndexList>
        </PartnerSearch>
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
