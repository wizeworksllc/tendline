// PLAT-13: the import panel sends the CSV here, to be checked (step=preview) or
// saved. The body goes on to the API as it arrives; nothing is written to disk.
import { revalidatePath } from "next/cache";
import { IMPORT_KINDS } from "@tendline/contracts";
import { apiRaw } from "@/lib/api";

export async function POST(req: Request) {
  const url = new URL(req.url);
  const kind = IMPORT_KINDS.find((k) => k === url.searchParams.get("kind"));
  if (!kind) return Response.json({ error: { code: "NOT_FOUND", message: "No such import" } }, { status: 404 });
  const save = url.searchParams.get("step") === "save";
  const res = await apiRaw(`/settings/import/${kind}${save ? "" : "/preview"}`, {
    method: "POST",
    body: req.body,
    headers: { "content-type": req.headers.get("content-type") ?? "" },
    // A streamed request body must say it is sent one way.
    duplex: "half",
  } as RequestInit);
  if (save && res.ok) revalidatePath("/", "layout");
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
}
