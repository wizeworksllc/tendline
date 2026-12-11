import { llmsTxt } from "@/lib/llms";

/** Built once: the words only change with a release. */
export const dynamic = "force-static";

/** MKT-04: the site map for language models (llmstxt.org). The same text in every environment; robots and the noindex header keep nonprod out. */
export function GET() {
  return new Response(llmsTxt(), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
