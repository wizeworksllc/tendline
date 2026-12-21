import { afterEach, describe, expect, it, vi } from "vitest";
import { cameraView, problemOf, startCamera } from "../lib/camera";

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

describe("VISIT-02 the visit code scanner's camera", () => {
  it("says why the camera did not start", async () => {
    devices(() => fail("NotAllowedError"));
    expect(await startCamera()).toEqual({ problem: "blocked" });
    devices(() => fail("NotFoundError"));
    expect(await startCamera()).toEqual({ problem: "none" });
    devices(() => fail("NotReadableError"), ["a", "b"]);
    expect(await startCamera()).toEqual({ problem: "busy" });
    devices(() => fail("SomethingNewError"));
    expect(await startCamera()).toEqual({ problem: "failed" });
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

describe("VISIT-02 PLAT-08 the camera box tells the real cause", () => {
  const err = (name: string) => new DOMException("no", name);

  it("names the cause from the getUserMedia error", () => {
    expect(problemOf(err("NotAllowedError"))).toBe("blocked");
    expect(problemOf(err("PermissionDeniedError"))).toBe("blocked");
    expect(problemOf(err("SecurityError"))).toBe("blocked");
    expect(problemOf(err("NotFoundError"))).toBe("none");
    expect(problemOf(err("DevicesNotFoundError"))).toBe("none");
    expect(problemOf(err("NotReadableError"))).toBe("busy");
    expect(problemOf(err("TrackStartError"))).toBe("busy");
    // A name nobody documented is not blamed on another app.
    expect(problemOf(err("WeirdError"))).toBe("failed");
    expect(problemOf("not an error")).toBe("failed");
  });

  it("waits while the browser still asks, and never calls that a failure", () => {
    expect(cameraView("starting", "prompt", false)).toBe("asking");
    expect(cameraView("starting", "prompt", true)).toBe("asking");
  });

  it("says the camera is blocked when the browser says so, whatever the error was", () => {
    expect(cameraView("busy", "denied", false)).toBe("blocked");
    expect(cameraView("starting", "denied", false)).toBe("blocked");
    expect(cameraView("blocked", "prompt", false)).toBe("blocked");
  });

  it("never spins for ever: past the wait an allowed camera that sent nothing says so", () => {
    expect(cameraView("starting", "granted", false)).toBe("starting");
    expect(cameraView("starting", "granted", true)).toBe("slow");
    expect(cameraView("starting", "unknown", true)).toBe("slow");
  });

  it("keeps the cause it found, and shows the camera once it runs", () => {
    expect(cameraView("busy", "granted", false)).toBe("busy");
    expect(cameraView("none", "unknown", false)).toBe("none");
    expect(cameraView("on", "granted", true)).toBe("on");
  });
});
