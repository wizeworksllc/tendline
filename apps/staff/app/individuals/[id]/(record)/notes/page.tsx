import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordNotes, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getClient } from "../../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.notes.pageTitle };
}

/** VISIT-20 (D-128, D-161): every submitted note about one individual, with a visit or with none. Read only: notes are written in the consultant app. */
export default async function ClientNotesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can] = await Promise.all([params, searchParams, rights()]);
  const client = await getClient(id);
  if (!client || client.crisisOnly || !can.see.notes) notFound();
  return <RecordNotes scope={{ of: "client", id }} asked={asked} />;
}
