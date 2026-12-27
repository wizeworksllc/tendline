// D-131: a staff member, a community partner, a Regional Center and a private-pay customer follow the record
// page standard: the shared header (photo or initials, name, one facts line, at most three buttons in order),
// the two columns, sections that show three rows then "See all N" to the record's own tab (D-161), and forms in a modal (D-152).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

/** A record on the standard: its frame has the shared header and the tabs, its first tab the shared columns, and neither an old hand-made header. */
function onTheStandard(frame: string, page: string) {
  expect(frame).toContain("<PageCrumbs");
  expect(frame).toContain("<RecordHeader");
  expect(frame).toContain("<RecordTabs");
  expect(page).toContain("<RecordColumns");
  expect(page).toContain("<RecordSection");
  for (const part of [frame, page]) {
    expect(part).not.toContain("<Breadcrumb>");
    expect(part).not.toContain("<h1");
  }
}

/** D-152: a form in a modal: the task as its title, and the shared form frame. */
function aFormModal(page: string, form: string) {
  expect(page).toContain("<PageModal");
  expect(page).not.toContain("<FormDialog");
  expect(form).toContain("<PageForm");
  expect(form).toContain("<FormSection");
}

/** Each piece is there, one after the other. */
function inOrder(source: string, pieces: string[]) {
  const at = pieces.map((x) => source.indexOf(x));
  expect(at.every((i) => i >= 0), pieces.join(", ")).toBe(true);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
}

