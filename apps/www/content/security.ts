import type { PageContent } from "./types";

export const securityContent = {
  h1: "Built for HIPAA from the first line",
  lead:
    "Behavior plans, crisis notes and home addresses are among the most sensitive things an agency holds. Here is how Tendline protects them, in plain terms.",
  sections: {
    isolation: {
      heading: "Each agency is walled off by the database",
      intro:
        "Every row of client data carries its agency. Postgres row-level security refuses to return a row to anyone outside that agency, whatever the application asks, and inside an agency each role sees only what its work needs.",
    },
    messages: {
      heading: "Nothing private leaves in a message",
      intro:
        "Texts, emails, push notifications, QR codes and web addresses never carry a client’s name or details. An email says there is something to sign; the plan stays behind the sign-in.",
    },
    audit: {
      heading: "Every look is logged",
      intro:
        "Each view, change, export and share of client data is recorded with who and when. The log can’t be edited and is kept at least six years. Your Owner can read it.",
    },
    signIn: {
      heading: "Sign-in that fits each person",
      items: [
        { title: "Staff", text: "Your Microsoft 365 or other identity provider through single sign-on, or email and password, with two-step sign-in." },
        { title: "Families and facilities", text: "No password to forget: a one-time code each time they sign in." },
        { title: "Idle screens", text: "The web apps sign out after 15 minutes idle. The consultant app locks after 5 minutes." },
      ],
    },
    devices: {
      heading: "Phones that forget",
      intro:
        "The consultant app keeps only what the day’s visits need, encrypted on the device. It clears itself on sign-out, when an account is turned off, and after 7 days without signing in.",
    },
    hosting: {
      heading: "Where the data lives",
      intro:
        "Tendline runs on Microsoft Azure, under Microsoft’s Business Associate Agreement. Data is encrypted in transit (TLS 1.2 or later) and at rest. Files are never handed out as storage links: every download passes the same agency and role checks as the screen.",
      points: [
        "The web application firewall and TLS certificates run inside Tendline’s own cluster, so no outside service decrypts the traffic.",
        "Addresses are turned into map points by a geocoder Tendline runs itself; they never go to a mapping company.",
        "Monitoring receives traces with client data stripped out first.",
      ],
    },
    support: {
      heading: "When support needs to look",
      intro:
        "Tendline’s own staff can’t open an agency’s records by default. Support access needs a written reason, ends by itself within 24 hours, is logged, and is shown to the agency’s Owner.",
    },
    exit: {
      heading: "Your data, your exit",
      intro: "Export everything in open formats at any time: CSV and PDF, with files in their original format.",
    },
  },
} satisfies PageContent;
