import type { PageContent } from "./types";
import { site } from "@/lib/site";

/** WEB-02 for Tendline's own site: what this website collects. The apps have their own notices, shown by each agency. */
export const privacyContent = {
  h1: "Privacy on this website",
  lead: `This page covers ${site.origin.replace("https://", "")} only. The apps agencies use, and the records in them, are covered by each agency’s own notice and its agreement with Tendline.`,
  sections: {
    collect: {
      heading: "What this site collects",
      points: [
        "No cookies. Nothing is stored in your browser.",
        "No analytics, advertising or tracking scripts, and no third-party embeds.",
        "One form: the walkthrough request on the contact page. It asks for your name, work email, agency and, if you like, a phone number and a message. Nothing else is collected.",
        "Fonts and images come from this site, so your browser does not contact Google or anyone else to show a page.",
      ],
    },
    logs: {
      heading: "Server logs",
      intro:
        "Like every web server, ours records each request to keep the site running and safe: the page address, the time, the response and the network address it came from. Query strings and headers are removed before anything is written, so no cookies or browser details are kept.",
    },
    email: {
      heading: "If you ask for a walkthrough or write to us",
      intro: `A walkthrough request is kept on Tendline's own servers and read by the Tendline team, and so is mail to ${site.contactEmail}. We use it only to answer you, and never sell it or share it for marketing. Please do not send client information in the form or by email.`,
    },
    rights: {
      heading: "Your choices",
      intro: `California residents can ask what we hold about them and ask us to delete it. Write to ${site.contactEmail}.`,
    },
  },
} satisfies PageContent;

/** The accessibility statement for this website and the apps. */
export const accessibilityContent = {
  h1: "Accessibility",
  lead: "Families, consultants and office staff use Tendline on every kind of device, some with screen readers, magnifiers or a keyboard alone. We build for all of them.",
  sections: {
    standard: {
      heading: "The standard we build to",
      intro: "Tendline’s apps and this website are built to the Web Content Accessibility Guidelines (WCAG) 2.1, level AA.",
      points: [
        "Text and controls meet AA contrast.",
        "Every state is shown in words and an icon, never by colour alone.",
        "Everything works with a keyboard, with a visible focus ring.",
        "Pages are built with real headings, landmarks and labels for screen readers.",
        "Motion is kept small, and turned off when your device asks for less.",
        "Families and consultants can use English or Spanish.",
      ],
    },
    testing: {
      heading: "How we check",
      intro: "Each screen must work with a keyboard alone and with a screen reader before it ships. An agency’s brand colour is measured for contrast when it is set.",
    },
    report: {
      heading: "Tell us about a barrier",
      intro: `If something on this site or in a Tendline app is hard to use, write to ${site.contactEmail}. Say the page and what happened. We reply within two business days.`,
    },
  },
} satisfies PageContent;
