import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { roleCan, type DomainsPage } from "@tendline/contracts";
import { SettingsPage } from "@/components/settings/settings-page";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { Domains } from "./domains";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.domains.label };
}

/**
 * TEN-02: the web addresses the agency's apps answer on. Every role that reads
 * settings sees them and where each stands; the Owner adds, checks and removes
 * its own, with the DNS steps written out. Tendline's own names come ready.
 */
export default async function DomainsSettingsPage({ searchParams }: { searchParams: Promise<{ domain?: string }> }) {
  const [{ domain }, { t }, me, res] = await Promise.all([searchParams, getWords(), currentUser(), api("/settings/domains")]);
  if (res.status === 403) notFound();
  if (!res.ok) throw new Error(`GET /settings/domains failed with ${res.status}`);
  const page = (await res.json()) as DomainsPage;
  const canEdit = roleCan(me?.roles ?? [], "web_addresses", "write");
  return (
    <SettingsPage title={t.shared.settingsNav.pages.domains.label} description={t.settings.domains.lede}>
      <Domains domains={page.domains} canEdit={canEdit} selected={domain ?? null} />
    </SettingsPage>
  );
}
