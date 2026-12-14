import type { Metadata } from "next";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { WalkthroughList } from "@tendline/contracts";
import { Inbox } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { StateLabel } from "@/components/state-label";
import { getJson } from "@/lib/api";
import { clock } from "@/lib/format";
import { STACK_LINE } from "@/lib/stack";
import { AnswerButton } from "./answer-button";

export const metadata: Metadata = { title: "Walkthroughs" };

/**
 * MKT-07: agencies that asked for a walkthrough on Tendline's own website,
 * newest first. Contact details only: the form asks for no client data.
 */
export default async function WalkthroughsPage() {
  const page = await getJson<WalkthroughList>("/platform/walkthroughs");
  if (!page) throw new Error("GET /platform/walkthroughs returned nothing");
  const time = await clock();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Walkthroughs"
        description={
          page.waiting
            ? `${page.waiting} not answered yet. Write to them from your own email, then mark the request answered.`
            : "Agencies that asked for a walkthrough on tendline.app. Each one is also emailed to WizeWorks."
        }
      />

      {page.items.length ? (
        <Card className="@container overflow-hidden">
          <Table size="sm" stack="lg">
            <caption className="sr-only">Walkthrough requests, newest first</caption>
            <thead>
              <tr>
                <th scope="col" className="hidden @4xl:table-cell">Received</th>
                <th scope="col">Agency</th>
                <th scope="col">From</th>
                <th scope="col">Message</th>
                <th scope="col">State</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map((w) => (
                <tr key={w.id}>
                  {/* Below 56rem the time goes under the agency, so the message keeps room to read. */}
                  <td data-label="Received" className="hidden whitespace-nowrap @4xl:table-cell">{time.ago(w.receivedAt)}</td>
                  <th scope="row" data-label="Agency" className="font-semibold">
                    {w.agency}
                    <span className="block text-sm font-normal text-secondary @4xl:hidden">{time.ago(w.receivedAt)}</span>
                  </th>
                  <td data-label="From" className={STACK_LINE}>
                    <div className="inline-flex flex-col gap-0.5">
                      <span>{w.name}</span>
                      <a href={`mailto:${w.email}`} className="link link-hover text-sm">{w.email}</a>
                      {w.phone && <a href={`tel:${w.phone}`} className="link link-hover text-sm font-mono">{w.phone}</a>}
                    </div>
                  </td>
                  <td data-label="Message" className={`max-w-md whitespace-pre-line text-sm ${STACK_LINE}`}>{w.message ?? <span className="text-secondary">No message</span>}</td>
                  <td data-label="State" className={STACK_LINE}>
                    {w.answered ? (
                      <div className="flex flex-col items-start gap-1">
                        <StateLabel text="Answered" tone="ok" />
                        <span className="text-sm text-secondary">{`${w.answered.by}, ${time.day(w.answered.at)}`}</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-start gap-2">
                        <StateLabel text="Not answered" tone="warning" />
                        <AnswerButton id={w.id} name={w.name} agency={w.agency} />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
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
  );
}
