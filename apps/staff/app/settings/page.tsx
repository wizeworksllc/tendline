import { redirect } from "next/navigation";
import { settingsFor } from "@/lib/settings-nav";
import { currentUser } from "@/lib/session";

/** Settings opens on the first page the person may open: an agency page for the office, their own Sidebar for everyone else. */
export default async function Settings() {
  const groups = settingsFor((await currentUser())?.roles ?? []);
  const agency = groups.find((g) => g.label !== "You")?.entries[0];
  redirect(`/settings/${(agency ?? groups[0]!.entries[0]!).slug}`);
}
