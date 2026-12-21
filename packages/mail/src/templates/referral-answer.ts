// The answer to a referral, for the Service Coordinator who sent it (REF-05,
// D-117): accepted, on the waitlist, or declined. The reference and the
// agency's phone number, never the person's name, the reason or a note.
import type { Template } from "../render.ts";

export const referralAnswer: Template<{ reference: string; outcome: "accepted" | "waitlisted" | "declined"; phone: string | null }> = {
  id: "referral-answer",
  audience: "partner",
  build: ({ reference, outcome, phone }, w) => {
    const words = w.referralAnswer[outcome];
    return {
      subject: words.subject(reference),
      preheader: words.lede,
      blocks: [
        { kind: "heading", text: words.heading },
        { kind: "ticket", value: reference, note: w.referralAnswer.note },
        { kind: "paragraph", text: words.lede },
        ...(phone ? [{ kind: "paragraph" as const, text: words.call(phone) }] : []),
      ],
      why: w.referralAnswer.why,
    };
  },
};
