// Flow 2, a field visit (docs/01-product/user-flows.md). Nhia Vue, a
// consultant of the demo agency, opens Today, scans the client's card to
// check in, scans out, writes and signs the note, and the visit goes to her
// supervisor because it failed a check. Then the "Card missing" branch: a
// check-in by hand with a reason, always flagged.
//
// Each run makes its own client, "Flow Test <mark>", with an authorization and
// a card, and books it 5 minutes today with Nhia. The camera is a canvas
// that shows the card's QR code.
//
// Behavior data (VISIT-08) runs on T&K: only T&K's seed has FBS plans with
// target behaviors. Harpreet Mann visits a seeded client of Tomás Herrera with a
// final FBS plan; each run books 5 more minutes on that FBS authorization.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { ORIGINS } from "../../src/places.ts";
import { atDesk, bookToday, cardCamera, newClient, onDevice, runMark, showChecks, showCode, staffApi, staffId, standAt, type NewClient } from "../../src/flows.ts";

/**
 * 5 minutes today for Harpreet Mann with a client of Tomás Herrera, booked by
 * him; with the card's link and the FBS plan's targets. The seed's dates move
 * with the day it is made, so the client is the first with FBS hours left and a
 * final FBS plan of two target behaviors or more.
 */
async function bookTkVisit(): Promise<{ visitId: string; firstName: string; card: string; targets: string[] }> {
  const bcba = await staffApi("tkBcba");
  const options = await bcba.get<{
    clients: { id: string; firstName: string; authorizations: { id: string; serviceName: string; unitsLeft: number }[] }[];
    staff: { id: string; name: string }[];
  }>("/visits/options");
  const harpreet = options.staff.find((s) => s.name === "Harpreet Mann");
  if (!harpreet) throw new Error("T&K's seed has no Harpreet Mann");
  for (const client of options.clients) {
    const auth = client.authorizations.find((a) => a.serviceName === "Focus Based Services" && a.unitsLeft >= 0.25);
    if (!auth) continue;
    const { items } = await bcba.get<{ items: { id: string; type: string; status: string }[] }>(`/clients/${client.id}/plans`);
    const plan = items.find((p) => p.type === "fbs" && p.status === "final");
    if (!plan) continue;
    const full = await bcba.get<{ content: { target_behaviors?: { label: string }[] } }>(`/plans/${plan.id}`);
    const targets = (full.content.target_behaviors ?? []).map((t) => t.label);
    const sheet = await bcba.get<{ card: { url: string | null } | null }>(`/clients/${client.id}/card`);
    if (targets.length < 2 || !sheet.card?.url) continue;
    const visitId = await bookToday(bcba, { clientId: client.id, authorizationId: auth.id, staffId: harpreet.id });
    await bcba.dispose();
    return { visitId, firstName: client.firstName, card: sheet.card.url, targets };
  }
  throw new Error("T&K's seed has no client of Tomás Herrera with FBS hours, a final FBS plan with two targets and a card");
}

interface Booked {
  client: NewClient;
  visitId: string;
}

/** A new client supervised by Nhia's BCBA, with a visit booked today with Nhia. */
async function bookAVisit(): Promise<Booked> {
  const api = await staffApi("owner");
  const [nhia, priya] = await Promise.all([staffId(api, "Nhia Vue"), staffId(api, "Priya Natarajan")]);
  const client = await newClient(api, runMark(), { bcbaId: priya });
  const visitId = await bookToday(api, { clientId: client.id, authorizationId: client.authorizationId, staffId: nhia });
  await api.dispose();
  return { client, visitId };
}

/** Nhia's consultant app, in English, with a camera and a location. */
async function consultantPage(browser: Browser): Promise<Page> {
  const context = await onDevice(browser, "consultant");
  await cardCamera(context);
  await standAt(context, ORIGINS.field);
  return context.newPage();
}

