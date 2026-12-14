// TEN-03, WEB-08: one of the agency's brand images (its logo, icon or
// wordmark), sent on from the API with the agency's host, so the sign-in page
// can show it before anyone signs in. The address changes when the image is
// replaced, so the API's cache headers let browsers keep it.
import { apiRaw } from "@/lib/api";

const PASS = ["content-type", "content-length", "cache-control", "x-content-type-options", "content-security-policy"]; // slop-ok: response headers passed on as they are

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // PLAT-10: a brand image's PNG copy, for the agency's emails.
  const email = new URL(req.url).searchParams.get("as") === "email";
  const res = await apiRaw(`/public/media/${encodeURIComponent(id)}${email ? "?as=email" : ""}`);
  const headers = new Headers();
  for (const name of PASS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(res.body, { status: res.status, headers });
}
