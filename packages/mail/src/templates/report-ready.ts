// DASH-05: a report someone asked for is ready to read. The email names the
// report and links to it; it never holds the report's numbers or a client.
import type { ReportEmailEvery, ReportName } from "@tendline/contracts";
import type { Template } from "../render.ts";

export const reportReady: Template<{ report: ReportName; every: ReportEmailEvery; link: string }> = {
  id: "report-ready",
  audience: "staff",
  build: ({ report, every, link }, w) => ({
    subject: w.reportReady.subject(report),
    preheader: w.reportReady.preheader,
    blocks: [
      { kind: "heading", text: w.reportReady.heading(report) },
      { kind: "paragraph", text: w.reportReady.lede },
      { kind: "button", label: w.reportReady.button, href: link },
    ],
    why: w.reportReady.why(every),
  }),
};
