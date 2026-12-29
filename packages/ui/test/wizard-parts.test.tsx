// PLAT-08 D-174: a step-by-step page. "Step 2 of 4: name", done steps go back, later ones do not, Back and one button
// that names the next step, problems in a page note, and a last step with Change for each part.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { wizardParts } from "@tendline/i18n";
import { WizardDone, WizardFoot, WizardProblems, WizardReview, WizardSteps, WizardTitle } from "../src/components/wizard-parts/wizard-parts";

const w = wizardParts.en;
const STEPS = ["Choose what", "Upload the file", "Check rows", "Check and import"];
const Link = ({ href, className, children }: { href: string; className?: string; children: ReactNode }) => <a href={href} className={className}>{children}</a>;

describe("PLAT-08 D-174 step-by-step parts", () => {
  it("PLAT-08 the title says which step, by number and name", () => {
    const out = renderToStaticMarkup(<WizardTitle title="Import individuals" steps={STEPS} at={1} words={w} />);
    expect(out).toContain("<h1");
    expect(out).toContain("Step 2 of 4: Upload the file");
  });

  it("PLAT-08 a done step links back, the current one is marked, a later one is not a link", () => {
    const out = renderToStaticMarkup(<WizardSteps steps={STEPS} at={2} go={{ href: (i) => `/import?step=${i}`, link: Link }} words={w} />);
    expect(out.match(/<a /g)).toHaveLength(2);
    expect(out).toContain('href="/import?step=0"');
    expect(out).not.toContain('href="/import?step=3"');
    expect(out.match(/aria-current="step"/g)).toHaveLength(1);
    expect(out.match(/data-content="✓"/g)).toHaveLength(2);
  });

  it("PLAT-08 Back, the saved time, and one button that names the next step; the first step has no Back", () => {
    const out = renderToStaticMarkup(<WizardFoot onBack={() => {}} saved="2:14 PM" next={<button type="button">{w.next("Check rows")}</button>} words={w} />);
    expect(out).toContain(">Back<");
    expect(out).toContain("Saved as a draft at 2:14 PM");
    expect(out).toContain("Next: Check rows");
    const first = renderToStaticMarkup(<WizardFoot next={<button type="button">{w.next("Upload the file")}</button>} words={w} />);
    expect(first).not.toContain(">Back<");
    // With no Back, Next takes the whole width on a phone instead of half.
    expect(first).toContain("gap-4 max-sm:hidden");
    expect(out).toContain("gap-4 max-sm:flex-1");
  });

  it("PLAT-08 D-158: problems are a page note that says how many, never the dark pill", () => {
    const out = renderToStaticMarkup(<WizardProblems count={1} words={w} />);
    expect(out).toContain("page-note");
    expect(out).toContain('role="alert"');
    expect(out).toContain("1 thing needs a fix before you go on");
    expect(out).not.toContain("notice-pill");
    expect(renderToStaticMarkup(<WizardProblems count={0} words={w} />)).toBe("");
  });

  it("PLAT-08 the last step lists each part with Change, and the end says what happened", () => {
    const out = renderToStaticMarkup(<WizardReview parts={[{ title: "The file", step: 1, rows: [["File", "people.csv"]] }, { title: "Rows", step: 2, rows: [["Added", "42"]] }]} go={{ href: (i) => `/import?step=${i}`, link: Link }} words={w} />);
    expect(out.match(/>Change</g)).toHaveLength(2);
    expect(out).toContain('href="/import?step=2"');
    const done = renderToStaticMarkup(<WizardDone title="42 individuals were imported" actions={<a href="/individuals">Open Individuals</a>} />);
    expect(done).toContain("42 individuals were imported");
    expect(done).toContain("card");
  });

  it("PLAT-08 PLAT-01 inside the sign-in frame the end has no card of its own and its title is the page heading", () => {
    const bare = renderToStaticMarkup(<WizardDone bare title="Two-step sign-in is on" actions={<button type="button">Continue</button>} />);
    expect(bare).toContain("<h1");
    expect(bare).not.toContain('class="card');
  });

  it("PLAT-08 the Spanish words have the same shape", () => {
    expect(Object.keys(wizardParts.es).sort()).toEqual(Object.keys(wizardParts.en).sort());
    expect(wizardParts.es.stepOf(2, 4, "Subir el archivo")).toBe("Paso 2 de 4: Subir el archivo");
  });
});
