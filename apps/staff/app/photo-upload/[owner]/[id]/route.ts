// PLAT-12: the photo dialog sends its form here, so the browser can show real
// progress and cancel. The body goes on to the API as it arrives; the API
// checks who may change this photo, and what the file is, and its refusal goes
// back to the dialog as it is.
import { revalidatePath } from "next/cache";
import { PHOTO_OWNERS, type PhotoOwner } from "@tendline/contracts";
import { apiRaw } from "@/lib/api";
import { UUID } from "@/lib/media";

/** The API's address for this owner's photo. Only the four kinds, so nothing else can be reached through here. */
function photoPath(owner: string, id: string): string | null {
  if (!(PHOTO_OWNERS as readonly string[]).includes(owner)) return null;
  const kind = owner as PhotoOwner;
  if (kind === "me") return id === "me" ? "/me/photo" : null;
  if (!UUID.test(id)) return null;
  return kind === "facilities" ? `/settings/facilities/${id}/photo` : `/${kind}/${id}/photo`;
}

async function forward(req: Request, params: Promise<{ owner: string; id: string }>, method: "PUT" | "DELETE") {
  const { owner, id } = await params;
  const path = photoPath(owner, id);
  if (!path) return new Response("Not found", { status: 404 });
  const res = await apiRaw(path, {
    method,
    ...(method === "PUT"
      ? // A streamed request body must say it is sent one way.
        ({ body: req.body, headers: { "content-type": req.headers.get("content-type") ?? "" }, duplex: "half" } as RequestInit)
      : {}),
  });
  if (res.ok) revalidatePath("/", "layout");
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
}

export const PUT = (req: Request, { params }: { params: Promise<{ owner: string; id: string }> }) => forward(req, params, "PUT");
export const DELETE = (req: Request, { params }: { params: Promise<{ owner: string; id: string }> }) => forward(req, params, "DELETE");
