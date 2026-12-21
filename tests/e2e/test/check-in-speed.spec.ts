// PLAT-09: scan-to-check-in under 3 seconds online. Runs only against a
// production build of the field app: set SPEED_FIELD_ORIGIN, such as
// http://field.demo.localhost:3101.
//
// The camera is a canvas that shows the client's card, so the time to start a
// real camera is not in the number. Everything after it is: the page on 4G,
// reading the code, the location, the server and the visit screen. The test
// checks in one of today's visits, then puts the visit back as it was. Local
// database only.
import { expect, test } from "@playwright/test";
import { connect } from "@tendline/db";
import { sql } from "drizzle-orm";
import { encode } from "uqr";
import { LOGINS, stateFile } from "../src/places.ts";
import { keepUnlocked } from "../src/lock.ts";

const ORIGIN = process.env.SPEED_FIELD_ORIGIN ?? "";
const BUDGET_MS = 3_000;

interface Booked {
  visitId: string;
  token: string;
  lat: number;
  lng: number;
}

function ownerDb() {
  const url = process.env.DATABASE_OWNER_URL ?? "";
  if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) throw new Error("The check-in speed test changes a visit, so it runs only on a local database");
  return connect(url, { max: 1 });
}

/** A visit of the test consultant's, booked for today at a home, with its client's card. */
async function findVisit(): Promise<Booked | null> {
  const { db, close } = ownerDb();
  try {
    await db.execute(sql`select set_config('app.tenant_id', (select id::text from platform.tenants where slug = 'demo'), false)`);
    const rows = await db.execute<{ visit_id: string; token: string; lat: string | null; lng: string | null }>(sql`
      select v.id as visit_id, k.token, c.address_lat as lat, c.address_lng as lng
      from app.visits v
      join app.staff s on s.id = v.staff_id
      join app.clients c on c.id = v.client_id
      join app.cards k on k.client_id = v.client_id and k.deactivated_at is null and k.kind = 'qr_card'
      join platform.tenants t on t.id = v.tenant_id
      where s.email = ${LOGINS.consultant.email}
        and v.status = 'scheduled' and v.facility_id is null
        and (v.scheduled_start at time zone t.time_zone)::date = (now() at time zone t.time_zone)::date
      order by v.scheduled_start
      limit 1`);
    const r = rows[0];
    if (!r) return null;
    return { visitId: r.visit_id, token: r.token, lat: Number(r.lat ?? 44.98), lng: Number(r.lng ?? -93.27) };
  } finally {
    await close();
  }
}

/** Puts the visit back to booked: the fields a check-in sets, and the trip it records. */
async function putBack(visitId: string): Promise<void> {
  const { db, close } = ownerDb();
  try {
    await db.execute(sql`select set_config('app.tenant_id', (select id::text from platform.tenants where slug = 'demo'), false)`);
    await db.execute(sql`delete from app.trips where visit_id = ${visitId}`);
    await db.execute(sql`
      update app.visits set status = 'scheduled', check_in_at = null, check_in_lat = null, check_in_lng = null,
        check_in_accuracy_m = null, check_in_card_id = null, check_in_method = null, manual_reason_code = null,
        manual_reason = null, offline = false, verification = null, flags = '[]'::jsonb
      where id = ${visitId}`);
  } finally {
    await close();
  }
}

test.describe("PLAT-09 scan to check-in", () => {
  test.skip(!ORIGIN, "set SPEED_FIELD_ORIGIN to a production build of the field app");
  test.use({ storageState: stateFile("consultant") });
  // PLAT-01: the consultant app opens unlocked, as on a phone in use.
  test.beforeEach(({ context }) => keepUnlocked(context));

  let booked: Booked | null = null;
  test.beforeAll(async () => {
    booked = await findVisit();
  });
  test.afterEach(async () => {
    if (booked) await putBack(booked.visitId);
  });

  test("PLAT-09 a code scan checks the visit in within 3 s on 4G", async ({ page, isMobile }) => {
    test.skip(!booked, "no visit booked today for the test consultant: run pnpm db:seed");
    const { visitId, token, lat, lng } = booked!;

    // The card's QR code, shown to the scanner as its camera.
    const cells = encode(token, { ecc: "M", border: 4 }).data;
    await page.addInitScript((rows: boolean[][]) => {
      const size = 480;
      const cell = Math.floor(size / rows.length);
      const offset = Math.floor((size - cell * rows.length) / 2);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const draw = () => {
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = "#000";
        rows.forEach((row, y) => row.forEach((on, x) => on && ctx.fillRect(offset + x * cell, offset + y * cell, cell, cell)));
      };
      draw();
      setInterval(draw, 100);
      navigator.mediaDevices.getUserMedia = async () => canvas.captureStream(15);
    }, cells);

    await page.context().grantPermissions(["geolocation"], { origin: ORIGIN });
    await page.context().setGeolocation({ latitude: lat, longitude: lng, accuracy: 10 });

    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (9_000_000 / 8) | 0, uploadThroughput: (1_500_000 / 8) | 0 });
    if (isMobile) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    // The scan is the moment the page sends the code to the server.
    let scanned = 0;
    page.on("request", (r) => {
      if (!scanned && r.method() === "POST" && r.headers()["next-action"]) scanned = Date.now();
    });

    const opened = Date.now();
    await page.goto(`${ORIGIN}/visits/${visitId}/check-in`);
    await expect(page.locator(`a[href="/visits/${visitId}/check-out"]`)).toBeVisible({ timeout: 15_000 });
    const done = Date.now();

    expect(scanned, "the scanner read the card").toBeGreaterThan(0);
    const scanToIn = done - scanned;
    const openToIn = done - opened;
    test.info().annotations.push({ type: "timing", description: `scan to checked in ${scanToIn} ms, screen open to checked in ${openToIn} ms` });
    console.log(`${isMobile ? "phone  " : "desktop"} scan to checked in ${String(scanToIn).padStart(5)} ms  screen open to checked in ${String(openToIn).padStart(5)} ms`);
    expect(scanToIn, "scan to checked in").toBeLessThan(BUDGET_MS);
  });
});
