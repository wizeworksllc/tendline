// PLAT-12, D-131: opens a colleague's or a facility's photo for the consultant
// app's lists. The API checks who may see it (a client's only for staff who see
// the client) and this passes the bytes on, never keeping them.
import { apiRaw } from "@/lib/api";
import { passThrough, UUID } from "@/lib/media";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  return passThrough(await apiRaw(`/photos/${id}`, { headers: { "content-type": "" } }), "/");
}
