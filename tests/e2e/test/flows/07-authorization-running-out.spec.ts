// User flow 7, an authorization running out (docs/01-product/user-flows.md).
// A client's authorization ends within 30 days: it shows as needing renewal on
// the record and on the authorizations report. Operations writes the renewal
// request, downloads it, marks it sent, and then enters the new terms with
// Change terms; the old version stays on the record as it was.
// Adds per run: one client "Flow Test <mark>" with one authorization in two
// versions and one renewal request.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { dayFrom, fillDate, english, makeClient, open, runMark, save, staffApi } from "../../src/flows.ts";
import { ORIGINS, stateFile } from "../../src/places.ts";

test.use({ storageState: stateFile("owner") });

/** "Dec 31", as the authorizations table writes a day. */
const monthDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

test("AUTH-04 AUTH-06 AUTH-07 an authorization ending within 30 days is renewed: request written, downloaded, sent, and new terms added as a new version", async ({ page, context }, info) => {
  test.skip(info.project.name === "phone", "An office flow: Operations works at a desk. The phone screens are checked by a11y.spec.ts");
  test.setTimeout(240_000);
  const mark = runMark();
  const today = new Date().toLocaleDateString("en-CA");
  const endDate = dayFrom(today, 20);

  // Setup: a client whose authorization started five months ago and ends in 20 days.
  const api = await staffApi();
  const { clientId, number } = await makeClient(api, mark, { startDate: dayFrom(today, -160), endDate, units: 80 });
  await api.dispose();
  await english(context);
  const record = `${ORIGINS.staff}/individuals/${clientId}`;

  // 1-2. It shows as needing renewal: on the record, on its authorization, and on the report (AUTH-04).
  await open(page, `${record}/authorizations`);
  await expect(page.getByText("Time to ask for a renewal")).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: number });
  await expect(row).toContainText("Ends in 20 days");
  await open(page, `${ORIGINS.staff}/reports/authorizations`);
  const reported = page.getByRole("row").filter({ hasText: number });
  await expect(reported.getByRole("link")).toContainText(mark);
  await expect(reported).toContainText("No renewal asked for");

  // 3. Write the renewal request (AUTH-06).
  await open(page, `${record}/authorizations`);
  const panel = page.locator(`[id^=renewal-]`).filter({ has: page.getByRole("heading", { name: `Renewal request for ${number}` }) });
  await expect(panel).toContainText("No renewal request written yet.");
  await panel.getByRole("button", { name: "Write renewal request" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Units asked for").fill("120");
  await fillDate(dialog.getByLabel("Start date"), dayFrom(endDate, 1));
  await fillDate(dialog.getByLabel("End date"), dayFrom(endDate, 182));
  await dialog.getByLabel("Why the individual still needs the service").fill("Synthetic reason: crises continue at home and the family is still learning the plan.");
  await save(page, "Save draft");
  await expect(panel).toContainText("Draft");

  // Download it: a PDF that staff send themselves (D-54).
  const download = page.waitForEvent("download");
  await panel.getByRole("link", { name: "Download request" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.pdf$/);
  expect(readFileSync(await file.path()).subarray(0, 5).toString()).toBe("%PDF-");

  // Mark it sent: the authorization then shows that renewal was asked for.
  await panel.getByRole("button", { name: "Mark as sent" }).click();
  await expect(page.getByRole("dialog").getByLabel("Day sent").locator("input")).toHaveValue(today);
  await save(page, "Mark as sent");
  await expect(panel).toContainText(/Sent \w+ \d+ by /);
  await expect(page.getByRole("row").filter({ hasText: number })).toContainText("Renewal requested");
  await open(page, `${ORIGINS.staff}/reports/authorizations`);
  await expect(page.getByRole("row").filter({ hasText: number })).toContainText("Renewal asked for");

  // 4. The Regional Center renews the same authorization number: new terms go in as version 2 (AUTH-07).
  await open(page, `${record}/authorizations`);
  await page.getByRole("row").filter({ hasText: number }).getByRole("button", { name: "Change terms" }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: `Change authorization ${number}` })).toBeVisible();
  await page.getByRole("dialog").getByLabel("Units authorized").fill("200");
  await fillDate(page.getByRole("dialog").getByLabel("End date"), dayFrom(endDate, 182));
  await save(page, "Add version");

  // The old version stays as it was: its units and its end date. The new one carries the new terms.
  const versions = page.getByRole("row").filter({ hasText: number });
  await expect(versions).toHaveCount(2);
  const old = versions.filter({ hasText: "Replaced by v2" });
  await expect(old).toHaveCount(1);
  await expect(old).toContainText("of 80 units");
  await expect(old).toContainText(monthDay(endDate));
  const current = versions.filter({ hasNotText: "Replaced by" });
  await expect(current).toContainText("Version 2");
  await expect(current).toContainText("of 200 units");
  await expect(current).toContainText(monthDay(dayFrom(endDate, 182)));
  // A version takes its renewal requests with it (data-model.md): the answer is recorded on the request, which closes it.
  const renewed = page.locator("[id^=renewal-]").filter({ has: page.getByRole("heading", { name: `Renewal request for ${number}` }) });
  await renewed.getByRole("button", { name: "Record the answer" }).click();
  await save(page, "Record the answer");
  await expect(renewed).toContainText(/Answered \w+ \d+/);
});
