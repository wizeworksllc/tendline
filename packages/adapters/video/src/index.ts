// LMS-06: makes a video that plays everywhere. Phones film in formats that many
// browsers cannot play (HEVC, HDR, .mov), so every upload is converted once, by the
// worker, with the ffmpeg program on our own server.
import { spawn } from "node:child_process";
import { stat } from "node:fs/promises";

export type VideoError = "not_a_video" | "too_long" | "broken";
export type VideoMade = { ok: true; bytes: number; seconds: number; width: number; height: number } | { ok: false; error: VideoError };

export interface VideoAdapter {
  /** Reads the video at `from` and writes the one that plays everywhere to `to`. */
  convert(from: string, to: string, opts: { maxSeconds: number }): Promise<VideoMade>;
}

interface Probe {
  format?: { duration?: string };
  streams?: Array<{ codec_type?: string; width?: number; height?: number; color_transfer?: string; disposition?: { attached_pic?: number } }>;
}

/** Runs a program to its end. Its messages can carry a file's own title, so they are never kept. */
function run(program: string, args: string[]): Promise<{ code: number | null; out: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(program, args, { stdio: ["ignore", "pipe", "ignore"] });
    let out = "";
    p.stdout.setEncoding("utf8").on("data", (d: string) => {
      out += d;
    });
    p.on("error", reject);
    p.on("close", (code) => resolve({ code, out }));
  });
}

async function probe(path: string): Promise<{ seconds: number; width: number; height: number; hdr: boolean } | null> {
  const { code, out } = await run("ffprobe", ["-v", "error", "-of", "json", "-show_format", "-show_streams", path]);
  if (code !== 0) return null;
  const info = JSON.parse(out) as Probe;
  // A song's cover is a picture too, but not a moving one.
  const picture = info.streams?.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
  const seconds = Number(info.format?.duration);
  if (!picture?.width || !picture.height || !(seconds > 0)) return null;
  return { seconds, width: picture.width, height: picture.height, hdr: picture.color_transfer === "arib-std-b67" || picture.color_transfer === "smpte2084" };
}

/** The short side at most 720, both sides even, as H.264 asks. */
const SIZE = "scale=w='if(gt(iw,ih),-2,trunc(min(720,iw)/2)*2)':h='if(gt(iw,ih),trunc(min(720,ih)/2)*2,-2)'";
/** HDR as phones film it, brought to the colours every screen shows. Without this it looks grey. */
const HDR = "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709";

const argsFor = (from: string, to: string, hdr: boolean) => [
  "-v", "error", "-nostdin", "-y",
  "-i", from,
  "-map", "0:v:0", "-map", "0:a:0?",
  // Where and on what phone it was filmed stays out of the copy.
  "-map_metadata", "-1", "-map_chapters", "-1",
  "-vf", `${SIZE}${hdr ? `,${HDR}` : ""},format=yuv420p`,
  "-c:v", "libx264", "-preset", "veryfast", "-profile:v", "high", "-level", "4.0", "-crf", "24", "-maxrate", "2500k", "-bufsize", "5000k", "-fpsmax", "30",
  "-c:a", "aac", "-b:a", "128k", "-ac", "2",
  "-threads", "2",
  "-movflags", "+faststart",
  "-f", "mp4", to,
];

export function ffmpegVideo(): VideoAdapter {
  return {
    async convert(from, to, { maxSeconds }) {
      const found = await probe(from);
      if (!found) return { ok: false, error: "not_a_video" };
      if (found.seconds > maxSeconds) return { ok: false, error: "too_long" };
      if ((await run("ffmpeg", argsFor(from, to, found.hdr))).code !== 0) return { ok: false, error: "broken" };
      const made = await probe(to);
      if (!made) return { ok: false, error: "broken" };
      return { ok: true, bytes: (await stat(to)).size, seconds: made.seconds, width: made.width, height: made.height };
    },
  };
}

/** For tests: answers what it is told, and writes the same bytes. */
export function fakeVideo(answer: (from: string) => Promise<VideoMade>, write: (from: string, to: string) => Promise<void>): VideoAdapter {
  return {
    async convert(from, to) {
      const made = await answer(from);
      if (made.ok) await write(from, to);
      return made;
    },
  };
}
