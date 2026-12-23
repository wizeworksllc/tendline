import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CLIENT_SERVICES, type ClientService } from "@tendline/contracts";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { getWebsite } from "../../data";
import { ServiceForm } from "../../services";

/** The address holds a service's kind only: one of the agency's services, else not found. */
const asKind = (kind: string): ClientService | null => ((CLIENT_SERVICES as readonly string[]).includes(kind) ? (kind as ClientService) : null);

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }): Promise<Metadata> {
  const [{ kind }, { t, terms }] = await Promise.all([params, getWords()]);
  const k = asKind(kind);
  return { title: k ? t.settings.website.services.edit(terms.serviceLong[k]) : t.shared.settingsNav.pages.website.label };
}

/** WEB-13 (D-131, form pages): one service's words on the website. Those who may change the website; the API refuses anyone else. */
export default async function WebsiteServicePage({ params }: { params: Promise<{ kind: string }> }) {
  const kind = asKind((await params).kind);
  if (!kind) notFound();
  const [website, { t, terms }] = await Promise.all([getWebsite(), getWords()]);
  const service = website.services.find((s) => s.kind === kind);
  if (!service) notFound();
  const w = t.settings.website.services;
  const title = w.edit(terms.serviceLong[kind]);
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.shared.settingsNav.title, href: "/settings" }, { label: t.shared.settingsNav.pages.website.label, href: "/settings/website" }, { label: title }]} />
      <PageHeader title={title} description={w.editText} />
      <ServiceForm service={service} />
    </div>
  );
}
