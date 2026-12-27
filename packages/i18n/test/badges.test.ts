import { describe, expect, it } from "vitest";
import { consoleWords, courseBuilderWords, domainSetupWords, fieldWords, portalWords, staffWords, terms, whatsNewWords, type Lang } from "../src/index.ts";

/**
 * D-62: a badge says a state in one word, two at most. A count, a date, an
 * amount or a version ("v3") may ride along; it is not counted. The reason in
 * full goes in the row or on the record, never in the badge.
 */
const words = (text: string) => text.split(/\s+/).filter((w) => w && !/\d/.test(w) && w !== "·");

/** The badge word lists, read fresh in each language. */
function badges(lang: Lang): Record<string, string> {
  const k = terms(lang);
  const s = staffWords(lang);
  const out: Record<string, string> = {};
  const add = (name: string, list: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(list)) if (typeof value === "string") out[`${name}.${key}`] = value;
  };
  add("visitFlagShort", k.visitFlagShort);
  add("visitStatus", k.visitStatus);
  add("visitPinState", k.visitPinState);
  add("clientStatus", k.clientStatus);
  add("planStatus", k.planStatus);
  add("goalStanding", k.goalStanding);
  add("referralStatus", k.referralStatus);
  add("referralRiskShort", k.referralRiskShort);
  add("billingState", k.billingState);
  add("renewalRequestStatus", k.renewalRequestStatus);
  add("signInState", k.signInState);
  add("clientAvailabilityKind", k.clientAvailabilityKind);
  add("timeEntryStatus", k.timeEntryStatus);
  add("timeOffStatus", k.timeOffStatus);
  add("calendarState", k.calendarState);
  add("contentStatus", k.contentStatus);
  add("taskState", k.taskState);
  add("mySupervisionState", k.mySupervisionState);
  add("credential", s.shared.credential);
  add("authorization", s.shared.authorization);
  add("plan", { draftReview: s.shared.plan.draftReview, readyForYou: s.shared.plan.readyForYou, changesBy: s.shared.plan.changesBy, reviewOverdue: s.shared.plan.reviewOverdue });
  add("billing", {
    awaitingPayment: s.shared.billing.awaitingPayment,
    checkLayout: s.shared.billing.checkLayout,
    nothingToBill: s.shared.billing.nothingToBill,
    someHeld: s.shared.billing.someHeld,
    partPaid: s.shared.billing.partPaid,
    overdue: s.shared.billing.overdue,
    dueWord: s.shared.billing.dueWord,
    draft: s.shared.billing.draft,
    draftNotIssued: s.shared.billing.draftNotIssued,
    void: s.shared.billing.void,
  });
  const rc = s.office.centers;
  add("centers", { ...rc.badge, inactive: rc.inactive, asked: rc.asked, checked: rc.checked, ended: rc.ended });
  const cu = s.office.customers;
  add("customer", { noRates: cu.noRatesBadge, noEmail: cu.noEmailBadge, inactive: cu.inactive, upcoming: cu.upcoming });
  add("payroll", { exported: s.shared.payroll.exported, ready: s.shared.payroll.ready, open: s.shared.payroll.open });
  add("signIn", { switchedOff: s.shared.signIn.switchedOff });
  add("visit", { notCheckedIn: s.shared.visit.notCheckedIn });
  const auth = s.office.reports.auth;
  add("reports.auth", { renewed: auth.stateRenewed, asked: auth.stateAsked, none: auth.stateNone });
  add("reports.referrals", { late: s.office.reports.referrals.late, notAnswered: s.office.reports.referrals.notAnswered, running: s.office.reports.referrals.running });
  add("reports.billing", { awaitingPayment: s.office.reports.billing.awaitingPayment });
  add("today", { confirmRead: s.visits.today.confirmRead, updated: s.visits.today.updated });
  add("field.state", fieldWords(lang).state);
  const h = fieldWords(lang).home;
  add("field.home", { checkedIn: h.checkedIn, noUnits: h.noUnits, newAddress: h.newAddress, next: h.next, lateShort: h.lateShort, sentBack: h.sentBack, overdue: h.overdue, dueToday: h.dueToday });
  add("domainSetup.badge", domainSetupWords(lang).badge);
  const cb = courseBuilderWords(lang);
  add("courseBuilder.status", cb.status);
  add("courseBuilder.readiness", cb.readiness);
  add("courseBuilder", { notWritten: cb.lesson.notWritten, ready: cb.file.readyBadge, added: cb.file.added, missing: cb.file.missing });
  add("whatsNew", { ...whatsNewWords(lang).kind, unread: whatsNewWords(lang).unread });
  add("console.release", { ...consoleWords.releases.kind, ...consoleWords.releases.environment, replaced: consoleWords.releases.replaced });
  add("console", { notBuilt: consoleWords.notBuilt, lowContrast: consoleWords.lowContrast });
  const p = portalWords(lang);
  add("portal", { toSign: p.toSign, waiting: p.waiting, final: p.final, readUpdate: p.readUpdate, toConfirm: p.toConfirm, itemFallback: p.itemFallback });
  const fp = fieldWords(lang).clients.plans;
  add("field.plans", { current: fp.current, draft: fp.draft, signing: fp.signing });
  return out;
}

describe("badges are short (D-62)", () => {
  for (const lang of ["en", "es"] as Lang[]) {
    it(`DASH-01 D-62 every badge word in ${lang} is one word, two at most`, () => {
      const long = Object.entries(badges(lang)).filter(([, text]) => words(text).length > 2);
      expect(long).toEqual([]);
    });
  }

  it("VISIT-04 D-62 a flag's badge is short; its full reason stays", () => {
    expect(terms("en").visitFlagShort.MANUAL_CHECKIN).toBe("Manual check-in");
    expect(terms("en").visitFlagShort.UNITS_EXCEEDED).toBe("Over units");
    expect(terms("en").visitFlagShort.OFF_SCHEDULE).toBe("Off schedule");
    expect(terms("en").visitFlagShort.DURATION_UNUSUAL).toBe("Odd length");
    expect(terms("en").visitFlag.MANUAL_CHECKIN).toBe("Code not scanned: manual check-in");
  });
});
