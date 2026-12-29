// Service logs (D-146). The office adds a question to a service's log, adds a
// visit that is over from the individual's page (D-170), and leaves its log for
// the consultant, who submits it from the visit.
// Typed times always go to review.
//
// The new question is optional, so the other flows still submit their logs.
import { expect, test } from "@playwright/test";
import { ORIGINS } from "../../src/places.ts";
import { atDesk, clockNow, newClient, onDevice, runMark, said, staffApi, staffId } from "../../src/flows.ts";

const QUESTION = "Who else was there";

test.describe("flow 11: add a service log", () => {
  // Two apps, each page compiled on first use by the dev servers.
  test.describe.configure({ timeout: 300_000 });
  test("VISIT-27 VISIT-28 VISIT-29 VISIT-30 EXP-02 EXP-03 VISIT-37 a visit that is over is added by the office, its log finished by the consultant, and waits for review", async ({ browser }) => {
    const owner = await staffApi("owner");
    const client = await newClient(owner, runMark());
    // Early in the morning today, at a minute Nhia has free: a person cannot be in two places at once.
    const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const { items } = await owner.get<{ items: { scheduledStart: { time: string } }[] }>(`/visits?day=${clockNow().day}&staff=${await staffId(owner, "Nhia Vue")}`);
    const taken = new Set(items.map((x) => x.scheduledStart.time.slice(0, 5)));
    const free = Array.from({ length: 230 }, (_, m) => m).filter((m) => !taken.has(clock(m)));
    const minute = free[Date.now() % free.length]!;
    await owner.dispose();

    const desk = await atDesk(browser, "owner");
    const page = await desk.newPage();

    // VISIT-28: the office adds its own question. Services performed cannot be removed.
    await page.goto(`${ORIGINS.staff}/settings/service-log-templates/fbs/edit`);
    await expect(page.getByText("This field is on every service log.")).toBeVisible();
    if ((await page.getByText(QUESTION, { exact: true }).count()) === 0) {
      await page.getByRole("button", { name: "Add field" }).click();
      await page.getByRole("textbox", { name: /^Label/ }).fill(QUESTION);
      const required = page.getByRole("checkbox", { name: "Required before the log can be submitted" });
      if (await required.isChecked()) await required.click();
      await page.getByRole("button", { name: "Save version" }).click();
      await expect(page).toHaveURL(/\/settings\/service-log-templates(\?|$)/);
    }

    // VISIT-30: Add visit on the individual's page knows who it is for.
    await page.goto(`${ORIGINS.staff}/individuals/${client.id}`);
    await page.getByRole("link", { name: "Add visit" }).first().click();
    await expect(page).toHaveURL(/\/visits\/new\?/);
    await expect(page.getByRole("combobox", { name: "Individual" })).toHaveValue(new RegExp(client.name.split(" ").at(-1)!));
    await page.getByRole("combobox", { name: "Consultant" }).selectOption({ label: await page.getByRole("option", { name: /^Nhia Vue/ }).first().innerText() });
    await page.getByLabel("Start", { exact: true }).fill(clock(minute));
    await page.getByLabel("End", { exact: true }).fill(clock(minute + 1));
    // VISIT-29: a community outing asks where.
    await page.getByRole("combobox", { name: "Location" }).selectOption({ label: "Community Outing" });
    await page.getByRole("textbox", { name: "Where in the community" }).fill("Roeding Park");
    await expect(page.getByText(QUESTION)).toBeVisible();
    // D-148: it is a panel over the individual's page, and closing asks before typed words are lost.
    await expect(page.getByRole("dialog", { name: "Add visit" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Keep editing" }).click();
    await expect(page.getByRole("textbox", { name: "Where in the community" })).toHaveValue("Roeding Park");
    // D-170: the log is part of the form, and may wait; submitting is done on the visit.
    await expect(page.getByRole("textbox", { name: /^Services performed/ })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Add visit" }).getByRole("button", { name: "Submit log" })).toHaveCount(0);
    // EXP-02 EXP-03 D-164: miles and an expense go on the log while it is added. The line left open is saved too.
    const form = page.getByRole("dialog", { name: "Add visit" });
    await form.getByRole("button", { name: "Add miles" }).click();
    await form.getByRole("textbox", { name: "Miles" }).fill("12.7");
    await form.getByRole("button", { name: "Add", exact: true }).click();
    await expect(form.getByText("Typed by hand")).toBeVisible();
    await form.getByRole("button", { name: "Add expense" }).click();
    await form.getByRole("combobox", { name: "What for" }).selectOption({ label: "Parking" });
    await form.getByRole("textbox", { name: "Amount" }).fill("8");
    await page.getByRole("button", { name: "Book visit" }).click();
    await expect(page).toHaveURL(/\/visits\/[0-9a-f]{8}-/);
    const visitId = /visits\/([0-9a-f-]{36})/.exec(page.url())![1]!;
    await expect(page.getByText("Community Outing: Roeding Park")).toBeVisible();
    await expect(page.getByText(/^12\.7 miles/)).toBeVisible();
    await expect(page.getByText("Parking · $8.00")).toBeVisible();

    // The consultant finds it under To do and cannot submit it with nothing written.
    const phone = await onDevice(browser, "consultant");
    const log = await phone.newPage();
    await log.goto(`${ORIGINS.field}/visits?month=all&size=100`);
    await expect(log.locator(`a[href*="${visitId}"]`).first()).toBeVisible();
    await log.goto(`${ORIGINS.field}/visits/${visitId}`);
    // D-169: the log is written in the visit itself.
    const done = log.getByRole("textbox", { name: /^Services performed/ });
    const did = "Practised crossing at the light and asking for help.";
    // Words typed before the page has started are cleared when it does: type until they stay.
    await expect(async () => {
      await done.fill(did);
      await log.waitForTimeout(300);
      await expect(done).toHaveValue(did, { timeout: 100 });
    }).toPass({ timeout: 15_000 });
    await log.getByRole("textbox", { name: new RegExp(`^${QUESTION}`) }).fill("A cousin.");
    // D-164: the consultant changes the expense in a small box, which saves it on its own.
    await log.getByRole("button", { name: "Change: Parking · $8.00" }).click();
    const expense = log.getByRole("dialog", { name: "Change expense" });
    await expense.getByRole("textbox", { name: "Amount" }).fill("9.50");
    await expense.getByRole("button", { name: "Save" }).click();
    await expect(log.getByText("Parking · $9.50")).toBeVisible();
    await log.getByRole("button", { name: "Submit log" }).click();
    await log.getByRole("alertdialog").getByRole("button", { name: "Submit log" }).click();
    await expect(said(log, "Submitted for review")).toBeVisible();
    // D-164: they stay open to change after it is submitted. Deleting asks first.
    await log.goto(`${ORIGINS.field}/visits/${visitId}`);
    await log.getByRole("button", { name: "Delete: Parking · $9.50" }).click();
    await log.getByRole("dialog", { name: "Delete this expense?" }).getByRole("button", { name: "Delete" }).click();
    await expect(log.getByText("Parking · $9.50")).toHaveCount(0);
    await phone.close();

    // Typed times wait for a person, and the list says what was done.
    await page.goto(`${ORIGINS.staff}/visits/list?view=review&month=all&size=100`);
    const row = page.getByRole("row").filter({ has: page.locator(`a[href^="/visits/${visitId}"]`) });
    await expect(row).toContainText("Practised crossing at the light");
    await page.goto(`${ORIGINS.staff}/visits/${visitId}`);
    await expect(page.getByText("A cousin.")).toBeVisible();
    // D-164: the office changes the miles from the open log.
    await page.getByRole("button", { name: "Change: 12.7 miles" }).click();
    const miles = page.getByRole("dialog", { name: "Change miles" });
    await miles.getByRole("textbox", { name: "Miles" }).fill("10");
    await miles.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(/^10 miles/)).toBeVisible();
    await expect(page.getByText(/^Focus Based Services \(version \d+\)$/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Edit template" })).toHaveAttribute("href", /\/settings\/service-log-templates\/fbs\/edit/);
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page).not.toHaveURL(new RegExp(visitId));
    await desk.close();
  });
});
