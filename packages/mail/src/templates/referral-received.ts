// The website referral form's receipt to the referring coordinator (REF-01).
// The reference and the reply deadline, never the person referred. Design
// board: "Referral received". Times are on the agency's clock, with its zone
// named (D-26).
import type { Template } from "../render.ts";

export const referralReceived: Template<{ reference: string; received: string; due: string; site: string; canReply: boolean }> = {
  id: "referral-received",
  audience: "partner",
  build: ({ reference, received, due, site, canReply }, w) => ({
    subject: w.referralReceived.subject(reference),
    preheader: w.referralReceived.preheader(due),
    blocks: [
      { kind: "heading", text: w.referralReceived.heading },
      { kind: "ticket", value: reference, note: w.referralReceived.note },
      {
        kind: "rows",
        rows: [
          [w.referralReceived.received, received],
          [w.referralReceived.replyBy, due],
        ],
      },
      ...(canReply ? [{ kind: "paragraph" as const, text: w.referralReceived.addMore, muted: true }] : []),
    ],
    why: w.referralReceived.why(site),
  }),
};
