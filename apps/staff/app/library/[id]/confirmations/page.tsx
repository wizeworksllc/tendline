import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, Card, CardBody, EmptyState, Stat, StatDesc, StatTitle, StatValue, Stats, Table } from "@wizeworks/silicaui-react";
import { CONTENT_CONFIRM_VIEWS, type ContentConfirmView, type LocalTime } from "@tendline/contracts";
import { CircleCheck } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { RangeSelect } from "@/components/range-select";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { formatDay, formatShortDay } from "@/lib/format";
import { clock } from "@/lib/visits";
import { words } from "@/lib/words";
import { RemindButton } from "../../buttons";
import { getConfirmations } from "../../data";

export const metadata: Metadata = { title: "Who has confirmed · News and library" };

const when = (t: LocalTime) => `${formatShortDay(t.day)}, ${clock(t.time)}`;

/** CONTENT-04: who has confirmed the live version, who opened it, and who has not. One reminder per item. */
export default async function ConfirmationsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const raw = await searchParams;
  const view: ContentConfirmView = CONTENT_CONFIRM_VIEWS.find((v) => v === raw.view) ?? "not_yet";
  const region = raw.region && raw.region !== "all" ? raw.region : undefined;
  const data = await getConfirmations(id, view, region);
  if (!data) notFound();

  const href = (v: ContentConfirmView) => {
    const q = new URLSearchParams(Object.entries({ view: v === "not_yet" ? undefined : v, region }).filter(([, x]) => x) as [string, string][]).toString();
    return `/library/${id}/confirmations${q ? `?${q}` : ""}`;
  };
  const waiting = data.sentTo - data.confirmed;

  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/library">News and library</Link></li>
        <li><Link href={`/library/${id}`}>{data.title}</Link></li>
        <li><span aria-current="page">Who has confirmed</span></li>
      </Breadcrumb>
      <PageHeader
        title="Who has confirmed"
        description={`${data.title}, version ${data.liveVersion} from ${formatDay(data.versionOn)}. A new version asks everyone to confirm again.`}
        actions={data.remindedAt ? undefined : <RemindButton id={id} waiting={waiting} />}
      />

      <Stats className="grid w-full grid-cols-2 bg-base-100 md:grid-flow-col md:grid-cols-none md:auto-cols-fr [&_.stat-value]:max-sm:text-2xl [&_.stat]:max-sm:px-4">
        <Stat>
          <StatTitle>Sent to</StatTitle>
          <StatValue className="tabular-nums">{data.sentTo}</StatValue>
          <StatDesc>Staff it is addressed to</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>Confirmed</StatTitle>
          <StatValue className="tabular-nums">{data.confirmed}</StatValue>
          <StatDesc>{data.sentTo ? `${Math.round((data.confirmed / data.sentTo) * 100)}% of them` : "No one yet"}</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>Opened</StatTitle>
          <StatValue className="tabular-nums">{data.opened}</StatValue>
          <StatDesc>Opened it, no confirmation yet</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>Not opened</StatTitle>
          <StatValue className="tabular-nums">{data.notOpened}</StatValue>
          <StatDesc>Have not opened it</StatDesc>
        </Stat>
      </Stats>

      {data.remindedAt && <p className="text-sm text-secondary">A reminder went out {when(data.remindedAt)}. Each item gets one reminder.</p>}

      <StatusTabs label="Who to show" tabs={CONTENT_CONFIRM_VIEWS.map((v) => ({ label: words.contentConfirmView[v], href: href(v), count: data.counts[v], current: v === view }))}>
        {data.regions.length > 1 && (
          <RangeSelect
            label="Region"
            param="region"
            value={region ?? "all"}
            fallback="all"
            options={[{ value: "all", label: "All regions" }, ...data.regions.map((r) => ({ value: r, label: r }))]}
          />
        )}
      </StatusTabs>

      <Card className="@container">
        {data.people.length ? (
          <Table hover stack="md">
            <caption className="sr-only">Staff this item is addressed to</caption>
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Role</th>
                <th scope="col">Region</th>
                <th scope="col">Confirmed</th>
              </tr>
            </thead>
            <tbody>
              {data.people.map((p) => (
                <tr key={p.id}>
                  <th scope="row" className="font-semibold">{p.name}</th>
                  <td data-label="Role">{p.roles.map((r) => words.staffRole[r]).join(", ")}</td>
                  <td data-label="Region">{p.region ?? "–"}</td>
                  <td data-label="Confirmed">
                    {p.confirmedAt ? (
                      <StateLabel text={when(p.confirmedAt)} tone="ok" />
                    ) : p.openedAt ? (
                      <StateLabel text={`Opened ${when(p.openedAt)}`} tone="warning" />
                    ) : (
                      <StateLabel text="Not opened" tone="muted" />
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
              title={view === "not_yet" ? "Everyone has confirmed" : "No one here yet"}
              description={view === "not_yet" ? "Every person this item is addressed to has confirmed the current version." : "When people confirm they have read it, they show here."}
            />
          </CardBody>
        )}
      </Card>
    </div>
  );
}
