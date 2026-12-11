// Facts about Tendline itself, used by every page, the metadata, the
// structured data and llms.txt. Tendline is the platform, not an agency, so
// these are not tenant settings (CLAUDE.md: nothing tenant-specific in code).

export const site = {
  name: "Tendline",
  /** The canonical address. Every environment points canonical links here; only production is indexed (MKT-05). */
  origin: "https://tendline.app",
  /** Q-01 decides who owns Tendline; WizeWorks builds and runs it until then. */
  publisher: "WizeWorks LLC",
  /** Where walkthrough requests are emailed (WALKTHROUGH_EMAIL on the API), and the address for people who would rather write. */
  contactEmail: "hello@wize.works",
  /** One sentence that says what Tendline is. Search results and AI answers quote it. */
  summary:
    "Tendline is software for California agencies that provide behavior and crisis services to Regional Center clients: verified field visits, signed crisis plans, a crisis line log, and billing worksheets for DDS eBilling, under the agency's own name.",
  /** When the content on the site last changed. Shown in the sitemap and the structured data. */
  updated: "2026-12-11",
  /** The first agency goes live on this date (project plan). */
  firstGoLive: "2027-03-01",
} as const;

/** An absolute address on the canonical origin. */
export const absolute = (path: string) => new URL(path, site.origin).toString();

/** MKT-05: only production is indexed. Unset (a laptop) counts as not production. */
export const indexable = () => process.env.TENDLINE_ENV === "prod";
