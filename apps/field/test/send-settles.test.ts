import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fieldFormat, fieldWords } from "@tendline/i18n";

// The outbox keeps items in IndexedDB; here it only records what was kept.
const kept: unknown[] = [];
let storageWorks = true;
vi.mock("@/lib/outbox", () => ({
  isOffline: (e?: unknown) => e instanceof TypeError,
  queue: async (...args: unknown[]) => {
    if (!storageWorks) throw new DOMException("full", "QuotaExceededError");
    kept.push(args);
  },
}));

const { sendOrQueue } = await import("@/lib/send-or-queue");
const { failedWords, NoAnswer, SEND_DEADLINE_MS, withDeadline } = await import("@/lib/settle");

const label = { client: "Amrit G." };
const send = <T>(online: () => Promise<T>) => sendOrQueue(online, "check_out", "v-1", { point: null }, label);

/** What Next throws when an open page calls a server action a release removed (REL-02). */
function releaseError() {
  const e = new Error('Server Action "abc123" was not found on the server.');
  e.name = "UnrecognizedActionError";
  return e;
}

beforeEach(() => {
  kept.length = 0;
  storageWorks = true;
});
afterEach(() => vi.useRealTimers());

describe("VISIT-03 PLAT-08 a send always comes back", () => {
  it("VISIT-03 gives the server's answer, refusals included", async () => {
    await expect(send(async () => ({ error: null }))).resolves.toEqual({ queued: false, result: { error: null } });
    await expect(send(async () => ({ error: "Check in before you check out" }))).resolves.toEqual({
      queued: false,
      result: { error: "Check in before you check out" },
    });
    expect(kept).toHaveLength(0);
  });

  it("VISIT-03 says it failed, and keeps nothing, when the server answers with an error (the 409 seen mid-release)", async () => {
    const sent = await send(() => Promise.reject(new Error("POST /visits/v-1/check-out failed with 409")));
    expect(sent).toEqual({ queued: false, result: null });
    expect(kept).toHaveLength(0);
  });

  it("VISIT-06 keeps the check-out in the outbox when a release reached the server while the page was open", async () => {
    const sent = await send(() => Promise.reject(releaseError()));
    expect(sent).toEqual({ queued: true });
    expect(kept).toHaveLength(1);
  });

  it("VISIT-06 keeps the check-out in the outbox when the server never answers", async () => {
    vi.useFakeTimers();
    const pending = send(() => new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(SEND_DEADLINE_MS);
    await expect(pending).resolves.toEqual({ queued: true });
  });

  it("VISIT-06 keeps it with no connection, as before", async () => {
    await expect(send(() => Promise.reject(new TypeError("Failed to fetch")))).resolves.toEqual({ queued: true });
  });

  it("PLAT-08 says it failed when the phone cannot keep it either", async () => {
    storageWorks = false;
    await expect(send(() => Promise.reject(releaseError()))).resolves.toEqual({ queued: false, result: null });
  });
});

describe("PLAT-08 a deadline on a send", () => {
  it("PLAT-08 passes the answer through, and gives up with NoAnswer once the time is up", async () => {
    await expect(withDeadline(Promise.resolve(3))).resolves.toBe(3);
    vi.useFakeTimers();
    const late = withDeadline(new Promise(() => {}), 1000);
    const caught = late.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await caught).toBeInstanceOf(NoAnswer);
  });

  it("PLAT-08 asks for a reload after a release, and a plain try again otherwise", () => {
    const w = fieldWords("en").outbox;
    expect(failedWords(releaseError(), w)).toBe(w.updated);
    expect(failedWords(new Error("boom"), w)).toBe(w.failed);
  });
});

describe("VISIT-03 the check-out screen's words", () => {
  it("VISIT-03 says the check-out failed in both languages", () => {
    expect(fieldWords("en").checkout.failed).toBe("Check-out didn’t go through. Try again.");
    expect(fieldWords("es").checkout.failed).toBeTruthy();
  });

  it("VISIT-03 says what a visit bills as time, not a count of units", () => {
    const en = fieldFormat("en");
    expect(en.billed(2, "15min")).toBe("30 min");
    expect(en.billed(6, "15min")).toBe("1 h 30 min");
    expect(en.billed(1.25, "hour")).toBe("1 h 15 min");
    expect(en.billed(1, "day")).toBe("1 day");
    expect(en.billed(1, "visit")).toBe("1 visit");
    expect(fieldFormat("es").billed(1, "visit")).toBe("1 visita");
  });
});
