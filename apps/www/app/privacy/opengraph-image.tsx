import { privacy } from "@/lib/pages";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = privacy.title;
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return ogImage(privacy);
}
