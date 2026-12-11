// Tells an agency's Owners that Tendline support can see its data (TEN-10,
// D-32). Sent by Tendline as itself. Design board: "Break-glass notice".
import type { Template } from "../render.ts";

export interface SupportAccessData {
  operator: string;
  approvedBy: string;
  write: boolean;
  reason: string;
  ticket: string | null;
  /** When it ends; shown on the agency's clock with the zone named. */
  until: Date;
  zone: string;
  /** The agency's audit log in its staff app, when it has an address. */
  auditLog: string | null;
}

export const supportAccess: Template<SupportAccessData> = {
  id: "support-access",
  audience: "staff",
  fromTendline: true,
  build: (d, w) => ({
    subject: w.supportAccess.subject,
    preheader: w.supportAccess.preheader(w.when(d.until, d.zone)),
    badge: d.ticket,
    blocks: [
      { kind: "heading", text: w.supportAccess.heading(d.write) },
      { kind: "paragraph", text: w.supportAccess.lede(d.operator, d.write) },
      {
        kind: "rows",
        rows: [
          [w.supportAccess.who, d.operator],
          [w.supportAccess.approvedBy, d.approvedBy],
          [w.supportAccess.access, d.write ? w.supportAccess.readWrite : w.supportAccess.read],
          [w.supportAccess.reason, d.reason],
          [w.supportAccess.ends, w.when(d.until, d.zone)],
        ],
      },
      ...(d.auditLog ? [{ kind: "button" as const, label: w.supportAccess.button, href: d.auditLog }] : []),
      { kind: "paragraph", text: w.supportAccess.unexpected, muted: true },
    ],
    why: w.supportAccess.why,
  }),
};
