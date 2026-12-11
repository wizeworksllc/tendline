import { photoCredits } from "@/lib/pages";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = photoCredits.title;
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return ogImage(photoCredits);
}
