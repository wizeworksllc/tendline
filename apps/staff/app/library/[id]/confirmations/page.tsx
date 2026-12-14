import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, Card, CardBody, EmptyState, Stat, StatDesc, StatTitle, StatValue, Stats, Table } from "@wizeworks/silicaui-react";
import { CONTENT_CONFIRM_VIEWS, type ContentConfirmView, type LocalTime } from "@tendline/contracts";
import type { StaffFormat } from "@tendline/i18n";
import { CircleCheck } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { RangeSelect } from "@/components/range-select";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { getWords } from "@/lib/lang";
import { ExportLink } from "@/app/visits/export-link";
import { RemindButton } from "../../buttons";
import { getConfirmations } from "../../data";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: `${t.office.library.confirmations.title} · ${t.office.library.title}` };
}

const at = (x: LocalTime, f: StaffFormat) => `${f.dateShort(x.day)}, ${f.clock(x.time)}`;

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

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/library">{t.office.library.title}</Link></li>
        <li><Link href={`/library/${id}`}>{data.title}</Link></li>
        <li><span aria-current="page">{w.title}</span></li>
      </Breadcrumb>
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

      {/* The tiles use the same words as the tabs: Not confirmed is everyone who opened it or not. */}
      <Stats className="grid w-full grid-cols-3 bg-base-100 [&_.stat-value]:max-sm:text-2xl [&_.stat]:max-sm:px-4">
        <Stat>
          <StatTitle>{w.sentTo}</StatTitle>
          <StatValue className="tabular-nums">{data.sentTo}</StatValue>
          <StatDesc>{w.sentToText}</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>{w.confirmed}</StatTitle>
          <StatValue className="tabular-nums">{data.confirmed}</StatValue>
          <StatDesc>{data.sentTo ? w.share(Math.round((data.confirmed / data.sentTo) * 100)) : w.noOne}</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>{terms.contentConfirmView.not_yet}</StatTitle>
          <StatValue className="tabular-nums">{waiting}</StatValue>
          <StatDesc>{w.notConfirmedText(data.opened, data.notOpened)}</StatDesc>
        </Stat>
      </Stats>

      {data.families !== null && <p className="text-sm text-secondary">{w.families(data.families)}</p>}
      {data.remindedAt && <p className="text-sm text-secondary">{w.reminded(when(data.remindedAt))}</p>}

      <StatusTabs label={w.whoToShow} tabs={CONTENT_CONFIRM_VIEWS.map((v) => ({ label: terms.contentConfirmView[v], href: href(v), count: data.counts[v], current: v === view }))}>
        {data.regions.length > 1 && (
          <RangeSelect
            label={w.region}
            param="region"
            value={region ?? "all"}
            fallback="all"
            options={[{ value: "all", label: w.allRegions }, ...data.regions.map((r) => ({ value: r, label: r }))]}
          />
        )}
      </StatusTabs>

      <Card className="@container">
        {data.people.length ? (
          <Table size="sm" stack="md">
            <caption className="sr-only">{w.caption}</caption>
            <thead>
              <tr>
                <th scope="col">{w.person}</th>
                <th scope="col">{w.role}</th>
                <th scope="col">{w.region}</th>
                <th scope="col">{w.language}</th>
                <th scope="col">{w.state}</th>
              </tr>
            </thead>
            <tbody>
              {data.people.map((p) => (
                <tr key={p.id}>
                  <th scope="row" className="font-semibold">{p.name}</th>
                  <td data-label={w.role}>{p.roles.map((r) => terms.staffRole[r]).join(", ")}</td>
                  <td data-label={w.region}>{p.region ?? "–"}</td>
                  <td data-label={w.language}>{terms.language[p.spanish ? "es" : "en"]}</td>
                  <td data-label={w.state}>
                    {/* D-62: a short badge, with the day and time beside it. */}
                    {p.confirmedAt ? (
                      <StateLabel text={t.office.library.confirmed} tone="ok" note={when(p.confirmedAt)} />
                    ) : p.openedAt ? (
                      <StateLabel text={w.opened} tone="warning" note={when(p.openedAt)} />
                    ) : (
                      <StateLabel text={w.notOpened} tone="muted" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <EmptyState
              icon={<CircleCheck aria-hidden />}
              title={view === "not_yet" ? w.everyone : w.noOneHere}
              description={view === "not_yet" ? w.everyoneText : w.noOneHereText}
            />
          </CardBody>
        )}
      </Card>
    </div>
  );
}