/** Check out from the visit screen, write the note and submit it, then submit the visit (D-128). */
async function checkOutAndSubmit(page: Page, visitId: string): Promise<void> {
  await page.getByRole("link", { name: "End visit" }).click();
  await expect(page).toHaveURL(new RegExp(`/visits/${visitId}/check-out$`));
  // EXP-01: the miles from the last place are filled in.
  await expect(page.getByRole("heading", { name: "Miles and expenses" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Change: .* miles?$|^Add miles$/ })).toBeVisible();
  await page.getByRole("button", { name: "Check out" }).click();
  await expect(page).toHaveURL(new RegExp(`/visits/${visitId}/service-log$`));

  // D-128: the note is its own record on its own page. The service log only has its card.
  await page.getByRole("link", { name: "Write note" }).click();
  await expect(page).toHaveURL(new RegExp(`/visits/${visitId}/note$`));
  // VISIT-07: the note saves itself as a draft while it is written.
  await page.getByRole("textbox", { name: "Narrative" }).fill("Practised asking for a break with the picture card. Waited two minutes for a snack without help.");
  await expect(page.getByText("1 of 1 answered")).toBeVisible();
  // VISIT-09: submitting the note locks it, after the consultant confirms. The visit does not move.
  await page.getByRole("button", { name: "Submit note" }).click();
  const confirmNote = page.getByRole("alertdialog", { name: /^Submit the note about / });
  await confirmNote.getByRole("button", { name: "Submit note" }).click();
  await expect(confirmNote).toBeHidden();
  await expect(page.getByText("can't change now")).toBeVisible();
  await page.getByRole("link", { name: "Open service log" }).click();
  await expect(page).toHaveURL(new RegExp(`/visits/${visitId}/service-log$`));
  // D-128: Submit visit sends the service log on. The consultant is told what it does: a flagged visit goes to the office.
  // VISIT-26: the log says where the service took place before it is submitted.
  // D-152: the log is read in the panel and written in a modal over it. Submit visit comes once it is written.
  await expect(page.getByRole("button", { name: "Submit visit" })).toHaveCount(0);
  await page.locator("[data-side-panel]").getByRole("link", { name: "Edit", exact: true }).click();
  await page.getByRole("combobox", { name: "Location", exact: true }).selectOption({ label: "On-Site" });
  await page.getByRole("textbox", { name: "Services performed" }).fill("Practised asking for a break at snack time.");
  await page.getByRole("textbox", { name: "Additional details" }).fill("The afternoon session starts later next week.");
  await page.locator("[data-form-modal]").getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Submit visit" }).click();
  const confirm = page.getByRole("alertdialog", { name: /^Submit the visit with / });
  await expect(confirm.getByText("The visit goes to the office for review")).toBeVisible();
  await confirm.getByRole("button", { name: "Submit visit" }).click();
  await expect(confirm).toBeHidden();
  await expect(page.locator("[data-side-panel]").getByText("Submitted for review")).toBeVisible();
  await expect(page.locator("[data-side-panel]").getByText("Practised asking for a break at snack time.")).toBeVisible();
  await expect(page.locator("[data-side-panel]").getByText("The afternoon session starts later next week.")).toBeVisible();
}

/** The supervisor's review queue shows the visit with why it needs review. */
async function inReview(browser: Browser, visitId: string, why: RegExp): Promise<void> {
  const context = await atDesk(browser, "bcba");
  const page = await context.newPage();
  await page.goto(`${ORIGINS.staff}/approvals?view=review&month=all&size=100`);
  const row = page.getByRole("row").filter({ has: page.locator(`a[href^="/approvals/${visitId}"]`) });
  await expect(row).toContainText(why);
  await context.close();
}

