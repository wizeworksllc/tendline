// MKT-01, MKT-03: every page on the site, once. The header, the phone dock,
// the footer, the sitemap, llms.txt and each page's metadata read this list,
// so a page added here shows up everywhere it should.
import type { Photo } from "@/lib/photos";
import { photos } from "@/lib/photos";

export type Page = {
  path: string;
  /** The <title>, without the " | Tendline" the layout adds. */
  title: string;
  /** The meta description: what a searcher reads under the link. 150 characters or less. */
  description: string;
  /** The words in the header and footer. */
  label: string;
  /** The page's photo, for its share card and structured data. */
  photo: Photo;
  /** Listed in the sitemap and llms.txt, and indexed in production. */
  indexed: boolean;
  /** The header and the phone dock. */
  nav?: { short: string };
  /** In the footer. */
  footer?: boolean;
};

export const home: Page = {
  path: "/",
  title: "Visits, crisis calls and billing for behavior services",
  description:
    "Tendline runs the day for California Regional Center vendors: verified visits, signed crisis plans, a crisis line log and eBilling worksheets.",
  label: "Home",
  photo: photos.helpingABoyDraw,
  indexed: true,
  nav: { short: "Home" },
};

export const howItWorks: Page = {
  path: "/how-it-works",
  title: "How it works: from referral to billing in one record",
  description:
    "How a Regional Center client moves through Tendline: referral, signed plan, verified visit, supervisor review, billing worksheet and the crisis line.",
  label: "How it works",
  photo: photos.sessionAtTheKitchenTable,
  indexed: true,
  nav: { short: "Steps" },
};

export const forAgencies: Page = {
  path: "/for-agencies",
  title: "For your agency: your name, your rules, your data",
  description:
    "Tendline carries your agency's brand, follows your Regional Center contracts and note templates, and lets you export every record at any time.",
  label: "For your agency",
  photo: photos.familyPlayingAtHome,
  indexed: true,
  nav: { short: "Agencies" },
};

export const security: Page = {
  path: "/security",
  title: "Security and HIPAA",
  description:
    "How Tendline protects behavior plans, crisis notes and addresses: row-level security per agency, an audit log kept six years, and a BAA with every agency.",
  label: "Security",
  photo: photos.workingOnALaptop,
  indexed: true,
  nav: { short: "Security" },
};

export const apps: Page = {
  path: "/apps",
  title: "Four apps, one record: staff, consultant, family portal and website",
  description:
    "The staff app, the consultant app that works offline, the family and facility portal, and your agency's website with a secure referral form.",
  label: "Apps",
  photo: photos.motherAndDaughterWithTablet,
  indexed: true,
  nav: { short: "Apps" },
};

export const questions: Page = {
  path: "/questions",
  title: "Questions agencies ask",
  description:
    "Plain answers about Tendline: who it is for, DDS eBilling, HIPAA, working offline, Spanish, your own domain, leaving with your data, and getting started.",
  label: "Questions",
  photo: photos.caregiverAndResident,
  indexed: true,
  footer: true,
};

export const privacy: Page = {
  path: "/privacy",
  title: "Privacy on this website",
  description: "What tendline.app collects when you visit: no cookies, no analytics, no forms. Server logs drop query strings and headers.",
  label: "Privacy",
  photo: photos.workingOnALaptop,
  indexed: true,
  footer: true,
};

export const accessibility: Page = {
  path: "/accessibility",
  title: "Accessibility",
  description: "Tendline's apps and this website are built to WCAG 2.1 AA. How we check, and how to tell us about a barrier.",
  label: "Accessibility",
  photo: photos.workingOnALaptop,
  indexed: true,
  footer: true,
};

export const photoCredits: Page = {
  path: "/photo-credits",
  title: "Photo credits",
  description: "Every photograph on tendline.app, who took it, where it came from and its licence. All are public domain (CC0).",
  label: "Photo credits",
  photo: photos.drawingAtADesk,
  indexed: true,
  footer: true,
};

/** MKT-07: where an agency asks for a walkthrough. The header's main button comes here. */
export const contact: Page = {
  path: "/contact",
  title: "Book a walkthrough",
  description: "Ask for a 30-minute walkthrough of Tendline, using made-up clients shaped like your agency. Tell us who you are, and we write back to set a time.",
  label: "Contact",
  photo: photos.workingOnALaptop,
  indexed: true,
  footer: true,
};

/** MKT-08: what changed in each release, for agencies that follow Tendline. */
export const whatsNew: Page = {
  path: "/whats-new",
  title: "What’s new",
  description: "What changed in Tendline for agencies, consultants and families, release by release, newest first.",
  label: "What’s new",
  photo: photos.workingOnALaptop,
  indexed: true,
  footer: true,
};

export const pages: Page[] = [home, howItWorks, forAgencies, security, apps, questions, whatsNew, privacy, accessibility, photoCredits, contact];
export const navPages = pages.filter((p) => p.nav);
export const footerPages = pages.filter((p) => p.footer);
export const indexedPages = pages.filter((p) => p.indexed);
