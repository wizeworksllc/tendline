// Flow 9, a family signs a plan (docs/01-product/user-flows.md). T&K's BCBA,
// Tomás Herrera, starts a new version of Ashwin Alvarado's crisis plan,
// chooses Ashwin's mother from the contacts as a signer, signs in the app and
// sends it. Jasmine Alvarado signs in the portal, and the signed copy is on the
// client record. It runs twice in one test: once with a drawn signature and
// once with "Type instead", each on a new version.
//
// T&K, because only T&K has portal contacts in the seed. Each run adds two
// versions of the crisis plan; the newest is always the one in use.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { ORIGINS } from "../../src/places.ts";
import { atDesk, onDevice, staffApi } from "../../src/flows.ts";

const CLIENT = { first: "Ashwin", last: "Alvarado" };
const FAMILY = "Jasmine Alvarado";
const PLAN = "Crisis Prevention & Intervention Plan";

interface PlanRow {
  id: string;
  type: string;
  version: number;
  status: string;
}

async function clientId(): Promise<string> {
  const bcba = await staffApi("tkBcba");
  const { items } = await bcba.post<{ items: { id: string; firstName: string; lastName: string }[] }>("/clients/search", { q: CLIENT.last });
  await bcba.dispose();
  const c = items.find((x) => x.firstName === CLIENT.first && x.lastName === CLIENT.last);
  if (!c) throw new Error("Ashwin Alvarado is not in T&K's seed");
  return c.id;
}

/**
 * The crisis plan's version being written, as a draft: a run that stopped
 * part way leaves one, and the BCBA carries on with it rather than starting
 * another. Null when there is none, so the BCBA starts a review.
 */
async function openDraft(client: string): Promise<string | null> {
  const bcba = await staffApi("tkBcba");
  const { items } = await bcba.get<{ items: PlanRow[] }>(`/clients/${client}/plans`);
  const open = items.find((p) => p.type === "crisis" && (p.status === "draft" || p.status === "signing"));
  if (open?.status === "signing") await bcba.post(`/plans/${open.id}/draft`);
  await bcba.dispose();
  return open?.id ?? null;
}

/** The BCBA's side: a new version, the family contact as a signer, the BCBA's own signature, sent. Returns the version's id. */
async function sendNewVersion(browser: Browser, client: string): Promise<{ planId: string; staff: Page }> {
  const context = await atDesk(browser, "tkBcba");
  const page = await context.newPage();
  const draft = await openDraft(client);
  if (draft) {
    await page.goto(`${ORIGINS.staffTk}/plans/${draft}`);
  } else {
    // CLIENT-02: a signed plan is locked; a change starts a new version from it.
    await page.goto(`${ORIGINS.staffTk}/individuals/${client}/plans`);
    const row = page.getByRole("row").filter({ has: page.getByRole("link", { name: PLAN }) }).filter({ hasText: "In use" });
    await row.getByRole("button", { name: "Start review" }).click();
    await page.getByRole("dialog", { name: "Start a review" }).getByRole("button", { name: "Start review" }).click();
    await expect(page.getByText(/^v\d+ draft$/)).toBeVisible();
  }
  await expect(page).toHaveURL(/\/plans\/[0-9a-f-]{36}$/);
  const planId = page.url().split("/").at(-1)!;

  // The family contact is chosen from the client's contacts, as one who signs in the portal.
  const whoSigns = page.getByRole("region", { name: "Who signs" });
  await whoSigns.getByRole("button", { name: "Edit" }).click();
  const signers = page.getByRole("dialog", { name: "Choose who signs" });
  // Start the family's line afresh: take off every signer who is not staff, then add one.
  while ((await signers.getByRole("combobox", { name: "Who" }).count()) > 0) {
    const rows = signers.getByRole("group");
    const n = await rows.count();
    for (let i = n; i >= 1; i--) {
      if ((await rows.nth(i - 1).getByRole("combobox", { name: "Who" }).count()) > 0) {
        await signers.getByRole("button", { name: `Remove signer ${i}` }).click();
        break;
      }
    }
  }
  await signers.getByRole("button", { name: "Add signer" }).click();
  const who = signers.getByRole("combobox", { name: "Who" });
  const family = await who.locator("option", { hasText: FAMILY }).getAttribute("value");
  await who.selectOption(family!);
  await expect(who.locator("option:checked")).toContainText("signs in the portal");
  await signers.getByRole("button", { name: "Save signers" }).click();
  await expect(signers).toBeHidden();
  await expect(whoSigns).toContainText(new RegExp(`${FAMILY}\\s*Guardian · Signs in the family portal`));

  // Sent for signature: the words lock.
  await page.getByRole("button", { name: "Send for signature" }).click();
  const send = page.getByRole("dialog", { name: "Send for signature" });
  await expect(send.getByRole("listitem").filter({ hasText: FAMILY })).toBeVisible();
  await send.getByRole("button", { name: "Send for signature" }).click();
  await expect(send).toBeHidden();
  await expect(page.getByText(/^v\d+ waiting for signatures$/)).toBeVisible();

  // The BCBA signs first, in the app.
  await whoSigns.getByRole("button", { name: "Record signature" }).first().click();
  const record = page.getByRole("dialog", { name: "Record a signature" });
  await record.getByRole("button", { name: "Record signature" }).click();
  await expect(record).toBeHidden();
  await expect(whoSigns).toContainText("Signed in the app");
  return { planId, staff: page };
}

