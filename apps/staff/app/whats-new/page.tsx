import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { whatsNewWords } from "@tendline/i18n";
import { Megaphone } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { MarkRead, ReleaseNotes } from "@tendline/ui/whats-new";
import { StatusTabs } from "@/components/status-tabs";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { readWhatsNew } from "./actions";
import { getWhatsNew } from "./data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: whatsNewWords((await getWords()).lang).title };
}

/**
 * REL-18 (D-115): what changed in each release. For you holds the changes to
 * pages this person uses; Every change adds the consultant app's and the
 * family portal's, so the office can tell people about them.
 */
export default async function WhatsNewPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const all = (await searchParams).show === "all";
  const [releases, branding, { lang }] = await Promise.all([getWhatsNew(), getBranding(), getWords()]);
  const w = whatsNewWords(lang);
  const shown = all ? releases : releases.map((r) => ({ ...r, items: r.items.filter((i) => i.forYou) })).filter((r) => r.items.length);

  return (
    <div className="flex flex-col gap-page">
      <MarkRead version={releases.find((r) => r.unread)?.version ?? null} action={readWhatsNew} />
      <PageHeader title={w.title} description={w.lede} />
      <StatusTabs
        label={w.tabs}
        tabs={[
          { label: w.forYou, href: "/whats-new", current: !all },
          { label: w.every, href: "/whats-new?show=all", current: all },
        ]}
      />
      {shown.length ? (
        <ReleaseNotes releases={shown} lang={lang} terminology={branding?.terminology} linkAs={Link} />
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Megaphone aria-hidden />} title={w.noneTitle} description={releases.length ? w.noneForYouText : w.noneText} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
