import { describe, expect, it } from "vitest";
import { crisisDraftId, endCall } from "@/lib/crisis-call";

describe("ending a crisis call (CRISIS-02)", () => {
  it("CRISIS-02 End call runs the save and returns the server's answer", async () => {
    const sent: string[] = [];
    const ended = await endCall(async () => {
      sent.push("call");
      return { error: null };
    }, true);
    expect(sent).toEqual(["call"]);
    expect(ended).toEqual({ sent: true, result: { error: null } });
  });

  it("CRISIS-02 End call with no connection sends nothing, so the draft stays on the device", async () => {
    const sent: string[] = [];
    const ended = await endCall(async () => {
      sent.push("call");
      return { error: null };
    }, false);
    expect(sent).toEqual([]);
    expect(ended).toEqual({ sent: false });
  });

  it("CRISIS-02 a request that never reaches the server counts as no connection", async () => {
    const ended = await endCall(() => Promise.reject(new TypeError("Failed to fetch")), true);
    expect(ended).toEqual({ sent: false });
  });

  it("CRISIS-02 keeps one draft per client, named by ID only", () => {
    expect(crisisDraftId("0b7f")).toBe("crisis:0b7f");
  });
});
