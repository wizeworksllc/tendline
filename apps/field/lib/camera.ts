// Starts the camera for the visit code scanner (VISIT-02) and says why when it
// can't, so the screen gives the right advice instead of one message for all.
import type { Permission } from "./permission";

/** Why the camera did not start. The words are in the checkin scanner words. */
export type CameraProblem = "blocked" | "none" | "busy" | "failed" | "slow" | "unsupported";
/** What the camera box shows. "asking" is the browser's own question still open: waiting, not a failure. */
export type CameraView = "starting" | "asking" | "on" | CameraProblem;

/** How long the camera may take, once allowed, before the screen says it hasn't started. */
export const CAMERA_WAIT_MS = 12_000;

const BLOCKED = new Set(["NotAllowedError", "PermissionDeniedError", "SecurityError"]);
const NONE = new Set(["NotFoundError", "DevicesNotFoundError", "OverconstrainedError"]);
const BUSY = new Set(["NotReadableError", "TrackStartError", "AbortError"]);

/** The getUserMedia error's name as a cause. A name the browser didn't document is "failed", never a guess. */
export function problemOf(e: unknown): CameraProblem {
  const name = e instanceof DOMException || e instanceof Error ? e.name : "";
  if (BLOCKED.has(name)) return "blocked";
  if (NONE.has(name)) return "none";
  if (BUSY.has(name)) return "busy";
  return "failed";
}

/**
 * What to show, from where the camera got to, what the browser says about the
 * permission, and whether the wait ran out. A blocked permission wins over any
 * error name. While the browser is still asking, the screen waits and says so,
 * however long it takes; only an allowed or unknown permission runs out of time.
 */
export function cameraView(camera: "starting" | "on" | CameraProblem, permission: Permission, waitedOut: boolean): CameraView {
  if (camera === "on") return "on";
  if (permission === "denied") return "blocked";
  if (camera !== "starting") return camera;
  if (permission === "prompt") return "asking";
  return waitedOut ? "slow" : "starting";
}

/**
 * The back camera when there is one. When the first camera will not start
 * (another app holds it, or a virtual camera sends nothing), every other
 * camera is tried before giving up.
 */
export async function startCamera(): Promise<{ stream: MediaStream } | { problem: CameraProblem }> {
  if (!navigator.mediaDevices?.getUserMedia) return { problem: "unsupported" };
  try {
    return { stream: await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }) };
  } catch (first) {
    const problem = problemOf(first);
    if (problem !== "busy" && problem !== "failed") return { problem };
    const cameras = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter((d) => d.kind === "videoinput" && d.deviceId);
    for (const cam of cameras) {
      try {
        return { stream: await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: cam.deviceId } }, audio: false }) };
      } catch (next) {
        // A camera that is blocked stays blocked; any other one may still work.
        if (problemOf(next) === "blocked") return { problem: "blocked" };
      }
    }
    return { problem };
  }
}
