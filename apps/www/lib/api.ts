// MKT-07: server-side calls to the Tendline API. The browser never calls the
// API directly. The visitor's address goes with each call, so the API can limit
// how often one sender sends. TENDLINE_API_URL comes from www-settings.
import { headers } from "next/headers";

const API = process.env.TENDLINE_API_URL ?? "http://127.0.0.1:4000/api/v1";

export async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const h = await headers();
  const from = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  return fetch(`${API}${path}`, {
    ...init,
    cache: "no-store",
    headers: { "content-type": "application/json", ...(from && { "x-forwarded-for": from }), ...init.headers },
  });
}
