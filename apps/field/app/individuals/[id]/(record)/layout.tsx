import type { ReactNode } from "react";
import { MY_CLIENT_TABS, roleCan } from "@tendline/contracts";
import { person } from "@/app/individuals/data";
import { PersonActions } from "@/components/individual/person-bar";
import { PersonTabs } from "@/components/individual/person-tabs";
import { PersonAvatar } from "@/components/person-avatar";
import { RecordHeader, RecordPage } from "@/components/record-parts";
import { CrisisLine } from "@/components/visit/visit-bar";
import { getBranding } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.clients.title };
}

/**
 * VISIT-23, D-131: the frame of one individual's page. The way back and the
 * crisis line in the phone's bar, then who it is (initials only, never a
 * photo), the crisis plan and Report incident, and the tabs this role reads.
 */
export default async function PersonLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [k, branding, me, words] = await Promise.all([person(id), getBranding(), signedIn(), getWords()]);
  const { t } = words;
  const tabs = MY_CLIENT_TABS.filter((tab) => (tab === "goals" || tab === "plans" ? roleCan(me.roles, tab, "read") : true));
  const name = clientName(k.client);
  const line = k.service && (k.facility ? t.home.atPlace(k.service, k.facility.name) : k.service);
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
        facts={line}
        actions={<PersonActions k={k} crisisLine={crisisLine} words={words} />}
      />
      <PersonTabs id={k.client.id} tabs={tabs} />
      {children}
    </RecordPage>
  );
}
