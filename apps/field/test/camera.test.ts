import { afterEach, describe, expect, it, vi } from "vitest";
import { startCamera } from "../lib/camera";

const fail = (name: string) => Promise.reject(new DOMException("no", name));
const STREAM = { id: "stream" };

function devices(getUserMedia: (c: MediaStreamConstraints) => Promise<unknown>, ids: string[] = []) {
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: vi.fn(getUserMedia),
      enumerateDevices: async () => ids.map((deviceId) => ({ kind: "videoinput", deviceId })),
    },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("VISIT-02 the card scanner's camera", () => {
  it("says why the camera did not start", async () => {
    devices(() => fail("NotAllowedError"));
    expect(await startCamera()).toEqual({ problem: "blocked" });
    devices(() => fail("NotFoundError"));
    expect(await startCamera()).toEqual({ problem: "none" });
    devices(() => fail("NotReadableError"), ["a", "b"]);
    expect(await startCamera()).toEqual({ problem: "busy" });
    vi.stubGlobal("navigator", {});
    expect(await startCamera()).toEqual({ problem: "unsupported" });
  });

  it("tries the next camera when the first one sends nothing", async () => {
    devices((c) => {
      const id = (c.video as { deviceId?: { exact: string } }).deviceId?.exact;
      return id === "real" ? Promise.resolve(STREAM) : fail("NotReadableError");
    }, ["virtual", "real"]);
    expect(await startCamera()).toEqual({ stream: STREAM });
  });
});
