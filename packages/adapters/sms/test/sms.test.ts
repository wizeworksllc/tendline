import { describe, expect, it } from "vitest";
import { memorySms, smsFromEnv, usNumber } from "../src/index.ts";

describe("PLAT-10 text messages", () => {
  it("reads a US number written any way, and refuses anything else", () => {
    expect(usNumber("(559) 555-0177")).toBe("+15595550177");
    expect(usNumber("1-559-555-0177")).toBe("+15595550177");
    expect(usNumber("555-0177")).toBeNull();
    expect(usNumber("(059) 555-0177")).toBeNull();
    expect(usNumber("+44 20 7946 0958")).toBeNull();
  });

  it("has no sender without a driver, and refuses the Mailpit sender in production or an unknown one", () => {
    expect(smsFromEnv({})).toBeNull();
    expect(smsFromEnv({ SMS_DRIVER: "log" })).toBeNull();
    expect(() => smsFromEnv({ SMS_DRIVER: "mailpit", NODE_ENV: "production", SMTP_URL: "smtp://localhost:1025" })).toThrow(/development only/);
    expect(() => smsFromEnv({ SMS_DRIVER: "mailpit" })).toThrow(/SMTP_URL/);
    expect(() => smsFromEnv({ SMS_DRIVER: "pigeon" })).toThrow(/not a known sender/);
    expect(smsFromEnv({ SMS_DRIVER: "mailpit", SMTP_URL: "smtp://localhost:1025" })).not.toBeNull();
  });

  it("keeps texts in memory for tests", async () => {
    const sms = memorySms();
    await sms.send({ to: "+15595550177", body: "Code 123456" });
    expect(sms.sent).toEqual([{ to: "+15595550177", body: "Code 123456" }]);
  });
});
