import type { ReactNode } from "react";
import { MY_CLIENT_TABS, roleCan } from "@tendline/contracts";
import { person } from "@/app/individuals/data";
import { PersonBar } from "@/components/individual/person-bar";
import { PersonTabs } from "@/components/individual/person-tabs";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.clients.title };
}

/** VISIT-23: the frame of one individual's page: who it is, the crisis calls, and the tabs this role reads. */
export default async function PersonLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [k, branding, me, words] = await Promise.all([person(id), getBranding(), signedIn(), getWords()]);
  const tabs = MY_CLIENT_TABS.filter((tab) => (tab === "goals" || tab === "plans" ? roleCan(me.roles, tab, "read") : true));
  return (
    <>
      <PersonBar k={k} crisisLine={branding?.crisisLineNumber ?? null} words={words} />
      <PersonTabs id={k.client.id} tabs={tabs} />
      {children}
    </>
  );
}
