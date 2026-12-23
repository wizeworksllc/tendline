import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRegionalCenter } from "@/app/regional-centers/data";
import { rights } from "@/lib/rights";
import { getClient, getClientHours, getContacts, getDiagnoses, getOverview, getTeam } from "../../data";
import { ClientRecord } from "../../client-record";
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
  const can = await rights();
  const [client, overview, team, contacts, hours] = await Promise.all([getClient(id), getOverview(id), getTeam(id), getContacts(id), getClientHours(id)]);
  if (!client || !overview || !team || !contacts) notFound();
  const [center, diagnoses] = await Promise.all([getRegionalCenter(client.regionalCenter.id), can.see.diagnoses && !client.crisisOnly ? getDiagnoses(id) : null]);
  return (
    <ClientRecord
      client={client}
      overview={overview}
      today={await readerToday()}
      services={(center?.services ?? []).filter((s) => s.active)}
      diagnoses={diagnoses}
      team={team}
      contacts={contacts}
      can={can}
      hours={hours}
    />
  );
}
