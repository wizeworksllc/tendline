// PLAT-03: an audit entry in words, in the reader's language. Client data shows as initials only.
import type { AuditEntry, LocalTime, ReportName, WebsiteBlockKind } from "@tendline/contracts";
import { CLIENT_SERVICES, CONSULTANT_APP_RULES, IMPORT_KINDS, PLAN_TYPES, REPORTS, type ImportKind, type PlanType } from "@tendline/contracts";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import { shiftDay } from "@/lib/visits";

/** "Today 9:42 AM", "Yesterday, 4:15 PM", or "Dec 7, 4:15 PM". */
export function when(at: LocalTime, today: string, lang: Lang): string {
  const f = staffFormat(lang);
  const w = staffWords(lang).shared.when;
  if (at.day === today) return w.todayAt(f.clock(at.time));
  if (at.day === shiftDay(today, -1)) return w.yesterday(f.clock(at.time));
  return `${f.dateShort(at.day)}, ${f.clock(at.time)}`;
}

/** The action in words. A visit's check-in and check-out come from the field app as status changes. */
export function actionText(e: AuditEntry, lang: Lang): string {
  const w = staffWords(lang).settings.audit;
  if (e.entity === "visit" && e.action === "update") {
    if (e.detail.status === "in_progress") return w.checkedIn;
    if (e.detail.status === "submitted") return w.checkedOut;
  }
  return terms(lang).auditAction[e.action];
}

/** Who did it: the person, Tendline support or the system. */
export function who(e: AuditEntry, lang: Lang): string {
  if (e.actor) return e.actor.name;
  const w = staffWords(lang).settings.audit;
  if (e.source === "portal") return e.contact ? w.portalPerson(e.contact) : terms(lang).auditSource.portal;
  // A failed sign-in with an address that is nobody's here.
  if (e.action === "sign_in_failed") return w.noAccount;
  return e.source === "console" ? w.support : w.system;
}

/** The settings page that changes these agency settings fields. Entries from before fields were kept are the holiday rule. */
function settingsPage(fields: string[]): string {
  if (CONSULTANT_APP_RULES.some((rule) => fields.includes(rule))) return "/settings/consultant-app";
  if (fields.some((f) => f.startsWith("mileage"))) return "/settings/mileage";
  // CAL-01: calendar sync's switch and providers.
  if (fields.some((f) => f.startsWith("calendar"))) return "/settings/calendar-sync";
  // WEB-07: the website footer's own details.
  if (fields.some((f) => f === "publicEmail" || f === "phoneHours" || f === "tagline" || f === "bcbaCertificate" || f === "serviceZips")) return "/settings/website";
  if (fields.length && !fields.includes("holidaysLowerTargets") && !fields.includes("holidayCrisisVisits")) return "/settings/general";
  return "/settings/holidays";
}

const isReport = (r: string | undefined): r is ReportName => REPORTS.includes(r as ReportName);

/** PLAT-03: which of a client's details a change touched, in the reader's words, so a corrected UCI reads as one. */
function clientFields(fields: string[] | undefined, lang: Lang): string {
  const c = staffWords(lang).clients;
  const f = c.field;
  const names: Record<string, string> = {
    firstName: f.firstName, lastName: f.lastName, preferredName: c.dialogs.goesBy, dob: f.dob, uci: f.uci, language: f.language,
    regionalCenterId: f.regionalCenter, bcbaId: f.bcba, services: f.services, addressLine: f.address, city: f.city, zip: f.zip,
    facilityId: f.facility, status: f.status, coordinatorName: c.record.coordinator, coordinatorEmail: c.record.coordinator, coordinatorPhone: c.record.coordinator,
  };
  return [...new Set((fields ?? []).map((k) => names[k]).filter(Boolean))].join(", ");
}

/** D-165: what an entry about a visit changed or opened: the miles, the expense, or the part of it. */
function visitFacts(e: AuditEntry, lang: Lang): string[] {
  const w = staffWords(lang).settings.audit;
  const f = staffFormat(lang);
  const { miles, expense: x, part, reopened } = e.detail;
  const out: string[] = [];
  if (miles) out.push(w.miles(String(miles.now), miles.was === null ? null : String(miles.was)));
  if (x) {
    const category = terms(lang).expenseCategory[x.category];
    out.push(x.did === "changed" ? w.expense.changed(category, f.money(x.cents), x.wasCents === null || x.wasCents === x.cents ? null : f.money(x.wasCents)) : w.expense[x.did](category, f.money(x.cents)));
  } else if (part) out.push(w.visitPart[part]);
  if (reopened) out.push(w.backToReview);
  return out;
}

