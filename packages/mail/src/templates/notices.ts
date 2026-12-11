// The notice digest (PLAT-04): how many new notices and where to read them.
// No client, no record and no kind of notice.
import type { Template } from "../render.ts";

export const notices: Template<{ count: number; link: string }> = {
  id: "notices",
  audience: "staff",
  build: ({ count, link }, w) => ({
    subject: w.notices.subject(count),
    preheader: w.notices.preheader,
    blocks: [
      { kind: "heading", text: w.notices.heading(count) },
      { kind: "button", label: w.notices.button, href: link },
    ],
    why: w.notices.why,
  }),
};
