import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

/** What a record header holds, from its actions to the alerts under it. */
const headerButtons = (source: string) => source.slice(source.indexOf("actions={"), source.indexOf("{v.late && ("));

/** D-131, the record page standard: breadcrumb, record header, then the main column and the side column. */
describe("office work records follow the record page standard (D-131)", () => {
  const records = ["app/visits/visit-record.tsx", "app/incidents/[id]/page.tsx", "app/plans/plan-record.tsx", "app/referrals/[id]/page.tsx"];

  it.each(records)("VISIT-01 QA-01 CLIENT-02 REF-04 D-131 %s is an article with the shared breadcrumb, header and columns", (file) => {
    const page = read(file);
    expect(page).toMatch(/<article aria-labelledby="[a-z]+-title" className=\{?["`]flex flex-col gap-6/);
    expect(page).toContain("<PageCrumbs");
    expect(page).toContain("<RecordHeader");
    expect(page).toContain("<RecordColumns");
    expect(page).toContain('from "@/components/record-parts"');
    // The parts replace the hand-made ones: no Breadcrumb or header of the page's own.
    expect(page).not.toContain("<Breadcrumb>");
    expect(page).not.toContain("<header");
  });

  it("VISIT-01 D-131 a visit's header holds three buttons at most; the individual opens from its side card", () => {
    const page = read("app/visits/visit-record.tsx");
    const head = headerButtons(page);
    expect(head).not.toContain("openClient");
    expect(head).toMatch(/<MarkMissedDialog[\s\S]*<MoveVisitDialog[\s\S]*<VisitMoreMenu/);
    // The repeat line moved from under the title to the facts beside it.
    expect(page).toMatch(/side = \([\s\S]*t\.repeatsLabel/);
    expect(page).toMatch(/side = \([\s\S]*id="auth"/);
    expect(staffWords("en").visits.record).not.toHaveProperty("openClient");
  });

  it("CLIENT-02 D-131 a plan in signing shows Who signs first in the main column, never twice", () => {
    const page = read("app/plans/plan-record.tsx");
    expect(page).toContain("{signingFirst && <Signers");
    expect(page).toContain("{!signingFirst && <Signers");
    // The sections are one row of jumps at every width, not a list column.
    expect(page).not.toContain("xl:grid-cols-[15rem");
  });

  it("REF-04 D-131 a referral's history shows its Show all link at the section heading", () => {
    const page = read("app/referrals/[id]/page.tsx");
    expect(page).toMatch(/<RecordSection id="history-title" title=\{w\.history\} all=\{events\.length > SHOWN/);
  });
});

/** D-131, the form page standard: one column of sections, the main job at the bottom right, named for what it does. */
describe("the special incident report is a form page (D-131)", () => {
  it("QA-06 D-131 the written report is one column of sections with Save report last", () => {
    const form = read("app/incidents/written-form.tsx");
    expect(form).toContain("<FormColumn>");
    expect(form.match(/<FormSection /g)).toHaveLength(5);
    expect(form).toMatch(/<FormActions>[\s\S]*\{t\.copy\}[\s\S]*\{t\.pdf\}[\s\S]*\{t\.save\}<\/Button>\}\s*<\/FormActions>/);
    expect(form).not.toContain("xl:grid-cols-[minmax(0,1fr)_22rem]");
    expect(staffWords("en").quality.special.report.save).toBe("Save report");
    expect(staffWords("es").quality.special.report.save).toBe("Guardar informe");
  });
});

/** D-131: a dialog's main job names what it does, never Save alone. */
describe("dialog buttons on office work records name the job (D-131)", () => {
  it.each(["en", "es"] as const)("TASK-01 QA-01 MSG-01 D-131 %s: the task, incident and group dialogs never say Save alone", (lang) => {
    const w = staffWords(lang);
    for (const label of [w.work.tasks.save, w.quality.incidents.save, w.chat.save]) expect(label.split(" ").length).toBeGreaterThan(1);
  });
});
