// User flow 5, payroll (docs/01-product/user-flows.md). The owner opens the pay
// period that has ended, reviews it, exports it, downloads the file, and the
// period locks.
//
// Exporting stamps every approved visit up to the period's end, across the
// whole agency, and can't be undone. On the shared dev database that would lock
// the seeded period other screens show, and a second run would find nothing to
// export. So this flow runs only on a freshly seeded stack of your own: set
// E2E_PAYROLL_EXPORT=1 (README: "A stack of your own").
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { english, open, staffApi } from "../../src/flows.ts";
import { ORIGINS, stateFile } from "../../src/places.ts";

test.use({ storageState: stateFile("owner") });

test("PAY-01 PAY-02 a pay period that has ended is reviewed, exported as a file, and locked", async ({ page, context }, info) => {
  test.skip(info.project.name === "phone", "An office flow: payroll is run at a desk. The phone screens are checked by a11y.spec.ts");
  test.skip(process.env.E2E_PAYROLL_EXPORT !== "1", "Exporting locks the agency's pay period for good: run it on a freshly seeded stack of your own with E2E_PAYROLL_EXPORT=1");
  test.setTimeout(180_000);
  await english(context);

  // 1. The Payroll home (D-108, D-132) has To do first: what is left before the period that has ended exports, or the export itself.
  await open(page, `${ORIGINS.staff}/billing/payroll`);
  await expect(page.getByRole("heading", { name: "To do" })).toBeVisible();
  await page.getByRole("link", { name: "Open period", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Pay period / })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const periodUrl = page.url().replace(/\?.*$/, "");
  const periodId = periodUrl.split("/").pop()!;

  // 2. Review: the totals per person and the lines the file will hold.
  const people = page.getByRole("table", { name: /^Totals per person for / });
  await expect(people.getByRole("row").nth(1)).toBeVisible();
  await expect(page.getByRole("table", { name: /^Lines in the payroll file for / }).getByRole("row").nth(1)).toBeVisible();

  // 3. Export and lock. The dialog says what happens first.
  await page.getByRole("button", { name: "Export and lock" }).click();
  const dialog = page.getByRole("alertdialog", { name: /^Export and lock / });
  await expect(dialog).toContainText("The file is made");
  await expect(dialog).toContainText("The period locks");
  await dialog.getByRole("button", { name: "Export and lock" }).click();
  await expect(page.getByText("Exported and locked")).toBeVisible();
  await page.waitForLoadState("networkidle");

  // 4. The file downloads: a CSV with a line per person, day and pay code.
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download CSV" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^payroll-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = readFileSync(await download.path(), "utf8").trim().split(/\r?\n/);
  expect(csv.length).toBeGreaterThan(1);

  // 5. The period is locked: no export or delete button, and the API refuses to remove it.
  await expect(page.getByRole("button", { name: "Export and lock" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  const api = await staffApi();
  await expect(api.call("DELETE", `/payroll/${periodId}`)).rejects.toThrow("An exported pay period is locked");
  await api.dispose();
  await open(page, `${ORIGINS.staff}/billing/payroll`);
  const exported = page.getByRole("row").filter({ has: page.locator(`a[href="/billing/payroll/${periodId}"]`) });
  await expect(exported).toContainText("Exported");
  await expect(exported.getByRole("link", { name: /^Download CSV for / })).toBeVisible();
});
