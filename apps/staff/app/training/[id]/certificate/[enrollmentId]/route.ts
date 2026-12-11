// LMS-03: a finished assignment's certificate, shown in the browser. The API
// builds it in the person's language and records the export (PLAT-03).
import { staffWords } from "@tendline/i18n";
import { api } from "@/lib/api";
import { staffLang } from "@/lib/lang";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; enrollmentId: string }> }) {
  const { id, enrollmentId } = await params;
  const res = await api(`/courses/${encodeURIComponent(id)}/enrollments/${encodeURIComponent(enrollmentId)}/certificate`);
  if (!res.ok) {
    return new Response(staffWords(await staffLang()).visits.training.noCertificate, {
      status: res.status === 404 ? 404 : 502,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(res.body, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": res.headers.get("content-disposition") ?? 'inline; filename="certificate.pdf"',
      "cache-control": "private, no-store",
    },
  });
}