/** What an entry about signing in says. */
function sessionText(e: AuditEntry, lang: Lang): string {
  const w = staffWords(lang).settings.audit;
  if (e.action === "break_glass") return w.readAccess(e.detail.reason ?? w.notGiven);
  if (e.action === "sign_in_failed") return w.wrongSignIn;
  if (e.action === "sign_out") return e.detail.idle ? w.signedOutIdle : w.signedOut;
  if (e.detail.twoStep) return w.twoStep[e.detail.twoStep];
  return e.action === "update" ? w.newPassword : w.signedIn;
}

/** What the entry is about, and where to open it. */
export function what(e: AuditEntry, lang: Lang): { text: string; href: string | null } {
  const w = staffWords(lang).settings.audit;
  const words = terms(lang);
  const kind = words.auditEntity[e.entity];
  const initials = e.client?.initials;
  const list = (href: string) => ({ text: `${w.list(kind)}${e.detail.count !== undefined ? ` (${e.detail.count})` : ""}`, href });
  switch (e.entity) {
    case "session":
      return { text: sessionText(e, lang), href: null };
    case "report":
      return isReport(e.detail.report) ? { text: `${kind}: ${words.report[e.detail.report]}`, href: `/reports/${e.detail.report}` } : { text: kind, href: "/reports" };
    case "client":
      return e.client
        ? { text: [`${kind} ${initials}`, e.action === "update" ? clientFields(e.detail.fields, lang) : ""].filter(Boolean).join(" · "), href: `/individuals/${e.client.id}` }
        : list("/individuals");
    case "visit":
      return e.entityId ? { text: [kind, initials ?? w.clientRemoved, ...visitFacts(e, lang)].join(" · "), href: `/visits/${e.entityId}` } : list("/visits");
    case "plan":
      return e.entityId ? { text: `${kind} · ${initials ?? w.clientRemoved}`, href: `/plans/${e.entityId}` } : list("/plans");
    // RPT-01: a client's report schedule opens on the client's plans.
    case "report_deadline":
      return e.client ? { text: `${kind} · ${initials}`, href: `/individuals/${e.client.id}/plans` } : { text: kind, href: null };
    // SUP-01: a supervision opens on the Supervision report.
    case "supervision":
      return { text: e.client ? `${kind} · ${initials}` : kind, href: "/reports/supervision" };
    // GOAL-01: a goal opens on its chart; the export opens the client's goals.
    case "goal":
      return e.client ? { text: `${kind} · ${initials}`, href: e.entityId ? `/individuals/${e.client.id}/goals/${e.entityId}` : `/individuals/${e.client.id}/goals` } : { text: kind, href: null };
    case "authorization":
    case "crisis_call":
      return e.client ? { text: `${kind} · ${initials}`, href: `/individuals/${e.client.id}` } : list(e.entity === "crisis_call" ? "/crisis/calls" : "/individuals");
    case "referral":
      return e.entityId ? { text: `${kind} · ${e.name ?? w.removed}`, href: `/referrals/${e.entityId}` } : list("/referrals");
    case "staff":
    case "hour_target":
      return e.entityId ? { text: `${kind} · ${e.name ?? w.removed}`, href: `/staff/${e.entityId}` } : list("/staff");
    case "credential":
      return { text: `${kind} · ${e.name ?? w.staffMember}`, href: null };
    case "staff_document":
      // STAFF-05: whose record the file is on.
      return { text: `${kind} · ${e.name ?? w.staffMember}`, href: e.detail.staffId ? `/staff/${e.detail.staffId}` : null };
    case "checklist":
      // STAFF-06: a person's list, or a change to the agency's steps.
      return e.detail.staffId
        ? { text: `${kind} · ${e.name ?? w.staffMember}`, href: `/staff/${e.detail.staffId}` }
        : { text: kind, href: "/settings/onboarding" };
    case "company_event":
      // CONTENT-09: the event by its title, on the calendar.
      return { text: e.name ? `${kind} · ${e.name}` : kind, href: "/calendar" };
    case "import": {
      // PLAT-13: one entry per import, with what it brought in and how many rows.
      const what = (IMPORT_KINDS as readonly string[]).includes(e.detail.kind ?? "") ? words.importKind[e.detail.kind as ImportKind] : null;
      return { text: [kind, what].filter(Boolean).join(" · ") + (e.detail.count !== undefined ? ` (${e.detail.count})` : ""), href: what ? `/settings/import?kind=${e.detail.kind}` : "/settings/import" };
    }
    case "photo":
      // PLAT-12: a client's photo names the client by initials, as every client entry does.
      if (e.client) return { text: `${kind} · ${initials}`, href: `/individuals/${e.client.id}` };
      if (e.detail.facilityId) return { text: `${kind} · ${e.name ?? w.removed}`, href: `/community-partners/${e.detail.facilityId}` };
      return { text: `${kind} · ${e.name ?? w.staffMember}`, href: e.detail.staffId ? `/staff/${e.detail.staffId}` : null };
    case "invoice":
      return { text: e.name ? `${kind} · ${e.name}` : e.detail.list ? w.list(kind) : kind, href: "/billing" };
    case "pay_period":
      return e.entityId ? { text: kind, href: `/billing/payroll/${e.entityId}` } : list("/billing/payroll");
    case "customer":
      return e.entityId ? { text: kind, href: `/billing/private-pay/customers/${e.entityId}` } : list("/billing/private-pay/customers");
    case "private_invoice":
      return e.entityId ? { text: kind, href: `/billing/private-pay/${e.entityId}` } : list("/billing/private-pay");
    case "facility":
      return { text: `${kind} · ${e.name ?? w.removed}`, href: e.entityId ? `/community-partners/${e.entityId}` : "/community-partners" };
    // VISIT-18: the person who was assigned, or whose assignment ended.
    case "place_assignment":
      return { text: e.name ? `${kind} · ${e.name}` : kind, href: null };
    case "facility_session":
      return { text: `${kind} · ${e.name ?? w.removed}`, href: "/community-partners" };
    case "regional_center":
      return { text: `${kind} · ${e.name ?? w.removed}`, href: e.entityId ? `/regional-centers/${e.entityId}` : null };
    case "content":
      return { text: `${kind} · ${e.name ?? w.removed}`, href: e.entityId ? `/library/${e.entityId}` : "/library" };
    case "vendor_service":
      return { text: `${kind} · ${e.name ?? w.removed}`, href: null };
    case "holiday":
      return { text: e.name ? `${kind} · ${e.name}` : e.entityId ? `${kind}, ${w.sinceRemoved}` : w.holidays, href: "/settings/holidays" };
    case "agency_settings":
      return { text: kind, href: settingsPage(e.detail.fields ?? []) };
    case "calendar_connection":
      // CAL-02: a person connected or disconnected their own calendar; the entry names who did it.
      return { text: kind, href: null };
    case "on_call":
      return { text: kind, href: "/crisis" };
    case "phone_call":
      return { text: kind, href: "/crisis/calls" };
    case "service_log_template":
      return { text: kind, href: "/settings/service-log-templates" };
    case "note_template":
      return { text: kind, href: "/settings/note-templates" };
    case "plan_template": {
      const type = PLAN_TYPES.find((x) => x === e.detail.kind) as PlanType | undefined;
      return type ? { text: `${kind} · ${words.planType[type]}`, href: `/settings/plan-templates?type=${type}` } : { text: kind, href: "/settings/plan-templates" };
    }
    case "site_image":
      return { text: kind, href: "/settings/website" };
    case "website_team":
      return { text: `${kind} · ${e.name ?? w.staffMember}`, href: "/settings/website" };
    case "website_block":
      return { text: `${kind} · ${words.websiteBlock[e.detail.kind as WebsiteBlockKind] ?? w.order}`, href: "/settings/website" };
    case "agency_domain": {
      // TEN-02: the address, and what happened to it when the action alone does not say.
      const ev = e.detail.event === "checked" || e.detail.event === "removed" || e.detail.event === "sent" ? w.domainEvent[e.detail.event] : null;
      return { text: [kind, e.detail.host, ev].filter(Boolean).join(" · "), href: "/settings/domains" };
    }
    case "website_service": {
      const service = CLIENT_SERVICES.find((x) => x === e.detail.kind);
      return { text: service ? `${kind} · ${words.serviceLong[service]}` : kind, href: "/settings/website" };
    }
    case "website_message":
      return { text: kind, href: "/messages" };
    // TIME-01: the person whose time it is; the time itself opens on Time.
    case "time_entry":
      return { text: e.name ? `${kind} · ${e.name}` : kind, href: "/time" };
    case "time_kind":
      return { text: kind, href: "/settings/time-kinds" };
    // PTO-02: the person whose time off it is; it opens on Time off.
    case "time_off":
      return { text: e.name ? `${kind} · ${e.name}` : kind, href: "/time-off" };
    case "time_off_kind":
      return { text: kind, href: "/settings/time-off-kinds" };
    case "website_testimonial":
      return { text: kind, href: "/settings/website" };
    case "job_opening":
      return { text: `${kind} · ${e.name ?? w.sinceRemoved}`, href: "/settings/website" };
    case "audit_log":
      return { text: kind, href: null };
    case "tenant_data":
      return { text: kind, href: "/settings/data-export" };
    case "card":
      // CLIENT-04: the visit code, never its token.
      return e.client ? { text: [kind, e.detail.card, initials].filter(Boolean).join(" · "), href: `/individuals/${e.client.id}/visit-code` } : { text: kind, href: null };
    case "support_access":
      // TEN-10: who from Tendline, why, and until when; or that it ended.
      if (e.detail.event === "left") return { text: [w.left(kind, Boolean(e.detail.idle)), e.detail.operator].filter(Boolean).join(" · "), href: null };
      return { text: e.detail.event === "ended" ? w.ended(kind) : [kind, e.detail.operator, e.detail.reason, e.detail.ticket].filter(Boolean).join(" · "), href: null };
    case "team_member":
      return e.client ? { text: `${kind} · ${initials}`, href: `/individuals/${e.client.id}/team` } : { text: kind, href: null };
    case "diagnosis":
      // CLIENT-09: never the diagnosis itself.
      return e.client ? { text: `${kind} · ${initials}`, href: `/individuals/${e.client.id}/profile` } : { text: kind, href: null };
    case "contact":
      return e.client ? { text: `${kind} · ${initials}`, href: `/individuals/${e.client.id}/contacts` } : { text: kind, href: null };
    case "document":
      return e.client ? { text: `${kind} · ${initials}`, href: `/individuals/${e.client.id}/documents` } : { text: kind, href: null };
    case "course":
      return { text: e.detail.lesson ? `${kind} · ${w.lesson(String(e.detail.lesson))}${initials ? ` · ${initials}` : ""}` : kind, href: e.entityId ? `/training/${e.entityId}` : "/training" };
    case "enrollment": {
      const step = e.detail.certificate
        ? w.certificate
        : e.detail.completed
          ? w.courseFinished
          : e.detail.lesson
            ? w.lessonDone(String(e.detail.lesson))
            : e.detail.ended
              ? w.takenBack
              : null;
      const text = [kind, step, initials].filter(Boolean).join(" · ");
      return { text, href: e.detail.course ? `/training/${e.detail.course}` : e.client ? `/individuals/${e.client.id}/contacts` : null };
    }
    case "incident":
      // QA-01: never the words reported.
      return { text: kind, href: e.entityId ? `/incidents/${e.entityId}` : "/incidents" };
    // D-102: the list of special reports; never the words reported.
    case "special_report":
      return { text: kind, href: "/incidents?view=special" };
    // D-128: a note opens on its individual's Notes tab; never the words written.
    case "individual_note":
      if (!e.client) return { text: kind, href: null };
      return { text: `${kind} · ${initials}`, href: e.entityId ? `/individuals/${e.client.id}/notes/${e.entityId}` : `/individuals/${e.client.id}/notes` };
    case "incident_kind":
      return { text: kind, href: "/settings/incident-kinds" };
    case "conversation":
    case "message":
      // MSG-02: that a conversation was opened or written in; never the words, and no link: only its people read it.
      return { text: kind, href: null };
    case "question":
      // CONTENT-10: never the words asked.
      return { text: kind, href: e.entityId ? `/library/questions/${e.entityId}` : "/library/questions" };
    case "task":
      // TASK-01: a task is named by its client's initials, never its title.
      return e.entityId ? { text: [kind, initials].filter(Boolean).join(" · "), href: `/tasks/${e.entityId}` } : list("/tasks?tab=all");
  }
}
