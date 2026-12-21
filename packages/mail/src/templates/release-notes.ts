// REL-06: what changes in a release, sent by an operator to the agency's
// project lead before the release. The notes only: no client, no staff, and no
// link, since the app shows the same list under What's new once it is live.
import type { ReleaseNoteWords } from "@tendline/contracts";
import type { Template } from "../render.ts";

export interface ReleaseNotesData {
  agency: string;
  version: string;
  notes: Array<{ en: ReleaseNoteWords; es: ReleaseNoteWords }>;
}

export const releaseNotes: Template<ReleaseNotesData> = {
  id: "release-notes",
  audience: "staff",
  fromTendline: true,
  build: (d, w) => ({
    subject: w.releaseNotes.subject,
    preheader: w.releaseNotes.preheader(d.notes.length),
    blocks: [
      { kind: "heading", text: w.releaseNotes.heading },
      { kind: "paragraph", text: w.releaseNotes.lede(d.agency) },
      { kind: "items", items: d.notes.map((n) => n[w.releaseNotes.language]) },
      { kind: "paragraph", text: w.releaseNotes.after },
    ],
    why: w.releaseNotes.why(d.agency, d.version),
  }),
};
