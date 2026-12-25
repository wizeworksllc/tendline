import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CLIENT_SERVICES, type ClientService } from "@tendline/contracts";
import { PageModal } from "@/components/page-modal";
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
    <PageModal back="/settings/website" title={title} sub={w.editText}>
      <ServiceForm service={service} />
    </PageModal>
  );
}
