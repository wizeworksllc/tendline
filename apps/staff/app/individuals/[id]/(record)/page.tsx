import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRegionalCenter } from "@/app/regional-centers/data";
import { rights } from "@/lib/rights";
import { listIncidents } from "@/app/incidents/data";
import { visitOptions } from "@/app/visits/data";
import { getClient, getClientHours, getContacts, getDiagnoses, getGoals, getOverview, getTeam } from "../../data";
import { comingVisits } from "../coming-visits";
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
  const today = await readerToday();
  const whole = !client.crisisOnly;
  const [center, diagnoses, coming, goals, incidents, options] = await Promise.all([
    getRegionalCenter(client.regionalCenter.id),
    whole && can.see.diagnoses ? getDiagnoses(id) : null,
    whole && can.see.visits ? comingVisits(id, today) : null,
    whole && can.see.goals ? getGoals(id) : null,
    whole ? listIncidents({ view: "all", client: id }) : null,
    whole && can.schedule && client.status === "active" ? visitOptions() : null,
  ]);
  return (
    <ClientRecord
      client={client}
      overview={overview}
      today={today}
      services={(center?.services ?? []).filter((s) => s.active)}
      diagnoses={diagnoses}
      team={team}
      contacts={contacts}
      can={can}
      hours={hours}
      coming={coming}
      goals={goals}
      incidents={incidents}
      bookable={options?.clients.some((c) => c.id === id) ?? false}
    />
  );
}
