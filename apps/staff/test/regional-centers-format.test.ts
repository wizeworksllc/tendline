import { describe, expect, it } from "vitest";
import { invoiceLine } from "../app/settings/regional-centers/format";
import { staffFormat } from "@tendline/i18n";
import { centsFrom, dollars } from "../lib/format";

describe("Regional Center wording and money (PLAT-07)", () => {
  it("PLAT-07 reads a typed rate as cents, and refuses what is not an amount", () => {
    expect(centsFrom("96.20")).toBe(9620);
    expect(centsFrom("$96.2")).toBe(9620);
    expect(centsFrom("1,250")).toBe(125000);
    expect(centsFrom("abc")).toBeNull();
    expect(centsFrom("9.999")).toBeNull();
    expect(centsFrom("")).toBeNull();
  });

  it("PLAT-07 shows money and calendar dates without shifting a day", () => {
    expect(dollars(9910)).toBe("$99.10");
    expect(staffFormat("en").date("2027-07-01")).toBe("Jul 1, 2027");
  });

  it("NAV-12 PLAT-07 says the invoice line in Spanish", () => {
    expect(invoiceLine("ebilling", ["Kern", "Inyo", "Mono"], "es")).toBe("Factura mensual por DDS eBilling para los condados de Kern, Inyo y Mono");
    expect(invoiceLine("paper", ["Kern"], "es")).toBe("Factura mensual en papel para el condado de Kern");
  });

  it("PLAT-07 says how a center is invoiced and which counties it serves", () => {
    expect(invoiceLine("ebilling", ["Kern", "Inyo", "Mono"], "en")).toBe(
      "Monthly invoice through DDS eBilling for Kern, Inyo, and Mono counties",
    );
    expect(invoiceLine("paper", ["Los Angeles (east)"], "en")).toBe("Monthly paper invoice for Los Angeles (east) county");
    expect(invoiceLine("paper", [], "en")).toBe("Monthly paper invoice");
  });
});