describe("people and place records on the record page standard (D-131)", () => {
  it("STAFF-01 STAFF-02 D-131 gives a staff member Edit then More, and moves contact and role into one modal", () => {
    const frame = read("app/staff/[id]/(record)/layout.tsx");
    const dialogs = read("app/staff/dialogs.tsx");
    onTheStandard(frame, read("app/staff/staff-record.tsx"));
    expect(frame).toContain('<Link href={`${staffPage(person.id)}/edit`} className="btn">');
    expect(frame).toContain("<StaffMore person={person} />");
    expect(dialogs).toContain("<PhotoMenu");
    expect(dialogs).toContain("danger: true");
    expect(dialogs).not.toContain("export function ContactDialog");
    expect(dialogs).not.toContain("export function RoleDialog");
    aFormModal(read("app/staff/[id]/(forms)/edit/page.tsx"), dialogs);
  });

  it("STAFF-01 D-161 See all N opens a tab of the same record, and the old ?all= addresses land on that tab", () => {
    expect(read("app/staff/[id]/(record)/page.tsx")).toMatch(/all === "clients"\) redirect\(staffTab\(\w+, "individuals"\)\)/);
    expect(read("app/regional-centers/[id]/(record)/page.tsx")).toMatch(/all === "services"\) redirect\(centerTab\(\w+, "services"\)\)/);
    expect(read("app/billing/private-pay/customers/[id]/(record)/page.tsx")).toMatch(/all === "invoices"\) redirect\(customerTab\(\w+, "invoices"\)\)/);
    const partner = read("app/community-partners/[id]/(record)/page.tsx");
    expect(partner).toMatch(/redirect\(partnerTab\(/);
    for (const page of [partner, read("app/staff/staff-record.tsx"), read("app/regional-centers/[id]/(record)/page.tsx")]) expect(page).not.toContain("?all=");
  });

  it("VISIT-32 VISIT-20 D-161 a tab the reader may not open answers not found, and is not in the row of tabs", () => {
    for (const record of ["regional-centers", "community-partners", "billing/private-pay/customers"]) {
      expect(read(`app/${record}/[id]/(record)/service-logs/page.tsx`)).toMatch(/!can\.see\.visits[^\n]*notFound\(\)/);
      expect(read(`app/${record}/[id]/(record)/layout.tsx`)).toContain("can.see.visits");
    }
    for (const record of ["regional-centers", "community-partners"]) {
      expect(read(`app/${record}/[id]/(record)/notes/page.tsx`)).toMatch(/!can\.see\.notes[^\n]*notFound\(\)/);
      expect(read(`app/${record}/[id]/(record)/layout.tsx`)).toContain("can.see.notes");
    }
  });

  it("VISIT-17 VISIT-10 D-131 gives a partner Set up, Add service log and More with Edit and Schedule session, and its edit form a modal", () => {
    const frame = read("app/community-partners/[id]/(record)/layout.tsx");
    const page = read("app/community-partners/[id]/(record)/page.tsx");
    const dialogs = read("app/community-partners/dialogs.tsx");
    onTheStandard(frame, page);
    expect(page).toContain("SHORT_ROWS");
    inOrder(frame, ["<SetUp", "<AddLogLink", "<PartnerMenu", "/edit`", "/sessions/new`"]);
    expect(dialogs).not.toContain("export function EditFacilityDialog");
    aFormModal(read("app/community-partners/[id]/(forms)/edit/page.tsx"), dialogs);
  });

  it("VISIT-17 D-131 names the session a session dialog changes, and its button the job", () => {
    const sessions = read("app/community-partners/session-dialogs.tsx");
    expect(sessions).toContain("submitLabel={t.office.records.partner.saveSession}");
    expect(sessions).not.toContain("submitLabel={t.common.save}");
    expect(staffWords("en").office.records.partner.saveSession).toBe("Save session");
  });

  it("VISIT-20 D-131 D-152 a partner's and a center's notes are a tab, and one opens in the side panel", () => {
    for (const place of ["community-partners", "regional-centers"]) {
      expect(read(`app/${place}/[id]/(record)/notes/page.tsx`)).toContain("<RecordNotes");
      expect(read(`app/${place}/[id]/(record)/notes/[noteId]/page.tsx`)).toContain("<NoteRead");
      expect(read(`app/@panel/(.)${place}/[id]/notes/[noteId]/page.tsx`)).toContain(`@/app/${place}/[id]/(record)/notes/[noteId]/page`);
    }
    expect(read("components/note-read.tsx")).toContain("<ViewPanel");
  });

  it("PLAT-07 BILL-01 D-131 gives a center Set up, Add service log and More with Edit and the worksheet, with its forms in modals", () => {
    const frame = read("app/regional-centers/[id]/(record)/layout.tsx");
    const page = read("app/regional-centers/[id]/(record)/page.tsx");
    const dialogs = read("app/regional-centers/dialogs.tsx");
    const services = read("app/regional-centers/service-dialogs.tsx");
    onTheStandard(frame, page);
    inOrder(frame, ["<SetUp", "<AddLogLink", "<CenterMenu", "worksheet={"]);
    expect(dialogs).not.toContain("export function ContactsDialog");
    expect(services).not.toContain("export function AddServiceDialog");
    expect(services).not.toContain("EditServiceLink");
    aFormModal(read("app/regional-centers/[id]/(forms)/contacts/page.tsx"), dialogs);
    aFormModal(read("app/regional-centers/[id]/(record)/services/new/page.tsx"), services);
    aFormModal(read("app/regional-centers/[id]/(record)/services/[serviceId]/edit/page.tsx"), services);
  });

  it("BILL-07 D-131 gives a customer Edit, New invoice and More, three invoices, and its details form a modal", () => {
    const frame = read("app/billing/private-pay/customers/[id]/(record)/layout.tsx");
    const page = read("app/billing/private-pay/customers/[id]/(record)/page.tsx");
    const dialogs = read("app/billing/private-pay/dialogs.tsx");
    onTheStandard(frame, page);
    inOrder(frame, ["/edit`} className=\"btn\"", "<NewInvoiceDialog", "<CustomerMore"]);
    expect(page).toContain("slice(0, SHORT_ROWS)");
    expect(dialogs).not.toContain("export function CustomerDialog");
    expect(dialogs).toContain("onSelect: () => setOpen(true), danger: true");
    aFormModal(read("app/billing/private-pay/customers/[id]/(forms)/edit/page.tsx"), dialogs);
  });

  it("STAFF-01 VISIT-17 PLAT-07 BILL-07 D-131 has the new words in English and Spanish", () => {
    const en = staffWords("en").office.records;
    const es = staffWords("es").office.records;
    for (const part of ["staff", "partner", "center", "customer"] as const) {
      expect(Object.keys(es[part]).sort()).toEqual(Object.keys(en[part]).sort());
    }
    expect(Object.keys(es.tab).sort()).toEqual(Object.keys(en.tab).sort());
    expect(es.tab["service-logs"]).toBe("Registros de servicio");
  });
});
