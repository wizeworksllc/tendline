import type { ContentAudience, ContentKind } from "@tendline/contracts";
import type { StaffFormat, StaffWords, Terms } from "@tendline/i18n";

/** "Announcement · until Jan 31" or "Library · version 4". */
export function kindLine(r: { kind: ContentKind; endsOn: string | null; liveVersion: number | null }, t: StaffWords, terms: Terms, f: StaffFormat): string {
  const kind = terms.contentKind[r.kind];
  if (r.kind === "announcement") return r.endsOn ? t.office.library.until(kind, f.dateShort(r.endsOn)) : kind;
  return r.liveVersion && r.liveVersion > 1 ? t.office.library.version(kind, r.liveVersion) : kind;
}

/** "Consultants, BCBAs · North" */
export function audienceLine(audience: ContentAudience[], regions: string[], terms: Terms): string {
  const who = audience.map((a) => terms.contentAudience[a]).join(", ");
  return regions.length ? `${who} · ${regions.join(", ")}` : who;
}
