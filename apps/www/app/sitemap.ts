import type { MetadataRoute } from "next";
import { indexedPages } from "@/lib/pages";
import { absolute, site } from "@/lib/site";

/** MKT-03: every indexed page, with its photograph so image search can find it with its credit. */
export default function sitemap(): MetadataRoute.Sitemap {
  return indexedPages.map((p) => ({
    url: absolute(p.path),
    lastModified: site.updated,
    changeFrequency: "monthly",
    priority: p.path === "/" ? 1 : p.nav ? 0.8 : 0.4,
    images: [absolute(p.photo.image.src)],
  }));
}
