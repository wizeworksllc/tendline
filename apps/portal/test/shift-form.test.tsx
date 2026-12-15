// PORTAL-04: the Add a shift form renders. A field hint outside its Field made Base UI throw, so the page never loaded.
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ToastProvider } from "@wizeworks/silicaui-react";

vi.mock("@/app/shifts/actions", () => ({ addShift: vi.fn(), changeShift: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
const { ShiftForm } = await import("@/app/shifts/new/shift-form");

const people = [
  { id: "p1", name: "Kou Xiong" },
  { id: "p2", name: "Lia Moss" },
];
const facilities = [{ id: "f1", name: "Sunrise Group Home" }];
const render = (node: React.ReactNode) => renderToStaticMarkup(<ToastProvider>{node}</ToastProvider>);

describe("add or change a shift", () => {
  it("PORTAL-04 renders the form with its end-time hint and Add shift", () => {
    const html = render(<ShiftForm lang="en" people={people} facilities={facilities} day="2026-12-20" />);
    expect(html).toContain("Kou Xiong");
    expect(html).toContain('type="time"');
    expect(html).toContain("Add shift");
  });

  it("PORTAL-04 Change fills the form in from the shift and saves it", () => {
    const shift = { id: "s1", personId: "p2", name: "Lia Moss", facilityId: "f1", start: { day: "2026-12-16", time: "15:00" }, end: { day: "2026-12-16", time: "23:00" } };
    const html = render(<ShiftForm lang="en" people={people} facilities={facilities} day="2026-12-14" shift={shift} />);
    expect(html).toMatch(/<option value="p2" selected="">Lia Moss<\/option>/);
    expect(html).toContain('value="15:00"');
    expect(html).toContain('value="23:00"');
    expect(html).toContain("Save shift");
    expect(html).not.toContain("Add shift");
  });
});
