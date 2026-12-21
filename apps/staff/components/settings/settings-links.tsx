import Link from "next/link";
import { Settings2 } from "@tendline/ui/icons";
import { getSwitchedOn } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { settingsFor, type SettingsSlug } from "@/lib/settings-nav";
import { currentUser } from "@/lib/session";

/**
 * D-104: a work page's links to the settings behind it, such as Incidents to
 * Incident kinds. Only the pages this person may open; none, nothing.
 */
export async function SettingsLinks({ slugs }: { slugs: SettingsSlug[] }) {
  const [me, switchedOn, { t }] = await Promise.all([currentUser(), getSwitchedOn(), getWords()]);
  const open = new Set(settingsFor(me?.roles ?? [], switchedOn).flatMap((g) => g.entries.map((e) => e.slug)));
  const shown = slugs.filter((s) => open.has(s));
  return shown.map((s) => (
    <Link key={s} href={`/settings/${s}`} className="btn">
      <Settings2 aria-hidden />
      {t.shared.settingsNav.pages[s].label}
    </Link>
  ));
}
