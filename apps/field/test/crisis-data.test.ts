import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ api }));

import { phoneCall, phoneCalls } from "@/app/crisis/data";

const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("the crisis page's phone calls (CRISIS-06)", () => {
  beforeEach(() => api.mockReset());

  it("CRISIS-06 a reader who cannot log calls (an Owner) sees the line as off, and the page still opens", async () => {
    api.mockResolvedValueOnce(reply(403));
    await expect(phoneCalls()).resolves.toEqual({ on: false, items: [] });
    api.mockResolvedValueOnce(reply(403));
    await expect(phoneCall("p1")).resolves.toBeNull();
  });

  it("CRISIS-06 a reader who logs calls gets the list", async () => {
    api.mockResolvedValueOnce(reply(200, { on: true, items: [] }));
    await expect(phoneCalls()).resolves.toEqual({ on: true, items: [] });
  });

  it("CRISIS-06 any other failure still shows the error page", async () => {
    api.mockResolvedValueOnce(reply(500));
    await expect(phoneCalls()).rejects.toThrow("failed with 500");
  });
});
