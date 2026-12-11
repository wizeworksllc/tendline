// PORTAL-04: a lesson video's captions, as WebVTT.
import { apiRaw } from "@/lib/api";
import { passThrough, UUID } from "@/lib/media";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; lang: string }> }) {
  const { id, lang } = await params;
  if (!UUID.test(id) || (lang !== "en" && lang !== "es")) return new Response("Not found", { status: 404 });
  return passThrough(await apiRaw(`/portal/lessons/${id}/captions/${lang}`, { headers: { "content-type": "" } }), "/training");
}
