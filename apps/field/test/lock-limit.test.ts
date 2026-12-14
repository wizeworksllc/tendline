// PLAT-01 automatic logoff, D-61: the consultant app's lock limit comes from
// the server's environment. Unset is 5 minutes. Longer is for dev only, where
// every person is made up, and never past the 12-hour sign-in.
import { describe, expect, it } from "vitest";
import { LOCK_MINUTES, lockMinutesFrom } from "@tendline/contracts";

describe("lock limit per environment", () => {
  it("PLAT-01 is 5 minutes when LOCK_MINUTES is not set, in every environment", () => {
    expect(LOCK_MINUTES).toBe(5);
    for (const env of [undefined, "dev", "staging", "prod"]) {
      expect(lockMinutesFrom({ TENDLINE_ENV: env })).toBe(5);
      expect(lockMinutesFrom({ TENDLINE_ENV: env, LOCK_MINUTES: " " })).toBe(5);
    }
  });

  it("PLAT-01 dev may lock after 8 hours", () => {
    expect(lockMinutesFrom({ TENDLINE_ENV: "dev", LOCK_MINUTES: "480" })).toBe(480);
  });

  it("PLAT-01 refuses a longer lock outside dev", () => {
    for (const env of [undefined, "staging", "prod"]) {
      expect(() => lockMinutesFrom({ TENDLINE_ENV: env, LOCK_MINUTES: "480" })).toThrow(/dev only/);
      expect(() => lockMinutesFrom({ TENDLINE_ENV: env, LOCK_MINUTES: "6" })).toThrow(/dev only/);
    }
  });

  it("PLAT-01 allows a shorter lock anywhere", () => {
    expect(lockMinutesFrom({ TENDLINE_ENV: "prod", LOCK_MINUTES: "3" })).toBe(3);
    expect(lockMinutesFrom({ TENDLINE_ENV: "staging", LOCK_MINUTES: "5" })).toBe(5);
  });

  it("PLAT-01 refuses values that are not whole minutes, and anything past the 12-hour sign-in", () => {
    for (const bad of ["0", "-5", "2.5", "eight", "8h"]) {
      expect(() => lockMinutesFrom({ TENDLINE_ENV: "dev", LOCK_MINUTES: bad })).toThrow(/whole number/);
    }
    expect(() => lockMinutesFrom({ TENDLINE_ENV: "dev", LOCK_MINUTES: "721" })).toThrow(/12-hour/);
    expect(lockMinutesFrom({ TENDLINE_ENV: "dev", LOCK_MINUTES: "720" })).toBe(720);
  });
});
