// Words for plan screens (CLIENT-02): where a plan stands, what to do next,
// and what changed since the version it started from. In the reader's language (NAV-12).
import type { PlanContent, PlanSummary } from "@tendline/contracts";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";

/** Whole days from `from` to `to`, both YYYY-MM-DD. */
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Where a plan stands, as words and a tone. A final plan near its review date says so. */
export function planState(p: PlanSummary, today: string, lang: Lang): { text: string; tone: Tone } {
  const w = staffWords(lang).shared.plan;
  const status = terms(lang).planStatus;
  switch (p.status) {
    case "draft":
      if (p.reviewWaiting) return p.reviewWaiting.forMe ? { text: w.readyForYou, tone: "warning" } : { text: w.draftReview, tone: "muted" };
      return { text: p.version > 1 ? w.draftReview : status.draft, tone: "muted" };
    case "signing":
      if (p.changeRequest) return { text: w.changesBy, tone: "warning" };
      return { text: w.waiting(p.signatures.total - p.signatures.signed), tone: "warning" };
    case "final": {
      if (!p.reviewDue) return { text: status.final, tone: "ok" };
      const days = daysBetween(today, p.reviewDue);
      if (days < 0) return { text: w.reviewOverdue, tone: "error" };
      if (days <= 30) return { text: w.reviewDue, tone: "warning" };
      return { text: status.final, tone: "ok" };
    }
    case "superseded":
      return { text: status.superseded, tone: "muted" };
  }
}

/** What the reader's roles let them do to a plan: write drafts, and record signatures. */
export interface PlanRights {
  write: boolean;
  sign: boolean;
}

/** The one thing to do with a plan in the list; "Open" when the reader may only read it. */
export function planAction(p: PlanSummary, today: string, can: PlanRights, lang: Lang): string {
  const w = staffWords(lang).shared.plan;
  if (p.reviewWaiting?.forMe) return w.review;
  if (p.changeRequest) return w.seeComment;
  if (p.status === "draft" && can.write) return w.continue;
  if (p.status === "signing" && can.sign) return w.recordSignatures;
  if (p.status === "final" && can.write && p.reviewDue && daysBetween(today, p.reviewDue) <= 30) return w.startReview;
  return w.open;
}

/** When the plan last moved, in the words that fit its state. */
export function planWhen(p: PlanSummary, today: string, lang: Lang): string {
  const w = staffWords(lang).shared.plan;
  const f = staffFormat(lang);
  if (p.changeRequest) return w.reviewFrom(p.changeRequest.from, f.dateShort(p.changeRequest.askedOn));
  if (p.status === "signing" && p.sentOn) return w.sent(f.dateShort(p.sentOn));
  if (p.reviewWaiting?.forMe) return w.reviewFrom(p.reviewWaiting.from, f.dateShort(p.reviewWaiting.askedOn));
  if (p.reviewWaiting) return w.withReviewer(p.reviewWaiting.reviewer, f.dateShort(p.reviewWaiting.askedOn));
  // A final plan near or past its review date: the badge says so, this says by when.
  if (p.status === "final" && p.reviewDue && daysBetween(today, p.reviewDue) <= 30) return w.reviewBy(f.dateShort(p.reviewDue));
  if ((p.status === "final" || p.status === "superseded") && p.finalOn) return w.finalSince(f.date(p.finalOn));
  const { day, time } = p.updatedAt;
  return day === today ? w.editedToday(f.clock(time)) : w.edited(f.dateShort(day));
}

/** The signatures column: "1 of 3", or a dash when nobody is listed yet. */
export const signatureCount = (p: PlanSummary, lang: Lang) => {
  const w = staffWords(lang).shared.plan;
  return p.signatures.total ? w.signatures(p.signatures.signed, p.signatures.total) : w.noneListed;
};

/** True when a section's words differ from the version this one started from. */
export function changed(key: string, content: PlanContent, previous: PlanContent | null): boolean {
  if (!previous) return false;
  return JSON.stringify(content[key] ?? null) !== JSON.stringify(previous[key] ?? null);
}

/** True when a section has no words yet. */
export const isEmpty = (v: PlanContent[string] | undefined) => v === undefined || (Array.isArray(v) ? v.length === 0 : v.trim() === "");
