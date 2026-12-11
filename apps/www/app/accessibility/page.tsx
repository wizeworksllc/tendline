import { TextPage } from "@/components/text-page";
import { accessibilityContent } from "@/content/policies";
import { accessibility } from "@/lib/pages";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(accessibility);

export default function AccessibilityPage() {
  return <TextPage page={accessibility} content={accessibilityContent} />;
}
