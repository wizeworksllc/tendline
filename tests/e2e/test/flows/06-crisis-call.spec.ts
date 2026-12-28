// Flow 6, a crisis call (docs/01-product/user-flows.md). Nhia Vue takes a call
// about one of her clients from the red Crisis call button, opens the client's crisis plan from the call
// screen, marks the steps tried and what is happening, ends the call, finishes
// the record and saves it. The office sees it on the client's record.
//
// The client is the first of Nhia's own with a signed crisis plan: the seed's
// dates move, so no name is fixed. Each run adds one call, told apart by its run mark.
import { expect, test } from "@playwright/test";
import { ORIGINS } from "../../src/places.ts";
import { atDesk, onDevice, runMark, staffApi } from "../../src/flows.ts";

test.describe("flow 6: crisis call", () => {
  test.describe.configure({ timeout: 300_000 });

  test("CRISIS-02 CRISIS-03 CRISIS-05 the consultant logs a call with the client's plan at hand, and the office sees it on the client's record", async ({ browser }) => {
    const mark = runMark();
    const nhia = await staffApi("consultant");
    const { items } = await nhia.get<{ items: { id: string; firstName: string; lastName: string; mine: boolean; plan: boolean }[] }>("/crisis-clients");
    await nhia.dispose();
    const client = items.find((c) => c.mine && c.plan);
    expect(client, "one of Nhia's clients has a signed crisis plan").toBeTruthy();
    const name = `${client!.firstName} ${client!.lastName}`;
    const happened = `Flow test ${mark}: ran out of the kitchen after the timer went off, stopped at the gate.`;

    const field = await onDevice(browser, "consultant");
    const page = await field.newPage();

    // CRISIS-07: the red button is on every page. The individual whose page is open comes first.
    await page.goto(`${ORIGINS.field}/individuals/${client!.id}`);
    await page.getByRole("button", { name: "Crisis call" }).click();
    const box = page.getByRole("dialog", { name: "Crisis call" });
    await expect(box.getByText("Danger to life? Call 911 first.")).toBeVisible();
    await expect(box.getByRole("listitem").first()).toContainText("The page you are on");
    await box.getByRole("searchbox", { name: "Find by name or UCI" }).fill(name);
    await box.getByRole("link", { name }).click();
    await expect(page).toHaveURL(new RegExp(`/crisis/new\\?client=${client!.id}`));

    // CRISIS-03: the plan's steps are on the call screen, with the 911 line.
    const steps = page.getByRole("list", { name: "Crisis plan steps" });
    await expect(page.getByRole("region", { name: "Danger to life?" })).toContainText("call 911");
    await steps.getByRole("button", { name: "Tried it" }).click({ timeout: 20_000 });
    const undo = steps.getByRole("listitem").first().getByRole("button");
    await expect(steps.getByRole("listitem").first()).toContainText("Tried at");
    const firstStep = (await undo.textContent())!.trim();
    expect(firstStep.length, "the first step has a name").toBeGreaterThan(3);

    // CRISIS-02: who is calling and what is happening (one or more), while they talk.
    await page.getByText("Someone else", { exact: true }).click();
    await page.getByRole("textbox", { name: "Their name or role" }).fill("Mother");
    await page.getByRole("checkbox", { name: "Elopement" }).click();
    await page.getByRole("checkbox", { name: "Property destruction" }).click();
    await page.getByRole("textbox", { name: "What you hear" }).fill(happened);

    // Leaving does not end the call: every page shows it, with the way back.
    await expect(page.getByText("Draft saved")).toBeVisible();
    await page.goto(`${ORIGINS.field}/tasks`);
    await expect(page.getByRole("region", { name: "Crisis call still open" }).getByRole("link", { name: "Go back" })).toBeVisible();
    await page.getByRole("link", { name: /^(Back to call|Call ·)/ }).click();
    await expect(page.getByRole("textbox", { name: "What you hear" })).toHaveValue(happened);

    await page.getByRole("button", { name: "End call" }).click();
    await expect(page.getByRole("heading", { name: "Save the call" })).toBeVisible();
    await page.getByText("Calmed by phone", { exact: true }).click();
    await page.getByRole("button", { name: "Change" }).click();
    await page.getByRole("textbox", { name: "Length in minutes" }).fill("6");
    await page.getByRole("button", { name: "Save call" }).click();
    await expect(page.getByText("Call saved")).toBeVisible();
    await field.close();

    // CRISIS-05: the office and the client's BCBA see the call on the client's record.
    const staff = await atDesk(browser, "owner");
    const record = await staff.newPage();
    // CRISIS-07: the Owner reads the log and does not write it, so the box has the number and the calls.
    await record.goto(`${ORIGINS.staff}/today`);
    await record.getByRole("button", { name: "Crisis call" }).click();
    const readOnly = record.getByRole("dialog", { name: "Crisis call" });
    await expect(readOnly.getByText("I need help now")).toBeVisible();
    await expect(readOnly.getByText("I answered a call")).toHaveCount(0);
    await readOnly.getByRole("link", { name: "See calls" }).click();
    await expect(record).toHaveURL(/\/crisis\/calls/);
    await expect(readOnly).toHaveCount(0);
    await record.goto(`${ORIGINS.staff}/individuals/${client!.id}/crisis-calls`);
    // The newest call is open in full beside the list.
    await expect(record.getByRole("definition").filter({ hasText: happened })).toBeVisible();
    await expect(record.getByRole("definition").filter({ hasText: "Mother" })).toBeVisible();
    await expect(record.getByRole("definition").filter({ hasText: "Calmed by phone" })).toBeVisible();
    await expect(record.getByRole("definition").filter({ hasText: "Elopement" })).toBeVisible();
    await expect(record.getByRole("definition").filter({ hasText: firstStep })).toBeVisible();
    await expect(record.getByText("Taken by Nhia Vue").first()).toBeVisible();
    await staff.close();
  });
});
