import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Authorization } from "@tendline/contracts";
import { Card, CardBody, EmptyState, Heading } from "@wizeworks/silicaui-react";
import { getRegionalCenter } from "@/app/settings/regional-centers/data";
import { getWords } from "@/lib/lang";
import { getClient, getOverview, getRenewalDraft } from "../../data";
import { needsRenewal, RenewalAlert } from "../../client-record";
import { AddAuthorizationDialog } from "../../dialogs";
import { AuthorizationsTable } from "../authorizations-table";
import { RenewalPanel } from "../renewal-panel";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.authorizations.pageTitle };
}

/**
 * AUTH-01, AUTH-03, AUTH-06: every authorization the client has had, open ones
 * first, then a renewal request panel for each open one that is near its end or
 * already has a request.
 */
export default async function ClientAuthorizationsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, terms } = await getWords();
  const w = t.clients.authorizations;
  const [client, can, overview] = await Promise.all([getClient(id), rights(), getOverview(id)]);
  if (!client) notFound();
  const open = client.status !== "discharged" && can.authorizations;
  const center = await getRegionalCenter(client.regionalCenter.id);
  const services = (center?.services ?? []).filter((s) => s.active);
  const rc = client.regionalCenter.shortName ?? client.regionalCenter.name;
  const units = [...new Set(client.authorizations.map((a) => a.service.unit))];
  const today = await readerToday();
  const replaced = new Set(client.authorizations.map((a) => a.supersedesId).filter(Boolean));
  const renewing: Authorization[] = [];
  for (const a of client.authorizations) {
    if (a.status === "ended" || replaced.has(a.id)) continue;
    if (a.renewalRequests.length || a.status === "renewal_requested" || (await needsRenewal(a, overview?.pace ?? null, today))) renewing.push(a);
  }
  // A new request starts from the suggestion: the next period at the rate used so far.
  const starts = await Promise.all(renewing.map((a) => (open && a.renewalRequests[0]?.status !== "draft" ? getRenewalDraft(client.id, a.id) : null)));

  const howCounted = units.length > 0 && (
    <Card>
      <CardBody className="gap-1">
        <Heading level={2} size={6}>{w.howCounted}</Heading>
        <p className="text-secondary">{[...units.map((u) => terms.unitRule[u]), w.countedText].join(" ")}</p>
      </CardBody>
    </Card>
  );

  return (
    <div className="flex flex-col gap-4">
      {open && overview && <RenewalAlert client={client} pace={overview.pace} today={today} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-secondary">{w.lede(rc)}</p>
        {open && (
          <AddAuthorizationDialog
            client={client}
            services={services.map((s) => ({
              id: s.id,
              label: t.clients.dialogs.serviceOption(s.name, `${s.serviceCode}${s.subCode ? `-${s.subCode}` : ""}`, terms.unit[s.unit]),
              unit: s.unit,
            }))}
          />
        )}
      </div>

      {client.authorizations.length ? (
        <div className="@container">
          <AuthorizationsTable authorizations={client.authorizations} clientId={client.id} actions={open} today={today} />
        </div>
      ) : (
        <Card>
          <CardBody>
            <EmptyState title={w.none} description={w.noneText(rc, open)} />
          </CardBody>
        </Card>
      )}

      {renewing.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-5">
            {renewing.map((a, i) => (
              <RenewalPanel key={a.id} client={client} auth={a} start={starts[i] ?? null} canWrite={open} />
            ))}
          </div>
          {howCounted}
        </div>
      ) : (
        howCounted && <div className="max-w-prose">{howCounted}</div>
      )}
    </div>
  );
}
