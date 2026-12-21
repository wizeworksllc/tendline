// MKT-04: llms.txt (https://llmstxt.org) and llms-full.txt. A short map of the
// site for language models, and the whole site as Markdown. Both are made from
// the same content files the pages draw, so they always say the same thing.
import { whatsNewWords } from "@tendline/i18n";
import { appsContent } from "@/content/apps";
import { contactContent } from "@/content/contact";
import { forAgenciesContent } from "@/content/for-agencies";
import { homeContent } from "@/content/home";
import { howItWorksContent } from "@/content/how-it-works";
import { accessibilityContent, privacyContent } from "@/content/policies";
import { questionsContent } from "@/content/questions";
import { securityContent } from "@/content/security";
import type { PageContent, Section } from "@/content/types";
import { whatsNewContent } from "@/content/whats-new";
import type { Page } from "@/lib/pages";
import { accessibility, apps, contact, forAgencies, home, howItWorks, indexedPages, privacy, questions, security, whatsNew } from "@/lib/pages";
import { appsOf, siteReleases } from "@/lib/releases";
import { absolute, site } from "@/lib/site";

const facts = [
  "Who it is for: California agencies vendored by Regional Centers that provide behavior and crisis services (crisis intervention, behavior services, parent and staff training) in homes, schools, group homes and day programs.",
  "Visit checks: visit code scan, location, time window and authorization. A visit that passes all four with a signed note can approve itself, if the agency turns that on.",
  "Billing: nightly worksheets per Regional Center, laid out for keying into DDS eBilling. Tendline does not submit bills to DDS; there is no published interface for that.",
  "Crisis line: the on-call consultant logs calls with the client's signed crisis plan on screen; the morning team reviews every call.",
  "Security: HIPAA safeguards, Postgres row-level security per agency, audit log kept at least six years, a Business Associate Agreement with every agency, hosted on Microsoft Azure.",
  "Apps: staff app, consultant app (works offline, installs from the browser), family and facility portal (one-time code sign-in), agency website with a secure referral form.",
  "Languages: English and Spanish.",
  "White label: each agency's own name, logo, colour and domains; Tendline shows only as \"Powered by Tendline\".",
  "Data ownership: full export at any time in open formats (CSV, PDF, original files).",
  `Availability: the first agency goes live ${new Date(`${site.firstGoLive}T12:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}. Walkthroughs: ask at ${absolute(contact.path)}, or write to ${site.contactEmail}.`,
  "Not: Tendline is not a clinical provider, and does not employ consultants. It publishes no prices on this site.",
];

const link = (p: Page) => `[${p.label}](${absolute(p.path)})`;

export function llmsTxt(): string {
  return [
    `# ${site.name}`,
    "",
    `> ${site.summary}`,
    "",
    ...facts.map((f) => `- ${f}`),
    "",
    "## Pages",
    "",
    ...indexedPages.map((p) => `- ${link(p)}: ${p.description}`),
    "",
    "## Optional",
    "",
    `- [The whole site as one Markdown file](${absolute("/llms-full.txt")})`,
    `- [Sitemap](${absolute("/sitemap.xml")})`,
    "",
  ].join("\n");
}

function section(s: Section, level = "###"): string[] {
  return [
    `${level} ${s.heading}`,
    "",
    ...(s.who ? [`Who: ${s.who}`, ""] : []),
    ...(s.intro ? [s.intro, ""] : []),
    ...(s.items?.length ? [...s.items.map((i) => `- **${i.title}**: ${i.text}`), ""] : []),
    ...(s.points?.length ? [...s.points.map((p) => `- ${p}`), ""] : []),
    ...(s.note ? [s.note, ""] : []),
  ];
}

function page(p: Page, content: PageContent): string[] {
  return [`## ${content.h1}`, "", `Source: ${absolute(p.path)}`, "", content.lead, "", ...Object.values(content.sections).flatMap((s) => section(s))];
}

/** MKT-08: the releases, each change on one line. */
function releases(): string[] {
  const { kind, version } = whatsNewWords("en");
  return [
    `## ${whatsNewContent.h1}`,
    "",
    `Source: ${absolute(whatsNew.path)}`,
    "",
    whatsNewContent.lead,
    "",
    ...siteReleases().flatMap((r) => [
      `### ${version(r.version)}, ${r.date}`,
      "",
      ...r.notes.flatMap((n) => (n.kind === "internal" ? [] : [`- **${n.en.title}** (${kind[n.kind]}, ${appsOf(n)}): ${n.en.text}`])),
      "",
    ]),
  ];
}

export function llmsFullTxt(): string {
  return [
    `# ${site.name}`,
    "",
    `> ${site.summary}`,
    "",
    ...facts.map((f) => `- ${f}`),
    "",
    ...page(home, homeContent),
    ...page(howItWorks, howItWorksContent),
    ...page(forAgencies, forAgenciesContent),
    ...page(security, securityContent),
    ...page(apps, appsContent),
    ...page(questions, questionsContent),
    ...releases(),
    ...page(contact, contactContent),
    ...page(privacy, privacyContent),
    ...page(accessibility, accessibilityContent),
  ].join("\n");
}
