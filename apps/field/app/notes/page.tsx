import { NOTE_VIEWS } from "@tendline/contracts";
import { NotesScreen } from "@/components/notes/notes-screen";
import { getWords } from "@/lib/lang";

export async function generateMetadata() {
  return { title: (await getWords()).t.notes.title };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** VISIT-19 (D-99): the person's own session notes: to do, in review and approved, with the open one beside them. */
export default async function NotesPage({ searchParams }: { searchParams: Promise<{ view?: string; open?: string; client?: string }> }) {
  const asked = await searchParams;
  return (
    <NotesScreen
      view={NOTE_VIEWS.find((x) => x === asked.view) ?? "todo"}
      {...(asked.open && UUID.test(asked.open) ? { open: asked.open } : {})}
      {...(asked.client && UUID.test(asked.client) ? { client: asked.client } : {})}
    />
  );
}
