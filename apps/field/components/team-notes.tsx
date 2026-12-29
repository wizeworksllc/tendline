import type { TeamNoteRow, TeamNotes } from "@tendline/contracts";
import type { Tone } from "@/components/state-label";
import { clientName } from "@/lib/format";
import type { Words } from "@/components/today/next-card";

/** The person by name when the reader works with them, else by initials (D-91). */
export const noteAbout = (n: Pick<TeamNoteRow, "client" | "initials">) => (n.client ? clientName(n.client) : n.initials);

/** D-169: a note is a record of its own, so it is submitted, whatever its visit's service log is. */
export const noteState = ({ t }: Pick<Words, "t">): { text: string; tone: Tone } => ({ text: t.notes.filter.submitted, tone: "ok" });

/** VISIT-24: where Write note goes. With one template it opens the note at once. */
export const newNoteHref = (clientId: string, templates: TeamNotes["templates"]) =>
  `/notes/new?about=${clientId}${templates.length === 1 ? `&template=${templates[0]!.id}` : ""}`;
