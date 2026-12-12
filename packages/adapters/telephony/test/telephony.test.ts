import { describe, expect, it } from "vitest";
import { TEST_TELEPHONY_HEADER, telephonyFromEnv, testTelephony } from "../src/index.ts";

const req = (body: unknown, key?: string) =>
  new Request("http://x/", { method: "POST", body: JSON.stringify(body), headers: key ? { [TEST_TELEPHONY_HEADER]: key } : {} });

describe("CRISIS-06 phone providers", () => {
  it("has no provider without a driver, and refuses the test one in production, without a key, or an unknown one", () => {
    expect(telephonyFromEnv({})).toBeNull();
    expect(telephonyFromEnv({ TELEPHONY_DRIVER: "test", TELEPHONY_TEST_KEY: "k" })?.name).toBe("Test phone line");
    expect(() => telephonyFromEnv({ TELEPHONY_DRIVER: "test", TELEPHONY_TEST_KEY: "k", NODE_ENV: "production" })).toThrow(/development only/);
    expect(() => telephonyFromEnv({ TELEPHONY_DRIVER: "test" })).toThrow(/needs TELEPHONY_TEST_KEY/);
    expect(() => telephonyFromEnv({ TELEPHONY_DRIVER: "unknown-provider" })).toThrow(/not a known phone provider/);
  });

  it("reads only signed requests", async () => {
    const line = testTelephony("k");
    expect(await line.inbound(req({ callId: "c1", from: "+15550100123" }, "k"))).toEqual({ callId: "c1", from: "+15550100123" });
    expect(await line.inbound(req({ callId: "c1", from: "+15550100123" }))).toBeNull();
    expect(await line.inbound(req({ callId: "c1", from: "+15550100123" }, "wrong"))).toBeNull();
    expect(await line.update(req({ callId: "c1", state: "ended", seconds: 95 }, "k"))).toEqual({ callId: "c1", state: "ended", seconds: 95 });
    expect(await line.update(req({ callId: "c1", state: "hung" }, "k"))).toBeNull();
    expect(await line.ring(["+15550100999"]).json()).toEqual({ action: "ring", numbers: ["+15550100999"] });
  });
});
