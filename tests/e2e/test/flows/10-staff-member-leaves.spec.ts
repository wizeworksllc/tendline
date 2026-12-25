// User flow 10, a staff member leaves (docs/01-product/user-flows.md). The
// test adds a BCBA, invites them, and they set a password, turn on two-step
// and sign in. The Owner deactivates them: their session ends, they can no
// longer sign in, and their client shows no BCBA until someone is assigned.
// Adds per run: one inactive staff member "Flow Test Staff <mark>" and their
// sign-in, one client "Flow Test <mark>". Email at example.test.
import { expect, test } from "@playwright/test";
import { dayFrom, english, firstSignIn, flowPassword, makeClient, open, openDialog, runMark, save, signIn, staffApi } from "../../src/flows.ts";
import { ORIGINS, stateFile } from "../../src/places.ts";

/** A seeded BCBA who takes the client over. Not a test login. */
const NEXT_BCBA = "Tomás Herrera";

/** The staff member this run made. Turned off after a failed run too, so no stray BCBA stays in the pickers. */
let made: string | null = null;
test.afterEach(async () => {
  if (!made) return;
  const api = await staffApi();
  try {
    const person = await api.get<{ active: boolean }>(`/staff/${made}`);
    if (person.active) await api.patch(`/staff/${made}`, { active: false });
  } finally {
    await api.dispose();
    made = null;
  }
});

test("PLAT-01 STAFF-01 CLIENT-05 a staff member who leaves is deactivated: their session ends, they can't sign in, and their client waits for a new BCBA", async ({ browser }, info) => {
  test.skip(info.project.name === "phone", "An office flow: staff records are kept at a desk. The phone screens are checked by a11y.spec.ts");
  test.setTimeout(300_000);
  const mark = runMark();
  const name = `Flow Test Staff ${mark}`;
  const email = `flow.test.${mark.toLowerCase()}@example.test`;
  const password = flowPassword(mark);
  const today = new Date().toLocaleDateString("en-CA");

  // The Owner adds the BCBA (STAFF-01) and invites them to sign in (PLAT-01).
  const office = await browser.newContext({ storageState: stateFile("owner") });
  await english(office);
  const page = await office.newPage();
  await open(page, `${ORIGINS.staff}/staff`);
  // D-152: Add staff is a modal over the list.
  await page.getByRole("link", { name: "Add staff" }).click();
  await page.waitForURL(/\/staff\/new$/);
  const form = page.locator("[data-form-modal]");
  await form.getByLabel("Full name").fill(name);
  await form.getByLabel("Work email").fill(email);
  await form.getByLabel("Job title").fill("BCBA");
  await form.getByRole("checkbox", { name: "Consultant", exact: true }).uncheck();
  await form.getByRole("checkbox", { name: "BCBA", exact: true }).check();
  // The invitation is sent by hand below, so its email is this step's.
  await form.getByRole("checkbox", { name: "Email them an invitation to set a password now" }).uncheck();
  await form.getByRole("button", { name: "Add staff" }).click();
  const dialog = openDialog(page);
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  const staffUrl = page.url();
  const staffId = staffUrl.split("/").pop()!;
  made = staffId;
  await page.getByRole("button", { name: `Invite ${name}` }).click();
  await expect(dialog).toContainText(email);
  await save(page, "Send invite");

  // Setup: their client.
  const api = await staffApi();
  const { clientId } = await makeClient(api, mark, { bcbaId: staffId, startDate: today, endDate: dayFrom(today, 180), units: 96 });
  await api.dispose();

  // They set a password from the email, turn on two-step and sign in.
  const leaver = await browser.newContext();
  await english(leaver);
  const own = await leaver.newPage();
  await firstSignIn(own, email, password);
  await open(own, `${ORIGINS.staff}/individuals/${clientId}`);
  await expect(own.getByRole("heading", { name: `Flow Test ${mark}`, level: 1 })).toBeVisible();

  // The Owner deactivates them. The dialog says their client becomes unassigned.
  await open(page, staffUrl);
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("menuitem", { name: "Deactivate…" }).click();
  await expect(dialog).toContainText("1 individual");
  await save(page, "Deactivate");

  // Their session ended: the next page sends them to sign in, and signing in again is refused.
  await own.goto(`${ORIGINS.staff}/individuals/${clientId}`);
  await expect(own).toHaveURL(/\/sign-in/);
  await signIn(own, email, password);
  await expect(own.getByRole("alert").filter({ hasText: "This account can't sign in" })).toBeVisible();
  await expect(own).toHaveURL(/\/sign-in/);
  await leaver.close();

  // Their client has no BCBA until one is assigned (CLIENT-05).
  await open(page, `${ORIGINS.staff}/individuals/${clientId}/team`);
  await expect(page.getByRole("table")).toContainText("No BCBA yet");
  await page.getByRole("button", { name: "Edit care team" }).click();
  await openDialog(page).getByLabel("BCBA").selectOption({ label: NEXT_BCBA });
  await save(page, "Save team", { acknowledge: true });
  await expect(page.getByRole("table")).toContainText(NEXT_BCBA);
  await office.close();
});
