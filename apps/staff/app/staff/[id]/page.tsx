import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { roleCan } from "@tendline/contracts";
import { listStaff } from "@/app/clients/data";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { getStaff, listCredentialTypes } from "../data";
import { StaffRecord } from "../staff-record";
import { readerToday } from "@/lib/zone";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [person, { t }] = await Promise.all([getStaff((await params).id), getWords()]);
  return { title: person?.name ?? t.visits.notFound };
}

export default async function StaffMemberPage({ params }: Props) {
  const person = await getStaff((await params).id);
  if (!person) notFound();
  const [can, user] = await Promise.all([rights(), currentUser()]);
  const [types, people] = await Promise.all([listCredentialTypes(), can.staff ? listStaff() : Promise.resolve([])]);
  const invite = roleCan(user?.roles ?? [], "user_management", "write");
  return <StaffRecord person={person} types={types} people={people} edit={can.staff} invite={invite} reports={can.see.reports} today={await readerToday()} />;
}
