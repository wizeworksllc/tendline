// PORTAL-04: the Add a shift form renders. A field hint outside its Field made Base UI throw, so the page never loaded.
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ToastProvider } from "@wizeworks/silicaui-react";

vi.mock("@/app/shifts/actions", () => ({ addShift: vi.fn(), changeShift: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/shifts", useSearchParams: () => new URLSearchParams() }));
const { ShiftForm } = await import("@/app/shifts/new/shift-form");
const { ShiftDialog } = await import("@/app/shifts/shift-dialog");

const people = [
  { id: "p1", name: "Kou Xiong" },
  { id: "p2", name: "Lia Moss" },
];
const facilities = [{ id: "f1", name: "Sunrise Group Home" }];
const render = (node: React.ReactNode) => renderToStaticMarkup(<ToastProvider>{node}</ToastProvider>);

describe("add or change a shift", () => {
  it("PORTAL-04 Who starts empty with Choose a person, so one tap never adds a shift for the wrong person", () => {
    const html = render(<ShiftForm lang="en" people={people} facilities={facilities} day="2026-12-20" view="week" today="2026-12-14" />);
    expect(html).toMatch(/<select[^>]*id="shift-person"/);
    expect(html).toMatch(/<option value="" disabled="" selected="">Choose a person<\/option>/);
    expect(html).not.toMatch(/<option value="p1" selected/);
    expect(html).toMatch(/<label[^>]*for="shift-person"/);
    expect(html).toContain('type="time"');
    expect(html).toContain("Add shift");
  });

  it("PORTAL-04 the line under the times says when the shift really ends, in the field's own hint", () => {
    const html = render(<ShiftForm lang="en" people={people} facilities={facilities} day="2026-12-20" view="week" today="2026-12-14" />);
    expect(html).toContain("Ends Sun, Dec 20, 3:00 PM");
    expect(html).not.toContain("next day");
    expect(html).not.toContain("An end time before the start time");
  });

  it("PORTAL-04 Change fills the form in from the shift; an end before the start reads as the next day", () => {
    const shift = { id: "s1", personId: "p2", name: "Lia Moss", facilityId: "f1", start: { day: "2026-12-22", time: "23:00" }, end: { day: "2026-12-23", time: "07:00" } };
    const html = render(<ShiftForm lang="en" people={people} facilities={facilities} day="2026-12-14" shift={shift} view="month" today="2026-12-14" />);
    expect(html).toMatch(/<option value="p2" selected="">Lia Moss<\/option>/);
    expect(html).toContain('value="23:00"');
    expect(html).toContain('value="07:00"');
    expect(html).toContain("Ends Wed, Dec 23, 7:00 AM (next day)");
    expect(html).toContain("Save shift");
    expect(html).not.toContain("Add shift");
  });

  it("PORTAL-04 the end line is in Spanish on a Spanish page", () => {
    const shift = { id: "s1", personId: "p2", name: "Lia Moss", facilityId: "f1", start: { day: "2026-12-22", time: "23:00" }, end: { day: "2026-12-23", time: "07:00" } };
    const html = render(<ShiftForm lang="es" people={people} facilities={facilities} day="2026-12-14" shift={shift} view="day" today="2026-12-14" />);
    expect(html).toMatch(/Termina Mié, 23 de dic, 7:00\Wa\.\W?m\. \(día siguiente\)/);
  });

  it("PORTAL-04 D-105 Add shift is the roster's own button, which opens the form in a dialog; the form waits until it opens", () => {
    const html = render(
      <ShiftDialog lang="en" title="Add a shift" lede="Add a shift to the Sunrise Group Home roster." people={people} facilities={facilities} day="2026-12-20" view="week" today="2026-12-14" trigger={<button type="button">Add shift</button>} />,
    );
    expect(html).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*>Add shift<\/button>/);
    expect(html).not.toContain("shift-person");
  });
});
