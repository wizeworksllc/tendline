import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", async (real) => ({ ...(await real<typeof import("next/server")>()), connection: async () => undefined }));

const { default: robots } = await import("@/app/robots");
const { default: sitemap } = await import("@/app/sitemap");
const { proxy, config: proxyConfig } = await import("@/proxy");
const { questionsContent } = await import("@/content/questions");
const { answerEngines } = await import("@/lib/crawlers");
const { llmsFullTxt, llmsTxt } = await import("@/lib/llms");
const { footerPages, indexedPages, pages, questions } = await import("@/lib/pages");
const { allPhotos } = await import("@/lib/photos");
const { faqPage, pageMetadata } = await import("@/lib/seo");
const { site } = await import("@/lib/site");

afterEach(() => vi.unstubAllEnvs());

describe("MKT-03 search metadata", () => {
  it("MKT-03 gives every page its own title and a description short enough to show whole", () => {
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
    for (const p of pages) expect(p.description.length, p.path).toBeLessThanOrEqual(160);
  });

  it("MKT-03 points every page's canonical link at tendline.app", () => {
    for (const p of pages) expect(pageMetadata(p).alternates?.canonical).toBe(new URL(p.path, site.origin).toString());
  });

  it("MKT-03 lists every indexed page in the sitemap", () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls).toEqual(indexedPages.map((p) => new URL(p.path, site.origin).toString()));
  });

  it("MKT-03 marks a page that must not be indexed noindex in its own metadata", () => {
    expect(pageMetadata({ ...pages[0]!, path: "/hidden", indexed: false }).robots).toEqual({ index: false, follow: true });
  });
});

describe("MKT-07 walkthrough requests", () => {
  it("MKT-07 has a contact page, linked from the footer, and no sign-in page", () => {
    expect(footerPages.map((p) => p.path)).toContain("/contact");
    expect(pages.some((p) => p.path === "/sign-in")).toBe(false);
  });

  it("MKT-07 tells answer engines where to ask for a walkthrough", () => {
    expect(llmsTxt()).toContain("https://tendline.app/contact");
    expect(llmsFullTxt()).toContain("## Book a walkthrough");
  });

  it("MKT-07 says in the privacy notice what the form collects", async () => {
    const { privacyContent } = await import("@/content/policies");
    expect(privacyContent.sections.collect.points.join(" ")).toMatch(/One form: the walkthrough request/);
  });
});

describe("MKT-08 what's new", () => {
  it("MKT-08 is linked from the footer, and shows only released notes marked for the website", async () => {
    const { siteReleases } = await import("@/lib/releases");
    expect(footerPages.map((p) => p.path)).toContain("/whats-new");
    const notes = siteReleases().flatMap((r) => r.notes);
    expect(notes.length).toBeGreaterThan(0);
    for (const n of notes) expect(n.website && n.kind !== "internal", n.id).toBe(true);
  });

  it("MKT-08 gives answer engines the same changes", async () => {
    const { siteReleases } = await import("@/lib/releases");
    const text = llmsFullTxt();
    expect(text).toContain("## What’s new in Tendline");
    for (const n of siteReleases().flatMap((r) => r.notes)) expect(text).toContain(n.en.title);
  });
});

describe("MKT-04 answer engines", () => {
  it("MKT-04 lets the named search and AI crawlers in on production and gives them the sitemap", async () => {
    vi.stubEnv("TENDLINE_ENV", "prod");
    const r = await robots();
    const rules = [r.rules].flat();
    expect(rules[0]).toMatchObject({ userAgent: answerEngines, allow: "/" });
    expect(answerEngines).toEqual(expect.arrayContaining(["GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "Bingbot"]));
    expect(r.sitemap).toBe("https://tendline.app/sitemap.xml");
  });

  it("MKT-04 llms.txt names the product and links every indexed page", () => {
    const text = llmsTxt();
    expect(text.startsWith("# Tendline\n\n> ")).toBe(true);
    for (const p of indexedPages) expect(text).toContain(`](${new URL(p.path, site.origin).toString()})`);
  });

  it("MKT-04 llms-full.txt carries every answer from the questions page word for word", () => {
    const text = llmsFullTxt();
    for (const q of questionsContent.sections.faq.items) expect(text).toContain(q.text);
  });

  it("MKT-04 publishes every visible question and answer as FAQPage data", () => {
    const faq = questionsContent.sections.faq.items;
    const data = faqPage(questions, faq) as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
    expect(data.mainEntity.map((q) => [q.name, q.acceptedAnswer.text])).toEqual(faq.map((q) => [q.title, q.text]));
  });
});

describe("MKT-05 nonprod is never indexed", () => {
  it("MKT-05 lets crawlers into dev, staging and a laptop to read the noindex, and names no sitemap", async () => {
    for (const env of ["dev", "staging", ""]) {
      vi.stubEnv("TENDLINE_ENV", env);
      expect(await robots()).toEqual({ rules: [{ userAgent: "*", allow: "/" }] });
    }
  });

  it("MKT-05 puts the noindex header on the photos too", () => {
    expect(proxyConfig.matcher.join()).not.toContain("_next/static");
  });

  it("MKT-05 sends a noindex header everywhere but production", () => {
    vi.stubEnv("TENDLINE_ENV", "staging");
    expect(proxy().headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    vi.stubEnv("TENDLINE_ENV", "prod");
    expect(proxy().headers.get("X-Robots-Tag")).toBeNull();
  });
});

describe("MKT-02 photographs", () => {
  it("MKT-02 credits every photo file with its creator, source and public-domain licence", () => {
    const files = readdirSync(fileURLToPath(new URL("../photos", import.meta.url))).filter((f) => f.endsWith(".jpg"));
    expect(allPhotos.map((p) => `${p.slug}.jpg`).sort()).toEqual(files.sort());
    for (const p of allPhotos) {
      expect(p.creator, p.slug).not.toBe("");
      expect(p.source, p.slug).toMatch(/^https:\/\/stocksnap\.io\/photo\//);
      expect(p.license.url, p.slug).toBe("https://creativecommons.org/publicdomain/zero/1.0/");
    }
  });

  it("MKT-02 describes every photo in a full sentence for screen readers", () => {
    for (const p of allPhotos) expect(p.alt, p.slug).toMatch(/^[A-Z].{30,}\.$/);
  });
});
