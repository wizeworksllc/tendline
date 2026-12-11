import type { PageContent } from "./types";
import { site } from "@/lib/site";

/** MKT-07: the contact page. The form's own words are in contactForm, below. */
export const contactContent = {
  h1: "Book a walkthrough",
  lead: "A 30-minute walkthrough of Tendline, using made-up clients shaped like your agency. Tell us who you are, and we write back to set a time. Bring your billing lead.",
  sections: {
    next: {
      heading: "What happens next",
      items: [
        { title: "We write back", text: "A person on the Tendline team answers by email to find a time that suits you." },
        { title: "We show you a day", text: "Visits checking themselves, a crisis call, a plan a family signs, and the billing worksheet, on a screen share." },
        { title: "You ask anything", text: "Your Regional Centers, your services, your payroll. If we don't know yet, we say so." },
      ],
    },
    write: {
      heading: "Rather write?",
      intro: `Write to ${site.contactEmail}. Please do not send client information in the form or by email.`,
    },
  },
} satisfies PageContent;

/** The form's labels, hints and messages. */
export const contactForm = {
  name: "Your name",
  email: "Work email",
  emailHint: "We write back to this address.",
  agency: "Agency name",
  phone: "Phone",
  message: "What would you like to see?",
  messageHint: "For example your services, your Regional Centers or how many consultants you have. No client information, please.",
  optional: "(optional)",
  send: "Ask for a walkthrough",
  sending: "Sending…",
  sendNote: "We use these details only to answer you.",
  errors: {
    name: "Enter your name.",
    email: "Enter your work email, such as name@agency.org.",
    agency: "Enter your agency's name.",
  },
  fixBelow: (n: number) => (n === 1 ? "One answer needs fixing before this can send." : `${n} answers need fixing before this can send.`),
  sendFailed: `The request did not send. Try again, or write to ${site.contactEmail}.`,
  sentTitle: "Thank you. Your request is in.",
  sent: (email: string) => `We write back to ${email} to set a time.`,
} as const;
