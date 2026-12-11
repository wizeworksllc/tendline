import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { answerEngines } from "@/lib/crawlers";
import { absolute, indexable } from "@/lib/site";

/**
 * Search engines and the AI crawlers that answer questions (ChatGPT, Claude,
 * Perplexity, Gemini, Apple) are named one by one and let in (MKT-04), so a
 * blanket rule added later can't shut them out by accident. Read per request:
 * the same image runs everywhere. Nothing is disallowed, in any environment:
 * a crawler must fetch a page to read its noindex (the X-Robots-Tag header on
 * dev and staging, or a page's own robots meta tag). A blocked page that is linked
 * from elsewhere can still be listed as a bare address (MKT-05).
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  if (!indexable()) return { rules: [{ userAgent: "*", allow: "/" }] };
  return {
    rules: [
      { userAgent: answerEngines, allow: "/" },
      { userAgent: "*", allow: "/" },
    ],
    sitemap: absolute("/sitemap.xml"),
    host: absolute("/"),
  };
}
