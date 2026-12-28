// EXP-02, EXP-03 (D-164): the browser sends a change to a visit's miles or an
// expense with its receipt here, so it can show how much has gone up. The body
// goes on to the API as it arrives, with this agency's host; the API checks
// who may change it, the type and the size.
import { revalidatePath } from "next/cache";
import { api } from "./api";

export async function passOn(req: Request, path: string): Promise<Response> {
  const res = await api(path, {
    method: req.method,
    ...(req.body
      ? {
          body: req.body,
          headers: { "content-type": req.headers.get("content-type") ?? "" },
          // A streamed request body must say it is sent one way.
          duplex: "half",
        }
      : {}),
  } as RequestInit);
  if (res.ok) revalidatePath("/", "layout");
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
}
