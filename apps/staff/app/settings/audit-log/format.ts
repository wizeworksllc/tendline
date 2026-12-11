// PLAT-03: an audit entry in words. Client data shows as initials only.
import type { AuditEntry, LocalTime, ReportName, WebsiteBlockKind } from "@tendline/contracts";
import { REPORTS } from "@tendline/contracts";
import { formatShortDay } from "@/lib/format";
import { clock, shiftDay } from "@/lib/visits";
import { words } from "@/lib/words";

/** "Today 9:42 AM", "Yesterday 4:15 PM", or "Dec 7, 4:15 PM". */
export function when(at: LocalTime, today: string): string {
  if (at.day === today) return `Today ${clock(at.time)}`;
  if (at.day === shiftDay(today, -1)) return `Yesterday ${clock(at.time)}`;
  return `${formatShortDay(at.day)}, ${clock(at.time)}`;
}

/** The action in words. A visit's check-in and check-out come from the field app as status changes. */
export function actionText(e: AuditEntry): string {
  if (e.entity === "visit" && e.action === "update") {
    if (e.detail.status === "in_progress") return "Checked in";
    if (e.detail.status === "submitted") return "Checked out";
  }
  return words.auditAction[e.action];
}

/** Who did it: the person, Tendline support or the system. */
export function who(e: AuditEntry): string {
  if (e.actor) return e.actor.name;
  return e.source === "console" ? "Tendline support" : "System";
}

/** The settings page that changes these agency settings fields. Entries from before fields were kept are the holiday rule. */
function settingsPage(fields: string[]): string {
  if (fields.some((f) => f.startsWith("mileage"))) return "/settings/mileage";
  // WEB-07: the website footer's own details.
  if (fields.some((f) => f === "publicEmail" || f === "phoneHours" || f === "tagline" || f === "bcbaCertificate" || f === "serviceZips")) return "/settings/website";
  if (fields.length && !fields.includes("holidaysLowerTargets")) return "/settings/general";
  return "/settings/holidays";
}

const isReport = (r: string | undefined): r is ReportName => REPORTS.includes(r as ReportName);

