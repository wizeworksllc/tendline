// VISIT-16: the visit's service log as a PDF, in the reader's language. The API
// builds it from the submitted visit and records the export (PLAT-03); this passes
// it on. The file is named for the visit's day, never the client.
import { staffWords } from "@tendline/i18n";
import { api } from "@/lib/api";
import { staffLang } from "@/lib/lang";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lang = await staffLang();
  const res = await api(`/visits/${encodeURIComponent(id)}/service-log?lang=${lang}`);
  if (!res.ok) return new Response(staffWords(lang).clinical.visit.serviceLogFailed, { status: res.status === 404 ? 404 : 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(res.body, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": res.headers.get("content-disposition") ?? 'inline; filename="service-log.pdf"',
      "cache-control": "private, no-store",
    },
  });
}
