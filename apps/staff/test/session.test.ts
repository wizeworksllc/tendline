import { describe, expect, it, vi } from "vitest";

const answer = vi.hoisted(() => ({ res: new Response() }));

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("../lib/api", () => ({
  TWO_STEP_PATH: "/two-step",
  apiRaw: async () => answer.res,
  returning: async (to: string) => `${to}?next=%2Ftoday`,
}));

/** The session module afresh: it keeps one answer per request. */
async function currentUser() {
  vi.resetModules();
  return (await import("../lib/session")).currentUser();
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("who is signed in", () => {
  it("PLAT-01 someone signed in without two-step is sent to turn it on, whatever their roles", async () => {
    answer.res = json(403, { error: { code: "MFA_REQUIRED", message: "Turn on two-step sign-in to continue" } });
    await expect(currentUser()).rejects.toThrow("redirect /two-step?next=%2Ftoday");
  });

  it("PLAT-01 nobody signed in is no user, and the page's own sign-in check takes over", async () => {
    answer.res = json(401, { error: { code: "AUTH_REQUIRED", message: "Sign in required" } });
    await expect(currentUser()).resolves.toBeNull();
  });
});
