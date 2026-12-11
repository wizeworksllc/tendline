import { home } from "@/lib/pages";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = home.title;
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return ogImage(home);
}
