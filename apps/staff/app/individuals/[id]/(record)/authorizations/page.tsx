import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listSort, sortRows, type Authorization } from "@tendline/contracts";
import { Card, CardBody, EmptyState, Heading } from "@wizeworks/silicaui-react";
import { getRegionalCenter } from "@/app/regional-centers/data";
import { getWords } from "@/lib/lang";
import { getClient, getOverview, getRenewalDraft } from "../../../data";
import { AddAuthorizationLink, needsRenewal, RenewalAlert } from "../../../client-record";
import { AUTH_KEYS, authColumns, AUTHS_START, AuthorizationsTable } from "../../authorizations-table";
import { HeldList } from "../../held-list";
import { RenewalPanel } from "../../renewal-panel";
import { rights } from "@/lib/rights";
import { TabLede } from "@/components/tab-lede";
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
export default async function ClientAuthorizationsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string }> }) {
  const [{ id }, { sort }] = await Promise.all([params, searchParams]);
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
  const items = sortRows(client.authorizations, listSort(sort, AUTH_KEYS, AUTHS_START), {
    service: (a) => a.service.name,
    number: (a) => a.number,
    dates: (a) => a.startDate,
    used: (a) => (a.unitsAuthorized ? a.unitsUsed / a.unitsAuthorized : null),
    status: (a) => (replaced.has(a.id) ? 2 : a.status === "ended" ? 1 : 0),
  });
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
    <div className="flex flex-col gap-page">
      {open && overview && <RenewalAlert client={client} pace={overview.pace} today={today} />}
      <TabLede text={w.lede(rc)}>
        {open && <AddAuthorizationLink clientId={client.id} ready={services.length > 0} />}
      </TabLede>

      {items.length ? (
        <HeldList
          rows={items.map((a) => ({ id: a.id, text: [a.service.name, a.service.serviceCode, a.service.vendorNumber, a.number].join(" ") }))}
          find="findNote"
          columns={Object.values(authColumns(t))}
          start={AUTHS_START}
          noMatch={w.noMatch}
        >
          <AuthorizationsTable authorizations={items} clientId={client.id} actions={open} today={today} />
        </HeldList>
      ) : (
        <Card>
          <CardBody>
            <EmptyState title={w.none} description={w.noneText(rc, open)} />
          </CardBody>
        </Card>
      )}

      {renewing.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-page lg:grid-cols-[minmax(0,1fr)_22rem]">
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
