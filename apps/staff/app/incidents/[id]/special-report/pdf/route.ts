// D-102 part 2: the written special incident report as a PDF, shown in the
// browser to print, fax or upload. The API builds it from the saved answers
// and records the export; this passes it on. Tendline never emails it.
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { getIncident } from "../../../data";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const incident = await getIncident(id);
  const res = incident?.special ? await api(`/special-reports/${encodeURIComponent(incident.special.id)}/written/file`) : null;
  if (!res?.ok) return new Response((await getWords()).t.quality.special.title, { status: res && res.status !== 404 && res.status !== 403 ? 502 : 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(res.body, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": res.headers.get("content-disposition") ?? 'inline; filename="special-incident-report.pdf"',
      "cache-control": "private, no-store",
    },
  });
}