/** What the entry is about, and where to open it. */
export function what(e: AuditEntry): { text: string; href: string | null } {
  const kind = words.auditEntity[e.entity];
  const initials = e.client?.initials;
  const list = (href: string) => ({ text: `${kind} list${e.detail.count !== undefined ? ` (${e.detail.count})` : ""}`, href });
  switch (e.entity) {
    case "session":
      return { text: e.action === "break_glass" ? `Read access. Reason: ${e.detail.reason ?? "not given"}` : "Signed in", href: null };
    case "report":
      return isReport(e.detail.report) ? { text: `${kind}: ${words.report[e.detail.report]}`, href: `/reports/${e.detail.report}` } : { text: kind, href: "/reports" };
    case "client":
      return e.client ? { text: `${kind} ${initials}`, href: `/clients/${e.client.id}` } : list("/clients");
    case "visit":
      return e.entityId ? { text: `${kind} · ${initials ?? "client removed"}`, href: `/visits/${e.entityId}` } : list("/visits");
    case "plan":
      return e.entityId ? { text: `${kind} · ${initials ?? "client removed"}`, href: `/plans/${e.entityId}` } : list("/plans");
    case "authorization":
    case "crisis_call":
      return e.client ? { text: `${kind} · ${initials}`, href: `/clients/${e.client.id}` } : list(e.entity === "crisis_call" ? "/crisis/calls" : "/clients");
    case "referral":
      return e.entityId ? { text: `${kind} · ${e.name ?? "removed"}`, href: `/referrals?referral=${e.entityId}` } : list("/referrals");
    case "staff":
    case "hour_target":
      return e.entityId ? { text: `${kind} · ${e.name ?? "removed"}`, href: `/staff/${e.entityId}` } : list("/staff");
    case "credential":
      return { text: `${kind} · ${e.name ?? "staff member"}`, href: null };
    case "invoice":
      return { text: e.name ? `${kind} · ${e.name}` : e.detail.list ? `${kind} list` : kind, href: "/billing" };
    case "pay_period":
      return e.entityId ? { text: kind, href: `/billing/payroll/${e.entityId}` } : list("/billing/payroll");
    case "customer":
      return e.entityId ? { text: kind, href: `/billing/private-pay/customers/${e.entityId}` } : list("/billing/private-pay/customers");
    case "private_invoice":
      return e.entityId ? { text: kind, href: `/billing/private-pay/${e.entityId}` } : list("/billing/private-pay");
    case "facility":
      return { text: `${kind} · ${e.name ?? "removed"}`, href: e.entityId ? `/settings/facilities/${e.entityId}` : "/settings/facilities" };
    case "facility_session":
      return { text: `${kind} · ${e.name ?? "removed"}`, href: "/settings/facilities" };
    case "regional_center":
      return { text: `${kind} · ${e.name ?? "removed"}`, href: e.entityId ? `/settings/regional-centers/${e.entityId}` : null };
    case "content":
      return { text: `${kind} · ${e.name ?? "removed"}`, href: e.entityId ? `/library/${e.entityId}` : "/library" };
    case "vendor_service":
      return { text: `${kind} · ${e.name ?? "removed"}`, href: null };
    case "holiday":
      return { text: e.name ? `${kind} · ${e.name}` : e.entityId ? `${kind}, since removed` : "Holidays", href: "/settings/holidays" };
    case "agency_settings":
      return { text: kind, href: settingsPage(e.detail.fields ?? []) };
    case "on_call":
      return { text: kind, href: "/crisis" };
    case "note_template":
      return { text: kind, href: "/settings/note-templates" };
    case "site_image":
      return { text: kind, href: "/settings/website" };
    case "website_team":
      return { text: `${kind} · ${e.name ?? "staff member"}`, href: "/settings/website" };
    case "website_block":
      return { text: `${kind} · ${words.websiteBlock[e.detail.kind as WebsiteBlockKind] ?? "order"}`, href: "/settings/website" };
    case "job_opening":
      return { text: `${kind} · ${e.name ?? "since removed"}`, href: "/settings/website" };
    case "audit_log":
      return { text: kind, href: null };
    case "tenant_data":
      return { text: kind, href: "/settings/data-export" };
    case "card":
      // CLIENT-04: the card code, never its token.
      return e.client ? { text: [kind, e.detail.card, initials].filter(Boolean).join(" · "), href: `/clients/${e.client.id}/card` } : { text: kind, href: null };
    case "support_access":
      // TEN-10: who from Tendline, why, and until when; or that it ended.
      return { text: e.detail.event === "ended" ? `${kind} ended` : [kind, e.detail.operator, e.detail.reason, e.detail.ticket].filter(Boolean).join(" · "), href: null };
    case "team_member":
      return e.client ? { text: `${kind} · ${initials}`, href: `/clients/${e.client.id}/team` } : { text: kind, href: null };
    case "contact":
      return e.client ? { text: `${kind} · ${initials}`, href: `/clients/${e.client.id}/contacts` } : { text: kind, href: null };
    case "document":
      return e.client ? { text: `${kind} · ${initials}`, href: `/clients/${e.client.id}/documents` } : { text: kind, href: null };
    case "course":
      return { text: e.detail.lesson ? `${kind} · lesson ${e.detail.lesson}${initials ? ` · ${initials}` : ""}` : kind, href: e.entityId ? `/training/${e.entityId}` : "/training" };
    case "enrollment": {
      const step = e.detail.certificate ? "certificate" : e.detail.completed ? "course finished" : e.detail.lesson ? `lesson ${e.detail.lesson} done` : e.detail.ended ? "taken back" : null;
      const text = [kind, step, initials].filter(Boolean).join(" · ");
      return { text, href: e.detail.course ? `/training/${e.detail.course}` : e.client ? `/clients/${e.client.id}/contacts` : null };
    }
  }
}
