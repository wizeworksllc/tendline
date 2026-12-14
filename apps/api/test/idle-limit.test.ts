// PLAT-01 automatic logoff, D-61: the idle limit comes from the server's
// environment. Unset is 15 minutes. Longer is for dev only, where every person
// is made up, and never past the 12-hour sign-in.
import { describe, expect, it } from "vitest";
import { IDLE_MINUTES, idleMinutesFrom } from "@tendline/contracts";

describe("idle limit per environment", () => {
  it("PLAT-01 is 15 minutes when IDLE_MINUTES is not set, in every environment", () => {
    expect(IDLE_MINUTES).toBe(15);
    for (const env of [undefined, "dev", "staging", "prod"]) {
      expect(idleMinutesFrom({ TENDLINE_ENV: env })).toBe(15);
      expect(idleMinutesFrom({ TENDLINE_ENV: env, IDLE_MINUTES: " " })).toBe(15);
    }
  });

  it("PLAT-01 allows 480 minutes only with TENDLINE_ENV=dev", () => {
    expect(idleMinutesFrom({ TENDLINE_ENV: "dev", IDLE_MINUTES: "480" })).toBe(480);
  });

  it("PLAT-01 refuses a limit over 15 minutes outside dev", () => {
    for (const env of [undefined, "staging", "prod", "Dev"]) {
      expect(() => idleMinutesFrom({ TENDLINE_ENV: env, IDLE_MINUTES: "480" })).toThrow(/dev only/);
      expect(() => idleMinutesFrom({ TENDLINE_ENV: env, IDLE_MINUTES: "16" })).toThrow(/dev only/);
    }
  });

  it("PLAT-01 allows a shorter limit anywhere", () => {
    expect(idleMinutesFrom({ TENDLINE_ENV: "prod", IDLE_MINUTES: "10" })).toBe(10);
    expect(idleMinutesFrom({ TENDLINE_ENV: "staging", IDLE_MINUTES: "15" })).toBe(15);
  });

  it("PLAT-01 refuses a value that is not a whole number of minutes, or passes the 12-hour sign-in", () => {
    for (const bad of ["0", "-5", "7.5", "8h", "abc"]) {
      expect(() => idleMinutesFrom({ TENDLINE_ENV: "dev", IDLE_MINUTES: bad })).toThrow(/whole number/);
    }
    expect(() => idleMinutesFrom({ TENDLINE_ENV: "dev", IDLE_MINUTES: "721" })).toThrow(/12-hour/);
    expect(idleMinutesFrom({ TENDLINE_ENV: "dev", IDLE_MINUTES: "720" })).toBe(720);
  });
});
