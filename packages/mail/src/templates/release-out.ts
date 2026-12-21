// REL-19: a release is live, told to the people who run the office. The notes
// only: no client and no staff. Changes for other people come last, so the
// office can tell consultants and families about them.
import type { ReleaseNoteWords } from "@tendline/contracts";
import type { Template } from "../render.ts";

type Words = { en: ReleaseNoteWords; es: ReleaseNoteWords };

export interface ReleaseOutData {
  /** Changes to pages the reader uses. */
  forYou: Words[];
  /** Changes only other people see. */
  others: Words[];
  link: string;
}

export const releaseOut: Template<ReleaseOutData> = {
  id: "release-out",
  audience: "staff",
  build: (d, w) => {
    const items = (notes: Words[]) => ({ kind: "items" as const, items: notes.map((n) => n[w.releaseNotes.language]) });
    const count = d.forYou.length + d.others.length;
    return {
      subject: w.releaseOut.subject(count),
      preheader: (d.forYou[0] ?? d.others[0])![w.releaseNotes.language].title,
      blocks: [
        { kind: "heading", text: w.releaseOut.heading },
        { kind: "paragraph", text: w.releaseOut.lede },
        ...(d.forYou.length ? [items(d.forYou)] : []),
        ...(d.others.length ? [{ kind: "paragraph" as const, text: w.releaseOut.others }, items(d.others)] : []),
        { kind: "button", label: w.releaseOut.button, href: d.link },
      ],
      why: w.releaseOut.why,
    };
  },
};
