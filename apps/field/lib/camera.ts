// Starts the camera for the card scanner (VISIT-02) and says why when it
// can't, so the screen gives the right advice instead of one message for all.

/** Why the camera did not start. The words are in the checkin scanner words. */
export type CameraProblem = "blocked" | "none" | "busy" | "unsupported";

const BLOCKED = new Set(["NotAllowedError", "SecurityError"]);
const NONE = new Set(["NotFoundError", "OverconstrainedError"]);

function problemOf(e: unknown): CameraProblem {
  const name = e instanceof DOMException || e instanceof Error ? e.name : "";
  if (BLOCKED.has(name)) return "blocked";
  if (NONE.has(name)) return "none";
  return "busy";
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
    if (problem !== "busy") return { problem };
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
