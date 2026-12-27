import { redirect } from "next/navigation";

/** D-161: the Visits tab became Service logs. A saved link to it still opens. */
export default async function VisitsPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/individuals/${(await params).id}/service-logs`);
}
