// Flow 6, a crisis call (docs/01-product/user-flows.md). Nhia Vue takes a call
// about one of her clients, opens the client's crisis plan from the call
// screen, ticks the steps she tried and what is happening, ends and saves the
// call. The office sees it on the client's record.
//
// The client is Harjot Mendoza, a seeded demo client on Nhia's team with a
// signed crisis plan. Each run adds one call, told apart by its run mark.
import { expect, test } from "@playwright/test";
import { ORIGINS } from "../../src/places.ts";
import { atDesk, onDevice, runMark, staffApi } from "../../src/flows.ts";

const CLIENT = "Harjot Mendoza";

test.describe("flow 6: crisis call", () => {
  test.describe.configure({ timeout: 300_000 });

  test("CRISIS-02 CRISIS-03 CRISIS-05 the consultant logs a call with the client's plan at hand, and the office sees it on the client's record", async ({ browser }) => {
    const mark = runMark();
    const office = await staffApi("owner");
    const { items } = await office.post<{ items: { id: string; firstName: string; lastName: string }[] }>("/clients/search", { q: CLIENT });
    await office.dispose();
    const client = items.find((c) => `${c.firstName} ${c.lastName}` === CLIENT);
    expect(client, `${CLIENT} is in the demo seed`).toBeTruthy();
    const happened = `Flow test ${mark}: ran out of the kitchen after the timer went off, stopped at the gate.`;

    const field = await onDevice(browser, "consultant");
    const page = await field.newPage();

    // The call screen: pick who the call is about.
    await page.goto(`${ORIGINS.field}/crisis`);
    await page.getByRole("searchbox", { name: "Who is the call about?" }).fill("Harjot");
    await page.getByRole("link", { name: "Harjot M." }).click();
    await expect(page).toHaveURL(new RegExp(`/crisis/new\\?client=${client!.id}`));

    // CRISIS-03: the plan's steps are on the call screen, with the 911 line.
    const steps = page.getByRole("list", { name: "What to do" });
    await expect(steps.getByRole("listitem").first()).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Danger to life" })).toContainText("call 911");
    const tried = steps.getByRole("checkbox").first();
    const firstStep = ((await tried.getAttribute("aria-label")) ?? (await tried.evaluate((el) => (el as HTMLInputElement).labels?.[0]?.textContent ?? ""))).replace(/^Tried: /, "");
    expect(firstStep.length, "the first step has a name").toBeGreaterThan(3);
    await tried.check();

    // CRISIS-02: who called, what is happening (one or more), what happened, how it ended.
    await page.getByRole("textbox", { name: "Who called" }).fill("Mother");
    await page.getByRole("checkbox", { name: "Elopement" }).check();
    await page.getByRole("checkbox", { name: "Property destruction" }).check();
    await page.getByRole("textbox", { name: "What happened" }).fill(happened);
    await page.getByRole("radio", { name: "Calmed by phone" }).check();
    await page.getByRole("textbox", { name: "Length in minutes (optional)" }).fill("6");
    await page.getByRole("button", { name: "End call and save" }).last().click();
    await expect(page.getByText("Call saved")).toBeVisible();
    await field.close();

    // CRISIS-05: the office and the client's BCBA see the call on the client's record.
    const staff = await atDesk(browser, "owner");
    const record = await staff.newPage();
    await record.goto(`${ORIGINS.staff}/clients/${client!.id}/crisis-calls`);
    const call = record.getByRole("link").filter({ hasText: happened });
    await expect(call).toBeVisible();
    await call.click();
    await expect(record.getByRole("definition").filter({ hasText: "Mother" })).toBeVisible();
    await expect(record.getByRole("definition").filter({ hasText: "Calmed by phone" })).toBeVisible();
    await expect(record.getByRole("definition").filter({ hasText: "Elopement" })).toBeVisible();
    await expect(record.getByRole("definition").filter({ hasText: firstStep })).toBeVisible();
    await expect(record.getByText("Taken by Nhia Vue").first()).toBeVisible();
    await staff.close();
  });
});
