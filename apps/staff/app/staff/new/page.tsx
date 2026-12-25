import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listStaff } from "@/app/individuals/data";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { AddStaffForm } from "../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.staff.addTitle };
}

/**
 * STAFF-01 (D-131, form pages): add a staff member. Only those who change staff records. From Settings: Users
 * and roles the address says `?from=users`, so the breadcrumb and Cancel go back there.
 */
export default async function AddStaffPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const [{ from }, can, { t }] = await Promise.all([searchParams, rights(), getWords()]);
  if (!can.staff) notFound();
  const people = await listStaff();
  const w = t.visits.staff;
  const settings = from === "users";
  const back = settings ? "/settings/users" : "/staff";
  return (
    <PageModal back={back} title={w.addTitle} sub={w.addText}>
      <AddStaffForm people={people} back={back} />
    </PageModal>
  );
}
