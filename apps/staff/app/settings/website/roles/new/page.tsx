import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MAX_JOB_OPENINGS } from "@tendline/contracts";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { getWebsite } from "../../data";
import { RoleForm } from "../../roles";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.website.role.add };
}

/** WEB-11 (D-131, form pages): a new open role. Not offered once the careers page holds as many as it can. */
export default async function NewRolePage() {
  const [website, { t }] = await Promise.all([getWebsite(), getWords()]);
  if (website.roles.length >= MAX_JOB_OPENINGS) notFound();
  const w = t.settings.website.role;
  return (
    <PageModal back="/settings/website" title={w.add} sub={w.addText}>
      <RoleForm role={null} />
    </PageModal>
  );
}
