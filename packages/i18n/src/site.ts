// The agency website's words, English and Spanish (WEB-01, WEB-02, REF-01, WEB-06).
// Every agency's site uses these; its name, phone numbers and Regional Centers
// come from its own settings, never from here.
import type { Audience, ClientService } from "@tendline/contracts";
import type { Lang } from "./index.ts";

export interface SiteWords {
  /** The link to the other language, in that language. */
  otherLanguage: string;
  mainNav: string;
  footerNav: string;
  services: string;
  makeReferral: string;
  /** The referral button in a phone's header, where the long label does not fit. */
  referShort: string;
  /** The phone dock under 768 px (NAV-11): the site's places at the bottom of the screen. */
  dockLabel: string;
  home: string;
  contact: string;
  staffSignIn: string;
  familySignIn: string;
  privacy: string;
  terms: string;
  /** CONTENT-08: the agency's public news and guides. */
  resources: string;
  resourcesLede: (agency: string) => string;
  noResources: string;
  noResourcesText: string;
  allResources: string;
  resourcePosted: (date: string) => string;
  resourceUntil: (date: string) => string;
  resourceFallback: string;
  resourceInEnglish: string;
  poweredBy: string;
  skipToContent: string;
  /** Home */
  heroTitle: string;
  /** The heading when the agency has no Regional Center, so no referral wording. */
  heroTitleNoCenters: string;
  heroBody: string;
  crisisQuestion: string;
  crisisAnswered: string;
  whatWeDo: string;
  serviceAbout: Record<ClientService, string>;
  serviceCodes: (codes: string[]) => string;
  /** WEB-13: the services page, and the links to it. */
  servicesLede: string;
  allServices: string;
  paidByCenter: string;
  paidPrivately: string;
  howItWorks: string;
  /** The buttons under a service: short verbs. The line beside each says how. */
  serviceCall: string;
  serviceEmail: string;
  privateLine: string;
  referralLine: string;
  howReferralsWork: string;
  howReferralsBody: string;
  steps: { title: string; body: string }[];
  whereWeWork: string;
  /** WEB-09: the team section, and its link in the header. */
  ourTeam: string;
  teamTitle: string;
  teamBody: string;
  /** WEB-16: the contact page and its message form. */
  contactPage: {
    title: string;
    lede: string;
    name: string;
    email: string;
    phone: string;
    reachHint: string;
    topic: string;
    body: string;
    bodyHint: string;
    send: string;
    sentTitle: string;
    sentLede: string;
    sendAnother: string;
    sendFailed: string;
    referralTitle: string;
    referralBody: string;
    errors: { name: string; reach: string; email: string; body: string };
  };
  /** WEB-15: the testimonials page and home section. */
  testimonials: string;
  testimonialsTitle: string;
  testimonialsLede: string;
  allTestimonials: string;
  /** WEB-14: the about page. */
  aboutUs: string;
  /** The phone dock, where the long label does not fit. */
  aboutShort: string;
  aboutTitle: (agency: string) => string;
  aboutLede: string;
  ourStory: string;
  ourMission: string;
  ourValues: string;
  howDifferent: string;
  meetTeam: string;
  whereBody: (centers: string[]) => string;
  countiesServed: string;
  outsideArea: string;
  /** WEB-10: the "who are you" section's default words. The agency can write its own heading and text for each view. */
  whoTitle: string;
  /** A step marked crisis shows only when the agency has a crisis line. */
  audienceView: Record<Audience, { title: string; body: string; steps: { title: string; body: string; crisis?: true }[]; action: string }>;
  /** WEB-10: the newest articles section. */
  fromAgency: (name: string) => string;
  allArticles: string;
  /** WEB-10: what a screen reader says for the facts strip. */
  factsLabel: string;
  /** WEB-11: the careers section, page and one role's page. */
  careers: string;
  careersTitle: string;
  careersBody: string;
  seeOpenRoles: string;
  noOpenRoles: string;
  noOpenRolesText: string;
  howToApply: string;
  applyByEmail: string;
  applyOnline: string;
  /** W08: the apply buttons, short and verb first; the line beside each says how. */
  applyEmailButton: string;
  applyPhoneButton: string;
  applyPhoneLine: (phone: string) => string;
  allOpenRoles: string;
  /** WEB-12: "Do we come to you?", checked in the browser. */
  zipTitle: string;
  zipBody: string;
  zipLabel: string;
  zipCheck: string;
  zipYes: string;
  zipNo: (phone: string | null) => string;
  zipInvalid: string;
  /** Referral form */
  referralTitle: string;
  referralLede: string;
  you: string;
  yourName: string;
  regionalCenter: string;
  chooseCenter: string;
  workEmail: string;
  workEmailHint: string;
  workPhone: string;
  optional: string;
  person: string;
  firstName: string;
  lastName: string;
  dob: string;
  uci: string;
  uciHint: string;
  homeLanguage: string;
  city: string;
  /** REF-02: the person's needs. */
  needs: string;
  diagnosis: string;
  diagnosisHint: string;
  living: string;
  chooseLiving: string;
  school: string;
  interpreter: string;
  guardian: string;
  guardianName: string;
  guardianRole: string;
  chooseRole: string;
  guardianPhone: string;
  risks: string;
  risksHint: string;
  behaviors: string;
  behaviorsHint: string;
  request: string;
  service: string;
  howSoon: string;
  reason: string;
  reasonHint: string;
  attach: string;
  attachHint: string;
  attachChosen: (name: string) => string;
  removeFile: string;
  send: string;
  sending: string;
  sendNote: string;
  nextTitle: string;
  nextSteps: string[];
  secure: string;
  atRisk: (crisisLine: string | null) => string;
  fixBelow: (n: number) => string;
  sendFailed: string;
  /** Messages under a field, said when the person leaves it. */
  errors: {
    name: string;
    center: string;
    email: string;
    firstName: string;
    lastName: string;
    dob: string;
    dobFuture: string;
    uci: string;
    service: string;
    reason: string;
    fileType: string;
    fileSize: string;
  };
  /** Referral sent */
  sentTitle: string;
  sentLede: string;
  sentReference: string;
  sentReplyBy: string;
  sentReplyTo: string;
  sentAddMore: string;
  sendAnother: string;
  backHome: string;
  /** Card page */
  cardTitle: (agency: string) => string;
  /** W04: a card we don't know, or one no longer in use. The page can't say who carries it. */
  cardTitleUnknown: string;
  cardBodyUnknown: string;
  cardBody: string;
  call: (phone: string) => string;
  dayOrNight: string;
  dangerToLife: string;
  call911: string;
  cardCode: (code: string) => string;
  cardStaffTitle: (agency: string) => string;
  cardStaffBody: string;
  cardInactive: string;
  cardUnknown: string;
  /** Not found */
  notFoundTitle: string;
  notFoundBody: string;
  /** Privacy policy and terms of use (WEB-02) */
  privacyTitle: string;
  termsTitle: string;
  inShort: string;
  onThisPage: string;
  privacyPage: (facts: LegalFacts) => LegalPage;
  termsPage: (facts: LegalFacts) => LegalPage;
  /** Footer (WEB-07): every way to reach the agency, and why to trust it. */
  footerTitle: string;
  footerLede: string;
  crisisCard: string;
  dangerFirst: string;
  intakeCard: string;
  /** The same card when the agency takes no referral. */
  callCard: string;
  emailCard: string;
  emailNote: string;
  officeCard: string;
  officeNote: string;
  directions: string;
  vendoredWith: (centers: string[]) => string;
  vendorNumbers: (numbers: string[]) => string;
  bcbaLed: string;
  bcbaCertificate: (n: string) => string;
  privacyHow: string;
  privacyPolicy: string;
  /** In Spanish in both languages: it is for the reader who does not read English. */
  languageHelp: string;
  languageHelpMore: string;
  forYou: string;
  about: string;
  language: string;
  legal: string;
  copyright: (year: number, agency: string) => string;
  backToTop: string;
  nondiscriminationTitle: string;
  accessibilityTitle: string;
  nondiscriminationPage: (facts: LegalFacts) => LegalPage;
  accessibilityPage: (facts: LegalFacts) => LegalPage;
}

/** What the privacy and terms pages name, from the agency's settings at render time (WEB-02). */
export interface LegalFacts {
  /** The agency's legal name, else its display name. */
  agency: string;
  phone: string | null;
  email: string | null;
  crisisLine: string | null;
  /** The office address on one line (WEB-07). */
  address: string | null;
  /** The website's address, as the visitor reached it. */
  host: string;
}

/** A paragraph, or a list of short items. */
export type LegalBlock = string | string[];

export interface LegalPage {
  lede: string;
  effective: string;
  summary: string[];
  /** Keyed by the section's anchor on the page, in page order. */
  sections: Record<string, { title: string; body: LegalBlock[] }>;
}

/** The day the privacy policy and terms of use took effect. Change it with the text. */
const LEGAL_EFFECTIVE = "2026-12-11";

const effectiveDate = (locale: string) =>
  new Date(`${LEGAL_EFFECTIVE}T12:00:00Z`).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

