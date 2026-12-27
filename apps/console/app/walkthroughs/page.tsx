import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { listSort, sortRows, type WalkthroughList } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { Inbox, Mail } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexFilters, ListRows, SortHead } from "@/components/list-parts";
import { StateLabel } from "@/components/state-label";
import { getJson } from "@/lib/api";
import { clock } from "@/lib/format";
import { AnswerButton } from "./answer-button";

export const metadata: Metadata = { title: "Walkthroughs" };

const t = consoleWords.walkthroughList;
const START = "-received";
const COLUMNS = {
  received: { key: "received", label: "Received", holds: "date" },
  agency: { key: "agency", label: "Agency", holds: "text" },
  from: { key: "from", label: "From", holds: "text" },
  state: { key: "state", label: t.state, holds: "status" },
} satisfies Record<string, SortColumn>;
type Sort = keyof typeof COLUMNS;
const SORTS = Object.keys(COLUMNS) as Sort[];
const head = (key: Sort, className?: string) => <SortHead column={COLUMNS[key]} start={START} {...(className ? { className } : {})} />;

/** Opens the operator's own email app, addressed and with a subject, so a reply is one click. No client data. */
function mailto(email: string): string {
  return `mailto:${email}?subject=${encodeURIComponent("Your Tendline walkthrough")}`;
}

/**
 * MKT-07: agencies that asked for a walkthrough on Tendline's own website,
 * newest first. Contact details only: the form asks for no client data.
 * D-159: the words typed in the bar stay in the browser.
 */
export default async function WalkthroughsPage({ searchParams }: { searchParams: Promise<{ state?: string; sort?: string }> }) {
  const [asked, page] = await Promise.all([searchParams, getJson<WalkthroughList>("/platform/walkthroughs")]);
  if (!page) throw new Error("GET /platform/walkthroughs returned nothing");
  const time = await clock();
  const state = asked.state === "waiting" || asked.state === "answered" ? asked.state : null;
  const rows = sortRows(state ? page.items.filter((x) => (state === "answered") === !!x.answered) : page.items, listSort(asked.sort, SORTS, START), {
    received: (x) => Date.parse(x.receivedAt),
    agency: (x) => x.agency,
    from: (x) => x.name,
    state: (x) => Number(!!x.answered),
  });

  return (
    <ListSearch>
    <div className="flex flex-col gap-page">
      <PageHeader
        title="Walkthroughs"
        description={
          page.waiting
            ? `${page.waiting} not answered yet. Write to them from your own email, then mark the request answered.`
            : "Agencies that asked for a walkthrough on tendline.app. Each one is also emailed to WizeWorks."
        }
      />

      {page.items.length ? (
        <IndexList
          toolbar={
            <IndexFilters
              find="findAgency"
              filters={[
                {
                  key: "state",
                  label: t.state,
                  icon: "status",
                  options: [
                    { value: "", label: t.all, count: page.items.length },
                    { value: "waiting", label: t.waiting, count: page.waiting },
                    { value: "answered", label: t.answered, count: page.items.length - page.waiting },
                  ],
                },
              ]}
              sorts={{ columns: Object.values(COLUMNS), start: START }}
            />
          }
        >
        <ListRows
          rows={rows.map((x) => ({ id: x.id, text: [x.agency, x.name, x.email, x.message].filter(Boolean).join(" ") }))}
          empty={
            <Card>
              <CardBody>
                <EmptyState icon={<Inbox aria-hidden />} title={t.none} description={t.noneText} actions={state && <Link href="/walkthroughs" className="btn">{consoleWords.auditFilters.clear}</Link>} />
              </CardBody>
            </Card>
          }
        >
        <Card className="@container overflow-hidden">
          <Table size="sm" stack="xl">
            <caption className="sr-only">Walkthrough requests</caption>
            <thead>
              <tr>
                {head("agency")}
                {head("received", "hidden @xl:table-cell")}
                {head("from", "hidden @xl:table-cell")}
                <th scope="col" className="hidden @4xl:table-cell">Message</th>
                {head("state", "hidden @xl:table-cell")}
                <th scope="col" className="hidden @xl:table-cell"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => {
                const state = w.answered
                  ? <StateLabel text="Answered" tone="ok" />
                  : <StateLabel text="Not answered" tone="warning" />;
                const answeredBy = w.answered && <span className="text-sm text-secondary">{`${w.answered.by}, ${time.day(w.answered.at)}`}</span>;
                const message = w.message ?? <span className="text-secondary">No message</span>;
                const actions = (
                  <span className="flex flex-wrap items-start gap-2">
                    <a href={mailto(w.email)} className="btn btn-sm" aria-label={`Email ${w.name}`}>
                      <Mail aria-hidden className="size-4" />Email
                    </a>
                    {!w.answered && <AnswerButton id={w.id} name={w.name} agency={w.agency} />}
                  </span>
                );
                return (
                  <RowShown key={w.id} id={w.id}>
                  <tr>
                    <th scope="row" className="font-normal">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        {/* A phone: the badge beside the agency, who and when on one muted line, then the contact, message and buttons. */}
                        <span className="flex min-w-0 items-start justify-between gap-2">
                          <span className="font-semibold">{w.agency}</span>
                          <span className="flex-none @xl:hidden">{state}</span>
                        </span>
                        <span className="text-sm text-secondary @xl:hidden">{w.name} · {time.ago(w.receivedAt)}</span>
                        <span className="flex flex-col gap-0.5 text-sm @xl:hidden">
                          <span className="break-all">{w.email}</span>
                          {w.phone && <a href={`tel:${w.phone}`} className="link link-hover tabular-nums">{w.phone}</a>}
                          {answeredBy}
                        </span>
                        <span className="mt-1 whitespace-pre-line text-sm @4xl:hidden">{message}</span>
                        <span className="mt-2 @xl:hidden">{actions}</span>
                      </span>
                    </th>
                    <td className="hidden whitespace-nowrap @xl:table-cell">{time.ago(w.receivedAt)}</td>
                    <td className="hidden @xl:table-cell">
                      <span className="flex flex-col gap-0.5">
                        <span>{w.name}</span>
                        <span className="break-all text-sm text-secondary">{w.email}</span>
                        {w.phone && <a href={`tel:${w.phone}`} className="link link-hover text-sm tabular-nums">{w.phone}</a>}
                      </span>
                    </td>
                    <td className="hidden max-w-md whitespace-pre-line text-sm @4xl:table-cell">{message}</td>
                    <td className="hidden @xl:table-cell">
                      <span className="flex flex-col items-start gap-1">{state}{answeredBy}</span>
                    </td>
                    <td className="hidden text-end @xl:table-cell">
                      <span className="inline-flex justify-end">{actions}</span>
                    </td>
                  </tr>
                  </RowShown>
                );
              })}
            </tbody>
          </Table>
        </Card>
        </ListRows>
        </IndexList>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Inbox aria-hidden />}
              title="No walkthrough requests yet"
              description="When an agency asks for a walkthrough on tendline.app, its request shows here, and WizeWorks gets an email."
            />
          </CardBody>
        </Card>
      )}
    </div>
    </ListSearch>
  );
}
