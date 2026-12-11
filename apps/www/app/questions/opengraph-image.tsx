import { questions } from "@/lib/pages";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = questions.title;
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return ogImage(questions);
}
