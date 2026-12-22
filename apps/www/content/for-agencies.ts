import type { PageContent } from "./types";

export const forAgenciesContent = {
  h1: "Your agency, your name, your rules",
  lead:
    "Tendline carries your brand to every family and facility, follows your contracts and forms, and keeps your records yours.",
  sections: {
    brand: {
      heading: "The same screen, three agencies",
      intro: "Each agency has its own colour, logo, domain and words. These three are made up to show it.",
    },
    settings: {
      heading: "Set up the way you already work",
      intro: "The things that differ between agencies are settings, not custom code.",
      items: [
        { title: "Your brand", text: "Logo, colour and the name on every screen, email and text. Contrast is checked for you." },
        { title: "Your words", text: "Rename roles and services in English and Spanish, so the app speaks the way your team does." },
        { title: "Your domains", text: "app., portal. and your website on your own domain. Certificates are handled for you." },
        { title: "Your contracts", text: "Regional Centers, vendor numbers, service codes and rates, each with the date it starts." },
        { title: "Your rules", text: "How close a check-in must be, how on time, and which visits always need a supervisor." },
        { title: "Your templates", text: "Individual notes and crisis plans built from your forms, versioned as they change." },
      ],
    },
    roles: {
      heading: "Everyone sees what their job needs",
      intro: "Roles decide what each person can open. Full client names are shown only to the people on that client’s team.",
      items: [
        { title: "Owner", text: "Everything, including settings and the audit log" },
        { title: "Operations", text: "Referrals, scheduling, staff and settings" },
        { title: "BCBA supervisor", text: "Plans, approvals and their own caseload" },
        { title: "Consultant", text: "Their visits, their clients, their notes" },
        { title: "Crisis line", text: "The on-call queue and crisis plans" },
        { title: "Billing", text: "Worksheets, payroll and authorizations" },
        { title: "Families", text: "Their own child: plans, visits, training" },
        { title: "Facility staff", text: "The residents your agency supports there" },
      ],
    },
    data: {
      heading: "Your data stays yours",
      intro: "Records you keep in Tendline belong to your agency.",
      points: [
        "Export everything, any time, in open formats.",
        "No client data goes to an outside service that hasn’t signed a Business Associate Agreement.",
        "Leaving is a download, not a negotiation.",
      ],
      note: "A full export holds clients, visits, plans, notes, documents, billing and the audit log, as CSV and PDF, with files in their original format.",
    },
    audience: {
      heading: "Who Tendline is for",
      items: [
        { title: "Regional Center vendors", text: "Agencies billing one or more California Regional Centers through DDS eBilling." },
        { title: "Behavior and crisis services", text: "Crisis intervention, behavior services, and parent and staff training." },
        { title: "Teams in the field", text: "Consultants who visit homes, schools, day programs and group homes." },
      ],
    },
  },
} satisfies PageContent;
