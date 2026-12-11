import { accessibility } from "@/lib/pages";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = accessibility.title;
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return ogImage(accessibility);
}
