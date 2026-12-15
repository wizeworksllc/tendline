// Tells WizeWorks that an agency asked for a walkthrough on tendline.app
// (MKT-07). Sent by Tendline as itself; a reply goes to the person who asked.
// Contact details only: the message they wrote stays in the console, which the
// button opens.
import type { Template } from "../render.ts";

export interface WalkthroughRequestData {
  name: string;
  agency: string;
  email: string;
  phone: string | null;
  /** The console's Walkthroughs page, when the API knows the console's address. */
  link: string | null;
}

export const walkthroughRequest: Template<WalkthroughRequestData> = {
  id: "walkthrough-request",
  audience: "partner",
  fromTendline: true,
  build: (d, w) => ({
    subject: w.walkthroughRequest.subject(d.agency),
    preheader: w.walkthroughRequest.preheader,
    blocks: [
      { kind: "heading", text: w.walkthroughRequest.heading },
      { kind: "paragraph", text: w.walkthroughRequest.lede(d.name, d.agency) },
      {
        kind: "rows",
        rows: [
          [w.walkthroughRequest.name, d.name],
          [w.walkthroughRequest.agency, d.agency],
          [w.walkthroughRequest.email, d.email],
          ...(d.phone ? [[w.walkthroughRequest.phone, d.phone] as [string, string]] : []),
        ],
      },
      ...(d.link ? [{ kind: "button" as const, label: w.walkthroughRequest.button, href: d.link }] : []),
      { kind: "paragraph", text: w.walkthroughRequest.next },
    ],
    why: w.walkthroughRequest.why,
  }),
};
