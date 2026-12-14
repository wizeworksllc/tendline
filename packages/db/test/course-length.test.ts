import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { mp4Seconds } from "../src/courses.ts";

/** LMS-02: a video lesson's length comes from the video, so the page never shows a length the video disagrees with. */
const box = (type: string, body: Uint8Array) => {
  const out = new Uint8Array(8 + body.length);
  new DataView(out.buffer).setUint32(0, out.length);
  out.set([...type].map((c) => c.charCodeAt(0)), 4);
  out.set(body, 8);
  return out;
};
const mvhd0 = (timescale: number, duration: number) => {
  const body = new Uint8Array(100);
  const v = new DataView(body.buffer);
  v.setUint32(12, timescale);
  v.setUint32(16, duration);
  return box("mvhd", body);
};
const join = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

describe("LMS-02 lesson length from the video", () => {
  it("reads the synthetic seed video as 12 seconds", () => {
    const bytes = new Uint8Array(readFileSync(fileURLToPath(new URL("../src/dev-seed/courses/de-escalation-basics/lesson.mp4", import.meta.url))));
    expect(mp4Seconds(bytes)).toBe(12);
  });

  it("finds the movie header after other boxes", () => {
    const bytes = join(box("ftyp", new Uint8Array(8)), box("free", new Uint8Array(4)), box("moov", mvhd0(600, 600 * 330)));
    expect(mp4Seconds(bytes)).toBe(330);
  });

  it("gives null when there is no movie header", () => {
    expect(mp4Seconds(join(box("ftyp", new Uint8Array(8)), box("mdat", new Uint8Array(16))))).toBeNull();
    expect(mp4Seconds(new Uint8Array([0, 0, 0, 99, 0x6d, 0x6f, 0x6f, 0x76]))).toBeNull();
  });
});
