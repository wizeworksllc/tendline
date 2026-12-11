import { TextPage } from "@/components/text-page";
import { privacyContent } from "@/content/policies";
import { privacy } from "@/lib/pages";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(privacy);

export default function PrivacyPage() {
  return <TextPage page={privacy} content={privacyContent} />;
}
