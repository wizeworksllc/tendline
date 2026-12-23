// D-104, D-132: the consultant's own settings pages, in their groups, and what
// the Settings home says needs a look. Pure, so the tests hold them.
import type { StaffChecklists, StaffDocument } from "@tendline/contracts";
import { calendarSyncWords, hoursWords, type FieldWords, type Lang } from "@tendline/i18n";

export type SettingsPageId = "profile" | "hours" | "language" | "security" | "calendar";
export type SettingsGroupId = keyof FieldWords["settings"]["groups"];

export interface SettingsPageLink {
  id: SettingsPageId;
  href: string;
  label: string;
  group: SettingsGroupId;
}

/**
 * The person's pages in the order the Settings home, the menu beside each page
 * and the menu on their name show them. My calendar only while the agency has
 * the calendar_sync add-on (CAL-02).
 */
export function settingsPages(lang: Lang, t: FieldWords, calendar: boolean): SettingsPageLink[] {
  return [
    { id: "profile", href: "/settings/profile", label: t.settings.profile, group: "you" },
    // SCHED-03: the hours the office books visits inside.
    { id: "hours", href: "/settings/hours", label: hoursWords(lang).staff.mine, group: "you" },
    { id: "language", href: "/settings/language", label: t.settings.language, group: "app" },
    { id: "security", href: "/settings/security", label: t.settings.security, group: "app" },
    ...(calendar ? [{ id: "calendar" as const, href: "/settings/calendar", label: calendarSyncWords(lang).mine.title, group: "app" as const }] : []),
  ];
}

/** A document expiring within this many days says so (STAFF-05). */
export const DOC_SOON_DAYS = 30;

/** STAFF-05: where a document stands: past its day, within DOC_SOON_DAYS of it, or fine. Null when it never runs out. */
export function docState(x: Pick<StaffDocument, "daysLeft">): "expired" | "expiring" | "current" | null {
  if (x.daysLeft === null) return null;
  if (x.daysLeft < 0) return "expired";
  return x.daysLeft <= DOC_SOON_DAYS ? "expiring" : "current";
}

/** One line of "Needs a look" on the Settings home, with the one link that fixes it. */
export interface Attention {
  key: "steps" | "expired" | "expiring";
  href: string;
  count: number;
}

/**
 * D-132, STAFF-05, STAFF-06: what needs a look on the Settings home: the
 * person's own steps not ticked yet, documents past their day, then documents
 * running out soon. Nothing to look at, nothing.
 */
export function settingsAttention(documents: Pick<StaffDocument, "daysLeft">[], checklists: StaffChecklists): Attention[] {
  const steps = checklists.lists.flatMap((l) => l.items).filter((i) => i.canTick && !i.done).length;
  const states = documents.map(docState);
  const expired = states.filter((s) => s === "expired").length;
  const expiring = states.filter((s) => s === "expiring").length;
  const lines: Attention[] = [
    { key: "steps", href: "/settings/profile#steps", count: steps },
    { key: "expired", href: "/settings/profile#documents", count: expired },
    { key: "expiring", href: "/settings/profile#documents", count: expiring },
  ];
  return lines.filter((l) => l.count > 0);
}
