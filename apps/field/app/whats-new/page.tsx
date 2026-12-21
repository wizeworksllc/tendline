import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { whatsNewWords } from "@tendline/i18n";
import { Megaphone } from "@tendline/ui/icons";
import { MarkRead, ReleaseNotes } from "@tendline/ui/whats-new";
import { AppBar, PAGE } from "@/components/app-bar";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { readWhatsNew } from "./actions";
import { getWhatsNew } from "./data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: whatsNewWords((await getWords()).lang).title };
}

/** REL-18 (D-115): what changed for this person in the consultant app, newest release first. */
export default async function WhatsNewPage() {
  const [releases, branding, { lang }] = await Promise.all([getWhatsNew(), getBranding(), getWords()]);
  const w = whatsNewWords(lang);
  return (
    <>
      <MarkRead version={releases.find((r) => r.unread)?.version ?? null} action={readWhatsNew} />
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        {releases.length ? (
          <ReleaseNotes releases={releases} lang={lang} terminology={branding?.terminology} linkAs={Link} compact />
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<Megaphone aria-hidden />} title={w.noneTitle} description={w.noneText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
