import { AUDIENCES, type ContentShelf, type ContentSummary } from "@tendline/contracts";
import { HomeBlocks } from "@/components/home-blocks";
import { api, getBranding, getSite } from "@/lib/api";
import { words } from "@/lib/lang";
import { portalHref } from "@/lib/links";

/**
 * WEB-01, WEB-10: what the agency does, how a referral works, where it works,
 * and the crisis line for its clients, in the sections the agency picked and
 * the order it set in Settings: Website.
 */
export default async function Home({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const [branding, site, { t, terms, lang }, query] = await Promise.all([getBranding(), getSite(), words(), searchParams]);
  const audience = AUDIENCES.find((a) => a === query.for) ?? "coordinator";
  const wantsArticles = site.hasResources && site.website.blocks.some((b) => b.kind === "articles" && b.enabled);
  let articles: ContentSummary[] = [];
  if (wantsArticles) {
    const res = await api(`/public/resources?lang=${lang}`);
    if (res.ok) articles = ((await res.json()) as ContentShelf).items;
  }
  return <HomeBlocks ctx={{ site, branding: branding!, t, terms, lang, audience, articles, portalHref: await portalHref(site) }} />;
}
