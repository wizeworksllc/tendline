import { redirect } from "next/navigation";

/** QA-02: an incident's old address, which notices and bookmarks still open, is the list with it open (D-100). */
export default async function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/incidents?open=${encodeURIComponent(id)}`);
}
