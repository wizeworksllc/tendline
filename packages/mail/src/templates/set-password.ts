// The link a new staff member (or one who forgot) uses to set a password.
import type { Template } from "../render.ts";

export const setPassword: Template<{ link: string; hours: number; reset?: boolean }> = {
  id: "set-password",
  audience: "staff",
  // PLAT-01: someone who already has a password asked for a new one; an invitation is the first.
  build: ({ link, hours, reset }, w, brand) => ({
    subject: reset ? w.setPassword.resetSubject : w.setPassword.subject,
    preheader: w.setPassword.preheader(hours),
    blocks: [
      { kind: "heading", text: reset ? w.setPassword.resetHeading : w.setPassword.heading },
      { kind: "paragraph", text: reset ? w.setPassword.resetLede(brand.name) : w.setPassword.lede(brand.name) },
      { kind: "button", label: w.setPassword.button, href: link },
      { kind: "paragraph", text: w.setPassword.note(hours), muted: true },
    ],
    why: w.setPassword.why,
  }),
};
