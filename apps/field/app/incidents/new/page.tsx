import { redirect } from "next/navigation";
import { incidentsHref } from "@/lib/incidents";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** QA-01: the report form's old address is the list with the form open (D-100). `client`: who the report is about. */
export default async function ReportPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const client = (await searchParams).client;
  redirect(incidentsHref("waiting", { report: "new", ...(client && UUID.test(client) ? { about: client } : {}) }));
}
