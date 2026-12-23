import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MAX_JOB_OPENINGS } from "@tendline/contracts";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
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
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.shared.settingsNav.title, href: "/settings" }, { label: t.shared.settingsNav.pages.website.label, href: "/settings/website" }, { label: w.add }]} />
      <PageHeader title={w.add} description={w.addText} />
      <RoleForm role={null} />
    </div>
  );
}
