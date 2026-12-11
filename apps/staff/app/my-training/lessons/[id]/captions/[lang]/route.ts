// LMS-02: a lesson video's captions in one language, from the person's own training.
import { apiRaw } from "@/lib/api";
import { passThrough, UUID } from "@/lib/media";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; lang: string }> }) {
  const { id, lang } = await params;
  if (!UUID.test(id) || (lang !== "en" && lang !== "es")) return new Response("Not found", { status: 404 });
  return passThrough(await apiRaw(`/me/lessons/${id}/captions/${lang}`, { headers: { "content-type": "" } }), "/my-training");
}
