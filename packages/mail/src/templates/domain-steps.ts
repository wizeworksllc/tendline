// TEN-02: the steps to connect one of the agency's web addresses, sent to
// whoever looks after its DNS ("Send to IT"). The address and the records to
// add, nothing else: no client, no staff list, no sign-in link.
import type { DomainRecord } from "@tendline/contracts";
import type { Template } from "../render.ts";

export interface DomainStepsData {
  agency: string;
  host: string;
  records: DomainRecord[];
}

export const domainSteps: Template<DomainStepsData> = {
  id: "domain-steps",
  audience: "partner",
  build: (d, w) => ({
    subject: w.domainSteps.subject(d.agency),
    preheader: w.domainSteps.preheader(d.host),
    blocks: [
      { kind: "heading", text: w.domainSteps.heading(d.host) },
      { kind: "paragraph", text: w.domainSteps.lede(d.agency, d.host) },
      { kind: "steps", items: w.domainSteps.steps(d.records.length) },
      { kind: "rows", rows: d.records.map((r): [string, string] => [w.domainSteps.record(r.type, r.name), r.value]) },
      { kind: "paragraph", text: d.records.map((r) => w.domainSteps.fullName(r.fqdn)).join(" · "), muted: true },
      { kind: "paragraph", text: w.domainSteps.after },
    ],
    why: w.domainSteps.why(d.agency),
  }),
};
