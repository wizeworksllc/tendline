// VISIT-16: the service log of the consultant's own signed note, as a PDF in
// the reader's language. The API builds it, checks the note is theirs to read
// and records the export (PLAT-03); this passes it on and never keeps it. The
// file is named for the visit's day, never the client.
import { fieldWords } from "@tendline/i18n";
import { api } from "@/lib/api";
import { fieldLang } from "@/lib/lang";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lang = await fieldLang();
  const res = await api(`/visits/${encodeURIComponent(id)}/service-log?lang=${lang}`);
  if (!res.ok) return new Response(fieldWords(lang).serviceLogs.pdfFailed, { status: res.status === 404 ? 404 : 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(res.body, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": res.headers.get("content-disposition") ?? 'inline; filename="service-log.pdf"',
      "cache-control": "private, no-store",
    },
  });
}
