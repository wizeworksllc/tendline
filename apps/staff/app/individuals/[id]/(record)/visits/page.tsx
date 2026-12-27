import { redirect } from "next/navigation";

/** D-161: the Visits tab is now Service logs; links people kept still work. */
export default async function OldVisitsTab({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/individuals/${encodeURIComponent((await params).id)}/service-logs`);
}