/** The family's side: the plan to sign is on the portal's home page; read it and sign. */
async function familySigns(browser: Browser, planId: string, how: "draw" | "type"): Promise<void> {
  const context = await onDevice(browser, "family");
  const page = await context.newPage();
  // PORTAL-01: what is waiting for the family is on the home page.
  await page.goto(`${ORIGINS.portal}/`);
  await page.locator(`a[href="/plans/${planId}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`/plans/${planId}$`));
  await page.getByRole("link", { name: "Review and sign" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/plans/${planId}/sign$`));

  // PORTAL-03: tick that the plan was read, give the full name, and sign.
  await page.getByRole("checkbox", { name: /^I read the (whole plan|plan and what changed)$/ }).check();
  await page.getByRole("textbox", { name: "Your full name" }).fill(FAMILY);
  if (how === "draw") {
    const pad = page.getByRole("img", { name: /^Sign with your/ });
    const box = (await pad.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.6);
    await page.mouse.down();
    for (const [x, y] of [[0.3, 0.35], [0.45, 0.7], [0.6, 0.4], [0.8, 0.65]] as const) await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 6 });
    await page.mouse.up();
  } else {
    await page.getByRole("button", { name: "Type instead" }).click();
    await expect(page.getByRole("img", { name: "Your typed name is your signature." })).toContainText(FAMILY);
  }
  await page.getByRole("button", { name: "Sign", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("You signed the plan");
  // The family keeps the signed copy too, under Documents.
  await page.goto(`${ORIGINS.portal}/documents`);
  await expect(page.locator(`a[href="/plans/${planId}"]`).filter({ visible: true })).toHaveCount(1);
  await context.close();
}

/** The signed copy on the client record: the version is final and in use, with the family's portal signature. */
async function signedOnRecord(staff: Page, planId: string, client: string): Promise<void> {
  await staff.goto(`${ORIGINS.staffTk}/plans/${planId}`);
  await expect(staff.getByText(/^v\d+ final$/)).toBeVisible();
  await expect(staff.getByRole("region", { name: "Who signs" })).toContainText(new RegExp(`${FAMILY}\\s*Guardian · Signed in the portal`));
  // The signed copy prints as a PDF. Fetched inside the page: Node cannot resolve *.localhost.
  const pdf = await staff.evaluate(async (path) => {
    const r = await fetch(path);
    return { status: r.status, type: r.headers.get("content-type") ?? "" };
  }, `/plans/${planId}/pdf`);
  expect(pdf).toEqual({ status: 200, type: expect.stringContaining("application/pdf") });
  await staff.goto(`${ORIGINS.staffTk}/individuals/${client}/plans`);
  await expect(staff.getByRole("row").filter({ has: staff.locator(`a[href="/plans/${planId}"]`) })).toContainText("In use");
}

test.describe("flow 9: family or facility signs a plan", () => {
  test.describe.configure({ timeout: 420_000 });

  test("CLIENT-02 PORTAL-01 PORTAL-03 the BCBA sends a new plan version to the family, who sign it in the portal, drawn once and typed once, and the signed copy is on the record", async ({ browser }) => {
    const client = await clientId();

    const drawn = await sendNewVersion(browser, client);
    await familySigns(browser, drawn.planId, "draw");
    await signedOnRecord(drawn.staff, drawn.planId, client);
    await drawn.staff.context().close();

    const typed = await sendNewVersion(browser, client);
    await familySigns(browser, typed.planId, "type");
    await signedOnRecord(typed.staff, typed.planId, client);
    await typed.staff.context().close();
  });
});
