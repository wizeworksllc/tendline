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
    preheader: w.domainSteps.preheader(d.host, d.records.length),
    blocks: [
      { kind: "heading", text: w.domainSteps.heading(d.host) },
      { kind: "paragraph", text: w.domainSteps.lede(d.agency, d.host) },
      { kind: "steps", items: w.domainSteps.steps(d.records.length) },
      // One block a record, numbered, each field on its own line so it copies whole.
      ...d.records.map((r, i) => ({
        kind: "record" as const,
        title: w.domainSteps.recordOf(i + 1, d.records.length),
        fields: [
          { label: w.domainSteps.type, value: r.type },
          { label: w.domainSteps.name, value: r.name },
          { label: w.domainSteps.fullName, value: r.fqdn },
          { label: w.domainSteps.value, value: r.value },
        ],
      })),
      { kind: "paragraph", text: w.domainSteps.after(d.records.length) },
    ],
    why: w.domainSteps.why(d.agency),
  }),
};
