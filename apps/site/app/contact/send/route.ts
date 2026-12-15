// WEB-16: passes the contact page's message to the API with the agency's host
// and the sender's address. Nothing of the message is kept on the site.
import { NextResponse } from "next/server";
import { api } from "@/lib/api";

export async function POST(req: Request) {
  const body = await req.text().catch(() => null);
  if (!body) return NextResponse.json({ error: { code: "VALIDATION", message: "Send the form again" } }, { status: 400 });
  const res = await api("/public/messages", { method: "POST", body, headers: { "content-type": "application/json" } });
  const answer = (await res.json().catch(() => null)) as unknown;
  return NextResponse.json(answer ?? { error: { code: "INTERNAL", message: "The message did not send" } }, { status: res.ok ? 201 : res.status });
}
