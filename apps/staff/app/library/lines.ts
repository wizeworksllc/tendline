import type { ContentAudience, ContentKind } from "@tendline/contracts";
import { formatShortDay } from "@/lib/format";
import { words } from "@/lib/words";

/** "Announcement · until Jan 31" or "Library · version 4". */
export function kindLine(r: { kind: ContentKind; endsOn: string | null; liveVersion: number | null }): string {
  if (r.kind === "announcement") return r.endsOn ? `${words.contentKind.announcement} · until ${formatShortDay(r.endsOn)}` : words.contentKind.announcement;
  return r.liveVersion && r.liveVersion > 1 ? `${words.contentKind.article} · version ${r.liveVersion}` : words.contentKind.article;
}

/** "Consultants, BCBAs · North" */
export function audienceLine(audience: ContentAudience[], regions: string[]): string {
  const who = audience.map((a) => words.contentAudience[a]).join(", ");
  return regions.length ? `${who} · ${regions.join(", ")}` : who;
}
