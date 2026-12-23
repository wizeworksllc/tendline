import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { roleCan } from "@tendline/contracts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { getChecklists, getStaff, getStaffDocuments, getStaffHours, listCredentialTypes } from "../data";
import { StaffRecord } from "../staff-record";
import { readerToday } from "@/lib/zone";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ all?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [person, { t }] = await Promise.all([getStaff((await params).id), getWords()]);
  return { title: person?.name ?? t.visits.notFound };
}

export default async function StaffMemberPage({ params, searchParams }: Props) {
  const [person, { all }] = await Promise.all([getStaff((await params).id), searchParams]);
  if (!person) notFound();
  const [can, user] = await Promise.all([rights(), currentUser()]);
  const [types, hours] = await Promise.all([listCredentialTypes(), getStaffHours(person.id)]);
  const invite = roleCan(user?.roles ?? [], "user_management", "write");
  // STAFF-05, STAFF-06: files and lists are the office's (Owner, Ops), the same people who change staff records.
  const office = can.staff ? { documents: await getStaffDocuments(person.id), checklists: await getChecklists(person.id) } : null;
  return <StaffRecord person={person} types={types} edit={can.staff} invite={invite} reports={can.see.reports} today={await readerToday()} office={office} hours={hours} allClients={all === "clients"} />;
}
