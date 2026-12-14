// WEB-08: an image the agency uploaded, for the Website settings page, and its
// logo, icon and wordmark for every page here (TEN-03). The same address the
// website uses, sent on from the API with this agency's host. Open signed out
// (proxy.ts), so the sign-in page shows the logo: the website shows these anyway.
import { apiRaw } from "@/lib/api";

const PASS = ["content-type", "content-length", "cache-control", "x-content-type-options", "content-security-policy"]; // slop-ok: response headers passed on as they are

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // A photo's smaller width (WEB-08), digits only.
  const asked = new URL(req.url).searchParams.get("w") ?? "";
  const w = /^\d{1,4}$/.test(asked) ? asked : null;
  // PLAT-10: a brand image's PNG copy, for the agency's emails.
  const email = new URL(req.url).searchParams.get("as") === "email";
  const res = await apiRaw(`/public/media/${encodeURIComponent(id)}${email ? "?as=email" : w ? `?w=${w}` : ""}`);
  const headers = new Headers();
  for (const name of PASS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(res.body, { status: res.status, headers });
}
