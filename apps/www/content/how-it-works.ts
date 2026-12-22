import type { PageContent } from "./types";

export const howItWorksContent = {
  h1: "From referral to billing, in one record",
  lead:
    "How a client moves through Tendline, and who does what at each step. Every step writes to the same record, so nobody types anything twice.",
  sections: {
    referral: {
      heading: "A referral arrives",
      who: "Service coordinator, intake",
      intro:
        "The service coordinator fills in the secure referral form on your website. Intake sees it at once, with a one-business-day clock, and assigns a BCBA and a consultant.",
    },
    plan: {
      heading: "The plan is written and signed",
      who: "BCBA, family",
      intro:
        "The BCBA writes the crisis plan from your own templates. The family reads it and signs in the portal, on a phone or a computer. Only the signed version is used in the field.",
    },
    visit: {
      heading: "The consultant visits",
      who: "Consultant",
      intro:
        "At the home the consultant scans the visit code in the client’s binder. Location, time and authorization are checked, the individual note is written from the plan’s own behaviors and steps, and check-out works out the miles by road. No signal is fine: it all sends later.",
    },
    review: {
      heading: "Supervisors review only what needs it",
      who: "BCBA supervisor",
      intro:
        "Visits that pass every check can approve themselves. The rest wait in one queue, each saying which check failed and why. Approve or send back in one click.",
    },
    billing: {
      heading: "Billing and payroll build themselves",
      who: "Billing",
      intro:
        "Every night, approved visits become a worksheet per Regional Center, laid out to key into DDS eBilling. Anything that can’t be billed is held with the reason and a link to fix it. Payroll exports hours and mileage per pay period.",
    },
    crisis: {
      heading: "And when there’s a crisis",
      who: "Crisis line, day or night",
      intro:
        "Families call the number in their binder. The on-call consultant logs the call with the plan beside the form and can send someone out. The morning team sees every call.",
    },
    field: {
      heading: "Built for the field",
      intro: "Consultants work in homes, schools and cars. Tendline assumes the signal will drop.",
      items: [
        { title: "Works offline", text: "Check-ins, notes and check-outs are saved on the device, encrypted, and sent in order when the signal returns." },
        { title: "Phone, tablet or laptop", text: "The same app on any screen. On a laptop the plan, the note and the timer sit side by side." },
        { title: "Nothing left behind", text: "Data on a device clears itself after 7 days without signing in." },
      ],
    },
    start: {
      heading: "Getting started",
      intro: "Moving in is done with you, not handed to you.",
      items: [
        { title: "Settings from your contracts", text: "Regional Centers, service codes, rates, holidays and note templates." },
        { title: "Your records, moved", text: "Clients, staff and documents brought over from spreadsheets or SharePoint." },
        { title: "Training by role", text: "Short sessions for consultants, supervisors, billing and families." },
        { title: "A pilot, then everyone", text: "One team first, with real visits checked side by side, then the whole agency." },
      ],
    },
  },
} satisfies PageContent;

/** The six steps, in order. The other sections are not steps. */
export const steps = ["referral", "plan", "visit", "review", "billing", "crisis"] as const satisfies readonly (keyof typeof howItWorksContent.sections)[];
