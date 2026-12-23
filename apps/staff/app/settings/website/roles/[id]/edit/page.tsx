import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { getWebsite } from "../../../data";
import { RoleForm } from "../../../roles";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.website.role.heading };
}

/** WEB-11 (D-131, form pages): change one open role. The address holds the role's ID only. */
export default async function EditRolePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, website, { lang, t }] = await Promise.all([params, getWebsite(), getWords()]);
  const role = website.roles.find((r) => r.id === id);
  if (!role) notFound();
  const title = t.settings.editNamed(role.title[lang]);
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.shared.settingsNav.title, href: "/settings" }, { label: t.shared.settingsNav.pages.website.label, href: "/settings/website" }, { label: title }]} />
      <PageHeader title={title} description={t.settings.website.role.editText} />
      <RoleForm role={role} />
    </div>
  );
}
