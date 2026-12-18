import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listRegionalCenters, getRegionalCenter } from "@/app/settings/regional-centers/data";
import { getFacilities } from "@/app/settings/facilities/data";

import { rights } from "@/lib/rights";
import { getClient, getClientHours, getContacts, getOverview, getTeam } from "../data";
import { ClientRecord } from "../client-record";
import { readerToday } from "@/lib/zone";
import { getWords } from "@/lib/lang";

interface Props {
  params: Promise<{ id: string }>;
}

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.record.pageTitle };
}

export default async function ClientPage({ params }: Props) {
  const { id } = await params;
  const [client, overview, team, contacts, can, hours] = await Promise.all([getClient(id), getOverview(id), getTeam(id), getContacts(id), rights(), getClientHours(id)]);
  if (!client || !overview || !team || !contacts) notFound();
  const [center, centers, places] = await Promise.all([getRegionalCenter(client.regionalCenter.id), listRegionalCenters(), getFacilities()]);
  return (
    <ClientRecord
      client={client}
      overview={overview}
      today={await readerToday()}
      services={(center?.services ?? []).filter((s) => s.active)}
      centers={centers.filter((c) => c.active || c.id === client.regionalCenter.id).map((c) => ({ id: c.id, label: c.shortName ?? c.name }))}
      facilities={places.items.filter((f) => f.active || f.id === client.facility?.id).map((f) => ({ id: f.id, name: f.name }))}
      team={team}
      contacts={contacts}
      can={can}
      hours={hours}
    />
  );
}
