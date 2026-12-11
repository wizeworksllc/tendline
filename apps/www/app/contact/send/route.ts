// MKT-07: passes the walkthrough form to the API with the visitor's address.
// The API checks every answer again and says what to fix.
import { NextResponse } from "next/server";
import { api } from "@/lib/api";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: { code: "VALIDATION", message: "Send the form again" } }, { status: 400 });
  try {
    const res = await api("/walkthrough-requests", { method: "POST", body: JSON.stringify(body) });
    const out = await res.json().catch(() => null);
    return NextResponse.json(out ?? { error: { code: "INTERNAL", message: "The request did not send" } }, { status: out ? res.status : 502 });
  } catch {
    return NextResponse.json({ error: { code: "UNAVAILABLE", message: "The request did not send" } }, { status: 503 });
  }
}
