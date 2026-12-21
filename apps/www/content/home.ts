import type { PageContent } from "./types";

export const homeContent = {
  h1: "Visits, crisis calls and billing for behavior services. One place.",
  lead:
    "Tendline runs the day for California agencies that serve Regional Center clients: visits that prove themselves, plans families can sign, a crisis line with the plan on screen, and billing worksheets ready for eBilling. Under your agency’s name.",
  sections: {
    work: {
      heading: "Made for work that happens in homes, not offices",
      intro:
        "Behavior consultants spend the day in family homes, schools, group homes and day programs, and in the car between them. Tendline is built around that day.",
      items: [
        { title: "In the family’s home", text: "Sessions at the kitchen table, with the plan’s own behaviors and steps in the note." },
        { title: "At group homes and day programs", text: "Facility consults and staff training, checked against the facility’s address." },
        { title: "On the road", text: "Miles worked out by road at check-out, and visits saved on the phone when the signal drops." },
      ],
    },
    visits: {
      heading: "Every visit proves itself",
      intro:
        "Four checks run on every visit: the client’s visit code, the location, the time and the authorization. When all four pass and the note is signed, the visit can approve itself. When one fails, the supervisor sees which one, and why, without opening anything.",
      items: [
        { title: "Visit code", text: "The consultant scans the QR code in the client’s binder at the home." },
        { title: "Location", text: "Check-in lands within the agency’s distance of the client’s address." },
        { title: "Time", text: "Check-in falls in the window around the scheduled time." },
        { title: "Authorization", text: "The visit fits the client’s authorized service, dates and units." },
      ],
      points: [
        "Works offline: the phone keeps the visit and sends it when there’s signal.",
        "Each agency sets its own distance and time window.",
        "Supervisors approve or send back in one click, and can reopen a decision.",
      ],
    },
    authorizations: {
      heading: "See the end of an authorization coming",
      intro:
        "Every client’s units against their authorization, with where the current pace lands. The renewal request goes to the service coordinator before anyone runs out.",
    },
    crisis: {
      heading: "When the phone rings at 9 PM",
      intro:
        "The on-call consultant logs the call with the client’s own de-escalation steps beside the form, in large type, and can send a consultant out from the same screen.",
      points: [
        "The plan on screen is the signed version, never a draft.",
        "Every call lands in the client’s record for the morning review.",
        "Families call the number in the binder at home, any time.",
      ],
    },
    brand: {
      heading: "Your agency’s name on everything",
      intro: "Families, facilities and staff see your name, your colours and your domain. Tendline stays a small credit at the bottom.",
      items: [
        { title: "Your words", text: "“Consultant” can read “Behavior consultant”, in English and Spanish." },
        { title: "Your domains", text: "app., portal. and your website on your own domain, with certificates handled for you." },
        { title: "English and Spanish", text: "Staff, families and the public site, each in their own language." },
      ],
    },
    security: {
      heading: "Built for HIPAA from the first line",
      intro:
        "Behavior plans, crisis notes and home addresses are among the most sensitive things an agency holds. Tendline treats them that way by design.",
      items: [
        { title: "Each agency walled off by the database", text: "Every row carries its agency, and Postgres row-level security refuses anything else, whatever the code asks." },
        { title: "Nothing private leaves in a message", text: "Texts, emails, QR codes and links never carry a client’s name or details." },
        { title: "Every look is logged", text: "Each view and change of client data is recorded, kept at least six years, and can’t be edited." },
      ],
      note: "A Business Associate Agreement is signed with every agency before real client data is loaded.",
    },
    apps: {
      heading: "Four apps, one record",
      items: [
        { title: "Staff app", text: "Today, approvals, clients, plans, the crisis line, billing and reports, by role." },
        { title: "Consultant app", text: "Phone, tablet or laptop. Check in, write the note and check out, even without signal." },
        { title: "Family and facility portal", text: "Sign plans, see visits, and take parent and staff training. No password: a one-time code." },
        { title: "Website and referrals", text: "Your public site and a secure referral form for service coordinators." },
      ],
      note: "Billing worksheets for DDS eBilling are built nightly from approved visits, one per Regional Center, with anything that can’t be billed held and explained.",
    },
  },
} satisfies PageContent;
