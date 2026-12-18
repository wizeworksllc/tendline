import type { IncidentKind, TaskClient, TaskState } from "@tendline/contracts";
import type { Lang, Terms } from "@tendline/i18n";

/** QA-01: a kind in the reader's language: the screens' words for a default, the agency's name for its own. */
export const kindName = (k: IncidentKind, lang: Lang, terms: Terms) => (k.name ? (lang === "es" && k.name.es) || k.name.en : terms.incidentKind[k.code!]);

/** CLIENT-01: the client on an incident as the reader may see them: in full, initials, or that it is one they don't see. */
export function clientLabel(x: { client: TaskClient | null; clientHidden: boolean }, w: { noClient: string; hiddenClient: string }) {
  if (x.client) return x.client.named ? `${x.client.lastName}, ${x.client.firstName}` : `${x.client.firstName.charAt(0)}.${x.client.lastName.charAt(0)}.`;
  return x.clientHidden ? w.hiddenClient : w.noClient;
}

/** A corrective action's state, toned as tasks are. */
export const ACTION_TONE: Record<TaskState, "error" | "warning" | "waiting" | "muted"> = { overdue: "error", due_soon: "warning", open: "waiting", done: "muted" };
