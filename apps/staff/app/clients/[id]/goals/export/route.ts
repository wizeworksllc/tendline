// GOAL-05: the chosen goals as a PDF of charts or a spreadsheet. The API builds
// the file in the reader's own scope and records the export (PLAT-03); this
// passes it on and never keeps it. The file is named for the dates only.
import { staffWords } from "@tendline/i18n";
import { api } from "@/lib/api";
import { staffLang } from "@/lib/lang";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asked = new URL(req.url).searchParams;
  const lang = await staffLang();
  const format = asked.get("format") === "csv" ? "csv" : "pdf";
  const query = new URLSearchParams({ lang });
  for (const k of ["from", "to"] as const) if (asked.get(k)) query.set(k, asked.get(k)!);
  const goals = asked.getAll("goals").filter(Boolean);
  if (goals.length) query.set("goals", goals.join(","));
  const res = await api(`/clients/${encodeURIComponent(id)}/goals/${format}?${query}`);
  if (!res.ok) {
    const message = res.status === 400 ? ((await res.json()) as { error: { message: string } }).error.message : staffWords(lang).clinical.goals.exportFailed;
    return new Response(message, { status: res.status === 404 ? 404 : res.status === 400 ? 400 : 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? (format === "csv" ? "text/csv; charset=utf-8" : "application/pdf"),
      "content-disposition": res.headers.get("content-disposition") ?? `attachment; filename="goals.${format}"`,
      "cache-control": "private, no-store",
    },
  });
}
