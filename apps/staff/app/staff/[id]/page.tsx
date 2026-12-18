import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { roleCan } from "@tendline/contracts";
import { listStaff } from "@/app/individuals/data";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { getChecklists, getStaff, getStaffDocuments, getStaffHours, listCredentialTypes } from "../data";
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
  const [types, people, hours] = await Promise.all([listCredentialTypes(), can.staff ? listStaff() : Promise.resolve([]), getStaffHours(person.id)]);
  const invite = roleCan(user?.roles ?? [], "user_management", "write");
  // STAFF-05, STAFF-06: files and lists are the office's (Owner, Ops), the same people who change staff records.
  const office = can.staff ? { documents: await getStaffDocuments(person.id), checklists: await getChecklists(person.id) } : null;
  return <StaffRecord person={person} types={types} people={people} edit={can.staff} invite={invite} reports={can.see.reports} today={await readerToday()} office={office} hours={hours} />;
}
