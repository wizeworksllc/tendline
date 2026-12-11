import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { certificateWords, LOCALES } from "@tendline/i18n";
import { certificateCode, certificatePdf, type CertificatePdfInput } from "../src/index.ts";

const base: CertificatePdfInput = {
  agency: "Demo Agency",
  person: "Rosa Sample",
  course: "Parent training",
  lessons: 4,
  completedOn: "2026-12-10",
  code: "264D395A",
  locale: LOCALES.en,
  words: certificateWords("en"),
};

describe("certificatePdf (LMS-03)", () => {
  it("LMS-03 makes one landscape page titled with the course", async () => {
    const doc = await PDFDocument.load(await certificatePdf(base));
    expect(doc.getPageCount()).toBe(1);
    const { width, height } = doc.getPage(0).getSize();
    expect(width).toBeGreaterThan(height);
    expect(doc.getTitle()).toBe("Certificate of completion · Parent training");
    expect(doc.getAuthor()).toBe("Demo Agency");
  });

  it("LMS-03 prints in Spanish, and a long name or course still fits on one page", async () => {
    const doc = await PDFDocument.load(
      await certificatePdf({
        ...base,
        person: "María José Hernández-Villanueva de la Cruz Fernández",
        course: "Cómo ayudar en un momento difícil: señales de aviso, calma y opciones para la familia en casa y en la comunidad",
        locale: LOCALES.es,
        words: certificateWords("es"),
      }),
    );
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toMatch(/^Certificado de finalización · Cómo ayudar/);
  });

  it("LMS-03 the code is the first eight characters of the assignment ID, in capitals", () => {
    expect(certificateCode("264d395a-eb5a-4bbf-b278-230ba44283df")).toBe("264D395A");
  });
});
