import { describe, expect, it } from "vitest";
import { calendarFromEnv, CalendarRefused, testCalendar, type CalendarEvent } from "../src/index.ts";

const event: CalendarEvent = { title: "Visit", allDay: false, start: "2031-03-03T17:00:00.000Z", end: "2031-03-03T18:00:00.000Z", timeZone: "America/Los_Angeles", place: null, link: "https://app.demo.localhost/visits/1" };

describe("CAL-05 calendar providers", () => {
  it("CAL-05 has no provider without a driver, and refuses the test one in production or an unknown one", () => {
    expect(calendarFromEnv({})).toBeNull();
    expect(calendarFromEnv({ CALENDAR_DRIVER: "test" })?.providers).toEqual(["test"]);
    expect(() => calendarFromEnv({ CALENDAR_DRIVER: "test", NODE_ENV: "production" })).toThrow(/development only/);
    expect(() => calendarFromEnv({ CALENDAR_DRIVER: "outlook-somewhere" })).toThrow(/not a known calendar provider/);
  });

  it("CAL-02 sends the person straight back to the callback with a test code, and trades it for a token reference", async () => {
    const cal = testCalendar();
    const url = new URL(cal.authorizeUrl("test", "signed-state", "https://app.demo.localhost/settings/calendar/callback"));
    expect([url.origin + url.pathname, url.searchParams.get("state"), url.searchParams.get("code")]).toEqual([
      "https://app.demo.localhost/settings/calendar/callback",
      "signed-state",
      "test-code-test",
    ]);
    const got = await cal.exchange("test", "test-code-test", "https://app.demo.localhost/settings/calendar/callback");
    expect(got.account).toBe("Test calendar");
    expect(got.tokenRef).toMatch(/^test-/);
    await expect(cal.exchange("test", "made-up", "x")).rejects.toBeInstanceOf(CalendarRefused);
  });

  it("CAL-03 puts, changes and removes events, and fails as told", async () => {
    const cal = testCalendar();
    const access = { provider: "test", tokenRef: "test-a" };
    const { eventId } = await cal.put(access, null, event);
    expect((await cal.put(access, eventId, { ...event, title: "Time off" })).eventId).toBe(eventId);
    expect(cal.events("test-a").get(eventId)?.title).toBe("Time off");
    await cal.remove(access, eventId);
    expect(cal.events("test-a").size).toBe(0);
    cal.fail("test-a", "access_ended");
    await expect(cal.put(access, null, event)).rejects.toMatchObject({ failure: "access_ended" });
    expect(cal.calls.map((c) => c.op)).toEqual(["put", "put", "remove"]);
  });
});
