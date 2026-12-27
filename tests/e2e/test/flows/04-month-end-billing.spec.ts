// User flow 4, month-end billing (docs/01-product/user-flows.md). The billing
// clerk opens last month's worksheet for a Regional Center, sees the lines to bill
// and the visit held with its reason, marks the month entered in eBilling, and
// records the payment.
//
// Entering a month locks its visits, so the flow never touches a seeded center.
// Each run sets up its own: a Regional Center "Flow Test RC <mark>" with a
// crisis service and rate, a consultant "Flow Test Staff <mark>", a billing
// clerk "Flow Test Billing <mark>" who signs in from their invite, a client
// "Flow Test <mark>" with an authorization, and two visits on a day of the
// month before last's payroll (one approved, one not). The visits are written
// straight to the local database: the API books only from today on. At the
// end the client is discharged, and the center and both staff members are
// turned off, so pickers and the billing page show only seeded centers again.
import { expect, test } from "@playwright/test";
import { sql } from "drizzle-orm";
import { english, fillDate, firstSignIn, flowPassword, inDemoDb, makeClient, open, openDialog, runMark, save, staffApi } from "../../src/flows.ts";
import { ORIGINS, stateFile } from "../../src/places.ts";

/** October 2026: ended, and before the first pay period (28 October), so payroll never counts these visits. */
const MONTH = "2026-10";
const RATE_CENTS = 2_000;

test("BILL-01 BILL-02 BILL-05 BILL-06 last month's worksheet shows its lines and held visits, is marked entered, and its payment is recorded", async ({ browser }, info) => {
  test.skip(info.project.name === "phone", "An office flow: billing is done at a desk. The phone screens are checked by a11y.spec.ts");
  test.setTimeout(240_000);
  const mark = runMark();
  const today = new Date().toLocaleDateString("en-CA");
  const day = `${MONTH}-${String(1 + Math.floor(Math.random() * 27)).padStart(2, "0")}`;

  const api = await staffApi();
  const center = await api.post<{ id: string }>("/settings/regional-centers", { name: `Flow Test RC ${mark}`, shortName: `FT${mark}` });
  let clientId: string | null = null;
  let staffId: string | null = null;
  let clerkId: string | null = null;
  const context = await browser.newContext();
  try {
    await api.patch(`/settings/regional-centers/${center.id}`, { layoutCheckedOn: today });
    await api.post(`/settings/regional-centers/${center.id}/services`, {
      name: "Crisis behavior consultation",
      vendorNumber: `PX${mark}`,
      serviceCode: "620",
      unit: "15min",
      kind: "crisis",
      rateCents: RATE_CENTS,
      effectiveFrom: "2026-01-01",
    });
    const made = await makeClient(api, mark, { center: center.id, startDate: "2026-09-01", endDate: "2027-02-28", units: 400 });
    clientId = made.clientId;
    staffId = (
      await api.post<{ id: string }>("/staff", {
        name: `Flow Test Staff ${mark}`,
        email: `flow.staff.${mark.toLowerCase()}@example.test`,
        title: "Behavior consultant",
        roles: ["consultant"],
        startDate: "2026-01-05",
      })
    ).id;
    // One visit approved and one still waiting for approval, an hour each (4 units of 15 minutes).
    await inDemoDb(async (db) => {
      for (const [hour, status] of [[9, "approved"], [13, "submitted"]] as const) {
        const start = `${day}T${hour}:00:00-07:00`;
        const end = `${day}T${hour + 1}:00:00-07:00`;
        await db.execute(sql`
          insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, check_in_at, check_out_at, verification, units, status)
          values (${made.clientId}, ${staffId}, ${made.authorizationId}, ${start}, ${end}, ${start}, ${end}, 'verified', 4, ${status})`);
      }
    });

    // The Owner reads the worksheet and may enter it too (D-57), so the button shows. The clerk presses it below.
    const owner = await browser.newContext({ storageState: stateFile("owner") });
    await english(owner);
    const reader = await owner.newPage();
    await open(reader, `${ORIGINS.staff}/billing/${center.id}?month=${MONTH}`);
    await expect(reader.getByRole("heading", { level: 1, name: `Flow Test RC ${mark}` })).toBeVisible();
    await expect(reader.getByRole("button", { name: "Mark entered" })).toBeVisible();
    await owner.close();

    // The billing clerk is invited and signs in for the first time (PLAT-01).
    const clerkEmail = `flow.billing.${mark.toLowerCase()}@example.test`;
    clerkId = (await api.post<{ id: string }>("/staff", { name: `Flow Test Billing ${mark}`, email: clerkEmail, title: "Billing clerk", roles: ["billing"], startDate: "2026-01-05" })).id;
    await api.post(`/staff/${clerkId}/invite`, {});
    await english(context);
    const page = await context.newPage();
    await firstSignIn(page, clerkEmail, flowPassword(mark));

    // 1. The Billing home (D-107) has October to enter, and its grid shows the center for October: $80.00, some held.
    await open(page, `${ORIGINS.staff}/billing?to=${MONTH}`);
    const row = page.getByRole("row").filter({ hasText: `Flow Test RC ${mark}` });
    await expect(row).toContainText("$80.00");
    await expect(row).toContainText("Some held");
    await row.getByRole("link", { name: "$80.00" }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: `Flow Test RC ${mark}` })).toBeVisible();
    await page.waitForLoadState("networkidle");

    // 2. The worksheet: one line, 4 units, $80.00. The visit not approved is held, with its reason.
    await expect(page.getByText("October 2026 worksheet · 1 line · 4 units · $80.00")).toBeVisible();
    const lines = page.getByRole("table", { name: /^Lines for October 2026/ });
    // Names read last name first, as eBilling lists them.
    const line = lines.getByRole("row").filter({ hasText: made.number });
    await expect(line).toContainText(`${mark}, Flow Test`);
    await expect(line).toContainText("$80.00");
    // D-159: the tile opens the rows it counts.
    await page.getByRole("link", { name: /^Held visits 1/ }).click();
    await page.waitForLoadState("networkidle");
    const held = page.getByRole("region", { name: "Held visits (1)" });
    await expect(held.getByRole("heading", { name: "Held visits (1)" })).toBeVisible();
    await expect(held).toContainText(`${mark}, Flow Test`);
    await expect(held).toContainText("Waiting for review. It bills once it is approved.");

    // 3. Mark the month entered in eBilling. The approved visit locks.
    await page.getByRole("button", { name: "Mark entered" }).click();
    await expect(openDialog(page)).toContainText("1 held visit stays off this invoice");
    await fillDate(openDialog(page).getByLabel("Date entered in eBilling"), today);
    await save(page, "Mark entered");
    await expect(page.getByText(/^Entered in eBilling on /)).toBeVisible();

    // 4. The center pays: record the payment.
    await page.getByRole("button", { name: "Record payment" }).click();
    await openDialog(page).getByLabel("Amount paid").fill("80.00");
    await fillDate(openDialog(page).getByLabel("Date paid"), today);
    await save(page, "Save payment");
    await expect(page.getByText(/^Paid \$80\.00 on /)).toBeVisible();

    await open(page, `${ORIGINS.staff}/billing?to=${MONTH}`);
    await expect(page.getByRole("row").filter({ hasText: `Flow Test RC ${mark}` })).toContainText("Paid");
  } finally {
    if (clientId) await api.patch(`/clients/${clientId}`, { status: "discharged" });
    await context.close();
    for (const id of [staffId, clerkId]) if (id) await api.patch(`/staff/${id}`, { active: false });
    await api.patch(`/settings/regional-centers/${center.id}`, { active: false });
    await api.dispose();
  }
});
