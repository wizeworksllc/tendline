import type { PageContent } from "./types";

export const appsContent = {
  h1: "Four apps, one record",
  lead: "Each person gets the app that fits their work, on the device they have. Everything they do lands in the same record.",
  sections: {
    staff: {
      heading: "Staff app",
      who: "Owners, operations, BCBAs, billing, crisis line",
      intro: "The office’s whole day: what needs you, who’s where, what’s ready to bill.",
      points: [
        "Today by role: what needs you first",
        "Approvals with every check on the visit",
        "Clients, plans, authorizations and documents",
        "Billing worksheets and payroll export",
        "Reports where every number opens the visits behind it",
      ],
    },
    consultant: {
      heading: "Consultant app",
      who: "Consultants in the field",
      intro: "Built for a doorstep, a car and a school hallway, and just as good on a laptop.",
      points: [
        "Scan the visit code to check in",
        "Notes from the plan’s own behaviors and steps",
        "Miles worked out at check-out",
        "Works without signal",
        "Installs from the browser: no app store",
      ],
    },
    portal: {
      heading: "Family and facility portal",
      who: "Families, group homes, day programs",
      intro: "Everything a family or facility needs, and nothing they don’t.",
      points: [
        "Sign in with a one-time code; no password",
        "Read and sign plans",
        "See visits and who’s coming",
        "Parent and staff training",
        "English and Spanish",
      ],
    },
    website: {
      heading: "Website and referrals",
      who: "The public and service coordinators",
      intro: "Your agency’s site, with a secure referral form that lands straight in intake.",
      points: [
        "Your services, your area, your crisis line",
        "A referral form for service coordinators, encrypted",
        "The visit code page: what anyone sees when they scan the code, and nothing private",
      ],
    },
  },
} satisfies PageContent;
