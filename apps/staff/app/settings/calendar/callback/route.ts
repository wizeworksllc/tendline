// CAL-02: the calendar provider sends the person back here with a code and the
// signed state. The API checks the state and trades the code; the person lands
// on their calendar page either way. Neither value is ever logged.
import { redirect } from "next/navigation";
import { api } from "@/lib/api";

export async function GET(req: Request) {
  const asked = new URL(req.url).searchParams;
  const code = asked.get("code");
  const state = asked.get("state");
  if (!code || !state) redirect("/settings/calendar?calendar=failed");
  const res = await api("/me/calendar/connect", { method: "POST", body: JSON.stringify({ code, state }) });
  redirect(`/settings/calendar?calendar=${res.ok ? "connected" : "failed"}`);
}
