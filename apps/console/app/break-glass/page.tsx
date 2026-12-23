import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import { OPERATOR_REQUEST_WAIT_HOURS, type BreakGlassPage, type OperatorRequest } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { PageHeader } from "@tendline/ui/page-header";
import { RequestActions } from "@/components/request-actions";
import { StateLabel } from "@/components/state-label";
import { currentOperator, getJson } from "@/lib/api";
import { clock } from "@/lib/format";
import { approveLines, requestState } from "@/lib/requests";
import { RequestForm } from "./request-form";

export const metadata: Metadata = { title: "Break-glass" };

const t = consoleWords;
const w = consoleWords.breakGlass;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** TEN-10: support access to an agency. Asked for with a reason, approved by a second operator, ended by time. */
export default async function BreakGlassView({ searchParams }: { searchParams: Promise<{ tenant?: string }> }) {
  const { tenant } = await searchParams;
  const [page, me, c] = await Promise.all([getJson<BreakGlassPage>("/platform/break-glass"), currentOperator(), clock()]);
  if (!page || !me) throw new Error("GET /platform/break-glass returned nothing");
  const isAdmin = me.roles.includes("platform_admin");
  const what = (r: OperatorRequest) =>
    r.kind === "break_glass" ? `${t.access[r.access ?? "read"]}, ${r.hours} h` : t.requestKind[r.kind];
  /** When access ended: early by hand, or when its time ran out. */
  const ended = (r: OperatorRequest) => (r.endedAt ? `Ended ${c.at(r.endedAt)}` : r.endsAt ? `Ran out ${c.at(r.endsAt)}` : null);
  /** A request that never started: declined, withdrawn by the asker, or expired with no answer. */
  const neverStarted = (r: OperatorRequest) => r.state === "declined" || r.state === "withdrawn" || r.state === "expired";
  /** How a past request ended: declined (and by whom), withdrawn (when), expired, or when its access stopped. */
  const ending = (r: OperatorRequest) =>
    neverStarted(r) ? (
      <span className="flex flex-col items-start gap-0.5">
        <StateLabel {...requestState(r)} />
        {r.state === "declined" && r.decidedBy && <span className="text-sm text-secondary">{w.by(r.decidedBy.name)}</span>}
        {r.state === "withdrawn" && r.decidedAt && <span className="text-sm whitespace-nowrap text-secondary">{c.at(r.decidedAt)}</span>}
        {r.state === "expired" && <span className="text-sm whitespace-nowrap text-secondary">{w.noAnswer(OPERATOR_REQUEST_WAIT_HOURS)}</span>}
      </span>
    ) : (
      <span className="text-sm whitespace-nowrap text-secondary">{ended(r)}</span>
    );
  /** When a waiting request expires if nobody answers it. */
  const expires = (r: OperatorRequest) => new Date(new Date(r.requestedAt).getTime() + OPERATOR_REQUEST_WAIT_HOURS * 3_600_000).toISOString();

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title="Break-glass"
        description="Support access to one agency, for a set time. A second operator approves it, and the agency's Owners are told by email."
      />

      {/*
        Open now first: a request may be waiting on this operator. Then the ask form, what it records, and the history.
        Phone: one column. Tablet: the form and what it records two across, the rest full width. From 1024 px the
        form and what it records are a side column, and the history sits under Open now. Below 1024 px both columns
        dissolve into one grid (max-lg:contents), so the order classes place each card.
      */}
      <div className="grid grid-cols-1 items-start gap-page md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex min-w-0 flex-col gap-page max-lg:contents">
          <Card className="order-1 min-w-0 md:col-span-2 lg:order-none">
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
                        {r.state === "waiting" && mine && <p className="text-sm text-secondary">{w.waitsFor(c.at(expires(r)))}</p>}
                        <RequestActions
                          id={r.id}
                          title={r.kind === "break_glass" ? `Give ${r.requestedBy.name} access to ${r.tenant.name}?` : `${t.requestKind[r.kind]} ${r.tenant.name}?`}
                          lines={approveLines(r)}
                          canDecide={r.state === "waiting" && isAdmin && !mine}
                          canEnd={r.state === "running" && (mine || isAdmin)}
                          canOpen={r.kind === "break_glass" && r.state === "running" && mine}
                          canWithdraw={r.state === "waiting" && mine}
                          tenantName={r.tenant.name}
                          endTitle={`End support access to ${r.tenant.name}?`}
                        />
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-secondary">Nothing waiting and no access running. A request shows here until a second operator answers it or {OPERATOR_REQUEST_WAIT_HOURS} hours pass, then while its access runs.</p>
              )}
            </CardBody>
          </Card>

          <Card className="card-table order-4 min-w-0 overflow-hidden md:col-span-2 lg:order-none">
            <CardBody className="gap-2">
              <Heading level={2} size={5}>Last 30 days</Heading>
              {!page.recent.length && <p className="text-secondary">No support access ended, declined, withdrawn or expired in the last 30 days.</p>}
            </CardBody>
              {page.recent.length ? (
                <Table size="sm" stack="xl">
                  <caption className="sr-only">Support access that ended or never started, last 30 days</caption>
                  <thead>
                    <tr>
                      <th scope="col">Started</th>
                      <th scope="col" className="hidden @xl:table-cell">Operator</th>
                      <th scope="col" className="hidden @xl:table-cell">{w.agency}</th>
                      <th scope="col" className="hidden @xl:table-cell">Reason</th>
                      <th scope="col" className="hidden whitespace-nowrap @5xl:table-cell">Approved by</th>
                      <th scope="col" className="hidden @5xl:table-cell">Ends</th>
                    </tr>
                  </thead>
                  <tbody>
                    {page.recent.map((r) => (
                      <tr key={r.id}>
                        <th scope="row" className="font-normal">
                          {/* A phone: the same compact card as Tenants and the Audit log (C10). */}
                          <span className="flex min-w-0 flex-col gap-0.5 @xl:hidden">
                            <Link href={`/tenants/${r.tenant.slug}`} className="link link-hover font-semibold">{r.tenant.name}</Link>
                            <span className="text-sm text-secondary">
                              {r.requestedBy.name} · {what(r)} · {neverStarted(r) ? w.asked(c.at(r.requestedAt)) : c.at(r.decidedAt ?? r.requestedAt)}
                            </span>
                            <span className="mt-1">{r.reason}</span>
                            {r.ticket && <span className="font-mono text-sm text-secondary">{r.ticket}</span>}
                            <span className="mt-1">{ending(r)}</span>
                          </span>
                          <span className="hidden flex-col items-start gap-0.5 @xl:flex">
                            {neverStarted(r) ? (
                              <>
                                <span className="text-secondary">{w.neverStarted}</span>
                                <span className="whitespace-nowrap text-sm text-secondary">{w.asked(c.at(r.requestedAt))}</span>
                              </>
                            ) : (
                              <span className="whitespace-nowrap font-semibold">{r.decidedAt ? c.at(r.decidedAt) : c.at(r.requestedAt)}</span>
                            )}
                            {/* Narrower than 1024 px there is no Ends column: how it ended sits under when it started. */}
                            <span className="whitespace-nowrap @5xl:hidden">{ending(r)}</span>
                          </span>
                        </th>
                        <td className="hidden whitespace-nowrap @xl:table-cell">{r.requestedBy.name}</td>
                        <td className="hidden @xl:table-cell">
                          <span className="inline-flex flex-col gap-0.5">
                            <Link href={`/tenants/${r.tenant.slug}`} className="link link-hover">{r.tenant.name}</Link>
                            <span className="text-sm text-secondary">{what(r)}</span>
                          </span>
                        </td>
                        <td className="hidden @xl:table-cell @5xl:max-w-md">
                          <span className="inline-flex flex-col gap-0.5">
                            <span>{r.reason}</span>
                            {r.ticket && <span className="font-mono text-sm text-secondary">{r.ticket}</span>}
                          </span>
                        </td>
                        <td data-label="Approved by" className="hidden @5xl:table-cell">{neverStarted(r) ? <span className="text-secondary">{w.notApproved}</span> : r.decidedBy?.name}</td>
                        <td data-label="Ends" className="hidden whitespace-nowrap @5xl:table-cell">{ending(r)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : null}
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-page max-lg:contents">
          <Card className="order-2 min-w-0 lg:order-none">
            <CardBody className="gap-4">
              <Heading level={2} size={5}>Ask for support access</Heading>
              {page.tenants.length ? (
                <RequestForm tenants={page.tenants} approvers={page.approvers} tenantId={tenant && UUID.test(tenant) ? tenant : null} />
              ) : (
                <p className="text-secondary">No agency is live or setting up.</p>
              )}
            </CardBody>
          </Card>

          <Card className="order-3 min-w-0 lg:order-none">
            <CardBody className="gap-3">
              <Heading level={2} size={5}>What gets recorded</Heading>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
                <li>Who asked, who approved, the reason and the ticket.</li>
                <li>When access starts and when it ends, early or on time.</li>
                <li>Every record you open or change in the agency, with the time, under your own name in the agency's audit log. Its Owners can read it.</li>
                <li>An email to every active Owner of the agency when access starts.</li>
              </ul>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
