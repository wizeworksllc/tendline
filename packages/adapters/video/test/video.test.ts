// LMS-06 on the real ffmpeg: the videos are made here, a second or two of a test picture.
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ffmpegVideo } from "../src/index.ts";

let dir: string;
const at = (name: string) => join(dir, name);
const film = (name: string, ...args: string[]) =>
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=1080x1920:rate=60:duration=2", ...args, at(name)]);

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "tendline-video-"));
});
afterAll(() => rm(dir, { recursive: true, force: true }));

describe("LMS-06 a video that plays everywhere", () => {
  it("LMS-06 a tall phone video comes out as a 720-wide MP4 that starts before it is all loaded, without where it was filmed", async () => {
    film("phone.mov", "-f", "lavfi", "-i", "sine=duration=2", "-c:v", "mpeg4", "-metadata", "location=+36.7378-119.7871/");
    const made = await ffmpegVideo().convert(at("phone.mov"), at("phone.mp4"), { maxSeconds: 60 });
    expect(made).toMatchObject({ ok: true, width: 720, height: 1280 });
    const bytes = await readFile(at("phone.mp4"));
    expect(bytes.subarray(4, 8).toString("latin1")).toBe("ftyp");
    // The index is ahead of the pictures.
    expect(bytes.indexOf("moov")).toBeLessThan(bytes.indexOf("mdat"));
    expect(bytes.includes("+36.7378")).toBe(false);
    if (made.ok) {
      expect(made.bytes).toBe(bytes.length);
      expect(Math.round(made.seconds)).toBe(2);
    }
  });

  it("LMS-06 an HDR video is brought to the colours every screen shows", async () => {
    film("hdr.mov", "-vf", "format=yuv420p10le,setparams=color_primaries=bt2020:color_trc=arib-std-b67:colorspace=bt2020nc:range=tv", "-c:v", "libx264");
    expect(await ffmpegVideo().convert(at("hdr.mov"), at("hdr.mp4"), { maxSeconds: 60 })).toMatchObject({ ok: true, width: 720 });
    const seen = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=pix_fmt,color_transfer", "-of", "csv=p=0", at("hdr.mp4")]).toString();
    expect(seen.trim()).toBe("yuv420p,bt709");
  });

  it("LMS-06 says what is wrong with a file it cannot use", async () => {
    await writeFile(at("words.mp4"), "Not a video at all.");
    expect(await ffmpegVideo().convert(at("words.mp4"), at("out.mp4"), { maxSeconds: 60 })).toEqual({ ok: false, error: "not_a_video" });
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=duration=1", at("sound.m4a")]);
    expect(await ffmpegVideo().convert(at("sound.m4a"), at("out.mp4"), { maxSeconds: 60 })).toEqual({ ok: false, error: "not_a_video" });
    film("long.mov", "-c:v", "mpeg4");
    expect(await ffmpegVideo().convert(at("long.mov"), at("out.mp4"), { maxSeconds: 1 })).toEqual({ ok: false, error: "too_long" });
  });
});
