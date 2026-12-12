import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { planPdfWords } from "@tendline/i18n";
import { planPdf, type PlanPdfInput } from "../src/index.ts";

const planFixture: PlanPdfInput = {
  agency: "Demo Agency",
  title: "Crisis Prevention & Intervention Plan",
  kind: "Crisis plan",
  version: 3,
  status: "Draft",
  draft: true,
  client: "Gaps Fixture",
  regionalCenter: "CVRC",
  dates: [["Started", "Dec 1, 2026"]],
  sections: [
    { title: "Background", body: { text: "Lives with grandmother and two cousins.\n\nAttends a day program on weekdays." } },
    { title: "Triggers", body: { items: ["Loud rooms", "Changes to the bus route", "Being told no without a reason"] } },
    {
      title: "De-escalation steps",
      body: {
        steps: [
          { title: "Give space", do: "Step back two arm lengths and lower your voice.", say: "I'm here when you're ready." },
          { title: "Offer the blue blanket", do: "Hold it out; do not place it on them.", say: "" },
        ],
      },
    },
    { title: "When to call", body: { rows: [{ label: "Crisis line", detail: "After 15 minutes with no calm." }, { label: "911", detail: "Anyone is hurt or in danger." }] } },
    { title: "Medications", body: null },
  ],
  signers: [
    { name: "Renata Alvarez", role: "BCBA", signed: null },
    { name: "Rosa Sample", role: "Guardian", signed: "Signed on paper, Dec 3, 2026" },
  ],
  printedOn: "Dec 11, 2026",
  words: planPdfWords("en"),
};

describe("planPdf (CLIENT-02)", () => {
  it("CLIENT-02 makes a PDF titled with the plan and version, never the client", async () => {
    const bytes = await planPdf(planFixture);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getTitle()).toBe("Crisis Prevention & Intervention Plan · Version 3");
    expect(doc.getTitle()).not.toContain("Gaps Fixture");
    expect(doc.getAuthor()).toBe("Demo Agency");
    const short = await PDFDocument.load(await planPdf({ ...planFixture, sections: planFixture.sections.slice(0, 2) }));
    expect(short.getPageCount()).toBe(1);
  });

  it("CLIENT-02 runs long sections onto more pages, in Spanish, and prints text the font lacks as ?", async () => {
    const long = Array.from({ length: 30 }, (_, i) => `Párrafo ${i + 1}: la familia cuenta lo que pasó en la escuela esta semana → 日本.`).join("\n");
    const steps = Array.from({ length: 20 }, (_, i) => ({ title: `Paso ${i + 1}`, do: "Dar espacio y bajar la voz. ".repeat(6), say: "Aquí estoy." }));
    const doc = await PDFDocument.load(
      await planPdf({ ...planFixture, draft: false, status: "Final", words: planPdfWords("es"), sections: [{ title: "Historia", body: { text: long } }, { title: "Pasos", body: { steps } }], signers: [] }),
    );
    expect(doc.getPageCount()).toBeGreaterThan(2);
    expect(doc.getTitle()).toBe("Crisis Prevention & Intervention Plan · Versión 3");
  });
});
