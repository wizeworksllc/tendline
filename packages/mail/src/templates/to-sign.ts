// Something waits for a portal signer (PORTAL-03). Never says what the document
// is or whose it is. Design board: "Something to sign".
import type { Template } from "../render.ts";

export const toSign: Template<{ link: string; from: string | null }> = {
  id: "to-sign",
  audience: "family",
  build: ({ link, from }, w, brand) => ({
    subject: w.toSign.subject,
    preheader: w.toSign.preheader(brand.name),
    blocks: [
      { kind: "heading", text: w.toSign.subject },
      { kind: "paragraph", text: w.toSign.lede(from, brand.name) },
      { kind: "button", label: w.toSign.button, href: link },
      { kind: "paragraph", text: w.toSign.signIn, muted: true },
    ],
    why: w.toSign.why,
  }),
};
