import type { IncidentKind, TaskClient } from "@tendline/contracts";
import type { Lang, Terms } from "@tendline/i18n";

/** QA-01: a kind in the reader's language: the screens' words for a default, the agency's name for its own. */
export const kindName = (k: IncidentKind, lang: Lang, terms: Terms) => (k.name ? (lang === "es" && k.name.es) || k.name.en : terms.incidentKind[k.code!]);

/** CLIENT-01: "First L." for a client the consultant sees, or that it is one they don't. Null when it names no client. */
export function clientText(x: { client: TaskClient | null; clientHidden: boolean }, w: { hiddenClient: string }): string | null {
  if (x.client) return x.client.named ? `${x.client.firstName} ${x.client.lastName.charAt(0)}.` : `${x.client.firstName.charAt(0)}.${x.client.lastName.charAt(0)}.`;
  return x.clientHidden ? w.hiddenClient : null;
}
