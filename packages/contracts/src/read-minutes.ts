import type { ContentBlock } from "./index.ts";

/** CONTENT-02, LMS-05: minutes to read the words, at 200 words a minute, at least 1. Pictures and files add nothing. */
export function readMinutesOf(body: ContentBlock[]): number {
  const text = body.map((b) => (b.kind === "list" ? b.items.join(" ") : b.kind === "image" ? "" : b.text)).join(" ");
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
