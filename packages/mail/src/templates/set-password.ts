// The link a new staff member (or one who forgot) uses to set a password.
import type { Template } from "../render.ts";

export const setPassword: Template<{ link: string; hours: number }> = {
  id: "set-password",
  audience: "staff",
  build: ({ link, hours }, w, brand) => ({
    subject: w.setPassword.subject,
    preheader: w.setPassword.preheader(hours),
    blocks: [
      { kind: "heading", text: w.setPassword.heading },
      { kind: "paragraph", text: w.setPassword.lede(brand.name) },
      { kind: "button", label: w.setPassword.button, href: link },
      { kind: "paragraph", text: w.setPassword.note(hours), muted: true },
    ],
    why: w.setPassword.why,
  }),
};
