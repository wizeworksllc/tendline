import type { Item, PageContent } from "./types";

/** Each answer stands on its own, so a search result or an AI answer can quote it alone (MKT-04). */
const faq = [
  {
    title: "What is Tendline?",
    text:
      "Tendline is software for California agencies that provide behavior and crisis services to Regional Center clients. It covers referrals, crisis plans that families sign, verified field visits, a crisis line log, supervisor approvals, and billing worksheets for DDS eBilling, in one record and under the agency’s own name.",
  },
  {
    title: "Who is Tendline for?",
    text:
      "Agencies that are vendored by one or more California Regional Centers and send consultants to clients’ homes, schools, group homes and day programs: crisis intervention, behavior services, and parent and staff training.",
  },
  {
    title: "Does Tendline send our bills to DDS eBilling?",
    text:
      "No. DDS eBilling has no published interface for software to submit bills, so Tendline builds a worksheet for each Regional Center every night, laid out in the order eBilling asks for it. Your billing staff key it in and mark it as entered. Lines that can’t be billed are held with the reason.",
  },
  {
    title: "Is Tendline HIPAA compliant?",
    text:
      "Tendline is built to HIPAA’s safeguards: each agency’s data is separated by database row-level security, every view and change of client data is logged and kept at least six years, data is encrypted in transit and at rest, and messages never carry client details. A Business Associate Agreement is signed with every agency before real client data is loaded.",
  },
  {
    title: "How does Tendline verify a visit?",
    text:
      "Four checks run on every visit: the consultant scans the visit code in the client’s binder, the check-in must be within the agency’s distance of the client’s address, inside the window around the scheduled time, and within the client’s authorization. A visit that passes all four, with a signed note, can approve itself; one that fails goes to a supervisor with the reason.",
  },
  {
    title: "Does the consultant app work without signal?",
    text:
      "Yes. Check-in, the session note and check-out are saved on the phone, encrypted, and sent in order with their original times when the signal returns. The app installs from the browser on iPhone and Android, with no app store.",
  },
  {
    title: "Do families need a password?",
    text:
      "No. Families and facility staff sign in to the portal with a one-time code. There they read and sign plans, see upcoming visits and take assigned training, in English or Spanish.",
  },
  {
    title: "Is Tendline available in Spanish?",
    text:
      "Yes. The consultant app, the family portal and each agency’s public website work in English and Spanish, and an agency can rename roles and services in both languages.",
  },
  {
    title: "Can we use our own name and domain?",
    text:
      "Yes. Staff, families and facilities see your agency’s name, logo, colours and web addresses. Tendline appears only as a small “Powered by Tendline” credit.",
  },
  {
    title: "Can we take our data with us if we leave?",
    text:
      "Yes. An agency can export all of its records at any time: clients, visits, plans, notes, documents, billing and the audit log, as CSV and PDF, with files in their original format.",
  },
  {
    title: "How do we move from spreadsheets or SharePoint?",
    text:
      "Your settings are built from your Regional Center contracts, your clients, staff and documents are brought over for you, each role gets short training, and one team pilots it with real visits checked side by side before the whole agency moves.",
  },
  {
    title: "When can we start?",
    text:
      "The first agency goes live on March 1, 2027. To see Tendline with made-up clients shaped like yours, book a 30-minute walkthrough.",
  },
] as const satisfies readonly Item[];

export const questionsContent = {
  h1: "Questions agencies ask",
  lead: "Plain answers. If yours isn’t here, ask it in a walkthrough.",
  sections: {
    faq: { heading: "Answers", items: faq },
  },
} satisfies PageContent;
