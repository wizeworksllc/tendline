// D-131: a staff member, a community partner, a Regional Center and a private-pay customer follow the record
// page standard: the shared header (photo or initials, name, one facts line, at most three buttons in order),
// the two columns, sections that show three rows then "All N", and forms of five fields or more on a page.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

/** A record on the standard: the shared parts, and none of the old hand-made header or crumbs. */
function onTheStandard(page: string) {
  expect(page).toContain("<PageCrumbs");
  expect(page).toContain("<RecordHeader");
  expect(page).toContain("<RecordColumns");
  expect(page).toContain("<RecordSection");
  expect(page).not.toContain("<Breadcrumb>");
  expect(page).not.toContain("<h1");
}

/** A form page on the standard: crumbs, the task as the title with one line, and the shared form frame. */
function aFormPage(page: string, form: string) {
  expect(page).toContain("<PageCrumbs");
  expect(page).toContain("<PageHeader title=");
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
  it("STAFF-01 STAFF-02 D-131 gives a staff member Edit then More, and moves contact and role onto one form page", () => {
    const record = read("app/staff/staff-record.tsx");
    const dialogs = read("app/staff/dialogs.tsx");
    onTheStandard(record);
    expect(record).toContain('<Link href={`${base}/edit`} className="btn">');
    expect(record).toContain("<StaffMore person={person} />");
    expect(dialogs).toContain("<PhotoMenu");
    expect(dialogs).toContain("danger: true");
    expect(dialogs).not.toContain("export function ContactDialog");
    expect(dialogs).not.toContain("export function RoleDialog");
    aFormPage(read("app/staff/[id]/edit/page.tsx"), dialogs);
  });

  it("STAFF-01 D-131 shows three of a staff member's individuals, then All N in place", () => {
    const record = read("app/staff/staff-record.tsx");
    expect(record).toContain("const SHOWN = 3;");
    expect(record).toContain("?all=clients#caseload");
    expect(staffWords("en").office.records.staff.allClients(7)).toBe("All 7 individuals");
  });

  it("VISIT-17 VISIT-10 D-131 gives a partner Set up, Add service log and More with Edit and Schedule session, and its edit form a page", () => {
    const page = read("app/community-partners/[id]/page.tsx");
    const dialogs = read("app/community-partners/dialogs.tsx");
    onTheStandard(page);
    expect(page).toContain("const SHOWN = 3;");
    expect(page).not.toContain("PEOPLE_SHOWN");
    expect(page).not.toContain("SeeAll");
    inOrder(page, ["<SetUp", "<AddLogLink", "<PartnerMenu", "/edit`", "/sessions/new`"]);
    expect(dialogs).not.toContain("export function EditFacilityDialog");
    aFormPage(read("app/community-partners/[id]/edit/page.tsx"), dialogs);
  });

  it("VISIT-17 D-131 names the session a session dialog changes, and its button the job", () => {
    const sessions = read("app/community-partners/session-dialogs.tsx");
    expect(sessions).toContain("submitLabel={t.office.records.partner.saveSession}");
    expect(sessions).not.toContain("submitLabel={t.common.save}");
    expect(staffWords("en").office.records.partner.saveSession).toBe("Save session");
  });

  it("VISIT-20 D-131 puts a partner's notes pages on the shared crumbs and page header", () => {
    const list = read("app/community-partners/[id]/notes/page.tsx");
    const one = read("app/community-partners/[id]/notes/[noteId]/page.tsx");
    for (const page of [list, one]) {
      expect(page).toContain("<PageCrumbs");
      expect(page).not.toContain("<Breadcrumb>");
    }
    expect(list).toContain("<PageHeader");
  });

  it("PLAT-07 BILL-01 D-131 gives a center Set up, Add service log and More with Edit and the worksheet, with its long forms on pages", () => {
    const page = read("app/regional-centers/[id]/page.tsx");
    const dialogs = read("app/regional-centers/dialogs.tsx");
    const services = read("app/regional-centers/service-dialogs.tsx");
    onTheStandard(page);
    inOrder(page, ["<SetUp", "<AddLogLink", "<CenterMenu", "worksheet={"]);
    expect(dialogs).not.toContain("export function ContactsDialog");
    expect(services).not.toContain("export function AddServiceDialog");
    expect(services).not.toContain("EditServiceLink");
    aFormPage(read("app/regional-centers/[id]/contacts/page.tsx"), dialogs);
    aFormPage(read("app/regional-centers/[id]/services/new/page.tsx"), services);
    aFormPage(read("app/regional-centers/[id]/services/[serviceId]/page.tsx"), services);
  });

  it("BILL-07 D-131 gives a customer Edit, New invoice and More, three invoices, and its details form a page", () => {
    const page = read("app/billing/private-pay/customers/[id]/page.tsx");
    const dialogs = read("app/billing/private-pay/dialogs.tsx");
    onTheStandard(page);
    expect(page.indexOf("/edit`} className=\"btn\"")).toBeLessThan(page.indexOf("<NewInvoiceDialog"));
    expect(page.indexOf("<NewInvoiceDialog")).toBeLessThan(page.indexOf("<CustomerMore"));
    expect(page).toContain("?all=invoices#customer-invoices");
    expect(dialogs).not.toContain("export function CustomerDialog");
    expect(dialogs).toContain("onSelect: () => setOpen(true), danger: true");
    aFormPage(read("app/billing/private-pay/customers/[id]/edit/page.tsx"), dialogs);
  });

  it("STAFF-01 VISIT-17 PLAT-07 BILL-07 D-131 has the new words in English and Spanish", () => {
    const en = staffWords("en").office.records;
    const es = staffWords("es").office.records;
    for (const part of ["staff", "partner", "center", "customer"] as const) {
      expect(Object.keys(es[part]).sort()).toEqual(Object.keys(en[part]).sort());
    }
    expect(en.center.allEnding(4)).toBe("All 4 ending");
    expect(es.customer.allInvoices(6)).toBe("Las 6 facturas");
  });
});
