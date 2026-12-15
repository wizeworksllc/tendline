import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { callForHelpWords } from "@tendline/i18n";
import { CallForHelp } from "../src/components/call-for-help/call-for-help";

// CRISIS-01, PORTAL-02: the "Call for help" card on a crisis plan and on the portal's Help page (page review P13).

const t = callForHelpWords.en;

describe("Call for help card (CRISIS-01)", () => {
  it("CRISIS-01 names the action in the button and puts the crisis line's number under it, with 911 beside it", () => {
    const html = renderToStaticMarkup(<CallForHelp crisisLine="(559) 555-0199" people={[]} t={t} />);
    expect(html).toContain('href="tel:5595550199"');
    expect(html).toMatch(/<span>Call crisis line<\/span><span[^>]*>\(559\) 555-0199<\/span>/);
    expect(html).toContain('href="tel:911"');
    expect(html).toContain("Call 911");
  });

  it("PORTAL-02 Help adds its note under the heading and stretches the card to the row", () => {
    const html = renderToStaticMarkup(<CallForHelp crisisLine={null} people={[]} note="Call 911 in an emergency." className="h-full" t={t} />);
    expect(html).toMatch(/^<div class="[^"]*\bh-full\b/);
    expect(html).toContain("Call 911 in an emergency.");
    // With no crisis line on record the card says so and keeps 911.
    expect(html).toContain(t.noCrisisLine);
    expect(html).toContain('href="tel:911"');
  });
});
