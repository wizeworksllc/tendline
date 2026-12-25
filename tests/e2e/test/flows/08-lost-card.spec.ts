// Flow 8, a lost or damaged visit code (docs/01-product/user-flows.md and
// docs/03-architecture/visit-verification.md, "Visit code lifecycle"). The office
// replaces the client's code in one action: the old token stops working and a
// new code is made. A scan of the old one is flagged, CARD_INACTIVE; a scan of
// the new one passes the check.
//
// Each run makes its own client and books two visits today with Nhia Vue: one
// scanned with the old code, one with the new.
import { expect, test } from "@playwright/test";
import { ORIGINS } from "../../src/places.ts";
import { atDesk, bookToday, cardCamera, finishVisit, newClient, onDevice, runMark, showChecks, showCode, staffApi, staffId, standAt, tokenOf } from "../../src/flows.ts";

test.describe("flow 8: lost or damaged visit code", () => {
  test.describe.configure({ timeout: 300_000 });

  test("CLIENT-04 VISIT-02 VISIT-04 the office replaces a lost visit code in one action; the old one is flagged at check-in and the new one passes", async ({ browser }) => {
    const owner = await staffApi("owner");
    const [nhia, priya] = await Promise.all([staffId(owner, "Nhia Vue"), staffId(owner, "Priya Natarajan")]);
    const client = await newClient(owner, runMark(), { bcbaId: priya });
    const oldCode = (await owner.get<{ card: { shortCode: string } }>(`/clients/${client.id}/card`)).card.shortCode;

    // The office replaces the code, saying why.
    const staff = await atDesk(browser, "owner");
    const record = await staff.newPage();
    await record.goto(`${ORIGINS.staff}/individuals/${client.id}/visit-code`);
    await expect(record.getByText(`Code ${oldCode}, made`)).toBeVisible();
    await record.getByRole("button", { name: "Replace code…" }).click();
    const dialog = record.getByRole("dialog", { name: `Replace visit code ${oldCode}?` });
    await expect(dialog).toContainText("The old code stops working now");
    await dialog.getByRole("combobox", { name: "Why" }).selectOption({ label: "Lost" });
    await dialog.getByRole("button", { name: "Replace code" }).click();
    await expect(dialog).toBeHidden();
    // The new code is ready to print, and the old one is listed as ended.
    await expect(record.getByText(`Code ${oldCode}, made`)).toBeHidden();
    await expect(record.getByRole("button", { name: "Print page" })).toBeVisible();
    await expect(record.getByText(oldCode).first()).toBeVisible();
    await staff.close();
    const newToken = tokenOf(await owner.get(`/clients/${client.id}/card`));
    expect(newToken).not.toBe(client.token);

    const field = await onDevice(browser, "consultant");
    await cardCamera(field);
    await standAt(field, ORIGINS.field);
    const page = await field.newPage();

    // The old code: the check-in is flagged for the supervisor, naming the code.
    const first = await bookToday(owner, { clientId: client.id, authorizationId: client.authorizationId, staffId: nhia });
    await page.goto(`${ORIGINS.field}/visits/${first}/check-in`);
    await showCode(page, `${ORIGINS.site}/c/${client.token}`);
    await expect(page).toHaveURL(new RegExp(`/visits/${first}/run$`));
    await showChecks(page);
    await expect(page.getByText("Visit code is no longer active").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Your supervisor reviews this visit.").filter({ visible: true })).toBeVisible();

    // The new code passes the check.
    const second = await bookToday(owner, { clientId: client.id, authorizationId: client.authorizationId, staffId: nhia });
    await page.goto(`${ORIGINS.field}/visits/${second}/check-in`);
    await showCode(page, `${ORIGINS.site}/c/${newToken}`);
    await expect(page).toHaveURL(new RegExp(`/visits/${second}/run$`));
    await expect(page.getByRole("link", { name: "End visit" })).toBeVisible();
    await expect(page.getByText("Visit code is no longer active")).toHaveCount(0);
    await field.close();

    const flags = async (id: string) => (await owner.get<{ flags: { code: string }[] }>(`/visits/${id}`)).flags.map((f) => f.code);
    expect(await flags(first)).toContain("CARD_INACTIVE");
    expect(await flags(second)).not.toContain("CARD_INACTIVE");
    expect(await flags(second)).not.toContain("CARD_MISMATCH");

    // Finish both visits, so they leave Nhia's day: checked out and signed, waiting for review.
    for (const id of [first, second]) await finishVisit(id);
    await owner.dispose();
  });
});
