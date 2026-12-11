import { contact } from "@/lib/pages";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = contact.title;
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return ogImage(contact);
}