test.describe("flow 2: a field visit", () => {
  // Two apps, each page compiled on first use by the dev servers.
  test.describe.configure({ timeout: 300_000 });
  test("VISIT-01 VISIT-02 VISIT-03 VISIT-07 VISIT-09 EXP-01 APPR-02 the consultant scans the visit code in and out, signs the note, and a flagged visit goes to review", async ({ browser }) => {
    const { client, visitId } = await bookAVisit();
    const page = await consultantPage(browser);

    // VISIT-01: today's visit is on Today.
    await page.goto(`${ORIGINS.field}/`);
    const onToday = page.locator(`a[href^="/visits/${visitId}"]`).first();
    await expect(onToday).toBeVisible();
    await onToday.click();
    // Today's top card has a Check in of its own: wait until the visit is open.
    await expect(page).toHaveURL(new RegExp(`/visits/${visitId}`));
    if (!page.url().endsWith("/check-in")) await page.locator("[data-side-panel]").getByRole("link", { name: "Check in" }).click();
    await expect(page).toHaveURL(new RegExp(`/visits/${visitId}/check-in$`));

    // VISIT-02: the visit code holds a link to the agency's visit code page with the token.
    await expect(page.getByText(`Scan Flow Test’s visit code`)).toBeVisible();
    await showCode(page, `${ORIGINS.site}/c/${client.token}`);
    await expect(page).toHaveURL(new RegExp(`/visits/${visitId}/run$`));
    await showChecks(page);
    // A new client has no point on the map in dev, so the visit is flagged and the consultant is told.
    await expect(page.getByText("Address not on the map").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Your supervisor reviews this visit.").filter({ visible: true })).toBeVisible();

    // VISIT-03, VISIT-07, VISIT-09.
    await checkOutAndSubmit(page, visitId);
    await expect(page.getByRole("status").filter({ hasText: "Submitted for review" })).toBeVisible();
    await page.context().close();

    // APPR-02: not every check passed, so the visit waits for the supervisor, with the reason.
    await inReview(browser, visitId, /not on the map/i);
  });

  test("VISIT-05 binder missing: a check-in by hand with a reason is always flagged for review, and Operations is told to print the code again", async ({ browser }) => {
    const { client, visitId } = await bookAVisit();
    const page = await consultantPage(browser);

    await page.goto(`${ORIGINS.field}/visits/${visitId}/check-in`);
    // A button that opens the form beside the camera on a wide screen, a link to its own page on a phone.
    const byHand = "Check in by hand";
    await page.getByRole("button", { name: byHand }).or(page.getByRole("link", { name: byHand })).click();
    // The radio itself is hidden: the whole row is what a finger presses.
    await page.getByText("The binder isn’t here", { exact: true }).click();
    await expect(page.getByRole("radio", { name: "The binder isn’t here" })).toBeChecked();
    await page.getByRole("textbox", { name: "Anything your supervisor should know (optional)" }).fill("The family moved and the binder is packed in a box.");
    await expect(page.getByText("Your supervisor approves every check-in by hand.")).toBeVisible();
    await page.getByRole("button", { name: "Check in", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/visits/${visitId}/run$`));
    await showChecks(page);
    await expect(page.getByText(/Code not scanned/).filter({ visible: true })).toBeVisible();

    await checkOutAndSubmit(page, visitId);
    await expect(page.getByRole("status").filter({ hasText: "Submitted for review" })).toBeVisible();
    await page.context().close();
    await inReview(browser, visitId, /Code not scanned: manual check-in/);

    // Operations hears at once, and the notice opens the client's visit code page to print it.
    const ops = await atDesk(browser, "operations");
    const notices = await ops.newPage();
    await notices.goto(`${ORIGINS.staff}/notifications`);
    const notice = notices.locator(`a[href="/individuals/${client.id}/visit-code"]`).first();
    await expect(notice).toContainText("Print the code again");
    await notice.click();
    await expect(notices).toHaveURL(new RegExp(`/individuals/${client.id}/visit-code$`));
    await expect(notices.getByRole("button", { name: "Print page" })).toBeVisible();
    await ops.close();
  });

  test("VISIT-08 VISIT-09 the consultant counts the target behaviors from the client's plan during the visit, and the counts are on the submitted visit", async ({ browser }) => {
    const { visitId, firstName, card, targets } = await bookTkVisit();
    const [first, second] = targets as [string, string];
    const context = await onDevice(browser, "tkConsultant");
    await cardCamera(context);
    await standAt(context, ORIGINS.fieldTk);
    const page = await context.newPage();

    await page.goto(`${ORIGINS.fieldTk}/visits/${visitId}/check-in`);
    await expect(page.getByText(`Scan ${firstName}’s visit code`)).toBeVisible();
    await showCode(page, card);
    await expect(page).toHaveURL(new RegExp(`/visits/${visitId}/run$`));
    await expect(page.getByRole("link", { name: "End visit" })).toBeVisible();

    // VISIT-21: one card holds everything to record, with the plan's target behaviors. Taps save a moment after the last one.
    await expect(page.getByRole("heading", { name: "Record", level: 2 })).toBeVisible();
    for (let i = 0; i < 3; i++) await page.getByRole("button", { name: `One more: ${first}` }).click();
    await page.getByRole("button", { name: `One more: ${second}` }).click();
    await page.getByRole("button", { name: `One more: ${second}` }).click();
    await page.getByRole("button", { name: `One fewer: ${second}` }).click();
    // The taps reach the office, then a fresh load shows them.
    const bcba = await staffApi("tkBcba");
    const saved = async () => {
      const v = await bcba.get<{ behaviors: { behavior: string; count: number }[] }>(`/visits/${visitId}`);
      return v.behaviors.map((b) => `${b.behavior}: ${b.count}`);
    };
    await expect.poll(saved, { timeout: 15_000 }).toEqual([`${first}: 3`, `${second}: 1`]);
    await bcba.dispose();
    await expect(page.getByText(/^Saved \d/)).toBeVisible();
    await page.reload();
    await expect(page.getByRole("status", { name: first, exact: true }).last()).toHaveText("3 times");
    await expect(page.getByRole("status", { name: second, exact: true }).last()).toHaveText("1 time");

    await page.getByRole("link", { name: "End visit" }).click();
    await expect(page).toHaveURL(new RegExp(`/visits/${visitId}/check-out$`));
    await page.getByRole("button", { name: "Check out" }).click();
    await expect(page).toHaveURL(new RegExp(`/visits/${visitId}/service-log$`));
    await page.getByRole("link", { name: "Write note" }).click();

    // T&K's FBS note asks which target behaviors happened, from the same plan. Fields by their labels.
    // Where the service took place is on the service log, not the note (D-129).
    await page.getByRole("textbox", { name: "Who was present" }).fill("Mother");
    const observed = page.getByRole("group", { name: "Target behaviors" });
    for (const b of [first, second]) {
      const box = observed.getByRole("checkbox", { name: b });
      if (!(await box.isChecked())) await box.click();
    }
    await page.getByRole("textbox", { name: "Goals worked on" }).fill("Asking for a break with the picture card.");
    await page.getByRole("textbox", { name: "Narrative" }).fill("Practised asking for a break. Two short episodes ended with the calm-down routine.");
    await page.getByRole("button", { name: "Submit note" }).click();
    await page.getByRole("alertdialog", { name: /^Submit the note about / }).getByRole("button", { name: "Submit note" }).click();
    await page.getByRole("link", { name: "Open service log" }).click();
    // VISIT-26: the log says where the service took place before it is submitted.
    await page.locator("[data-side-panel]").getByRole("link", { name: "Edit", exact: true }).click();
    await page.getByRole("combobox", { name: "Location", exact: true }).selectOption({ label: "On-Site" });
    // VISIT-27: a service log is never submitted without what was done.
    await page.getByRole("textbox", { name: "Services performed" }).fill("Worked on the plan's replacement behaviors at home.");
    await page.locator("[data-form-modal]").getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("button", { name: "Submit visit" }).click();
    await page.getByRole("alertdialog", { name: /^Submit the visit with / }).getByRole("button", { name: "Submit visit" }).click();
    await expect(page.getByRole("status").filter({ hasText: /Submitted (for review|and approved)/ })).toBeVisible();
    await context.close();

    // The counts saved with the visit: the BCBA's visit record lists them.
    const staff = await atDesk(browser, "tkBcba");
    const record = await staff.newPage();
    await record.goto(`${ORIGINS.staffTk}/visits/${visitId}`);
    const behaviors = record.getByRole("region", { name: "Behaviors" });
    await expect(behaviors).toContainText(new RegExp(`${first}\\s*3 times`));
    await expect(behaviors).toContainText(new RegExp(`${second}\\s*Once`));
    await expect(behaviors).toContainText("Counted by Harpreet Mann during the visit");
    await staff.close();
  });
  test("VISIT-01 Today shows the units left on each visit's authorization, on a phone, a tablet and a laptop", async ({ browser }) => {
    // A new client's authorization has 40 units and none used.
    const { visitId } = await bookAVisit();
    const page = await consultantPage(browser);
    await page.goto(`${ORIGINS.field}/`);
    // Its row in Your day. The top card may hold it too, when it is the next one.
    const visit = page.getByRole("listitem").filter({ has: page.locator(`a[href="/visits/${visitId}"]`) });
    const left = /\b40 (hours|units) left\b/;
    await expect(visit.getByText(left)).toBeVisible();
    for (const width of [820, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(visit.getByText(left)).toBeVisible();
    }
    await page.context().close();
    // Nobody goes to this visit: take it off Nhia's day.
    const office = await staffApi("owner");
    await office.patch(`/visits/${visitId}`, { status: "cancelled", cancelReason: "Flow test: units left only" });
    await office.dispose();
  });

});
