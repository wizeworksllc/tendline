// PLAT-01 automatic logoff: the consultant app's lock code and the clock the
// lock and the idle sign-out read. Node has no localStorage, so a small one stands in.
import { beforeEach, describe, expect, it } from "vitest";
import { LOCK_TRIES } from "@tendline/contracts";
import { changeLockCode, checkLockCode, forgetLockCode, hasLockCode, saveLockCode, tooEasy, wrongTries } from "../src/components/auth/lock-code";
import { lastUse, markUse } from "../src/components/auth/last-use";
import { lockScript } from "../src/components/auth/lock-script";

const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() {
    return store.size;
  },
};

const ME = "7d0c1f9e-2b54-4d7a-9a51-3c1e8f6a2b10";
const OTHER = "0f3b6c2d-8e1a-4b9c-a7d5-61e2f4c8b930";

beforeEach(() => store.clear());

describe("app lock (PLAT-01)", () => {
  it("PLAT-01 refuses a code that is one digit 6 times or a run", () => {
    for (const code of ["000000", "777777", "123456", "456789", "987654", "543210"]) expect(tooEasy(code), code).toBe(true);
    for (const code of ["204913", "135792", "112233", "908172"]) expect(tooEasy(code), code).toBe(false);
  });

  it("PLAT-01 keeps only a salted hash of the code, one per person on the phone", async () => {
    expect(hasLockCode(ME)).toBe(false);
    await saveLockCode(ME, "204913");
    expect(hasLockCode(ME)).toBe(true);
    expect(hasLockCode(OTHER)).toBe(false);
    const saved = [...store.values()].join(" ");
    expect(saved).not.toContain("204913");
    // The same code saved again gets a new salt, so the stored hash differs.
    const first = store.get(`tendline.lock.${ME}`);
    await saveLockCode(ME, "204913");
    expect(store.get(`tendline.lock.${ME}`)).not.toBe(first);
  });

  it("PLAT-01 opens with the right code, counts wrong tries across reloads, and a right code clears them", async () => {
    await saveLockCode(ME, "204913");
    expect(await checkLockCode(ME, "204914")).toBe(false);
    expect(await checkLockCode(ME, "111111")).toBe(false);
    expect(wrongTries(ME)).toBe(2);
    expect(await checkLockCode(ME, "204913")).toBe(true);
    expect(wrongTries(ME)).toBe(0);
    // Another person's code does not open this person's lock.
    await saveLockCode(OTHER, "908172");
    expect(await checkLockCode(ME, "908172")).toBe(false);
  });

  it("PLAT-01 forgetting the code removes it and its tries", async () => {
    await saveLockCode(ME, "204913");
    await checkLockCode(ME, "000001");
    forgetLockCode(ME);
    expect(hasLockCode(ME)).toBe(false);
    expect(wrongTries(ME)).toBe(0);
    expect(await checkLockCode(ME, "204913")).toBe(false);
  });

  it("PLAT-01 changing the code refuses a wrong current code and counts it with the lock's tries", async () => {
    await saveLockCode(ME, "204913");
    expect(await changeLockCode(ME, "204914", "135792", "135792")).toEqual({ ok: false, fault: "wrong", left: LOCK_TRIES - 1 });
    expect(wrongTries(ME)).toBe(1);
    // The old code still opens the lock; the new one does not.
    expect(await checkLockCode(ME, "135792")).toBe(false);
    expect(await checkLockCode(ME, "204913")).toBe(true);
  });

  it("PLAT-01 changing the code cannot get past LOCK_TRIES: the last wrong try says sign out", async () => {
    await saveLockCode(ME, "204913");
    for (let i = 1; i < LOCK_TRIES; i++) await checkLockCode(ME, "000001");
    expect(await changeLockCode(ME, "000001", "135792", "135792")).toEqual({ ok: false, fault: "out" });
    expect(wrongTries(ME)).toBe(LOCK_TRIES);
  });

  it("PLAT-01 changing the code refuses two new codes that differ, or one too easy, and keeps the old code", async () => {
    await saveLockCode(ME, "204913");
    expect(await changeLockCode(ME, "204913", "135792", "135793")).toEqual({ ok: false, fault: "mismatch" });
    expect(await changeLockCode(ME, "204913", "123456", "123456")).toEqual({ ok: false, fault: "tooEasy" });
    expect(await checkLockCode(ME, "204913")).toBe(true);
  });

  it("PLAT-01 changing the code with the right current code stores only a hash of the new one and clears the tries", async () => {
    await saveLockCode(ME, "204913");
    await checkLockCode(ME, "000001");
    expect(await changeLockCode(ME, "204913", "135792", "135792")).toEqual({ ok: true });
    expect(wrongTries(ME)).toBe(0);
    expect([...store.values()].join(" ")).not.toContain("135792");
    expect(await checkLockCode(ME, "204913")).toBe(false);
    expect(await checkLockCode(ME, "135792")).toBe(true);
  });

  it("PLAT-01 every tab shares one clock of last use", () => {
    expect(lastUse()).toBe(0);
    markUse(1_700_000_000_000);
    expect(store.get("tendline.lastUse")).toBe("1700000000000");
    // Another tab used the app later.
    store.set("tendline.lastUse", "1700000060000");
    expect(lastUse()).toBe(1_700_000_060_000);
  });

  it("PLAT-01 the head script locks before the page draws once the lock time has passed", () => {
    const run = (last: string | null) => {
      const attrs = new Map<string, string>();
      const doc = { documentElement: { setAttribute: (k: string, v: string) => attrs.set(k, v) } };
      const ls = { getItem: () => last };
      new Function("document", "localStorage", lockScript(5))(doc, ls);
      return attrs.has("data-locked");
    };
    expect(run(String(Date.now() - 6 * 60_000))).toBe(true);
    expect(run(String(Date.now() - 60_000))).toBe(false);
    // No clock at all: locked, so a phone with nothing stored never shows the last screen.
    expect(run(null)).toBe(true);
  });
});
