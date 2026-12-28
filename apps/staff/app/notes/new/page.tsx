import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NoteForm } from "@/components/notes/note-form";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { startNote } from "../actions";
import { noteOptions } from "../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clinicalNotes.form.title };
}

/** VISIT-24, VISIT-36: write a note. The address holds only ids to start from (`?client=`, `?visit=`); one the reader may not use is left out. */
export default async function AddNotePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [raw, options, { t }] = await Promise.all([searchParams, noteOptions(), getWords()]);
  if (!options) notFound();
  const visit = options.visits.find((v) => v.id === raw.visit);
  const client = visit?.clientId ?? options.clients.find((c) => c.id === raw.client)?.id ?? "";
  const template = options.templates.length === 1 ? options.templates[0]!.id : "";
  const first = client && (visit || template) ? (await startNote(client, template, visit?.id ?? "")).start : null;
  const w = t.clinicalNotes.form;
  return (
    <PageModal back="/notes" title={w.title} sub={w.lede}>
      <NoteForm options={options} client={client} start={first} />
    </PageModal>
  );
}
