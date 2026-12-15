// PORTAL-04: the Add a shift form renders. A field hint outside its Field made Base UI throw, so the page never loaded.
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/shifts/actions", () => ({ addShift: vi.fn() }));
const { ShiftForm } = await import("@/app/shifts/new/shift-form");

describe("add a shift", () => {
  it("PORTAL-04 renders the form with its end-time hint", () => {
    const html = renderToStaticMarkup(
      <ShiftForm lang="en" people={[{ id: "p1", name: "Kou Xiong" }]} facilities={[{ id: "f1", name: "Sunrise Group Home" }]} day="2026-12-20" />,
    );
    expect(html).toContain("Kou Xiong");
    expect(html).toContain('type="time"');
  });
});
