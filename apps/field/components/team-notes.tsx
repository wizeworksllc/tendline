import type { TeamNoteRow, TeamNotes } from "@tendline/contracts";
import { statusTone, type Tone } from "@/components/state-label";
import { clientName } from "@/lib/format";
import type { Words } from "@/components/today/top-card";

/** The person by name when the reader works with them, else by initials (D-91). */
export const noteAbout = (n: Pick<TeamNoteRow, "client" | "initials">) => (n.client ? clientName(n.client) : n.initials);

/** The visit's state, or "No visit" for a note that has none (D-128). */
export const noteState = (status: TeamNoteRow["status"], { t, terms }: Pick<Words, "t" | "terms">): { text: string; tone: Tone } =>
  status ? { text: terms.visitStatus[status], tone: statusTone(status) } : { text: t.teamNotes.noVisit, tone: "muted" };

/** VISIT-24: where Write note goes. With one template it opens the note at once. */
export const newNoteHref = (clientId: string, templates: TeamNotes["templates"]) =>
  `/notes/new?about=${clientId}${templates.length === 1 ? `&template=${templates[0]!.id}` : ""}`;
