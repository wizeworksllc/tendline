// User flow 1, referral to first visit (docs/01-product/user-flows.md). A
// Service Coordinator sends the agency website's referral form with a file;
// Operations sees it at the top of the queue with its clock, logs the contact
// and accepts it; the client is made from the referral with its file; then the
// authorization, the BCBA and the consultant, the card and the first visit.
// Adds per run: one referral with one file, one client, one authorization,
// one card, one visit a week ahead. All named "Flow Test <mark>".
import { expect, test } from "@playwright/test";
import { choose, dayFrom, fillDate, english, open, openDialog, runMark, save, staffApi } from "../../src/flows.ts";
import { ORIGINS, stateFile } from "../../src/places.ts";

/** Seeded staff of the demo agency who are not test logins, so the flow adds nothing to a login's own day. A credential of theirs may lapse as the seed ages; the flow then acknowledges the warning, as staff would (STAFF-04). */
const BCBA = "Priya Natarajan";
const CONSULTANT = "Kayla Whitfield";
const CENTER = "Bayside Regional Center (fictional)";

test("REF-01 REF-04 REF-05 REF-06 AUTH-01 CLIENT-05 CLIENT-04 VISIT-01 a referral from the website becomes a client with a first visit booked", async ({ browser }, info) => {
  test.skip(info.project.name === "phone", "An office flow: Operations works at a desk. The phone screens are checked by a11y.spec.ts");
  test.setTimeout(300_000);
  const mark = runMark();
  const first = "Flow Test";
  const last = mark;
  const name = `${first} ${last}`;
  const file = `referral-${mark.toLowerCase()}.pdf`;
  const today = new Date().toLocaleDateString("en-CA");

  // 1. The coordinator, with no account, sends the agency website's form (REF-01).
  const site = await browser.newContext();
  const form = await site.newPage();
  await form.goto(`${ORIGINS.site}/language?to=en&back=/referral`);
  await expect(form.getByRole("heading", { name: "Make a referral" })).toBeVisible();
  await form.getByLabel("Your name", { exact: true }).fill(`Coordinator ${mark}`);
  await form.getByLabel("Regional Center", { exact: true }).selectOption({ label: CENTER });
  await form.getByLabel("Work email", { exact: true }).fill(`coordinator.${mark.toLowerCase()}@example.test`);
  await form.getByLabel("First name", { exact: true }).fill(first);
  await form.getByLabel("Last name", { exact: true }).fill(last);
  await fillDate(form.getByLabel("Date of birth", { exact: true }), dayFrom(today, -12 * 365));
  await form.getByRole("radio", { name: "Crisis behavior management" }).check();
  await form.getByLabel("What is happening", { exact: true }).fill("Synthetic referral for a flow test. Several crises at home this month.");
  await form.getByLabel("Attach the authorization (POS)").setInputFiles({ name: file, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%synthetic flow test\n") });
  await form.getByRole("button", { name: "Send referral" }).click();
  await expect(form.getByRole("heading", { name: "Referral sent" })).toBeVisible();
  const reference = (await form.locator("dd").first().textContent())?.trim() ?? "";
  expect(reference).not.toBe("");
  await site.close();

  // 2. Operations sees it on the clock, and opens its page (REF-04).
  const office = await browser.newContext({ storageState: stateFile("owner") });
  await english(office);
  const page = await office.newPage();
  await open(page, `${ORIGINS.staff}/referrals`);
  await page.getByRole("combobox", { name: "Find a person or add a filter" }).fill(`${first} ${last}`);
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(/\d+\sh/);
  await row.getByRole("link").click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  const main = page.getByRole("main");
  const modal = page.locator("[data-form-modal]");
  await expect(main).toContainText(reference);
  await expect(main.getByText(/^Answer by /)).toBeVisible();
  await expect(main.getByRole("link", { name: file })).toBeVisible();

  // 3. The coordinator was called: a talk stops the clock, and the next step has a day (REF-05).
  await page.getByRole("button", { name: "Log contact" }).click();
  const dialog = openDialog(page);
  await dialog.getByRole("radio", { name: /^Yes, we talked/ }).check();
  await dialog.getByLabel("What did you agree?").fill("The family wants to start next week.");
  await dialog.getByLabel("What", { exact: true }).selectOption({ label: "Decide with the team" });
  await save(page, "Save contact");
  await expect(main.getByText(/^Answer by /)).toBeHidden();
  await expect(main.getByText("Contacted", { exact: true }).first()).toBeVisible();
  await expect(main.getByText(/^Next: Decide/)).toBeVisible();

  // 4. Accepting makes the client, without typing anything again (REF-06). The coordinator gets the answer by email.
  await page.getByRole("button", { name: /^Accept/ }).click();
  await save(page, "Accept referral");
  await expect(main.getByText(/^Accepted on /)).toBeVisible();
  await expect(main.getByText("Emailed the answer to the coordinator")).toBeVisible();
  await page.getByRole("link", { name: "Open record" }).click();
  // Both pages have the person's name as their title.
  await page.waitForURL(/\/individuals\//);
  await expect(page.getByRole("heading", { name: `${first} ${last}`, level: 1 })).toBeVisible();
  const clientUrl = page.url().replace(/\/$/, "");

  // The referral's file is on the record.
  await open(page, `${clientUrl}/documents`);
  await expect(page.getByRole("link", { name: file, exact: true })).toBeVisible();

  // 5. The authorization arrives and is entered (AUTH-01).
  await open(page, `${clientUrl}/authorizations`);
  // D-152: the authorization is added in a modal.
  await page.getByRole("link", { name: "Add authorization" }).click();
  await page.waitForURL(/\/authorizations\/new$/);
  await choose(modal.getByRole("combobox", { name: /^Service/ }), /^Crisis behavior consultation/);
  await modal.getByLabel("Authorization number").fill(`FT${mark}01`);
  await modal.getByLabel("Units authorized").fill("96");
  await fillDate(modal.getByLabel("Start date"), today);
  await fillDate(modal.getByLabel("End date"), dayFrom(today, 180));
  await modal.getByRole("button", { name: "Add authorization" }).click();
  await page.waitForURL(/\/authorizations$/);
  await expect(page.getByRole("row").filter({ hasText: `FT${mark}01` })).toBeVisible();

  // 6. The BCBA and the consultant are assigned (CLIENT-05).
  await open(page, `${clientUrl}/team`);
  await page.getByRole("button", { name: "Edit care team" }).click();
  await dialog.getByLabel("BCBA").selectOption({ label: BCBA });
  await save(page, "Save team", { acknowledge: true });
  await page.getByRole("button", { name: "Add to team" }).click();
  await choose(dialog.getByLabel("Person"), new RegExp(`^${CONSULTANT},`));
  await dialog.getByLabel("Role on this case").selectOption({ label: "Behavior consultant" });
  await save(page, "Add to team", { acknowledge: true });
  const team = page.getByRole("table");
  await expect(team.getByRole("row").filter({ hasText: BCBA })).toContainText("BCBA supervisor");
  await expect(team.getByRole("row").filter({ hasText: CONSULTANT })).toContainText("Behavior consultant");

  // 7. Accepting made the visit code; its page is ready for the binder (VISIT-02, D-113). The H.E.L.P. card has no QR code, and waits for a final plan (CLIENT-04).
  await open(page, `${clientUrl}/visit-code`);
  await expect(page.getByText(/^Code [A-Z0-9-]+, made /)).toBeVisible();
  await expect(page.getByRole("img", { name: /^QR code for visit code / })).toBeVisible();
  await open(page, `${clientUrl}/card`);
  await expect(page.getByText("No H.E.L.P. card yet")).toBeVisible();
  await expect(page.getByRole("img", { name: /QR code/ })).toHaveCount(0);

  // 8. The first visit, with the consultant (VISIT-01). Within the next weeks, on a day and hour of its own, so a rerun does not meet an earlier run's visit.
  const day = dayFrom(today, 7 + Math.floor(Math.random() * 120));
  const hour = String(8 + Math.floor(Math.random() * 9)).padStart(2, "0");
  // D-152: booking is a modal; the address holds only the individual's ID.
  await main.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("menuitem", { name: "Schedule visit" }).click();
  await page.waitForURL(/\/visits\/new\?client=/);
  await choose(modal.getByLabel("Consultant"), new RegExp(`^${CONSULTANT},`));
  await fillDate(modal.getByLabel("Date"), day);
  await modal.getByLabel("Start").fill(`${hour}:00`);
  await modal.getByLabel("End").fill(`${hour}:50`);
  await modal.getByRole("button", { name: "Schedule visit", exact: true }).click();
  // STAFF-04: a seeded person's credential may have lapsed since the seed ran; staff then acknowledge it.
  const understand = modal.getByRole("checkbox", { name: "I understand. Save it anyway." });
  if (await understand.waitFor({ timeout: 3_000 }).then(() => true, () => false)) {
    await understand.check();
    await modal.getByRole("button", { name: "Schedule visit", exact: true }).click();
  }
  await page.waitForURL(/\/visits\/[^/?]+$/);
  // D-161: the record lists it under Coming visits; the visit itself names the consultant.
  await open(page, clientUrl);
  await page.getByRole("region", { name: "Coming visits" }).locator("tbody").getByRole("link").first().click();
  await expect(page.locator("[data-side-panel]")).toContainText(CONSULTANT);
  await expect(page.locator("[data-side-panel]")).toContainText(last);
  await office.close();
});

// React empties a form after every answer, so a refused booking showed "Choose an authorization" and "Home" again, and the next save sent them.
test("VISIT-01 PLAT-08 a booking that meets a warning keeps every choice", async ({ browser }, info) => {
  test.skip(info.project.name === "phone", "An office flow: Operations works at a desk. The phone screens are checked by a11y.spec.ts");
  // T&K's seed has working hours for its consultants, so 11 PM is outside them. Nothing is booked: the warning is never ticked.
  const api = await staffApi("tkBcba");
  const { clients, staff } = await api.get<{
    clients: { firstName: string; lastName: string; authorizations: { id: string }[] }[];
    staff: { id: string; name: string }[];
  }>("/visits/options");
  await api.dispose();
  const client = clients.find((c) => c.authorizations.length > 1) ?? clients.find((c) => c.authorizations.length > 0);
  const kayla = staff.find((s) => s.name === CONSULTANT);
  if (!client || !kayla) throw new Error("T&K's seed has no client of Tomás Herrera with an authorization, or no Kayla Whitfield");

  const office = await browser.newContext({ storageState: stateFile("tkBcba") });
  await english(office);
  const page = await office.newPage();
  await open(page, `${ORIGINS.staffTk}/visits`);
  // D-152: Schedule visit is a modal over Visits.
  await page.getByRole("link", { name: "Schedule visit" }).click();
  await page.waitForURL(/\/visits\/new/);
  const form = page.locator("[data-form-modal]");
  await form.getByRole("combobox", { name: "Individual" }).fill(`${client.lastName}, ${client.firstName}`);
  await page.getByRole("option", { name: `${client.lastName}, ${client.firstName}` }).first().click();
  const authorization = form.getByLabel("Authorization");
  await authorization.selectOption(client.authorizations.at(-1)!.id);
  await form.getByLabel("Consultant").selectOption(kayla.id);
  await form.getByLabel("Start").fill("23:00");
  await form.getByLabel("End").fill("23:30");
  await form.getByLabel("Location").selectOption("community");
  await form.getByRole("button", { name: "Schedule visit", exact: true }).click();

  await expect(form.getByRole("checkbox", { name: "I understand. Save it anyway." })).not.toBeChecked();
  await expect(authorization).toHaveValue(client.authorizations.at(-1)!.id);
  await expect(form.getByLabel("Consultant")).toHaveValue(kayla.id);
  await expect(form.getByLabel("Start")).toHaveValue("23:00");
  await expect(form.getByLabel("Location")).toHaveValue("community");
  await office.close();
});
