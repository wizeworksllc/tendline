import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Heading } from "@wizeworks/silicaui-react";
import { getRegionalCenter } from "@/app/settings/regional-centers/data";
import { words } from "@/lib/words";
import { getClient, getOverview } from "../../data";
import { RenewalAlert } from "../../client-record";
import { AddAuthorizationDialog } from "../../dialogs";
import { AuthorizationsTable } from "../authorizations-table";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";

export const metadata: Metadata = { title: "Client authorizations" };

/** AUTH-01, AUTH-03, AUTH-06: every authorization the client has had, open ones first. */
export default async function ClientAuthorizationsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [client, can, overview] = await Promise.all([getClient(id), rights(), getOverview(id)]);
  if (!client) notFound();
  const open = client.status !== "discharged" && can.authorizations;
  const center = await getRegionalCenter(client.regionalCenter.id);
  const services = (center?.services ?? []).filter((s) => s.active);
  const rc = client.regionalCenter.shortName ?? client.regionalCenter.name;
  const units = [...new Set(client.authorizations.map((a) => a.service.unit))];

  return (
    <div className="flex flex-col gap-4">
      {open && overview && <RenewalAlert client={client} pace={overview.pace} today={await readerToday()} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-secondary">What {rc} has authorized, and how much is used. A visit counts against its authorization once it is approved.</p>
        {open && (
          <AddAuthorizationDialog
            client={client}
            services={services.map((s) => ({
              id: s.id,
              label: `${s.name} (${s.serviceCode}${s.subCode ? `-${s.subCode}` : ""}, per ${words.unit[s.unit].toLowerCase()})`,
              unit: s.unit,
            }))}
          />
        )}
      </div>

      {client.authorizations.length ? (
        <div className="@container">
          <AuthorizationsTable authorizations={client.authorizations} clientId={client.id} actions={open} today={await readerToday()} />
        </div>
      ) : (
        <Card>
          <CardBody>
            <EmptyState title="No authorizations yet" description={`Visits can't be billed until ${rc} authorizes a service.${open ? " Add the authorization when it arrives." : ""}`} />
          </CardBody>
        </Card>
      )}

      {units.length > 0 && (
        <Card className="max-w-prose">
          <CardBody className="gap-1">
            <Heading level={2} size={6}>How units are counted</Heading>
            <p className="text-secondary">
              {units.map((u) => words.unitRule[u]).join(" ")} Units count when a visit is approved, not when it is booked. A visit past the units left is held from billing.
            </p>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
