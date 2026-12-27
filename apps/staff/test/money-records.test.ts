import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

/** D-131, the record page standard: breadcrumb, record header, then the content. */
describe("office money records follow the record page standard (D-131)", () => {
  const records = ["app/billing/[centerId]/page.tsx", "app/billing/payroll/[id]/page.tsx", "app/billing/private-pay/[id]/page.tsx"];

  it.each(records)("BILL-01 PAY-01 BILL-07 D-131 %s uses the shared breadcrumb and record header", (file) => {
    const page = read(file);
    expect(page).toMatch(/<article aria-labelledby="[a-z]+-title" className="flex flex-col gap-page">/);
    expect(page).toContain("<PageCrumbs");
    expect(page).toContain("<RecordHeader");
    expect(page).not.toContain("<Breadcrumb>");
    expect(page).not.toContain("<header");
  });

  it("BILL-01 D-131 D-159 the worksheet shows three numbers, each opening a view, its units in the facts line", () => {
    const page = read("app/billing/[centerId]/page.tsx");
    expect(page).toContain("<ListTiles");
    expect(page.match(/href: viewHref\("(lines|codes|held)"\)/g)).toHaveLength(3);
    // Words typed may be a person's name: they stay in the page.
    expect(page).toContain("<ListSearch>");
    expect(page).not.toContain('name="q"');
    expect(page).toContain("facts={s.worksheet(month, summary)}");
  });

  it("BILL-07 D-131 a private-pay invoice holds three header buttons at most: the PDF moves behind More when the row is full", () => {
    const page = read("app/billing/private-pay/[id]/page.tsx");
    expect(page).toContain("const pdfInMore = pdfShown && edit && (remind || jobs + 1 + (more ? 1 : 0) > 3);");
    expect(page).toContain("<InvoiceMore invoice={i} pdf={pdfInMore ? pdf : undefined} email={emailInMore} />");
    // The lines and payments in the main column, the details and history beside them.
    expect(page).toMatch(/<RecordColumns[\s\S]*main=\{[\s\S]*id="lines-title"[\s\S]*side=\{[\s\S]*id="details-title"[\s\S]*id="history-title"/);
  });

  it.each(["en", "es"] as const)("BILL-07 D-131 %s: the memo dialog's title is a task and its button names the job", (lang) => {
    const w = staffWords(lang).office.ppDialog;
    expect(w.saveMemo.split(" ")).toHaveLength(2);
    expect(w.memoTitle).toMatch(/^(Say|Escribir) /);
  });
});
