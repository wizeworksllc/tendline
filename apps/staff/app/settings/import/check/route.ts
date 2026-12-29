// PLAT-13 (D-176): the import page sends the CSV here, with its column matches, to have its columns read
// (step=columns), its rows checked (step=preview) or saved. The body goes on to the API as it arrives;
// nothing is written to disk.
import { revalidatePath } from "next/cache";
import { IMPORT_KINDS } from "@tendline/contracts";
import { apiRaw } from "@/lib/api";

const STEPS = { columns: "/columns", preview: "/preview", save: "" } as const;

export async function POST(req: Request) {
  const url = new URL(req.url);
  const kind = IMPORT_KINDS.find((k) => k === url.searchParams.get("kind"));
  const step = Object.keys(STEPS).find((s): s is keyof typeof STEPS => s === url.searchParams.get("step"));
  if (!kind || !step) return Response.json({ error: { code: "NOT_FOUND", message: "No such import" } }, { status: 404 });
  const res = await apiRaw(`/settings/import/${kind}${STEPS[step]}`, {
    method: "POST",
    body: req.body,
    headers: { "content-type": req.headers.get("content-type") ?? "" },
    // A streamed request body must say it is sent one way.
    duplex: "half",
  } as RequestInit);
  if (step === "save" && res.ok) revalidatePath("/", "layout");
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
}
