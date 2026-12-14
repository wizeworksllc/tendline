import { CONTENT_AUDIENCES, CONTENT_STAFF_AUDIENCES, type ContentAudience, type ContentKind } from "@tendline/contracts";
import type { StaffFormat, StaffWords, Terms } from "@tendline/i18n";

/** "Announcement · until Jan 31" or "Library · version 4". */
export function kindLine(r: { kind: ContentKind; endsOn: string | null; liveVersion: number | null }, t: StaffWords, terms: Terms, f: StaffFormat): string {
  const kind = terms.contentKind[r.kind];
  if (r.kind === "announcement") return r.endsOn ? t.office.library.until(kind, f.dateShort(r.endsOn)) : kind;
  return r.liveVersion && r.liveVersion > 1 ? t.office.library.version(kind, r.liveVersion) : kind;
}

/** "Consultants, BCBAs · North": every audience, for the item's own page. */
export function audienceLine(audience: ContentAudience[], regions: string[], terms: Terms): string {
  const who = audience.map((a) => terms.contentAudience[a]).join(", ");
  return regions.length ? `${who} · ${regions.join(", ")}` : who;
}

/**
 * CONTENT-02: who sees it in a list column, on one line. "Everyone", "All staff",
 * "All staff, Families", or two names and "and 3 more". The full line goes in a title.
 */
export function audienceShort(audience: ContentAudience[], regions: string[], t: StaffWords, terms: Terms): string {
  const w = t.office.library;
  const has = (a: ContentAudience) => audience.includes(a);
  const groups: string[] = [];
  if (CONTENT_AUDIENCES.every(has)) groups.push(w.everyone);
  else {
    const allStaff = CONTENT_STAFF_AUDIENCES.every(has);
    if (allStaff) groups.push(w.allStaff);
    for (const a of CONTENT_AUDIENCES) if (has(a) && !(allStaff && CONTENT_STAFF_AUDIENCES.includes(a))) groups.push(terms.contentAudience[a]);
  }
  const who = groups.length > 2 ? w.andMore(groups.slice(0, 2).join(", "), groups.length - 2) : groups.join(", ");
  return regions.length ? `${who} · ${regions.length > 1 ? w.andMore(regions[0]!, regions.length - 1) : regions[0]}` : who;
}
