// CONTENT-04: who has confirmed an item, as CSV, with the view and region on screen.
// Staff names only: content is agency-wide and holds no client data (CONTENT-07).
import type { NextRequest } from "next/server";
import { CONTENT_CONFIRM_VIEWS, type LocalTime } from "@tendline/contracts";
import { staffWords, terms } from "@tendline/i18n";
import { toCsv } from "@/lib/reports";
import { staffLang } from "@/lib/lang";
import { getConfirmations } from "../../../data";

const stamp = (x: LocalTime | null) => (x ? `${x.day} ${x.time}` : "");

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const q = new URL(request.url).searchParams;
  const view = CONTENT_CONFIRM_VIEWS.find((v) => v === q.get("view")) ?? "not_yet";
  const region = q.get("region") || undefined;
  const [data, lang] = await Promise.all([getConfirmations(id, view, region), staffLang()]);
  if (!data) return new Response(null, { status: 404 });
  const w = staffWords(lang).office.library.confirmations;
  const k = terms(lang);
  const rows = data.people.map((p) => [
    p.name,
    p.roles.map((r) => k.staffRole[r]).join(", "),
    p.region ?? "",
    k.language[p.spanish ? "es" : "en"],
    stamp(p.confirmedAt),
    stamp(p.openedAt),
  ]);
  const csv = toCsv([[w.person, w.role, w.region, w.language, w.confirmed, w.opened], ...rows]);
  const name = w.fileName(data.title).replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 80);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${encodeURIComponent(name)}.csv"; filename*=UTF-8''${encodeURIComponent(name)}.csv`,
      "cache-control": "no-store",
    },
  });
}
