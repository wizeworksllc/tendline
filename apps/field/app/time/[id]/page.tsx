import { redirect } from "next/navigation";

/** An old address for one entry (TIME-01): it opens beside the list now (D-101). */
export default async function TimeEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/time?open=${encodeURIComponent(id)}`);
}
