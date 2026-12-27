import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { IndexFilters, ListRows, ListTiles, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { CONTENT_CONFIRM_VIEWS, listSort, sortRows, type ContentConfirmView, type LocalTime } from "@tendline/contracts";
import type { StaffFormat } from "@tendline/i18n";
import { CircleCheck } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { ExportLink } from "@/app/visits/export-link";
import { PageCrumbs } from "@/components/record-parts";
import { RemindButton } from "../../buttons";
import { getConfirmations } from "../../data";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: `${t.office.library.confirmations.title} · ${t.office.library.title}` };
}

const at = (x: LocalTime, f: StaffFormat) => `${f.dateShort(x.day)}, ${f.clock(x.time)}`;

const SORTS = ["name", "region", "when"] as const; // slop-ok: the columns of this one table
type PersonSort = (typeof SORTS)[number];
const SORT_START = "name";

/** CONTENT-04: who has confirmed the live version, who opened it, and who has not. One reminder per item. */
export default async function ConfirmationsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const raw = await searchParams;
  const view: ContentConfirmView = CONTENT_CONFIRM_VIEWS.find((v) => v === raw.view) ?? "not_yet";
  const region = raw.region && raw.region !== "all" ? raw.region : undefined;
  const data = await getConfirmations(id, view, region);
  if (!data) notFound();
  const { t, terms, f } = await getWords();
  const w = t.office.library.confirmations;
  const when = (x: LocalTime) => at(x, f);

  const href = (v: ContentConfirmView) => {
    const q = new URLSearchParams(Object.entries({ view: v === "not_yet" ? undefined : v, region }).filter(([, x]) => x) as [string, string][]).toString();
    return `/library/${id}/confirmations${q ? `?${q}` : ""}`;
  };
  const waiting = data.sentTo - data.confirmed;
  const rows = sortRows(data.people, listSort(raw.sort, SORTS, SORT_START), {
    name: (p) => p.name,
    region: (p) => p.region,
    when: (p) => { const x = p.confirmedAt ?? p.openedAt; return x && `${x.day}T${x.time}`; },
  });
  const columns: Record<PersonSort, SortColumn<PersonSort>> = {
    name: { key: "name", label: w.person, holds: "text" },
    region: { key: "region", label: w.region, holds: "text" },
    when: { key: "when", label: w.state, holds: "date" },
  };
  const none = (
    <Card>
      <CardBody>
        <EmptyState
          icon={<CircleCheck aria-hidden />}
          title={view === "not_yet" ? w.everyone : w.noOneHere}
          description={view === "not_yet" ? w.everyoneText : w.noOneHereText}
        />
      </CardBody>
    </Card>
  );

  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.office.library.title, href: "/library" }, { label: data.title, href: `/library/${id}` }, { label: w.title }]} />
      <PageHeader
        title={w.title}
        description={w.lede(data.liveVersion, f.dateShort(data.versionOn))}
        actions={
          // On a phone the export stays an icon beside the reminder, which takes the rest of the row.
          <div className="flex gap-2 max-sm:[&>button]:h-auto max-sm:[&>button]:min-h-11 max-sm:[&>button]:min-w-0 max-sm:[&>button]:flex-1 max-sm:[&>button]:whitespace-normal">
            <ExportLink href={href(view).replace("/confirmations", "/confirmations/export")} label={t.common.export} />
            {!data.remindedAt && <RemindButton id={id} waiting={waiting} />}
          </div>
        }
      />

      {data.families !== null && <p className="text-sm text-secondary">{w.families(data.families)}</p>}
      {data.remindedAt && <p className="text-sm text-secondary">{w.reminded(when(data.remindedAt))}</p>}

      <ListSearch>
      <IndexList
        toolbar={
          <IndexFilters
            filters={[
              { key: "view", label: w.state, icon: "status", start: "not_yet", options: CONTENT_CONFIRM_VIEWS.map((v) => ({ value: v, label: terms.contentConfirmView[v], count: data.counts[v] })) },
              ...(data.regions.length > 1 ? [{ key: "region", label: w.region, icon: "place" as const, options: [{ value: "", label: w.allRegions }, ...data.regions.map((r) => ({ value: r, label: r }))] }] : []),
            ]}
            sorts={{ columns: Object.values(columns), start: SORT_START }}
          />
        }
        // The tiles use the same words as the filter: Not confirmed is everyone who opened it or not.
        numbers={
          <ListTiles
            label={w.whoToShow}
            tiles={[
              { key: "all", label: w.sentTo, value: data.sentTo, sub: w.sentToText, tone: "main", href: href("all"), on: view === "all" },
              { key: "not_yet", label: terms.contentConfirmView.not_yet, value: waiting, sub: w.notConfirmedText(data.opened, data.notOpened), tone: "short", href: href("not_yet"), on: view === "not_yet" },
              { key: "confirmed", label: w.confirmed, value: data.confirmed, sub: data.sentTo ? w.share(Math.round((data.confirmed / data.sentTo) * 100)) : w.noOne, tone: "approved", href: href("confirmed"), on: view === "confirmed" },
            ]}
          />
        }
      >
      {rows.length ? (
      <ListRows rows={rows.map((p) => ({ id: p.id, text: `${p.name} ${p.roles.map((r) => terms.staffRole[r]).join(" ")}` }))} empty={<Card><CardBody><EmptyState size="sm" title={w.noMatch} description={w.noMatchText} /></CardBody></Card>}>
      <Card className="@container">
          <Table size="sm" stack="xl">
            <caption className="sr-only">{w.caption}</caption>
            <thead>
              <tr>
                <SortHead column={columns.name} start={SORT_START} />
                <th scope="col">{w.role}</th>
                <SortHead column={columns.region} start={SORT_START} />
                <th scope="col">{w.language}</th>
                <SortHead column={columns.when} start={SORT_START} />
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <RowShown key={p.id} id={p.id}>
                <tr>
                  <th scope="row" className="font-semibold">
                    <span className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={p.name} photoId={null} size="sm" label={false} className="flex-none" />
                      {p.name}
                    </span>
                  </th>
                  <td>{p.roles.map((r) => terms.staffRole[r]).join(", ")}</td>
                  <td data-label={w.region}>{p.region ?? "–"}</td>
                  <td>{terms.language[p.spanish ? "es" : "en"]}</td>
                  <td>
                    {/* D-62: a short badge, with the day and time beside it. */}
                    {p.confirmedAt ? (
                      <StateLabel text={t.office.library.confirmed} tone="ok" note={when(p.confirmedAt)} />
                    ) : p.openedAt ? (
                      <StateLabel text={w.opened} tone="muted" note={when(p.openedAt)} />
                    ) : (
                      <StateLabel text={w.notOpened} tone="warning" />
                    )}
                  </td>
                </tr>
                </RowShown>
              ))}
            </tbody>
          </Table>
      </Card>
      </ListRows>
      ) : (
        none
      )}
      </IndexList>
      </ListSearch>
    </div>
  );
}
