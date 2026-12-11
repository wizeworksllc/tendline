import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import type { BreakGlassPage, OperatorRequest } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { PageHeader } from "@/components/page-header";
import { RequestActions } from "@/components/request-actions";
import { StateLabel } from "@/components/state-label";
import { currentOperator, getJson } from "@/lib/api";
import { clock } from "@/lib/format";
import { approveLines, requestState } from "@/lib/requests";
import { RequestForm } from "./request-form";

export const metadata: Metadata = { title: "Break-glass" };

const t = consoleWords;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** TEN-10: support access to an agency. Asked for with a reason, approved by a second operator, ended by time. */
export default async function BreakGlassView({ searchParams }: { searchParams: Promise<{ tenant?: string }> }) {
  const { tenant } = await searchParams;
  const [page, me, c] = await Promise.all([getJson<BreakGlassPage>("/platform/break-glass"), currentOperator(), clock()]);
  if (!page || !me) throw new Error("GET /platform/break-glass returned nothing");
  const isAdmin = me.roles.includes("platform_admin");
  const what = (r: OperatorRequest) =>
    r.kind === "break_glass" ? `${t.access[r.access ?? "read"]}, ${r.hours} h` : t.requestKind[r.kind];

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <PageHeader
        title="Break-glass"
        description="Support access to one agency, for a set time. A second operator approves it, and the agency's Owners are told by email."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardBody className="gap-4">
              <div className="flex flex-col gap-1">
                <Heading level={2} size={5}>Open now</Heading>
                <p className="text-sm text-secondary">Support access, and any suspension or resume waiting for a second operator.</p>
              </div>
              {page.open.length ? (
                <ul className="flex flex-col divide-y divide-base-300">
                  {page.open.map((r) => {
                    const mine = r.requestedBy.id === me.id;
                    return (
                      <li key={r.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Link href={`/tenants/${r.tenant.slug}`} className="link link-hover font-semibold">{r.tenant.name}</Link>
                          <StateLabel {...requestState(r)} />
                        </div>
                        <p className="text-sm">
                          {t.requestKind[r.kind]}{r.kind === "break_glass" ? ` · ${what(r)}` : ""} · asked by {mine ? "you" : r.requestedBy.name}, {c.ago(r.requestedAt).toLowerCase()}
                          {r.ticket && <> · <span className="font-mono">{r.ticket}</span></>}
                        </p>
                        <p className="text-sm text-secondary">“{r.reason}”</p>
                        {r.state === "running" && r.endsAt && (
                          <p className="text-sm">
                            Approved by {r.decidedBy?.name}. Ends at {c.time(r.endsAt)} ({c.left(r.endsAt)}).
                          </p>
                        )}
                        {r.state === "waiting" && mine && <p className="text-sm text-secondary">A second operator approves or declines it.</p>}
                        <RequestActions
                          id={r.id}
                          title={r.kind === "break_glass" ? `Give ${r.requestedBy.name} access to ${r.tenant.name}?` : `${t.requestKind[r.kind]} ${r.tenant.name}?`}
                          lines={approveLines(r)}
                          canDecide={r.state === "waiting" && isAdmin && !mine}
                          canEnd={r.state === "running" && (mine || isAdmin)}
                          canOpen={r.kind === "break_glass" && r.state === "running" && mine}
                          endTitle={`End support access to ${r.tenant.name}?`}
                        />
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-secondary">Nothing waiting and no access running. A request shows here until a second operator answers it, then until its time runs out.</p>
              )}
            </CardBody>
          </Card>

          <Card className="@container overflow-hidden">
            <CardBody className="gap-0 p-0">
              <div className="px-6 pt-5 pb-3">
                <Heading level={2} size={5}>Last 30 days</Heading>
              </div>
              {page.recent.length ? (
                <Table stack="md">
                  <caption className="sr-only">Ended and declined requests, last 30 days</caption>
                  <thead>
                    <tr>
                      <th scope="col">Tenant</th>
                      <th scope="col">Request</th>
                      <th scope="col">Asked by</th>
                      <th scope="col">Answered by</th>
                      <th scope="col">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {page.recent.map((r) => (
                      <tr key={r.id}>
                        <th scope="row" className="font-normal">
                          <span className="flex flex-col gap-0.5">
                            <span className="font-semibold">{r.tenant.name}</span>
                            <span className="text-sm text-secondary">{c.day(r.requestedAt)}</span>
                          </span>
                        </th>
                        <td data-label="Request">
                          <span className="flex flex-col gap-0.5">
                            <span>{what(r)}</span>
                            {r.ticket && <span className="font-mono text-sm text-secondary">{r.ticket}</span>}
                          </span>
                        </td>
                        <td data-label="Asked by">{r.requestedBy.name}</td>
                        <td data-label="Answered by">{r.decidedBy?.name ?? <span className="text-secondary">Nobody</span>}</td>
                        <td data-label="Result"><StateLabel {...requestState(r)} /></td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="px-6 pb-5 text-secondary">No requests ended or declined in the last 30 days.</p>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardBody className="gap-4">
              <Heading level={2} size={5}>Ask for support access</Heading>
              {page.tenants.length ? (
                <RequestForm tenants={page.tenants} tenantId={tenant && UUID.test(tenant) ? tenant : null} />
              ) : (
                <p className="text-secondary">No agency is live or setting up.</p>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardBody className="gap-3">
              <Heading level={2} size={5}>What gets recorded</Heading>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
                <li>Who asked, who approved, the reason and the ticket.</li>
                <li>When access starts and when it ends, early or on time.</li>
                <li>An entry in the agency's own audit log, which its Owners can read.</li>
                <li>An email to every active Owner of the agency when access starts.</li>
              </ul>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
