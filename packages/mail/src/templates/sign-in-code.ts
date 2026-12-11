// The portal's sign-in code (PORTAL-01). Says what the code is for and how long
// it works, and nothing about the person. Design board: "Sign-in code".
import type { Template } from "../render.ts";

export const signInCode: Template<{ code: string; minutes: number }> = {
  id: "sign-in-code",
  audience: "family",
  build: ({ code, minutes }, w, brand) => ({
    subject: w.signInCode.subject(code),
    preheader: w.signInCode.preheader(minutes),
    blocks: [
      { kind: "heading", text: w.signInCode.heading },
      { kind: "ticket", value: code, note: w.signInCode.note(minutes) },
      { kind: "paragraph", text: w.signInCode.ignore, muted: true },
    ],
    why: w.signInCode.why(brand.name),
  }),
};
