// Tells the agency that a visitor sent a message from its website's contact
// page (WEB-16). Nothing the visitor typed, not even their name: they could
// write anything there. The message stays in the app, under Messages.
import type { Template } from "../render.ts";

export const newMessage: Template<{ link: string | null }> = {
  id: "new-message",
  audience: "staff",
  build: ({ link }, w) => ({
    subject: w.newMessage.subject,
    preheader: w.newMessage.preheader,
    blocks: [
      { kind: "heading", text: w.newMessage.heading },
      { kind: "paragraph", text: w.newMessage.lede },
      ...(link ? [{ kind: "button" as const, label: w.newMessage.open, href: link }] : []),
    ],
    why: w.newMessage.why,
  }),
};
