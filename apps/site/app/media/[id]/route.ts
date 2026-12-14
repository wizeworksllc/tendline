// WEB-08: an image the agency uploaded, sent on from the API with the
// agency's host. The address changes when the image is replaced, so the API's
// cache headers let browsers keep it.
import { api } from "@/lib/api";

const PASS = ["content-type", "content-length", "cache-control", "x-content-type-options", "content-security-policy"]; // slop-ok: response headers passed on as they are

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // A photo's smaller width (WEB-08), digits only.
  const asked = new URL(req.url).searchParams.get("w") ?? "";
  const w = /^\d{1,4}$/.test(asked) ? asked : null;
  // PLAT-10: a brand image's PNG copy, for the agency's emails.
  const email = new URL(req.url).searchParams.get("as") === "email";
  const res = await api(`/public/media/${encodeURIComponent(id)}${email ? "?as=email" : w ? `?w=${w}` : ""}`);
  const headers = new Headers();
  for (const name of PASS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(res.body, { status: res.status, headers });
}
