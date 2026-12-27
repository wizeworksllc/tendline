import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readerToday } from "@/lib/zone";
import { getStaff, getStaffHours, listCredentialTypes } from "../../data";
import { StaffOverview } from "../../staff-record";
import { staffTab } from "../../tabs";
import { getWords } from "@/lib/lang";
import { staffFrame } from "../frame";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ all?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [person, { t }] = await Promise.all([getStaff((await params).id), getWords()]);
  return { title: person?.name ?? t.visits.notFound };
}

export default async function StaffMemberPage({ params, searchParams }: Props) {
  const [{ id }, { all }] = await Promise.all([params, searchParams]);
  // D-161: the address the whole list had before it got a tab.
  if (all === "clients") redirect(staffTab(id, "individuals"));
  const [frame, types, hours, today] = await Promise.all([staffFrame(id), listCredentialTypes(), getStaffHours(id), readerToday()]);
  return <StaffOverview frame={frame} types={types} hours={hours} today={today} />;
}
