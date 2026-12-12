import { describe, expect, it } from "vitest";
import { payrollFromEnv, testPayroll, type PayrollPushBatch } from "../src/index.ts";

const batch = (periodId: string): PayrollPushBatch => ({ periodId, startsOn: "2026-11-01", endsOn: "2026-11-15", mileageCode: "MILEAGE", expenseCode: "EXPENSE", lines: [] });

describe("PAY-03 payroll senders", () => {
  it("has no sender without a driver, and refuses the test one in production or an unknown one", () => {
    expect(payrollFromEnv({})).toBeNull();
    expect(payrollFromEnv({ PAYROLL_DRIVER: "test" })?.name).toBe("Test payroll");
    expect(() => payrollFromEnv({ PAYROLL_DRIVER: "test", NODE_ENV: "production" })).toThrow(/development only/);
    expect(() => payrollFromEnv({ PAYROLL_DRIVER: "unknown-provider" })).toThrow(/not a known payroll provider/);
  });

  it("takes a period once, and refuses when told to fail", async () => {
    const p = testPayroll();
    expect(await p.push(batch("a"))).toEqual({ reference: "TEST-1" });
    expect(await p.push(batch("a"))).toEqual({ reference: "TEST-1" });
    expect(await p.push(batch("b"))).toEqual({ reference: "TEST-2" });
    expect(p.pushes).toHaveLength(2);
    await expect(testPayroll({ fail: true }).push(batch("c"))).rejects.toThrow(/refused/);
  });
});
