import type { NoteTemplatesPage } from "@tendline/contracts";
import { api } from "@/lib/api";

/** VISIT-07: the latest version of each service's individual note template. */
export async function getNoteTemplates(): Promise<NoteTemplatesPage> {
  const res = await api("/settings/note-templates");
  if (!res.ok) throw new Error(`GET /settings/note-templates failed with ${res.status}`);
  return (await res.json()) as NoteTemplatesPage;
}
