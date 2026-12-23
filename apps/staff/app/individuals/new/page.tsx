import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { clientScopeOf, roleCan } from "@tendline/contracts";
import { PageCrumbs } from "@/components/record-parts";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { listStaff } from "../data";
import { AddClientForm } from "./add-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.dialogs.addTitle };
}

/**
 * CLIENT-01 (D-131, form pages): open a new individual's record. Intake only (Owner, Operations); the API
 * refuses anyone else. The breadcrumb, the task as the title with one line, then one column of sections.
 */
export default async function AddClientPage() {
  const roles = (await currentUser())?.roles ?? [];
  if (!roleCan(roles, "referrals", "write")) notFound();
  const everyone = clientScopeOf(roles) === "all";
  const [centers, bcbas, { t }] = await Promise.all([
    listRegionalCenters(),
    // The same BCBA list as the Individuals page: only for someone who sees every client and the staff list.
    everyone && roleCan(roles, "staff_records", "read") ? listStaff("bcba") : Promise.resolve([]),
    getWords(),
  ]);
  const w = t.clients.dialogs;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.clients.list.title, href: "/individuals" }, { label: w.addTitle }]} />
      <PageHeader title={w.addTitle} description={w.addText} />
      <AddClientForm centers={centers.filter((c) => c.active).map((c) => ({ id: c.id, label: c.shortName ?? c.name }))} bcbas={bcbas} />
    </div>
  );
}
