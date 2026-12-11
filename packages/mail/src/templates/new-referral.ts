// Tells the agency's intake inbox that a referral came in from its website
// (REF-01). The reference and the reply deadline only: who it is for stays in
// the app.
import type { Template } from "../render.ts";

export const newReferral: Template<{ reference: string; due: Date; zone: string; link: string | null }> = {
  id: "new-referral",
  audience: "staff",
  build: ({ reference, due, zone, link }, w) => ({
    subject: w.newReferral.subject(reference),
    preheader: w.newReferral.preheader(w.when(due, zone)),
    blocks: [
      { kind: "heading", text: w.newReferral.heading },
      { kind: "ticket", value: reference, note: w.newReferral.note },
      { kind: "rows", rows: [[w.newReferral.replyBy, w.when(due, zone)]] },
      { kind: "paragraph", text: w.newReferral.lede },
      ...(link ? [{ kind: "button" as const, label: w.newReferral.open, href: link }] : []),
    ],
    why: w.newReferral.why,
  }),
};