/** How to reach the agency: only the ways it has set, and always the website. */
const contactItems = (f: LegalFacts, phone: string, email: string, website: string): string[] => [
  ...(f.phone ? [`${phone}: ${f.phone}`] : []),
  ...(f.email ? [`${email}: ${f.email}`] : []),
  `${website}: ${f.host}`,
];

const list = (items: string[], and: string) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`;

const en: SiteWords = {
  otherLanguage: "Español",
  mainNav: "Main",
  footerNav: "Footer",
  services: "Services",
  makeReferral: "Make a referral",
  referShort: "Refer",
  dockLabel: "Site",
  home: "Home",
  contact: "Contact",
  staffSignIn: "Staff sign in",
  familySignIn: "Family sign in",
  privacy: "Privacy",
  terms: "Terms",
  resources: "Resources",
  resourcesLede: (agency) => `News and guides from ${agency} for families, caregivers and the people who support them.`,
  noResources: "No resources right now",
  noResourcesText: "News and guides the agency posts for the public show here.",
  allResources: "All resources",
  resourcePosted: (date) => `Posted ${date}`,
  resourceUntil: (date) => `Shown until ${date}`,
  resourceFallback: "There is no Spanish version of this page yet, so it shows in English.",
  resourceInEnglish: "In English",
  poweredBy: "Powered by Tendline",
  skipToContent: "Skip to content",
  heroTitle: "Behavior and crisis support for people served by Regional Centers",
  heroTitleNoCenters: "Behavior support and staff training for homes, programs and schools",
  heroBody: "We work with people, their families, and the homes and schools around them. In person, in English and Spanish.",
  crisisQuestion: "Already a client and in crisis?",
  crisisAnswered: "Answered day and night by our on-call team.",
  whatWeDo: "What we do",
  serviceAbout: {
    crisis: "Visits when behavior puts someone at risk, a written crisis plan, and an on-call line for the people who use it.",
    fbs: "An assessment and a behavior plan, then regular sessions at home, at school or in the community.",
    consulting: "Advice for the team around a person: what to try, what to stop, and how to tell if it works.",
    training: "Short lessons and coaching, so families and facility staff can follow the plan between visits.",
  },
  serviceCodes: (codes) => (codes.length === 1 ? `Service code ${codes[0]}` : `Service codes ${codes.join(", ")}`),
  servicesLede: "What each service is, who it is for, who pays, and how to start.",
  allServices: "All services",
  paidByCenter: "Paid by the Regional Center",
  paidPrivately: "Paid by the home, program or family",
  howItWorks: "How it works",
  serviceCall: "Call",
  serviceEmail: "Email",
  privateLine: "Ask about times and prices for your home or program.",
  referralLine: "Service Coordinators refer through the form.",
  howReferralsWork: "How referrals work",
  howReferralsBody: "Service Coordinators refer through the form. Families can ask their coordinator to send one.",
  steps: [
    { title: "Send the referral", body: "The person's details, the service you are asking for, and the authorization if you have it." },
    { title: "We reply within one business day", body: "You hear who will take the case, or why we can't." },
    { title: "First visit", body: "We call the family to book it, in their language." },
  ],
  whereWeWork: "Where we work",
  ourTeam: "Our team",
  teamTitle: "The people who come to your door",
  teamBody: "Behavior analysts and trained consultants who work in your area.",
  contactPage: {
    title: "Contact us",
    lede: "Ask us a question. We read every message and answer on business days.",
    name: "Your name",
    email: "Email",
    phone: "Phone",
    reachHint: "Give an email, a phone number, or both.",
    topic: "What is it about?",
    body: "Your message",
    bodyHint: "Leave out health details. We ask for what we need when we answer.",
    send: "Send message",
    sentTitle: "Message sent",
    sentLede: "Thank you. We answer on business days, by email or by phone.",
    sendAnother: "Send another",
    sendFailed: "The message did not send. Check your connection and send it again. Nothing you typed is lost.",
    referralTitle: "Sending a referral?",
    referralBody: "Service Coordinators use the referral form. It goes straight to our intake team.",
    errors: {
      name: "Enter your name.",
      reach: "Enter an email address or a phone number.",
      email: "Enter an email address, for example name@example.com.",
      body: "Enter your message.",
    },
  },
  testimonials: "Testimonials",
  testimonialsTitle: "What people say about us",
  testimonialsLede: "In their own words, shared with their written agreement.",
  allTestimonials: "All testimonials",
  aboutUs: "About us",
  aboutShort: "About",
  aboutTitle: (agency) => `About ${agency}`,
  aboutLede: "Who we are, what we believe, and the people who do the work.",
  ourStory: "Our story",
  ourMission: "Our mission",
  ourValues: "What we believe",
  howDifferent: "How we are different",
  meetTeam: "Meet the team",
  whereBody: (centers) => `We take referrals from ${list(centers, "and")}.`,
  countiesServed: "Counties",
  outsideArea: "Outside this area? Call us and we will tell you who can help.",
  whoTitle: "Tell us who you are, and we will show you how this works for you",
  audienceView: {
    coordinator: {
      title: "Send a referral in five minutes",
      body: "No account and no fax. You get a reference number at once, and an answer by email: who will take the case, or why we can't.",
      steps: [
        { title: "Send the referral", body: "The person's details, the service you are asking for, and the authorization if you have it." },
        { title: "We reply within one business day", body: "By email, with your reference number." },
        { title: "First visit", body: "We call the family to book it, in their language." },
      ],
      action: "Make a referral",
    },
    family: {
      title: "You won't have to explain things twice",
      body: "Ask your service coordinator to refer you to us. Once you are with us, you can see your plan and your visits on your phone, in English or Spanish.",
      steps: [
        { title: "We call you to book the first visit", body: "At a time that works for you, in your language." },
        { title: "We make the plan with you", body: "You read it before anything starts." },
        { title: "Help between visits", body: "Short lessons you can watch at any time, and the crisis line if you need it." },
      ],
      action: "Family sign in",
    },
    program: {
      title: "Your staff will know what to do on a hard shift",
      body: "We work with group homes, day programs and schools. Each person's plan is written for the people on shift, and staff get the training to follow it.",
      steps: [
        { title: "Plans your staff can use", body: "Short, plain steps, on a phone or printed for the binder." },
        { title: "Training with a record", body: "See who has finished each lesson." },
        { title: "Someone to call", body: "The crisis line covers every person we serve.", crisis: true },
      ],
      action: "Call us about your program",
    },
  },
  fromAgency: (name) => `From ${name}`,
  allArticles: "All articles",
  factsLabel: "About us in short",
  careers: "Careers",
  careersTitle: "Work with a team that has your back",
  careersBody: "Weekly supervision, a schedule you can see on your phone, and notes that take minutes, not evenings.",
  seeOpenRoles: "See open roles",
  noOpenRoles: "No open roles right now",
  noOpenRolesText: "Check back soon, or write to us to say you are interested.",
  howToApply: "How to apply",
  applyByEmail: "Email your resume to",
  applyOnline: "Apply online",
  applyEmailButton: "Email your resume",
  applyPhoneButton: "Call to apply",
  applyPhoneLine: (phone) => `We answer ${phone} during office hours.`,
  allOpenRoles: "All open roles",
  zipTitle: "Do we come to you?",
  zipBody: "Type a ZIP code to check.",
  zipLabel: "ZIP code",
  zipCheck: "Check",
  zipYes: "Yes, we serve that area. Ask your service coordinator to refer you.",
  zipNo: (phone) => (phone ? `That is outside our area, but call us at ${phone} and we will tell you who can help.` : "That is outside our area. Your service coordinator can tell you who serves it."),
  zipInvalid: "Enter a 5-digit ZIP code.",
  referralTitle: "Make a referral",
  referralLede: "For Regional Center Service Coordinators. It takes about 5 minutes.",
  you: "You",
  yourName: "Your name",
  regionalCenter: "Regional Center",
  chooseCenter: "Choose a Regional Center",
  workEmail: "Work email",
  workEmailHint: "We send the confirmation here.",
  workPhone: "Work phone",
  optional: "(optional)",
  person: "The person you are referring",
  firstName: "First name",
  lastName: "Last name",
  dob: "Date of birth",
  uci: "UCI number",
  uciHint: "7 digits, from the Regional Center record.",
  homeLanguage: "Language at home",
  city: "City",
  needs: "Their needs and family",
  diagnosis: "Diagnosis",
  diagnosisHint: "As written on the Regional Center record.",
  living: "Where they live",
  chooseLiving: "Choose one",
  school: "School or day program",
  interpreter: "The family needs an interpreter",
  guardian: "Parent, guardian or conservator",
  guardianName: "Name",
  guardianRole: "Role",
  chooseRole: "Choose one",
  guardianPhone: "Phone",
  risks: "In the last 90 days, did they:",
  risksHint: "Tick everything that happened.",
  behaviors: "Behaviors of concern",
  behaviorsHint: "What they do, how often, and where.",
  request: "What you are asking for",
  service: "Service",
  howSoon: "How soon?",
  reason: "What is happening",
  reasonHint: "Why you are referring now, and what the family wants help with.",
  attach: "Attach the authorization (POS)",
  attachHint: "A PDF or a photo, up to 20 MB. You can send it later; we need it before the first visit.",
  attachChosen: (name) => `Attached: ${name}`,
  removeFile: "Remove",
  send: "Send referral",
  sending: "Sending…",
  sendNote: "You will get an email with a reference number. It does not name the person you refer.",
  nextTitle: "What happens next",
  nextSteps: ["We reply within one business day.", "If we can take the referral, we tell you who the consultant and the BCBA are.", "We call the family to book the first visit."],
  secure: "This form is sent encrypted. Only our intake team sees it.",
  atRisk: (line) => (line ? `Is someone at risk right now? Call 911. For a current client, call ${line}.` : "Is someone at risk right now? Call 911."),
  fixBelow: (n) => (n === 1 ? "1 answer needs a change. It is marked below." : `${n} answers need a change. They are marked below.`),
  sendFailed: "The referral did not send. Check your connection and send it again. Nothing you typed is lost.",
  errors: {
    name: "Enter your name.",
    center: "Choose the Regional Center.",
    email: "Enter your work email, for example name@rc.org.",
    firstName: "Enter the person's first name.",
    lastName: "Enter the person's last name.",
    dob: "Enter the date of birth.",
    dobFuture: "The date of birth can't be in the future.",
    uci: "A UCI number has 7 digits. Leave it empty if you don't have it.",
    service: "Choose a service.",
    reason: "Say what is happening, in a few words.",
    fileType: "Attach a PDF, or a JPEG, PNG or HEIC photo.",
    fileSize: "The file must be 20 MB or smaller.",
  },
  sentTitle: "Referral sent",
  sentLede: "Thank you. Our intake team has it. Keep the reference in case you need to add something.",
  sentReference: "Reference",
  sentReplyBy: "We reply by",
  sentReplyTo: "Our reply goes to",
  sentAddMore: "Need to add something, like the authorization? Reply to our email and quote the reference.",
  sendAnother: "Make another referral",
  backHome: "Back to home",
  cardTitle: (agency) => `This person gets behavior support from ${agency}`,
  cardTitleUnknown: "Someone may need help",
  cardBodyUnknown: "If they seem upset or unsafe, stay calm, give them space, and call us. We can talk you through it.",
  cardBody: "If they seem upset or unsafe, stay calm, give them space, and call us. We know them and can talk you through it.",
  call: (phone) => `Call ${phone}`,
  dayOrNight: "Day or night",
  /** Beside the Call 911 button. */
  dangerToLife: "Danger to life?",
  call911: "Call 911",
  cardCode: (code) => `Visit code ${code}. Give this code when you call, so we can find the right plan.`,
  cardStaffTitle: (agency) => `${agency} staff`,
  cardStaffBody: "Scan this code from the consultant app to check in. This page never shows who the code belongs to.",
  cardInactive: "This code is no longer in use. If someone needs help now, call us.",
  cardUnknown: "We don't know this code. If someone needs help now, call us.",
  notFoundTitle: "Page not found",
  notFoundBody: "This page does not exist. Use the links above, or go back to the home page.",
  privacyTitle: "Privacy policy",
  termsTitle: "Terms of use",
  inShort: "In short",
  onThisPage: "On this page",
  footerTitle: "Every way to reach us, in one place.",
  footerLede: "Call, write or stop by. If we can't help, we'll tell you who can.",
  crisisCard: "Clients in crisis, day and night",
  dangerFirst: "If someone is in danger, call 911 first.",
  intakeCard: "Intake and referrals",
  callCard: "Call us",
  emailCard: "Email",
  emailNote: "Email is not private. Send client details with the referral form instead.",
  officeCard: "Office",
  officeNote: "Visits by appointment",
  directions: "Get directions",
  vendoredWith: (centers) => `Vendored with ${list(centers, "and")}`,
  vendorNumbers: (numbers) => `${numbers.length === 1 ? "Vendor no." : "Vendor nos."} ${numbers.join(", ")}`,
  bcbaLed: "Clinical work led by a BCBA",
  bcbaCertificate: (n) => `Certification no. ${n}`,
  privacyHow: "How we handle your information",
  privacyPolicy: "Privacy policy",
  languageHelp: "Ayuda en español, sin costo",
  languageHelpMore: "Free help in other languages too",
  forYou: "For you",
  about: "About",
  language: "Language",
  legal: "Legal",
  // slop-ok: the copyright sign, not an emoji
  copyright: (year, agency) => `© ${year} ${agency}`,
  backToTop: "Back to top",
  nondiscriminationTitle: "Nondiscrimination notice",
  accessibilityTitle: "Accessibility",
  nondiscriminationPage: (f) => ({
    lede: `${f.agency} follows federal and California civil rights laws. We do not discriminate on the basis of race, color, national origin, age, disability or sex.`,
    effective: `Effective ${effectiveDate("en-US")}`,
    summary: [
      "We do not turn people away or treat them differently because of race, color, national origin, age, disability or sex.",
      "We give free help to people with disabilities, and free interpreters and translated papers to people whose main language is not English.",
      "If you think we failed to do this, you can tell us, and you can complain to the U.S. Department of Health and Human Services.",
    ],
    sections: {
      help: {
        title: "Free help we give",
        body: [
          "For people with disabilities, so they can talk with us well:",
          ["Qualified sign language interpreters.", "Written information in other formats, such as large print, audio and accessible electronic files."],
          "For people whose main language is not English:",
          ["Qualified interpreters.", "Information written in other languages."],
          f.phone ? `To ask for any of these, call ${f.phone}.` : "To ask for any of these, tell your consultant or our intake team.",
        ],
      },
      "language-help": {
        title: "Language help",
        body: [
          f.phone
            ? `Si habla español, tiene a su disposición servicios gratuitos de asistencia lingüística. Llame al ${f.phone}.`
            : "Si habla español, tiene a su disposición servicios gratuitos de asistencia lingüística.",
          "If you speak another language, ask for an interpreter. It costs you nothing.",
        ],
      },
      grievance: {
        title: "If you think we discriminated",
        body: [
          `If you believe ${f.agency} failed to give these services or discriminated in another way, you can file a grievance with us. We will answer in writing.`,
          [
            ...(f.phone ? [`Phone: ${f.phone}`] : []),
            ...(f.email ? [`Email: ${f.email}`] : []),
            ...(f.address ? [`Mail: ${f.address}`] : []),
          ],
          "If you need help filing a grievance, ask us and we will help.",
        ],
      },
      ocr: {
        title: "Complaints to the federal government",
        body: [
          "You can also file a civil rights complaint with the U.S. Department of Health and Human Services, Office for Civil Rights:",
          [
            "Online: ocrportal.hhs.gov",
            "Phone: 1-800-368-1019, TDD 1-800-537-7697",
            "Mail: U.S. Department of Health and Human Services, 200 Independence Avenue SW, Room 509F, HHH Building, Washington, DC 20201",
          ],
          "Complaint forms are at hhs.gov/ocr/complaints.",
        ],
      },
    },
  }),
  accessibilityPage: (f) => ({
    lede: `${f.agency} wants everyone to be able to use this website, including people who use a screen reader, a keyboard alone or a larger text size.`,
    effective: `Effective ${effectiveDate("en-US")}`,
    summary: [
      "We build this site to meet the Web Content Accessibility Guidelines (WCAG) 2.1, level AA.",
      "Every page works by keyboard and with a screen reader, in English and Spanish.",
      "If something does not work for you, tell us. We will help you another way and fix it.",
    ],
    sections: {
      standard: {
        title: "What we do",
        body: [
          "We check each page against WCAG 2.1 level AA. That means, among other things:",
          [
            "Text is dark enough to read against its background.",
            "Every link, button and form field can be reached and used with a keyboard, and shows where you are.",
            "Form fields have labels, and errors say what to fix.",
            "Pages still work when text is made twice as large, and on a small phone screen.",
            "Nothing flashes or moves on its own.",
          ],
        ],
      },
      limits: {
        title: "What may not work well",
        body: [
          "Some files we post, such as PDFs from other organizations, may not be fully accessible. Ask us and we will send the same information another way.",
        ],
      },
      "other-ways": {
        title: "Other ways to reach us",
        body: [
          f.phone
            ? `You never need this website to get our services. You can make a referral or ask a question by phone at ${f.phone}.`
            : "You never need this website to get our services. You can make a referral or ask a question by phone.",
        ],
      },
      contact: {
        title: "Tell us about a problem",
        body: [
          "Tell us the page and what went wrong. We will answer within two business days.",
          contactItems(f, "Phone", "Email", "Website"),
        ],
      },
    },
  }),
  privacyPage: (f) => ({
    lede: `How ${f.agency} handles the information it receives through this website.`,
    effective: `Effective ${effectiveDate("en-US")}`,
    summary: [
      "You can read this site without telling us who you are. We use no analytics, advertising or tracking tools.",
      "What you send with the referral form goes to our intake team and is protected as health information under HIPAA.",
      "We never sell personal information.",
      "The site sets three small cookies: your language, your time zone and, for 15 minutes after you send a referral, its confirmation.",
    ],
    sections: {
      scope: {
        title: "What this policy covers",
        body: [
          `This policy explains what ${f.agency} collects through its website at ${f.host}, what we do with it, and the choices you have.`,
          "It covers the website only. When someone becomes our client, our Notice of Privacy Practices explains how we use and protect their health information. You can ask us for a copy at any time.",
        ],
      },
      visiting: {
        title: "When you visit",
        body: [
          "You can read this site without telling us who you are. We use no analytics, advertising or tracking tools, and we do not follow you to other websites.",
          "Our servers keep short technical records of each request, such as the time, the page asked for and any error, so we can keep the site running and find problems. These records may include your device's network address. They do not hold anything you type into the referral form.",
          "The site's typeface loads from Google Fonts. Your browser asks Google's servers for it, so Google receives your device's network address and the kind of browser you use. No cookie is set for this.",
        ],
      },
      referrals: {
        title: "The referral form",
        body: [
          "The form is for Regional Center Service Coordinators, and for families working with their coordinator. It asks for:",
          [
            "About you: your name, your Regional Center, your work email and, if you choose, your work phone.",
            "About the person you refer: first and last name, date of birth, UCI number if you have it, language at home and city.",
            "About the request: the service, how soon it is needed, and what is happening.",
            "A file, if you attach one: usually the Purchase of Service authorization, as a PDF or a photo.",
          ],
          "The form travels encrypted to our intake team. We use it to decide whether we can take the referral, to contact you and the family, and to book the first visit. We do not use it for marketing, and we do not sell it.",
          "Each referral becomes part of our referral record and, if the person becomes our client, part of their record. From the moment we receive it, we protect it as health information under HIPAA and the California Confidentiality of Medical Information Act (CMIA). We keep it for as long as California law and our records policy require, then delete it.",
          "To stop the form being misused, we count how many referrals arrive from one network address in an hour. That count is kept for an hour and is not saved with the referral.",
        ],
      },
      email: {
        title: "Email we send",
        body: [
          "After you send a referral, we email a confirmation to the work email you gave. It shows a reference number and the time we will reply by. It does not name the person you referred.",
          "Our intake team gets a notice with the same reference and reads the referral inside our records system. We only send email about referrals you sent: no newsletters and no marketing.",
        ],
      },
      card: {
        title: "The visit code page",
        body: [
          "Some of our clients have a binder at home with a visit code a phone camera can scan. If you scan one, the page shows how to call us, reminds you to call 911 in danger, and shows the short code printed under it.",
          "It never shows who the code belongs to, and it does not ask who you are. Our staff scan the same codes from our own app to record their visits; that does not go through this website.",
        ],
      },
      cookies: {
        title: "Cookies",
        body: [
          "This site sets only the cookies it needs to work. None is used for advertising, analytics or tracking.",
          [
            "site_lang: the language you chose with the language switch. Kept for one year.",
            "tz: your device's time zone, such as America/Los_Angeles, so times show on your own clock. Kept for one year.",
            "referral_sent: after you send a referral, the reference number, the reply time and the email you typed, so the confirmation page can show them without putting them in the web address. Deleted after 15 minutes.",
          ],
          "You can block or delete cookies in your browser. The site still works, but it shows in our default language and the confirmation page cannot show your reference.",
          "We do not track anyone across websites, so there is nothing to turn off. Do Not Track and Global Privacy Control signals are always respected.",
        ],
      },
      sharing: {
        title: "Who we share it with",
        body: [
          "We share the information in a referral only with:",
          [
            "our intake and care staff, who see only what their work needs;",
            "the Regional Center that referred the person, about the referral and the services;",
            "the companies that run this website, our records system and our email for us. They sign contracts, including business associate agreements under HIPAA, that let them use the information only to provide that service;",
            "others when the law requires it, such as a court order or a report to protect someone's safety.",
          ],
          "We do not sell or rent personal information, and we do not share it for advertising.",
        ],
      },
      security: {
        title: "How we protect it",
        body: [
          "The site uses an encrypted connection (HTTPS). Referrals and their files are stored encrypted in our records system, which only signed-in staff can open, and each time someone opens a referral it is logged. Staff sign in with a second verification step.",
          "No system is perfectly secure. If a breach affects your information, we will tell you as the law requires.",
        ],
      },
      children: {
        title: "Children's information",
        body: [
          "Many of the people referred to us are children. We receive their information from Service Coordinators and families, not from children online.",
          "This site is not meant for children to use, and we do not knowingly collect information through it from a child under 13. If you think a child has sent us information, contact us and we will delete it unless the law requires us to keep it.",
        ],
      },
      california: {
        title: "Your California privacy rights",
        body: [
          "Information in a referral or a client record is health information. HIPAA and the CMIA govern it, and give you the right to see it, get a copy, ask for corrections and learn who it was shared with. Our Notice of Privacy Practices explains how to use those rights.",
          "Where the California Consumer Privacy Act, as amended by the California Privacy Rights Act (CCPA/CPRA), applies to other personal information we hold, you can ask us to:",
          [
            "tell you what personal information we collected about you and how we use it;",
            "correct it;",
            "delete it;",
            "limit how we use sensitive personal information.",
          ],
          "We will not treat you differently for asking. We confirm who you are before we answer, and an authorized agent can ask for you. We answer within 45 days.",
          "We do not sell or share personal information, as the CCPA defines those words, and have not done so in the past 12 months. The CCPA does not cover health information governed by HIPAA and the CMIA; those laws protect it instead.",
        ],
      },
      changes: {
        title: "Changes to this policy",
        body: [
          "If we change this policy, we will post the new version on this page with a new effective date. If a change affects how we use information we already have, we will say so here before it takes effect.",
        ],
      },
      contact: {
        title: "Contact us",
        body: [
          `For questions about this policy or your information, or to make a request, contact ${f.agency}:`,
          contactItems(f, "Phone", "Email", "Website"),
        ],
      },
    },
  }),
  termsPage: (f) => ({
    lede: `${f.agency} sets these rules for using its website.`,
    effective: `Effective ${effectiveDate("en-US")}`,
    summary: [
      "Use this site to learn about our services, send a referral and reach us.",
      "It is not for emergencies. If someone is in danger, call 911.",
      "Nothing on the site is medical or clinical advice.",
      "Send only accurate information that you are allowed to share.",
    ],
    sections: {
      use: {
        title: "Using this site",
        body: [
          `These terms apply to the website of ${f.agency} at ${f.host}. By using the site, you agree to them. If you do not agree, do not use the site.`,
          "You may use the site to learn about our services, send a referral and reach us. Do not try to get into parts of the site that are not public, overload it, send harmful files, or collect information from it with automated tools.",
        ],
      },
      emergencies: {
        title: "Not for emergencies",
        body: [
          "The referral form and this website are not for emergencies. We answer referrals within one business day, not right away.",
          [
            "If someone is in danger, call 911.",
            ...(f.crisisLine ? [`If you are already our client and in crisis, call our crisis line at ${f.crisisLine}, day or night.`] : []),
            "For a mental health crisis, anyone in the United States can call or text 988, the Suicide & Crisis Lifeline.",
          ],
        ],
      },
      advice: {
        title: "No medical or clinical advice",
        body: [
          "The information on this site is general. It is not medical, clinical or behavioral advice for any particular person, and reading it does not make anyone our client. Services start only when a Regional Center authorizes them and we accept the referral.",
        ],
      },
      accuracy: {
        title: "Information you send",
        body: [
          "When you send a referral, you confirm that the information is accurate as far as you know, and that you are allowed to share it with us, for example as the person's Service Coordinator or with the family's consent. Do not send information about anyone you are not working with. We may call or email you to check or add details.",
        ],
      },
      content: {
        title: "Our content",
        body: [
          `The text, logo and design of this site belong to ${f.agency} or to those who license them to us. You may view and print pages for your own use, or to share with a family or a team you work with. Do not copy them for any other use without our written permission. The site runs on Tendline, which owns its software.`,
        ],
      },
      links: {
        title: "Links to other sites",
        body: [
          "The site links to other places, such as the sign-in pages for our staff and for families, and the websites of other organizations. We are not responsible for other organizations' websites; read their own terms and privacy policies.",
        ],
      },
      warranty: {
        title: "No guarantees",
        body: [
          "We work to keep the site accurate and available, but we provide it as it is. We do not promise that it will always be available, free of errors or up to date. Sending a referral does not guarantee that we can take it.",
        ],
      },
      liability: {
        title: "Limits on our responsibility",
        body: [
          `As far as the law allows, ${f.agency} is not responsible for losses that come from using the site or from not being able to use it, such as a message that did not arrive or a delay. This does not limit any responsibility the law does not let us limit, or our duties to our clients under the law and our service agreements.`,
        ],
      },
      law: {
        title: "California law",
        body: [
          "These terms are governed by the laws of the State of California. Any dispute about the site will be decided in the state or federal courts in California.",
        ],
      },
      changes: {
        title: "Changes to these terms",
        body: [
          "We may change these terms. We will post the new version on this page with a new effective date. If you keep using the site after that, you accept the new terms.",
        ],
      },
      contact: {
        title: "Contact us",
        body: [
          `For questions about these terms, contact ${f.agency}:`,
          contactItems(f, "Phone", "Email", "Website"),
        ],
      },
    },
  }),
};

const es: SiteWords = {
  otherLanguage: "English",
  mainNav: "Principal",
  footerNav: "Pie de página",
  services: "Servicios",
  makeReferral: "Enviar un referido",
  referShort: "Referir",
  dockLabel: "Sitio",
  home: "Inicio",
  contact: "Contacto",
  staffSignIn: "Acceso del personal",
  familySignIn: "Acceso para familias",
  privacy: "Privacidad",
  terms: "Términos",
  resources: "Recursos",
  resourcesLede: (agency) => `Noticias y guías de ${agency} para familias, cuidadores y las personas que los apoyan.`,
  noResources: "No hay recursos por ahora",
  noResourcesText: "Aquí aparecen las noticias y guías que la agencia publica para el público.",
  allResources: "Todos los recursos",
  resourcePosted: (date) => `Publicado el ${date}`,
  resourceUntil: (date) => `Visible hasta el ${date}`,
  resourceFallback: "Esta página aún no tiene versión en español, así que se muestra en inglés.",
  resourceInEnglish: "En inglés",
  poweredBy: "Con tecnología de Tendline",
  skipToContent: "Ir al contenido",
  heroTitle: "Apoyo de conducta y en crisis para personas atendidas por los Centros Regionales",
  heroTitleNoCenters: "Apoyo de conducta y capacitación de personal para hogares, programas y escuelas",
  heroBody: "Trabajamos con cada persona, su familia, y los hogares y escuelas a su alrededor. En persona, en inglés y en español.",
  crisisQuestion: "¿Ya es cliente y está en crisis?",
  crisisAnswered: "Nuestro equipo de guardia contesta de día y de noche.",
  whatWeDo: "Lo que hacemos",
  serviceAbout: {
    crisis: "Visitas cuando la conducta pone a alguien en riesgo, un plan de crisis por escrito y una línea de guardia para quienes lo usan.",
    fbs: "Una evaluación y un plan de conducta, y luego sesiones regulares en casa, en la escuela o en la comunidad.",
    consulting: "Consejos para el equipo alrededor de la persona: qué probar, qué dejar de hacer y cómo saber si funciona.",
    training: "Lecciones cortas y acompañamiento, para que las familias y el personal de las residencias sigan el plan entre visitas.",
  },
  serviceCodes: (codes) => (codes.length === 1 ? `Código de servicio ${codes[0]}` : `Códigos de servicio ${codes.join(", ")}`),
  servicesLede: "Qué es cada servicio, para quién es, quién lo paga y cómo empezar.",
  allServices: "Todos los servicios",
  paidByCenter: "Lo paga el Centro Regional",
  paidPrivately: "Lo paga la residencia, el programa o la familia",
  howItWorks: "Cómo funciona",
  serviceCall: "Llamar",
  serviceEmail: "Escribir",
  privateLine: "Pregunte por horarios y precios para su residencia o programa.",
  referralLine: "Los coordinadores de servicios envían el referido con el formulario.",
  howReferralsWork: "Cómo funcionan los referidos",
  howReferralsBody: "Los coordinadores de servicios envían el referido con el formulario. Las familias pueden pedir a su coordinador que lo envíe.",
  steps: [
    { title: "Envíe el referido", body: "Los datos de la persona, el servicio que pide y la autorización si la tiene." },
    { title: "Respondemos en un día hábil", body: "Le decimos quién tomará el caso, o por qué no podemos." },
    { title: "Primera visita", body: "Llamamos a la familia para programarla, en su idioma." },
  ],
  whereWeWork: "Dónde trabajamos",
  ourTeam: "Nuestro equipo",
  teamTitle: "Las personas que llegan a su puerta",
  teamBody: "Analistas de conducta y consultores capacitados que trabajan en su zona.",
  contactPage: {
    title: "Contáctenos",
    lede: "Háganos una pregunta. Leemos cada mensaje y respondemos en días hábiles.",
    name: "Su nombre",
    email: "Correo electrónico",
    phone: "Teléfono",
    reachHint: "Escriba un correo, un teléfono o los dos.",
    topic: "¿Sobre qué es?",
    body: "Su mensaje",
    bodyHint: "No incluya detalles de salud. Le preguntamos lo necesario cuando respondamos.",
    send: "Enviar mensaje",
    sentTitle: "Mensaje enviado",
    sentLede: "Gracias. Respondemos en días hábiles, por correo o por teléfono.",
    sendAnother: "Enviar otro",
    sendFailed: "El mensaje no se envió. Revise su conexión y envíelo de nuevo. No se perdió nada de lo que escribió.",
    referralTitle: "¿Va a enviar un referido?",
    referralBody: "Los coordinadores de servicios usan el formulario de referidos. Llega directo a nuestro equipo de admisión.",
    errors: {
      name: "Escriba su nombre.",
      reach: "Escriba un correo electrónico o un teléfono.",
      email: "Escriba un correo electrónico, por ejemplo nombre@ejemplo.com.",
      body: "Escriba su mensaje.",
    },
  },
  testimonials: "Testimonios",
  testimonialsTitle: "Lo que dicen de nosotros",
  testimonialsLede: "En sus propias palabras, compartidas con su permiso por escrito.",
  allTestimonials: "Todos los testimonios",
  aboutUs: "Quiénes somos",
  aboutShort: "Nosotros",
  aboutTitle: (agency) => `Acerca de ${agency}`,
  aboutLede: "Quiénes somos, en qué creemos y las personas que hacen el trabajo.",
  ourStory: "Nuestra historia",
  ourMission: "Nuestra misión",
  ourValues: "En qué creemos",
  howDifferent: "En qué somos diferentes",
  meetTeam: "Conozca al equipo",
  whereBody: (centers) => `Recibimos referidos de ${list(centers, "y")}.`,
  countiesServed: "Condados",
  outsideArea: "¿Está fuera de esta zona? Llámenos y le diremos quién puede ayudar.",
  whoTitle: "Díganos quién es usted y le mostraremos cómo funciona esto para usted",
  audienceView: {
    coordinator: {
      title: "Envíe un referido en cinco minutos",
      body: "Sin cuenta y sin fax. Recibe un número de referencia de inmediato y una respuesta por correo electrónico: quién tomará el caso, o por qué no podemos.",
      steps: [
        { title: "Envíe el referido", body: "Los datos de la persona, el servicio que pide y la autorización si la tiene." },
        { title: "Respondemos en un día hábil", body: "Por correo electrónico, con su número de referencia." },
        { title: "Primera visita", body: "Llamamos a la familia para programarla, en su idioma." },
      ],
      action: "Enviar un referido",
    },
    family: {
      title: "No tendrá que explicar las cosas dos veces",
      body: "Pida a su coordinador de servicios que le refiera con nosotros. Una vez con nosotros, puede ver su plan y sus visitas en su teléfono, en inglés o en español.",
      steps: [
        { title: "Le llamamos para programar la primera visita", body: "A una hora que le funcione, en su idioma." },
        { title: "Hacemos el plan con usted", body: "Usted lo lee antes de que empiece nada." },
        { title: "Ayuda entre visitas", body: "Lecciones cortas que puede ver en cualquier momento, y la línea de crisis si la necesita." },
      ],
      action: "Acceso para familias",
    },
    program: {
      title: "Su personal sabrá qué hacer en un turno difícil",
      body: "Trabajamos con hogares grupales, programas de día y escuelas. El plan de cada persona está escrito para quienes están de turno, y el personal recibe la capacitación para seguirlo.",
      steps: [
        { title: "Planes que su personal puede usar", body: "Pasos cortos y claros, en un teléfono o impresos para la carpeta." },
        { title: "Capacitación con registro", body: "Vea quién terminó cada lección." },
        { title: "Alguien a quien llamar", body: "La línea de crisis cubre a cada persona que atendemos.", crisis: true },
      ],
      action: "Llámenos sobre su programa",
    },
  },
  fromAgency: (name) => `De ${name}`,
  allArticles: "Todos los artículos",
  factsLabel: "Quiénes somos, en breve",
  careers: "Empleo",
  careersTitle: "Trabaje con un equipo que le respalda",
  careersBody: "Supervisión cada semana, un horario que puede ver en su teléfono y notas que toman minutos, no noches enteras.",
  seeOpenRoles: "Ver puestos abiertos",
  noOpenRoles: "No hay puestos abiertos por ahora",
  noOpenRolesText: "Vuelva pronto, o escríbanos para decirnos que le interesa.",
  howToApply: "Cómo solicitar",
  applyByEmail: "Envíe su currículum a",
  applyOnline: "Solicitar en línea",
  applyEmailButton: "Envíe su currículum",
  applyPhoneButton: "Llamar para solicitar",
  applyPhoneLine: (phone) => `Contestamos el ${phone} en horario de oficina.`,
  allOpenRoles: "Todos los puestos abiertos",
  zipTitle: "¿Vamos a donde usted está?",
  zipBody: "Escriba un código postal para saberlo.",
  zipLabel: "Código postal",
  zipCheck: "Revisar",
  zipYes: "Sí, atendemos esa zona. Pida a su coordinador de servicios que le refiera.",
  zipNo: (phone) => (phone ? `Esa zona está fuera de nuestra área, pero llámenos al ${phone} y le diremos quién puede ayudar.` : "Esa zona está fuera de nuestra área. Su coordinador de servicios le puede decir quién la atiende."),
  zipInvalid: "Escriba un código postal de 5 dígitos.",
  referralTitle: "Enviar un referido",
  referralLede: "Para coordinadores de servicios de los Centros Regionales. Toma unos 5 minutos.",
  you: "Sus datos",
  yourName: "Su nombre",
  regionalCenter: "Centro Regional",
  chooseCenter: "Elija un Centro Regional",
  workEmail: "Correo del trabajo",
  workEmailHint: "Aquí enviamos la confirmación.",
  workPhone: "Teléfono del trabajo",
  optional: "(opcional)",
  person: "La persona que refiere",
  firstName: "Nombre",
  lastName: "Apellido",
  dob: "Fecha de nacimiento",
  uci: "Número UCI",
  uciHint: "7 dígitos, del expediente del Centro Regional.",
  homeLanguage: "Idioma en casa",
  city: "Ciudad",
  needs: "Sus necesidades y su familia",
  diagnosis: "Diagnóstico",
  diagnosisHint: "Como aparece en el expediente del Centro Regional.",
  living: "Dónde vive",
  chooseLiving: "Elija una opción",
  school: "Escuela o programa de día",
  interpreter: "La familia necesita intérprete",
  guardian: "Padre, madre, tutor o curador",
  guardianName: "Nombre",
  guardianRole: "Relación",
  chooseRole: "Elija una opción",
  guardianPhone: "Teléfono",
  risks: "En los últimos 90 días, la persona:",
  risksHint: "Marque todo lo que pasó.",
  behaviors: "Conductas que preocupan",
  behaviorsHint: "Qué hace, con qué frecuencia y dónde.",
  request: "Lo que pide",
  service: "Servicio",
  howSoon: "¿Para cuándo?",
  reason: "Qué está pasando",
  reasonHint: "Por qué refiere ahora y en qué quiere ayuda la familia.",
  attach: "Adjunte la autorización (POS)",
  attachHint: "Un PDF o una foto, de hasta 20 MB. Puede enviarla después; la necesitamos antes de la primera visita.",
  attachChosen: (name) => `Adjunto: ${name}`,
  removeFile: "Quitar",
  send: "Enviar referido",
  sending: "Enviando…",
  sendNote: "Recibirá un correo con un número de referencia. No nombra a la persona que refiere.",
  nextTitle: "Lo que sigue",
  nextSteps: ["Respondemos en un día hábil.", "Si podemos tomar el referido, le decimos quiénes son el consultor y el BCBA.", "Llamamos a la familia para programar la primera visita."],
  secure: "Este formulario se envía cifrado. Solo nuestro equipo de admisión lo ve.",
  atRisk: (line) => (line ? `¿Alguien está en riesgo ahora? Llame al 911. Para un cliente actual, llame al ${line}.` : "¿Alguien está en riesgo ahora? Llame al 911."),
  fixBelow: (n) => (n === 1 ? "Una respuesta necesita un cambio. Está marcada abajo." : `${n} respuestas necesitan un cambio. Están marcadas abajo.`),
  sendFailed: "El referido no se envió. Revise su conexión y envíelo de nuevo. No se perdió nada de lo que escribió.",
  errors: {
    name: "Escriba su nombre.",
    center: "Elija el Centro Regional.",
    email: "Escriba su correo del trabajo, por ejemplo nombre@rc.org.",
    firstName: "Escriba el nombre de la persona.",
    lastName: "Escriba el apellido de la persona.",
    dob: "Escriba la fecha de nacimiento.",
    dobFuture: "La fecha de nacimiento no puede ser en el futuro.",
    uci: "El número UCI tiene 7 dígitos. Déjelo vacío si no lo tiene.",
    service: "Elija un servicio.",
    reason: "Diga en pocas palabras qué está pasando.",
    fileType: "Adjunte un PDF, o una foto JPEG, PNG o HEIC.",
    fileSize: "El archivo debe ser de 20 MB o menos.",
  },
  sentTitle: "Referido enviado",
  sentLede: "Gracias. Nuestro equipo de admisión lo recibió. Guarde la referencia por si necesita agregar algo.",
  sentReference: "Referencia",
  sentReplyBy: "Respondemos antes del",
  sentReplyTo: "Nuestra respuesta va a",
  sentAddMore: "¿Necesita agregar algo, como la autorización? Responda a nuestro correo y mencione la referencia.",
  sendAnother: "Enviar otro referido",
  backHome: "Volver al inicio",
  cardTitle: (agency) => `Esta persona recibe apoyo de conducta de ${agency}`,
  cardTitleUnknown: "Alguien puede necesitar ayuda",
  cardBodyUnknown: "Si parece alterada o en peligro, mantenga la calma, dele espacio y llámenos. Podemos guiarle por teléfono.",
  cardBody: "Si parece alterada o en peligro, mantenga la calma, dele espacio y llámenos. La conocemos y podemos guiarle.",
  call: (phone) => `Llame al ${phone}`,
  dayOrNight: "De día o de noche",
  dangerToLife: "¿Peligro de vida?",
  call911: "Llame al 911",
  cardCode: (code) => `Código de visita ${code}. Dé este código cuando llame, para encontrar el plan correcto.`,
  cardStaffTitle: (agency) => `Personal de ${agency}`,
  cardStaffBody: "Escanee este código desde la app de consultores para registrar la llegada. Esta página nunca muestra de quién es el código.",
  cardInactive: "Este código ya no se usa. Si alguien necesita ayuda ahora, llámenos.",
  cardUnknown: "No reconocemos este código. Si alguien necesita ayuda ahora, llámenos.",
  notFoundTitle: "No encontramos la página",
  notFoundBody: "Esta página no existe. Use los enlaces de arriba, o vuelva al inicio.",
  privacyTitle: "Política de privacidad",
  termsTitle: "Términos de uso",
  inShort: "En resumen",
  onThisPage: "En esta página",
  footerTitle: "Todas las formas de comunicarse con nosotros, en un solo lugar.",
  footerLede: "Llame, escriba o visítenos. Si no podemos ayudarle, le diremos quién puede.",
  crisisCard: "Clientes en crisis, de día y de noche",
  dangerFirst: "Si alguien está en peligro, llame primero al 911.",
  intakeCard: "Admisión y referidos",
  callCard: "Llámenos",
  emailCard: "Correo electrónico",
  emailNote: "El correo electrónico no es privado. Envíe los datos del cliente con el formulario de referencia.",
  officeCard: "Oficina",
  officeNote: "Visitas con cita",
  directions: "Cómo llegar",
  vendoredWith: (centers) => `Proveedor de ${list(centers, "y")}`,
  vendorNumbers: (numbers) => `${numbers.length === 1 ? "N.º de proveedor" : "Números de proveedor"} ${numbers.join(", ")}`,
  bcbaLed: "Trabajo clínico dirigido por un BCBA",
  bcbaCertificate: (n) => `N.º de certificación ${n}`,
  privacyHow: "Cómo tratamos su información",
  privacyPolicy: "Política de privacidad",
  languageHelp: "Ayuda en español, sin costo",
  languageHelpMore: "También ayuda gratis en otros idiomas",
  forYou: "Para usted",
  about: "Sobre nosotros",
  language: "Idioma",
  legal: "Legal",
  // slop-ok: the copyright sign, not an emoji
  copyright: (year, agency) => `© ${year} ${agency}`,
  backToTop: "Volver arriba",
  nondiscriminationTitle: "Aviso de no discriminación",
  accessibilityTitle: "Accesibilidad",
  nondiscriminationPage: (f) => ({
    lede: `${f.agency} cumple las leyes federales y de California de derechos civiles. No discriminamos por raza, color, origen nacional, edad, discapacidad o sexo.`,
    effective: `Vigente desde el ${effectiveDate("es-US")}`,
    summary: [
      "No rechazamos a nadie ni le tratamos de forma diferente por su raza, color, origen nacional, edad, discapacidad o sexo.",
      "Damos ayuda gratis a las personas con discapacidad, e intérpretes y documentos traducidos gratis a quienes no hablan inglés como idioma principal.",
      "Si cree que no lo hicimos, puede decírnoslo y puede presentar una queja ante el Departamento de Salud y Servicios Humanos de los EE. UU.",
    ],
    sections: {
      help: {
        title: "Ayuda gratis que damos",
        body: [
          "Para personas con discapacidad, para que puedan comunicarse bien con nosotros:",
          ["Intérpretes calificados de lenguaje de señas.", "Información escrita en otros formatos, como letra grande, audio y archivos electrónicos accesibles."],
          "Para personas cuyo idioma principal no es el inglés:",
          ["Intérpretes calificados.", "Información escrita en otros idiomas."],
          f.phone ? `Para pedir cualquiera de estos servicios, llame al ${f.phone}.` : "Para pedir cualquiera de estos servicios, dígaselo a su consultor o a nuestro equipo de admisión.",
        ],
      },
      "language-help": {
        title: "Ayuda con el idioma",
        body: [
          f.phone
            ? `Si habla español, tiene a su disposición servicios gratuitos de asistencia lingüística. Llame al ${f.phone}.`
            : "Si habla español, tiene a su disposición servicios gratuitos de asistencia lingüística.",
          "Si habla otro idioma, pida un intérprete. No le cuesta nada.",
        ],
      },
      grievance: {
        title: "Si cree que le discriminamos",
        body: [
          `Si cree que ${f.agency} no le dio estos servicios o le discriminó de otra forma, puede presentarnos una queja. Le responderemos por escrito.`,
          [
            ...(f.phone ? [`Teléfono: ${f.phone}`] : []),
            ...(f.email ? [`Correo electrónico: ${f.email}`] : []),
            ...(f.address ? [`Correo postal: ${f.address}`] : []),
          ],
          "Si necesita ayuda para presentar una queja, pídanosla y le ayudaremos.",
        ],
      },
      ocr: {
        title: "Quejas ante el gobierno federal",
        body: [
          "También puede presentar una queja de derechos civiles ante la Oficina de Derechos Civiles del Departamento de Salud y Servicios Humanos de los EE. UU.:",
          [
            "En línea: ocrportal.hhs.gov",
            "Teléfono: 1-800-368-1019, TDD 1-800-537-7697",
            "Correo postal: U.S. Department of Health and Human Services, 200 Independence Avenue SW, Room 509F, HHH Building, Washington, DC 20201",
          ],
          "Los formularios de queja están en hhs.gov/ocr/complaints.",
        ],
      },
    },
  }),
  accessibilityPage: (f) => ({
    lede: `${f.agency} quiere que todas las personas puedan usar este sitio, también quienes usan un lector de pantalla, solo el teclado o un tamaño de letra más grande.`,
    effective: `Vigente desde el ${effectiveDate("es-US")}`,
    summary: [
      "Hacemos este sitio para cumplir las Pautas de Accesibilidad para el Contenido Web (WCAG) 2.1, nivel AA.",
      "Todas las páginas funcionan con el teclado y con un lector de pantalla, en inglés y en español.",
      "Si algo no le funciona, díganoslo. Le ayudaremos de otra forma y lo arreglaremos.",
    ],
    sections: {
      standard: {
        title: "Lo que hacemos",
        body: [
          "Revisamos cada página con las WCAG 2.1 nivel AA. Eso significa, entre otras cosas:",
          [
            "El texto es lo bastante oscuro para leerse sobre su fondo.",
            "Todos los enlaces, botones y campos se pueden usar con el teclado, y se ve dónde está usted.",
            "Los campos tienen etiquetas, y los errores dicen qué corregir.",
            "Las páginas siguen funcionando con el texto al doble de tamaño y en la pantalla de un teléfono pequeño.",
            "Nada parpadea ni se mueve solo.",
          ],
        ],
      },
      limits: {
        title: "Lo que puede no funcionar bien",
        body: [
          "Algunos archivos que publicamos, como PDF de otras organizaciones, pueden no ser del todo accesibles. Pídanoslo y le enviaremos la misma información de otra forma.",
        ],
      },
      "other-ways": {
        title: "Otras formas de comunicarse con nosotros",
        body: [
          f.phone
            ? `Nunca necesita este sitio para recibir nuestros servicios. Puede hacer una referencia o una pregunta por teléfono al ${f.phone}.`
            : "Nunca necesita este sitio para recibir nuestros servicios. Puede hacer una referencia o una pregunta por teléfono.",
        ],
      },
      contact: {
        title: "Avísenos de un problema",
        body: [
          "Díganos la página y qué falló. Le responderemos en un plazo de dos días hábiles.",
          contactItems(f, "Teléfono", "Correo electrónico", "Sitio web"),
        ],
      },
    },
  }),
  privacyPage: (f) => ({
    lede: `Cómo ${f.agency} trata la información que recibe por medio de este sitio web.`,
    effective: `Vigente desde el ${effectiveDate("es-US")}`,
    summary: [
      "Puede leer este sitio sin decirnos quién es. No usamos herramientas de análisis, publicidad ni rastreo.",
      "Lo que envía con el formulario de referidos llega a nuestro equipo de admisión y se protege como información de salud bajo HIPAA.",
      "Nunca vendemos información personal.",
      "El sitio guarda tres cookies pequeñas: su idioma, su zona horaria y, por 15 minutos después de enviar un referido, su confirmación.",
    ],
    sections: {
      scope: {
        title: "Qué cubre esta política",
        body: [
          `Esta política explica qué información recoge ${f.agency} por medio de su sitio web en ${f.host}, para qué la usamos y qué opciones tiene usted.`,
          "Cubre solo el sitio web. Cuando una persona llega a ser nuestro cliente, nuestro Aviso de Prácticas de Privacidad explica cómo usamos y protegemos su información de salud. Puede pedirnos una copia en cualquier momento.",
        ],
      },
      visiting: {
        title: "Cuando visita el sitio",
        body: [
          "Puede leer este sitio sin decirnos quién es. No usamos herramientas de análisis, publicidad ni rastreo, y no lo seguimos a otros sitios web.",
          "Nuestros servidores guardan registros técnicos breves de cada visita, como la hora, la página pedida y cualquier error, para mantener el sitio funcionando y encontrar fallas. Estos registros pueden incluir la dirección de red de su dispositivo. No guardan nada de lo que escribe en el formulario de referidos.",
          "El tipo de letra del sitio se carga desde Google Fonts. Su navegador lo pide a los servidores de Google, así que Google recibe la dirección de red de su dispositivo y el tipo de navegador que usa. No se guarda ninguna cookie para esto.",
        ],
      },
      referrals: {
        title: "El formulario de referidos",
        body: [
          "El formulario es para los coordinadores de servicios de los Centros Regionales, y para las familias que trabajan con su coordinador. Pide:",
          [
            "Sobre usted: su nombre, su Centro Regional, su correo del trabajo y, si quiere, su teléfono del trabajo.",
            "Sobre la persona que refiere: nombre y apellido, fecha de nacimiento, número UCI si lo tiene, idioma en casa y ciudad.",
            "Sobre lo que pide: el servicio, para cuándo lo necesita y qué está pasando.",
            "Un archivo, si adjunta uno: por lo general la autorización de compra de servicios (POS), en PDF o en foto.",
          ],
          "El formulario viaja cifrado hasta nuestro equipo de admisión. Lo usamos para decidir si podemos tomar el referido, para comunicarnos con usted y con la familia, y para programar la primera visita. No lo usamos para publicidad y no lo vendemos.",
          "Cada referido pasa a formar parte de nuestro registro de referidos y, si la persona llega a ser nuestro cliente, de su expediente. Desde que lo recibimos, lo protegemos como información de salud bajo HIPAA y la Ley de Confidencialidad de la Información Médica de California (CMIA). Lo guardamos el tiempo que exigen la ley de California y nuestra política de expedientes, y después lo borramos.",
          "Para evitar el mal uso del formulario, contamos cuántos referidos llegan desde una misma dirección de red en una hora. Esa cuenta se guarda solo una hora y no se guarda con el referido.",
        ],
      },
      email: {
        title: "Correos que enviamos",
        body: [
          "Después de que envía un referido, mandamos una confirmación al correo del trabajo que nos dio. Muestra un número de referencia y la hora en que responderemos. No nombra a la persona que refirió.",
          "Nuestro equipo de admisión recibe un aviso con la misma referencia y lee el referido dentro de nuestro sistema de expedientes. Solo enviamos correos sobre los referidos que usted mandó: ni boletines ni publicidad.",
        ],
      },
      card: {
        title: "La página del código de visita",
        body: [
          "Algunos de nuestros clientes tienen en casa una carpeta con un código de visita que se puede escanear con la cámara de un teléfono. Si escanea uno, la página muestra cómo llamarnos, le recuerda llamar al 911 si hay peligro y muestra el código corto impreso debajo.",
          "Nunca muestra de quién es el código y no le pregunta quién es usted. Nuestro personal escanea los mismos códigos desde nuestra propia app para registrar sus visitas; eso no pasa por este sitio web.",
        ],
      },
      cookies: {
        title: "Cookies",
        body: [
          "Este sitio guarda solo las cookies que necesita para funcionar. Ninguna se usa para publicidad, análisis o rastreo.",
          [
            "site_lang: el idioma que eligió con el enlace de idioma. Se guarda un año.",
            "tz: la zona horaria de su dispositivo, por ejemplo America/Los_Angeles, para mostrar las horas en su propio reloj. Se guarda un año.",
            "referral_sent: después de enviar un referido, el número de referencia, la hora de respuesta y el correo que escribió, para que la página de confirmación los muestre sin ponerlos en la dirección web. Se borra a los 15 minutos.",
          ],
          "Puede bloquear o borrar las cookies en su navegador. El sitio sigue funcionando, pero se muestra en nuestro idioma principal y la página de confirmación no puede mostrar su referencia.",
          "Como no rastreamos a nadie entre sitios web, no hay nada que desactivar. Siempre respetamos las señales Do Not Track y Global Privacy Control.",
        ],
      },
      sharing: {
        title: "Con quién la compartimos",
        body: [
          "Compartimos la información de un referido solo con:",
          [
            "nuestro personal de admisión y de atención, que ve solo lo que su trabajo necesita;",
            "el Centro Regional que refirió a la persona, sobre el referido y los servicios;",
            "las empresas que manejan para nosotros este sitio, nuestro sistema de expedientes y nuestro correo. Firman contratos, incluidos acuerdos de socio comercial (business associate agreements) bajo HIPAA, que solo les permiten usar la información para dar ese servicio;",
            "otras personas u organismos cuando la ley lo exige, por ejemplo por orden de un tribunal o para proteger la seguridad de alguien.",
          ],
          "No vendemos ni alquilamos información personal, y no la compartimos para publicidad.",
        ],
      },
      security: {
        title: "Cómo la protegemos",
        body: [
          "El sitio usa una conexión cifrada (HTTPS). Los referidos y sus archivos se guardan cifrados en nuestro sistema de expedientes, que solo el personal con sesión iniciada puede abrir, y cada vez que alguien abre un referido queda registrado. El personal inicia sesión con un segundo paso de verificación.",
          "Ningún sistema es totalmente seguro. Si una filtración afecta su información, se lo diremos como lo exige la ley.",
        ],
      },
      children: {
        title: "Información de niños",
        body: [
          "Muchas de las personas que nos refieren son niños. Recibimos su información de los coordinadores de servicios y de las familias, no de los niños por internet.",
          "Este sitio no está hecho para que lo usen niños, y no recogemos a sabiendas información de un niño menor de 13 años por medio de él. Si cree que un niño nos envió información, comuníquese con nosotros y la borraremos, salvo que la ley nos obligue a guardarla.",
        ],
      },
      california: {
        title: "Sus derechos de privacidad en California",
        body: [
          "La información de un referido o de un expediente de cliente es información de salud. La rigen HIPAA y la CMIA, que le dan derecho a verla, a recibir una copia, a pedir correcciones y a saber con quién se compartió. Nuestro Aviso de Prácticas de Privacidad explica cómo usar esos derechos.",
          "Cuando la Ley de Privacidad del Consumidor de California, reformada por la Ley de Derechos de Privacidad de California (CCPA/CPRA), se aplica a otra información personal que tengamos, usted puede pedirnos que:",
          [
            "le digamos qué información personal recogimos sobre usted y cómo la usamos;",
            "la corrijamos;",
            "la borremos;",
            "limitemos el uso de su información personal sensible.",
          ],
          "No lo trataremos de forma distinta por pedirlo. Antes de responder confirmamos quién es usted, y un agente autorizado puede hacer la solicitud por usted. Respondemos en un plazo de 45 días.",
          "No vendemos ni compartimos información personal, en el sentido que la CCPA da a esas palabras, y no lo hemos hecho en los últimos 12 meses. La CCPA no cubre la información de salud regida por HIPAA y la CMIA; esas leyes la protegen.",
        ],
      },
      changes: {
        title: "Cambios a esta política",
        body: [
          "Si cambiamos esta política, publicaremos la nueva versión en esta página con una nueva fecha de vigencia. Si un cambio afecta el uso de información que ya tenemos, lo diremos aquí antes de que entre en vigor.",
        ],
      },
      contact: {
        title: "Cómo comunicarse con nosotros",
        body: [
          `Para preguntas sobre esta política o sobre su información, o para hacer una solicitud, comuníquese con ${f.agency}:`,
          contactItems(f, "Teléfono", "Correo", "Sitio web"),
        ],
      },
    },
  }),
  termsPage: (f) => ({
    lede: `${f.agency} fija estas reglas para usar su sitio web.`,
    effective: `Vigentes desde el ${effectiveDate("es-US")}`,
    summary: [
      "Use este sitio para conocer nuestros servicios, enviar un referido y comunicarse con nosotros.",
      "No es para emergencias. Si alguien está en peligro, llame al 911.",
      "Nada de lo que hay en el sitio es consejo médico o clínico.",
      "Envíe solo información correcta que tenga permiso de compartir.",
    ],
    sections: {
      use: {
        title: "Uso del sitio",
        body: [
          `Estos términos se aplican al sitio web de ${f.agency} en ${f.host}. Al usar el sitio, usted los acepta. Si no los acepta, no use el sitio.`,
          "Puede usar el sitio para conocer nuestros servicios, enviar un referido y comunicarse con nosotros. No intente entrar a partes del sitio que no son públicas, sobrecargarlo, enviar archivos dañinos ni sacar información de él con herramientas automáticas.",
        ],
      },
      emergencies: {
        title: "No es para emergencias",
        body: [
          "El formulario de referidos y este sitio no son para emergencias. Respondemos los referidos en un día hábil, no de inmediato.",
          [
            "Si alguien está en peligro, llame al 911.",
            ...(f.crisisLine ? [`Si ya es nuestro cliente y está en crisis, llame a nuestra línea de crisis al ${f.crisisLine}, de día o de noche.`] : []),
            "Para una crisis de salud mental, cualquier persona en los Estados Unidos puede llamar o enviar un mensaje de texto al 988, la Línea de Prevención del Suicidio y Crisis.",
          ],
        ],
      },
      advice: {
        title: "No es consejo médico ni clínico",
        body: [
          "La información de este sitio es general. No es consejo médico, clínico ni de conducta para ninguna persona en particular, y leerla no hace a nadie nuestro cliente. Los servicios empiezan solo cuando un Centro Regional los autoriza y aceptamos el referido.",
        ],
      },
      accuracy: {
        title: "La información que envía",
        body: [
          "Al enviar un referido, usted confirma que la información es correcta según lo que sabe y que tiene permiso de compartirla con nosotros, por ejemplo como coordinador de servicios de la persona o con el consentimiento de la familia. No envíe información de personas con las que no trabaja. Puede que lo llamemos o le escribamos para confirmar o completar datos.",
        ],
      },
      content: {
        title: "Nuestro contenido",
        body: [
          `Los textos, el logotipo y el diseño de este sitio son de ${f.agency} o de quienes nos dan licencia para usarlos. Puede ver e imprimir las páginas para su propio uso, o para compartirlas con una familia o un equipo con el que trabaja. No los copie para otro uso sin nuestro permiso por escrito. El sitio funciona con Tendline, que es dueño de su software.`,
        ],
      },
      links: {
        title: "Enlaces a otros sitios",
        body: [
          "El sitio tiene enlaces a otras páginas, como las de inicio de sesión de nuestro personal y de las familias, y a sitios web de otras organizaciones. No somos responsables de los sitios de otras organizaciones; lea sus propios términos y políticas de privacidad.",
        ],
      },
      warranty: {
        title: "Sin garantías",
        body: [
          "Hacemos lo posible para que el sitio esté correcto y disponible, pero lo ofrecemos tal como está. No prometemos que siempre esté disponible, sin errores o al día. Enviar un referido no garantiza que podamos tomarlo.",
        ],
      },
      liability: {
        title: "Límites de nuestra responsabilidad",
        body: [
          `En la medida en que la ley lo permite, ${f.agency} no es responsable de pérdidas que resulten de usar el sitio o de no poder usarlo, como un mensaje que no llegó o un retraso. Esto no limita ninguna responsabilidad que la ley no nos permita limitar, ni nuestras obligaciones con nuestros clientes según la ley y nuestros acuerdos de servicio.`,
        ],
      },
      law: {
        title: "Ley de California",
        body: [
          "Estos términos se rigen por las leyes del estado de California. Cualquier disputa sobre el sitio se resolverá en los tribunales estatales o federales de California.",
        ],
      },
      changes: {
        title: "Cambios a estos términos",
        body: [
          "Podemos cambiar estos términos. Publicaremos la nueva versión en esta página con una nueva fecha de vigencia. Si sigue usando el sitio después, acepta los nuevos términos.",
        ],
      },
      contact: {
        title: "Cómo comunicarse con nosotros",
        body: [
          `Para preguntas sobre estos términos, comuníquese con ${f.agency}:`,
          contactItems(f, "Teléfono", "Correo", "Sitio web"),
        ],
      },
    },
  }),
};

export function siteWords(lang: Lang): SiteWords {
  return lang === "es" ? es : en;
}
