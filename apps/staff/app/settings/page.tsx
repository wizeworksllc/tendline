import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSwitchedOn } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { settingsFor } from "@/lib/settings-nav";
import { currentUser } from "@/lib/session";
import { settingsHome } from "./overview";
import { SettingsHomeView } from "./settings-home";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.title };
}

/**
 * D-104: the Settings home. Every agency page the person may open, in its
 * group, with what it is set to now and what needs a look, and a box that
 * finds a page. Someone who may open none has only their own pages, so
 * Settings takes them to their profile.
 */
export default async function Settings() {
  const [me, switchedOn, { t }] = await Promise.all([currentUser(), getSwitchedOn(), getWords()]);
  const groups = settingsFor(me?.roles ?? [], switchedOn);
  if (!groups.length) redirect("/settings/profile");
  const home = await settingsHome(groups);
  const w = t.shared.settingsNav;
  return (
    <div className="flex flex-col gap-page">
      <SettingsHomeView home={home} title={w.title} lede={w.home.lede} />
    </div>
  );
}
