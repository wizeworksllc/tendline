// CONTENT-07: something new for a family member or facility contact in the
// portal. Says only who it is from: never the item's title, its kind or a client.
import type { Template } from "../render.ts";

interface ContentNewData {
  link: string;
}

export const contentNew: Template<ContentNewData> = {
  id: "content-new",
  audience: "family",
  build: ({ link }, w, brand) => ({
    subject: w.contentNew.subject(brand.name),
    preheader: w.contentNew.preheader,
    blocks: [
      { kind: "heading", text: w.contentNew.heading },
      { kind: "paragraph", text: w.contentNew.lede(brand.name) },
      { kind: "button", label: w.contentNew.button, href: link },
      { kind: "paragraph", text: w.contentNew.signIn, muted: true },
    ],
    why: w.contentNew.why(brand.name),
  }),
};
