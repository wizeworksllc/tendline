// Flow 8, a lost or damaged card (docs/01-product/user-flows.md and
// docs/03-architecture/visit-verification.md, "Card lifecycle"). The office
// replaces the client's card in one action: the old token stops working and a
// new card is made. A scan of the old card is flagged, CARD_INACTIVE; a scan of
// the new card passes the card check.
//
// Each run makes its own client and books two visits today with Nhia Vue: one
// scanned with the old card, one with the new.
import { expect, test } from "@playwright/test";
import { ORIGINS } from "../../src/places.ts";
import { atDesk, bookToday, cardCamera, finishVisit, newClient, onDevice, runMark, showChecks, showCode, staffApi, staffId, standAt, tokenOf } from "../../src/flows.ts";

test.describe("flow 8: lost or damaged card", () => {
  test.describe.configure({ timeout: 300_000 });

  test("CLIENT-04 VISIT-02 VISIT-04 the office replaces a lost card in one action; the old card is flagged at check-in and the new one passes", async ({ browser }) => {
    const owner = await staffApi("owner");
    const [nhia, priya] = await Promise.all([staffId(owner, "Nhia Vue"), staffId(owner, "Priya Natarajan")]);
    const client = await newClient(owner, runMark(), { bcbaId: priya });
    const oldCard = (await owner.get<{ card: { shortCode: string } }>(`/clients/${client.id}/card`)).card.shortCode;

    // The office replaces the card, saying why.
    const staff = await atDesk(browser, "owner");
    const record = await staff.newPage();
    await record.goto(`${ORIGINS.staff}/individuals/${client.id}/card`);
    await expect(record.getByText(`Card ${oldCard}, issued`)).toBeVisible();
    await record.getByRole("button", { name: "Replace card…" }).click();
    const dialog = record.getByRole("dialog", { name: `Replace card ${oldCard}?` });
    await expect(dialog).toContainText("The old card stops working now");
    await dialog.getByRole("combobox", { name: "Why" }).selectOption({ label: "Lost" });
    await dialog.getByRole("button", { name: "Replace card" }).click();
    await expect(dialog).toBeHidden();
    // The new card is ready to print, and the old one is listed as ended.
    await expect(record.getByText(`Card ${oldCard}, issued`)).toBeHidden();
    await expect(record.getByRole("button", { name: "Print card" })).toBeVisible();
    await expect(record.getByText(oldCard).first()).toBeVisible();
    await staff.close();
    const newToken = tokenOf(await owner.get(`/clients/${client.id}/card`));
    expect(newToken).not.toBe(client.token);

    const field = await onDevice(browser, "consultant");
    await cardCamera(field);
    await standAt(field, ORIGINS.field);
    const page = await field.newPage();

    // The old card: the check-in is flagged for the supervisor, naming the card.
    const first = await bookToday(owner, { clientId: client.id, authorizationId: client.authorizationId, staffId: nhia });
    await page.goto(`${ORIGINS.field}/visits/${first}/check-in`);
    await showCode(page, `${ORIGINS.site}/c/${client.token}`);
    await expect(page).toHaveURL(new RegExp(`/visits/${first}$`));
    await showChecks(page);
    await expect(page.getByText("Card is no longer active").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Your supervisor reviews this visit.").filter({ visible: true })).toBeVisible();

    // The new card passes the card check.
    const second = await bookToday(owner, { clientId: client.id, authorizationId: client.authorizationId, staffId: nhia });
    await page.goto(`${ORIGINS.field}/visits/${second}/check-in`);
    await showCode(page, `${ORIGINS.site}/c/${newToken}`);
    await expect(page).toHaveURL(new RegExp(`/visits/${second}$`));
    await expect(page.getByRole("link", { name: "End visit" })).toBeVisible();
    await expect(page.getByText("Card is no longer active")).toHaveCount(0);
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
