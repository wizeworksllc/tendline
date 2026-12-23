import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { listStaff } from "@/app/individuals/data";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getStaff } from "../../data";
import { StaffForm } from "../../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.staff.editTitle };
}

/** STAFF-01 (D-131): a staff member's contact details and role, a form page of its own. Only those who change staff records. */
export default async function EditStaffPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.staff) notFound();
  const [person, people] = await Promise.all([getStaff(id), listStaff()]);
  if (!person) notFound();
  const w = t.office.records.staff;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.visits.staff.title, href: "/staff" }, { label: person.name, href: `/staff/${person.id}` }, { label: w.editTitle }]} />
      <PageHeader title={w.editTitle} description={w.editLede(person.name)} />
      <StaffForm person={person} people={people} />
    </div>
  );
}
