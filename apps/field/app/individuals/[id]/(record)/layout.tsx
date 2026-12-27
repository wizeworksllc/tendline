import type { ReactNode } from "react";
import { MY_CLIENT_TABS } from "@tendline/contracts";
import { person } from "@/app/individuals/data";
import { PersonActions } from "@/components/individual/person-bar";
import { PageTabs } from "@/components/page-tabs";
import { PersonAvatar } from "@/components/person-avatar";
import { RecordHeader, RecordPage } from "@/components/record-parts";
import { CrisisLine } from "@/components/visit/visit-bar";
import { getBranding } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.clients.title };
}

/**
 * VISIT-23, D-131, D-161: the frame of one individual's page. The way back and
 * the crisis line in the phone's bar, then who it is (initials only, never a
 * photo), the crisis plan and Report incident, and the tabs this role reads,
 * each with how many rows it lists.
 */
export default async function PersonLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [k, branding, words] = await Promise.all([person(id), getBranding(), getWords()]);
  const { t, terms } = words;
  const name = clientName(k.client);
  const base = `/individuals/${k.client.id}`;
  const rows: Partial<Record<(typeof MY_CLIENT_TABS)[number], number | null>> = { ...k.counts, "service-logs": k.counts.serviceLogs };
  const tabs = MY_CLIENT_TABS.filter((tab) => rows[tab] !== null).map((tab) => ({ key: tab, label: t.clients.tab[tab], href: tab === "overview" ? base : `${base}/${tab}`, count: rows[tab] ?? undefined }));
  const crisisLine = branding?.crisisLineNumber ?? null;
  return (
    <RecordPage
      titleId="person-name"
      crumbs={[{ label: t.clients.title, href: "/individuals" }, { label: name }]}
      bar={<CrisisLine number={crisisLine} label={t.home.crisisLine} short={t.home.crisisLineShort} />}
    >
      <RecordHeader
        titleId="person-name"
        title={name}
        photo={<PersonAvatar name={name} size="lg" label={false} />}
        facts={[t.clients.years(k.age), k.center, terms.language[k.language], k.service].filter(Boolean).join(" · ")}
        actions={<PersonActions k={k} crisisLine={crisisLine} words={words} />}
      />
      <PageTabs label={t.clients.tabs} tabs={tabs} />
      {children}
    </RecordPage>
  );
}
