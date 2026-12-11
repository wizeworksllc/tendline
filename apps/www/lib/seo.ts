// MKT-03: each page's metadata and its schema.org structured data. Search
// engines read the metadata; search engines and AI answer engines both read
// the structured data, which says plainly what Tendline is, who makes it, who
// it is for, and where each photo came from.
import type { Metadata } from "next";
import type { Item } from "@/content/types";
import type { Page } from "@/lib/pages";
import { home } from "@/lib/pages";
import type { Photo } from "@/lib/photos";
import { absolute, site } from "@/lib/site";

export function pageMetadata(page: Page): Metadata {
  const url = absolute(page.path);
  return {
    title: page.path === "/" ? { absolute: `${site.name}: ${page.title.charAt(0).toLowerCase()}${page.title.slice(1)}` } : page.title,
    description: page.description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, siteName: site.name, locale: "en_US", title: page.title, description: page.description },
    twitter: { card: "summary_large_image", title: page.title, description: page.description },
    ...(page.indexed ? {} : { robots: { index: false, follow: true } }),
  };
}

type Node = Record<string, unknown>;

const ORG = `${site.origin}/#organization`;
const WEBSITE = `${site.origin}/#website`;
const SOFTWARE = `${site.origin}/#software`;

export const organization = (): Node => ({
  "@type": "Organization",
  "@id": ORG,
  name: site.name,
  url: site.origin,
  logo: { "@type": "ImageObject", url: absolute("/brand/tendline-horizontal-1200.png"), width: 1200, height: 209 },
  email: site.contactEmail,
  description: site.summary,
  parentOrganization: { "@type": "Organization", name: site.publisher },
  areaServed: { "@type": "State", name: "California" },
});

export const website = (): Node => ({
  "@type": "WebSite",
  "@id": WEBSITE,
  url: site.origin,
  name: site.name,
  description: site.summary,
  inLanguage: "en-US",
  publisher: { "@id": ORG },
});

export const softwareApplication = (features: readonly Item[]): Node => ({
  "@type": "SoftwareApplication",
  "@id": SOFTWARE,
  name: site.name,
  url: site.origin,
  description: site.summary,
  applicationCategory: "BusinessApplication",
  applicationSubCategory: "Care operations for behavior and crisis services",
  operatingSystem: "Any modern web browser; installs on iPhone and Android from the browser",
  availableLanguage: ["en", "es"],
  audience: { "@type": "BusinessAudience", audienceType: "California Regional Center vendors providing behavior and crisis services" },
  featureList: features.map((f) => `${f.title}: ${f.text}`),
  publisher: { "@id": ORG },
  releaseNotes: `First agency goes live ${site.firstGoLive}.`,
});

/** Google reads licence, creator and credit from here and can show "Licensable" in image results. */
export const imageObject = (photo: Photo): Node => ({
  "@type": "ImageObject",
  "@id": `${site.origin}/photo-credits#${photo.slug}`,
  contentUrl: absolute(photo.image.src),
  width: photo.image.width,
  height: photo.image.height,
  caption: photo.alt,
  creator: { "@type": "Person", name: photo.creator },
  creditText: `${photo.creator} via StockSnap`,
  license: photo.license.url,
  acquireLicensePage: photo.source,
  copyrightNotice: `${photo.creator}, dedicated to the public domain (CC0 1.0)`,
});

function breadcrumb(page: Page): Node {
  const trail = page.path === "/" ? [home] : [home, page];
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.label, item: absolute(p.path) })),
  };
}

/** The page itself, its breadcrumb, its photo, and anything page-specific (an FAQ, the software, a how-to). */
export function pageGraph(page: Page, extra: Node[] = []): Node {
  const url = absolute(page.path);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: page.title,
        description: page.description,
        inLanguage: "en-US",
        isPartOf: { "@id": WEBSITE },
        about: { "@id": SOFTWARE },
        primaryImageOfPage: { "@id": `${site.origin}/photo-credits#${page.photo.slug}` },
        dateModified: site.updated,
        breadcrumb: breadcrumb(page),
      },
      imageObject(page.photo),
      ...extra,
    ],
  };
}

export const faqPage = (page: Page, items: readonly Item[]): Node => ({
  "@type": "FAQPage",
  "@id": `${absolute(page.path)}#faq`,
  mainEntity: items.map((q) => ({ "@type": "Question", name: q.title, acceptedAnswer: { "@type": "Answer", text: q.text } })),
});

export const howTo = (page: Page, name: string, steps: readonly { heading: string; intro?: string }[]): Node => ({
  "@type": "HowTo",
  "@id": `${absolute(page.path)}#howto`,
  name,
  step: steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.heading, text: s.intro })),
});
