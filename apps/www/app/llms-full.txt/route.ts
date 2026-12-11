import { llmsFullTxt } from "@/lib/llms";

/** Built once: the words only change with a release. */
export const dynamic = "force-static";

/** MKT-04: the whole site as one Markdown file, from the same words the pages show. */
export function GET() {
  return new Response(llmsFullTxt(), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
