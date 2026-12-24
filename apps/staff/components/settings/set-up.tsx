import { getSwitchedOn } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { setUpFor, type SetUpPage } from "@/lib/settings-nav";
import { currentUser } from "@/lib/session";
import { SetUpMenu } from "./set-up-menu";

/**
 * D-147: a main page's one button to the settings behind it, such as Visits to
 * Visit verification. It lists only the settings this person may open; with
 * none, there is no button. Which page opens what is `SET_UP`.
 */
export async function SetUp({ page }: { page: SetUpPage }) {
  const [me, switchedOn, { t }] = await Promise.all([currentUser(), getSwitchedOn(), getWords()]);
  const slugs = setUpFor(page, me?.roles ?? [], switchedOn);
  if (!slugs.length) return null;
  const w = t.shared.settingsNav;
  return <SetUpMenu label={w.setUp} items={slugs.map((s) => ({ href: `/settings/${s}`, label: w.pages[s].label, summary: w.pages[s].summary }))} />;
}
