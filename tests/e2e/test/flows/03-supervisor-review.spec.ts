// Flow 3, supervisor review (docs/01-product/user-flows.md). A visit checked
// in by hand is always flagged. Its BCBA, Priya Natarajan, finds it in
// Service logs with the reason, sends it back with a comment, the consultant
// fixes the note and signs it again, and the BCBA approves it.
//
// The flagged visit is made through the API as the consultant: flow 2 walks
// the check-in by hand on screen. Each run makes its own client.
import { expect, test } from "@playwright/test";
import { ORIGINS } from "../../src/places.ts";
import { atDesk, bookToday, finishVisit, newClient, onDevice, runMark, staffApi, staffId } from "../../src/flows.ts";

/** A visit Nhia checked into by hand, checked out of and submitted: waiting for review. */
async function flaggedVisit(): Promise<{ visitId: string; client: string }> {
  const [owner, consultant] = await Promise.all([staffApi("owner"), staffApi("consultant")]);
  const [nhia, priya] = await Promise.all([staffId(owner, "Nhia Vue"), staffId(owner, "Priya Natarajan")]);
  const client = await newClient(owner, runMark(), { bcbaId: priya });
  const visitId = await bookToday(owner, { clientId: client.id, authorizationId: client.authorizationId, staffId: nhia });
  const now = () => new Date().toISOString();
  await consultant.post(`/visits/${visitId}/check-in`, { method: "manual", reason: "card_missing", note: "The binder was left at school.", point: null, deviceTime: now() });
  await Promise.all([owner.dispose(), consultant.dispose()]);
  await finishVisit(visitId);
  return { visitId, client: client.name };
}

test.describe("flow 3: supervisor review", () => {
  // Two people and two apps, each page compiled on first use by the dev servers.
  test.describe.configure({ timeout: 300_000 });
  test("APPR-02 APPR-03 VISIT-05 the BCBA sees the flagged visit with its reason, sends it back with a comment, and approves it once fixed", async ({ browser }) => {
    const { visitId } = await flaggedVisit();
    const comment = "Say which reminder you gave for the routine, then sign again.";

    const bcba = await atDesk(browser, "bcba");
    const review = await bcba.newPage();

    // APPR-02: the queue lists only visits that need a person, each with its reason.
    await review.goto(`${ORIGINS.staff}/approvals?view=review&month=all&size=100`);
    const link = review.locator(`a[href^="/approvals/${visitId}"]`);
    const row = review.getByRole("row").filter({ has: link });
    await expect(row).toContainText("Code not scanned: manual check-in");
    await link.click();
    await expect(review).toHaveURL(new RegExp(`/approvals/${visitId}`));

    // APPR-03: send it back with what to fix.
    await review.getByRole("button", { name: /^Send back/ }).click();
    const dialog = review.getByRole("dialog", { name: "Send this visit back" });
    await dialog.getByRole("textbox", { name: "What needs fixing" }).fill(comment);
    await dialog.getByRole("button", { name: "Send back" }).click();
    await expect(dialog).toBeHidden();
    await review.goto(`${ORIGINS.staff}/approvals?view=sent_back&month=all&size=100`);
    await expect(review.getByRole("row").filter({ has: review.locator(`a[href^="/approvals/${visitId}"]`) })).toBeVisible();

    // The consultant gets the comment and submits the visit again. The submitted note stays as it was (D-128).
    const field = await onDevice(browser, "consultant");
    const fix = await field.newPage();
    await fix.goto(`${ORIGINS.field}/`);
    await fix.locator(`a[href="/visits/${visitId}/service-log"]`).first().click();
    await expect(fix).toHaveURL(new RegExp(`/visits/${visitId}/service-log$`));
    await expect(fix.locator("[data-side-panel]").getByText(comment)).toBeVisible();
    // The note's card says it is submitted; the note itself is on its own page.
    await expect(fix.getByText(/^Submitted /)).toBeVisible();
    await fix.getByRole("button", { name: "Submit visit" }).click();
    const confirm = fix.getByRole("alertdialog", { name: /^Submit the visit with / });
    await confirm.getByRole("button", { name: "Submit visit" }).click();
    await expect(fix.getByRole("status").filter({ hasText: "Submitted for review" })).toBeVisible();
    await field.close();

    // Back in the queue: the BCBA approves it, and the history keeps the send-back.
    await review.goto(`${ORIGINS.staff}/approvals/${visitId}`);
    await expect(review.getByRole("listitem").filter({ hasText: comment })).toBeVisible();
    await review.getByRole("button", { name: "Approve", exact: true }).click();
    // Approving opens the next visit in the queue.
    await expect(review).not.toHaveURL(new RegExp(`/approvals/${visitId}`));
    await review.goto(`${ORIGINS.staff}/visits/${visitId}`);
    await expect(review.getByText("Approved").first()).toBeVisible();
    await bcba.close();
  });

  test("APPR-04 the BCBA spot-checks the visits approved automatically and can take one back", async ({ browser }) => {
    const bcba = await atDesk(browser, "bcba");
    const page = await bcba.newPage();
    await page.goto(`${ORIGINS.staff}/approvals?view=auto&month=all`);
    // D-131: the status is the first filter of the queue, a select that names the list shown.
    await expect(page.getByRole("button", { name: /^Remove Auto-approved$/ })).toBeVisible();
    // Reading only: a seeded visit is opened, not reopened.
    const first = page.getByRole("rowgroup").nth(1).getByRole("link").first();
    await first.click();
    await expect(page.getByRole("button", { name: "Reopen for review" })).toBeVisible();
    await bcba.close();
  });
});
