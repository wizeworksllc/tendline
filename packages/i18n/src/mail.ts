// Email words, English and Spanish (PLAT-10, D-38). One entry per template and
// the frame every agency email shares. The agency's name comes from its
// settings; nothing here names an agency or a client.
import type { NotificationKind, ReportEmailEvery, ReportName } from "@tendline/contracts";
import type { Lang } from "./index.ts";
import { terms } from "./terms.ts";

export interface MailWords {
  frame: {
    crisis: string;
    poweredBy: string;
  };
  /** A moment on the agency's clock, with its zone named (D-26): "Tuesday, March 2 at 7:41 AM PST". */
  when: (at: Date, zone: string) => string;
  /** A calendar day, "2027-03-02", as "March 2, 2027". */
  day: (iso: string) => string;
  money: (cents: number) => string;
  /** PORTAL-01: the sign-in code by text. Names the agency, never a client. */
  signInText: (agency: string, code: string, minutes: number) => string;
  signInCode: {
    subject: (code: string) => string;
    preheader: (minutes: number) => string;
    heading: string;
    note: (minutes: number) => string;
    ignore: string;
    why: (agency: string) => string;
  };
  portalInvite: {
    subject: (name: string, agency: string) => string;
    preheader: string;
    heading: string;
    lede: (agency: string) => string;
    steps: [string, string, string];
    button: string;
    why: (agency: string) => string;
    whyReply: string;
  };
  toSign: {
    subject: string;
    preheader: (agency: string) => string;
    lede: (from: string | null, agency: string) => string;
    button: string;
    signIn: string;
    why: string;
  };
  referralReceived: {
    subject: (reference: string) => string;
    preheader: (due: string) => string;
    heading: string;
    note: string;
    received: string;
    replyBy: string;
    addMore: string;
    why: (site: string) => string;
  };
  /** REF-05 (D-117): the answer to a referral, to its coordinator. */
  referralAnswer: Record<"accepted" | "waitlisted" | "declined", { subject: (reference: string) => string; heading: string; lede: string; call: (phone: string) => string }> & {
    note: string;
    why: string;
  };
  walkthroughRequest: {
    subject: (agency: string) => string;
    preheader: string;
    heading: string;
    lede: (name: string, agency: string) => string;
    name: string;
    agency: string;
    email: string;
    phone: string;
    /** Opens the console's Walkthroughs page. */
    button: string;
    next: string;
    why: string;
  };
  newMessage: {
    subject: string;
    preheader: string;
    heading: string;
    lede: string;
    open: string;
    why: string;
  };
  newReferral: {
    subject: (reference: string) => string;
    preheader: (due: string) => string;
    heading: string;
    lede: string;
    note: string;
    replyBy: string;
    open: string;
    why: string;
  };
  setPassword: {
    subject: string;
    preheader: (hours: number) => string;
    heading: string;
    lede: (agency: string) => string;
    /** PLAT-01: the same link for someone who already has a password and asked for a new one. */
    resetSubject: string;
    resetHeading: string;
    resetLede: (agency: string) => string;
    button: string;
    note: (hours: number) => string;
    why: string;
  };
  /** CONTENT-07: something new in the portal. Names the agency only: never the item, its kind or a client. */
  contentNew: {
    subject: (agency: string) => string;
    preheader: string;
    heading: string;
    lede: (agency: string) => string;
    button: string;
    signIn: string;
    why: (agency: string) => string;
  };
  course: {
    subject: (agency: string) => string;
    preheader: string;
    heading: string;
    lede: (agency: string, title: string) => string;
    button: string;
    signIn: string;
    whyFamily: (agency: string) => string;
    whyStaff: (agency: string) => string;
  };
  invoice: {
    subject: (number: string, agency: string) => string;
    preheader: string;
    heading: (number: string) => string;
    lede: string;
    amount: string;
    due: string;
    balance: string;
    ask: (phone: string | null) => string;
    why: (agency: string) => string;
  };
  /** BILL-07 (D-109): an invoice that is late. The number, the amounts and the due day only. */
  invoiceReminder: {
    subject: (number: string, agency: string) => string;
    preheader: string;
    heading: (number: string) => string;
    lede: (number: string, due: string, owed: string) => string;
    attached: string;
    ignore: string;
  };
  /** TEN-02: the steps to connect a web address, sent to whoever looks after the agency's DNS. Addresses and records only. */
  domainSteps: {
    subject: (agency: string) => string;
    /** E-mail domain steps: the count says how many records, so one record never reads "two". */
    preheader: (host: string, count: number) => string;
    heading: (host: string) => string;
    lede: (agency: string, host: string) => string;
    steps: (count: number) => string[];
    /** "Record 1 of 2". */
    recordOf: (n: number, total: number) => string;
    type: string;
    name: string;
    /** The record's whole name, for DNS hosts that want it. */
    fullName: string;
    value: string;
    after: (count: number) => string;
    why: (agency: string) => string;
  };
  /** REL-06: what changes in a release, sent before it. language: which words of each note to use. */
  releaseNotes: {
    language: Lang;
    subject: string;
    preheader: (count: number) => string;
    heading: string;
    lede: (agency: string) => string;
    after: string;
    why: (agency: string, version: string) => string;
  };
  releaseOut: {
    subject: (count: number) => string;
    heading: string;
    lede: string;
    /** Before the changes only other people see. */
    others: string;
    button: string;
    why: string;
  };
  reportReady: {
    subject: (report: ReportName) => string;
    preheader: string;
    heading: (report: ReportName) => string;
    /** Where the report is, and that it needs sign-in. No numbers. */
    lede: string;
    button: string;
    why: (every: ReportEmailEvery) => string;
  };
  /**
   * PLAT-04: the email about new notices. It says what happened and what to do,
   * in the Notices page's own words, and never which client: no name, initials,
   * date, place or comment.
   */
  notices: {
    /** The notice's line, as the Notices page shows it. */
    title: (kind: NotificationKind, days: number | null) => string;
    /** What to do about one notice. */
    action: Record<NotificationKind, string>;
    /** The button that opens the record one notice is about. */
    open: Record<NotificationKind, string>;
    /** Several notices: the subject names the first kind. */
    subject: (count: number, first: string, same: boolean) => string;
    heading: (count: number) => string;
    /** Several notices: "How many" beside each kind. */
    preheader: string;
    button: string;
    why: string;
  };
  supportAccess: {
    subject: string;
    preheader: (until: string) => string;
    heading: (write: boolean) => string;
    lede: (who: string, write: boolean) => string;
    who: string;
    approvedBy: string;
    access: string;
    read: string;
    readWrite: string;
    reason: string;
    ends: string;
    button: string;
    unexpected: string;
    why: string;
  };
}

/** A time in the agency's zone. Exactly midnight is "the end of" the day before: "Tuesday at 12:00 AM" reads as Tuesday. */
const when = (locale: string, joiner: string, endOf: (day: string, zone: string) => string) => (at: Date, zone: string) => {
  const date = (d: Date) => d.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", timeZone: zone });
  const hm = at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone });
  const tz = at.toLocaleTimeString(locale, { timeZone: zone, timeZoneName: "short" }).split(" ").pop()!;
  if (hm === "00:00") return endOf(date(new Date(at.getTime() - 60_000)), tz);
  return `${date(at)} ${joiner} ${at.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZone: zone, timeZoneName: "short" })}`;
};
const day = (locale: string) => (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const money = (locale: string) => (cents: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(cents / 100);

const en: MailWords = {
  frame: {
    crisis: "Need help right now? Our crisis line is open day and night.",
    poweredBy: "Powered by Tendline",
  },
  when: when("en-US", "at", (d, tz) => `the end of ${d} (${tz})`),
  day: day("en-US"),
  money: money("en-US"),
  signInText: (agency, code, minutes) => `${code} is your ${agency} portal sign-in code. It works for ${minutes} minutes. Never share it, even with our staff.`,
  signInCode: {
    subject: (code) => `Your sign-in code: ${code}`,
    preheader: (minutes) => `It works for ${minutes} minutes.`,
    heading: "Here’s your code",
    note: (minutes) => `Works for ${minutes} minutes. Never share it, even with our staff.`,
    ignore: "Didn’t expect this email? You can ignore it. Nobody can get in without the code.",
    why: (agency) => `Sent because someone asked to sign in to the ${agency} portal with this email address.`,
  },
  portalInvite: {
    subject: (name, agency) => `${name}, ${agency} invited you to its family portal`,
    preheader: "See plans, visits and training on your phone or computer.",
    heading: "Your family portal is ready",
    lede: (agency) => `${agency} set up a place for you to see plans, upcoming visits and parent training, on your phone or computer.`,
    steps: ["Tap the button below.", "Enter this email address. We email you a 6-digit code.", "That’s it. There is no password to remember."],
    button: "Open the family portal",
    why: (agency) => `You got this because ${agency} added you as a family contact.`,
    whyReply: "Didn’t expect this email? Reply and we’ll remove you.",
  },
  toSign: {
    subject: "Something is waiting for your signature",
    preheader: (agency) => `From ${agency}, in the family portal.`,
    lede: (from, agency) => (from ? `${from} asked you to read and sign something in the family portal.` : `${agency} sent you something to read and sign in the family portal.`),
    button: "Review and sign",
    signIn: "Sign in with this email address. We email you a code.",
    why: "For your privacy, this email never says what the document is. You’ll see it after you sign in.",
  },
  referralReceived: {
    subject: (reference) => `Referral received: ${reference}`,
    preheader: (due) => `We will reply by ${due}.`,
    heading: "We have your referral",
    note: "Your reference. Quote it if you need to add anything.",
    received: "Received",
    replyBy: "We reply by",
    addMore: "To add the authorization or anything else, reply to this email and quote the reference.",
    why: (site) => `For privacy, this email does not name the person you referred. You sent this referral through ${site}.`,
  },
  referralAnswer: {
    note: "Your reference",
    accepted: {
      subject: (reference) => `Referral accepted: ${reference}`,
      heading: "We accepted your referral",
      lede: "The next step is the authorization. We can start visits when we have it.",
      call: (phone) => `To send it or to ask a question, reply to this email or call ${phone}.`,
    },
    waitlisted: {
      subject: (reference) => `Referral on our waitlist: ${reference}`,
      heading: "Your referral is on our waitlist",
      lede: "We can’t start now. We will contact you when we can.",
      call: (phone) => `If this can’t wait, or if something changes, reply to this email or call ${phone}.`,
    },
    declined: {
      subject: (reference) => `We can’t take this referral: ${reference}`,
      heading: "We can’t take this referral",
      lede: "Please send it to another provider, so the person does not wait for us.",
      call: (phone) => `To talk about it, reply to this email or call ${phone}.`,
    },
    why: "For privacy, this email does not name the person you referred. You got it because you sent us this referral.",
  },
  walkthroughRequest: {
    subject: (agency) => `Walkthrough request: ${agency}`,
    preheader: "Someone asked for a walkthrough on tendline.app.",
    heading: "A walkthrough request came in",
    lede: (name, agency) => `${name} at ${agency} asked for a walkthrough on tendline.app.`,
    name: "Name",
    agency: "Agency",
    email: "Email",
    phone: "Phone",
    button: "Open Walkthroughs",
    next: "Reply to this email to write to them. Their message, if they left one, is in the Tendline console under Walkthroughs. Mark the request answered there once you have.",
    why: "You get this because your address is set to receive walkthrough requests from tendline.app.",
  },
  newMessage: {
    subject: "New message from your website",
    preheader: "Read it and answer it in Messages.",
    heading: "Someone sent a message from your website",
    lede: "Read it and answer it in Messages. This email leaves out who sent it and what it says.",
    open: "Open Messages",
    why: "Sent to the agency’s intake inbox for each message from its website contact page.",
  },
  newReferral: {
    subject: (reference) => `New referral from the website: ${reference}`,
    preheader: (due) => `The reply is due by ${due}.`,
    heading: "A referral came in from the website",
    lede: "Read it in Referrals. This email leaves out who it is for.",
    note: "The reference the coordinator has.",
    replyBy: "Reply due by",
    open: "Open Referrals",
    why: "Sent to the agency’s intake inbox for each referral from its website form.",
  },
  setPassword: {
    subject: "Set your password",
    preheader: (hours) => `The link works for ${hours} hours.`,
    heading: "Set your password to sign in",
    lede: (agency) => `${agency} gave you an account. Choose a password to sign in.`,
    resetSubject: "Reset your password",
    resetHeading: "Choose a new password",
    resetLede: (agency) => `Someone asked to reset your password for ${agency}. Choose a new one to sign in. Until you do, your password stays the same.`,
    button: "Set your password",
    note: (hours) => `The link works for ${hours} hours. Didn’t expect this email? You can ignore it.`,
    why: "Sent because your agency added you, or someone asked to reset your password.",
  },
  contentNew: {
    subject: (agency) => `New announcement from ${agency}`,
    preheader: "Read it in the portal.",
    heading: "Something new for you",
    lede: (agency) => `${agency} shared something new with you. Read it in the portal, under Documents.`,
    button: "Open the portal",
    signIn: "Sign in with this email address. We email you a code.",
    why: (agency) => `Sent because ${agency} shares news and guides with you in the family portal.`,
  },
  course: {
    subject: (agency) => `A course for you from ${agency}`,
    preheader: "Each lesson is short.",
    heading: "You have a new course",
    lede: (agency, title) => `${agency} added a course for you: ${title}. Each lesson is short. Watch it, then answer a few questions.`,
    button: "Start the course",
    signIn: "Sign in with this email address. We email you a code.",
    whyFamily: (agency) => `Sent because ${agency} gave you this course in the family portal.`,
    whyStaff: (agency) => `Sent because ${agency} gave you this course.`,
  },
  invoice: {
    subject: (number, agency) => `Invoice ${number} from ${agency}`,
    preheader: "The PDF is attached.",
    heading: (number) => `Invoice ${number}`,
    lede: "The invoice is attached as a PDF.",
    amount: "Amount",
    due: "Due",
    balance: "Balance due",
    ask: (phone) => (phone ? `To ask about it, reply to this email or call ${phone}.` : "To ask about it, reply to this email."),
    why: (agency) => `Sent because you pay ${agency} directly for services.`,
  },
  invoiceReminder: {
    subject: (number, agency) => `Reminder: invoice ${number} from ${agency}`,
    preheader: "A payment is late. The invoice is attached.",
    heading: (number) => `Reminder: invoice ${number}`,
    lede: (number, due, owed) => `Invoice ${number} was due on ${due}. ${owed} is still owed.`,
    attached: "The invoice is attached as a PDF.",
    ignore: "If you have already paid, thank you. You can ignore this email.",
  },
  domainSteps: {
    subject: (agency) => `Connect a web address for ${agency}`,
    preheader: (host, count) => (count === 1 ? `One DNS record for ${host}.` : `${count} DNS records for ${host}.`),
    heading: (host) => `Connect ${host}`,
    lede: (agency, host) => `${agency} uses Tendline and wants ${host} to open its app. Please add the records below in the DNS settings where ${host} is registered.`,
    steps: (count) => [
      "Sign in where the domain is registered and open its DNS settings.",
      count === 1 ? "Add the record below, copying the value exactly." : `Add the ${count} records below, copying each value exactly.`,
      "Leave any proxy or forwarding off (DNS only). The change can take up to an hour.",
    ],
    recordOf: (n, total) => `Record ${n} of ${total}`,
    type: "Type",
    name: "Name",
    fullName: "Full name, if your DNS host asks for it",
    value: "Value",
    after: (count) => `Tendline checks by itself and connects the address once ${count === 1 ? "the record is" : "the records are"} there. Nothing else to do.`,
    why: (agency) => `Sent because someone at ${agency} asked Tendline to send you these steps. It holds no client details.`,
  },
  releaseNotes: {
    language: "en",
    subject: "What changes in the next Tendline release",
    preheader: (n) => (n === 1 ? "1 change." : `${n} changes.`),
    heading: "What changes in Tendline",
    lede: (agency) => `These changes are on their way to ${agency}. Nobody has to install anything.`,
    after: "Once they are live, the same list is in the app: open the menu on your name, then What’s new.",
    why: (agency, version) => `Sent by Tendline to ${agency}’s project lead before release ${version}.`,
  },
  releaseOut: {
    subject: (n) => `Tendline was updated: ${n === 1 ? "1 change" : `${n} changes`}`,
    heading: "Tendline was updated",
    lede: "These changes are in the app now. Nobody has to install anything.",
    others: "Changes for other people, such as consultants and families:",
    button: "Open What’s new",
    why: "You get this after each release because you are an Owner or in Operations.",
  },
  reportReady: {
    subject: (report) => `${terms("en").report[report]}: your report is ready`,
    preheader: "Sign in to read it.",
    heading: (report) => `${terms("en").report[report]} is ready to read`,
    lede: "It’s on the Reports page. Sign in to read it.",
    button: "Open the report",
    why: (every) =>
      `Sent ${every === "week" ? "each Monday" : "on the 1st of each month"} because you asked for it on the report’s page, where you can stop it. This email leaves out the numbers and client details on purpose.`,
  },
  notices: {
    title: (kind, days) => terms("en").notification[kind](days),
    action: {
      authorization_ending: "Ask the coordinator for a new authorization before this one ends.",
      authorization_units_low: "Plan the visits left, or ask the coordinator for more units.",
      credential_expiring: "Upload the renewed credential before it expires.",
      referral_due_soon: "Talk with the coordinator to stop the clock.",
      referral_overdue: "Talk with the coordinator as soon as you can.",
      referral_next_step: "Open the referral to see what comes next.",
      visit_sent_back: "Fix the visit and send it again.",
      card_inactive_scan: "Check the visit and the visit code.",
      card_far_scans: "Check where the binder is kept, or print a new visit code.",
      card_reprint_needed: "Print the visit code page and put it in the binder.",
      records_due: "Review the records on the Record retention page.",
      content_reminder: "Read it and confirm.",
      content_published: "Read it when you have a moment.",
      task_assigned: "Open your tasks to see it.",
      task_overdue: "Check in with them about it.",
      task_moved: "Open the task to see the new day.",
      report_due: "Start the report, or check how far it is.",
      report_late: "Finish the report and make it final.",
      question_asked: "Answer it from News and library.",
      question_answered: "Open it to read the answer.",
      time_sent_back: "Fix the time and send it again.",
      incident_reported: "Read it and review it.",
      incident_reviewed: "Open it to read the review.",
      time_off_approved: "Open it to see the days.",
      time_off_declined: "Open it to see why.",
      message_received: "Sign in to read it.",
      course_given: "Sign in to start it.",
    },
    open: {
      authorization_ending: "Open the authorization",
      authorization_units_low: "Open the authorization",
      credential_expiring: "Open the credential",
      referral_due_soon: "Open the referral",
      referral_overdue: "Open the referral",
      referral_next_step: "Open the referral",
      visit_sent_back: "Open the visit",
      card_inactive_scan: "Open the visit",
      card_far_scans: "Open the code",
      card_reprint_needed: "Open the code",
      records_due: "Open Record retention",
      content_reminder: "Open the item",
      content_published: "Open the item",
      task_assigned: "Open the task",
      task_overdue: "Open the task",
      task_moved: "Open the task",
      report_due: "Open the client's plans",
      report_late: "Open the client's plans",
      question_asked: "Open the question",
      question_answered: "Read the answer",
      time_sent_back: "Open your time",
      incident_reported: "Open the incident",
      incident_reviewed: "Open the incident",
      time_off_approved: "Open your time off",
      time_off_declined: "Open your time off",
      message_received: "Open your messages",
      course_given: "Open the course",
    },
    subject: (count, first, same) => (same ? `${first} (${count})` : `${count} new notices: ${first}, and more`),
    heading: (count) => `You have ${count} new notices`,
    preheader: "Sign in to read them.",
    button: "Read your notices",
    why: "For privacy, this email has no client details. Sign in to see them.",
  },
  supportAccess: {
    subject: "Tendline support has access to your agency",
    preheader: (until) => `It ends by ${until}.`,
    heading: (write) => (write ? "Someone from Tendline can see and change your agency’s data" : "Someone from Tendline can see your agency’s data"),
    lede: (who, write) => `${who} from Tendline support can ${write ? "see and change" : "see"} your agency’s records for a short time. Every page they open is recorded in your audit log.`,
    who: "Who",
    approvedBy: "Approved by",
    access: "Access",
    read: "Read only",
    readWrite: "Read and change",
    reason: "Reason",
    ends: "Ends",
    button: "See the audit log",
    unexpected: "Didn’t expect this email? Tell Tendline support.",
    why: "Sent to the agency’s Owners whenever Tendline staff can see agency data. You can’t turn this email off.",
  },
};

const es: MailWords = {
  frame: {
    crisis: "¿Necesita ayuda ahora? Nuestra línea de crisis atiende día y noche.",
    poweredBy: "Con tecnología de Tendline",
  },
  when: when("es-US", "a las", (d, tz) => `final del ${d} (${tz})`),
  day: day("es-US"),
  money: money("es-US"),
  signInText: (agency, code, minutes) => `${code} es su código para entrar al portal de ${agency}. Sirve por ${minutes} minutos. No lo comparta, ni con nuestro personal.`,
  signInCode: {
    subject: (code) => `Su código para entrar: ${code}`,
    preheader: (minutes) => `Sirve por ${minutes} minutos.`,
    heading: "Este es su código",
    note: (minutes) => `Sirve por ${minutes} minutos. No se lo dé a nadie, ni a nuestro personal.`,
    ignore: "¿No esperaba este correo? Puede ignorarlo. Nadie puede entrar sin el código.",
    why: (agency) => `Se lo enviamos porque alguien pidió entrar al portal de ${agency} con este correo.`,
  },
  portalInvite: {
    subject: (name, agency) => `${name}, ${agency} le invitó a su portal familiar`,
    preheader: "Vea planes, visitas y capacitación en su teléfono o computadora.",
    heading: "Su portal familiar está listo",
    lede: (agency) => `${agency} preparó un lugar para que vea planes, próximas visitas y capacitación para padres, en su teléfono o computadora.`,
    steps: ["Toque el botón de abajo.", "Escriba este correo. Le enviamos un código de 6 dígitos.", "Eso es todo. No necesita contraseña."],
    button: "Abrir el portal familiar",
    why: (agency) => `Recibió esto porque ${agency} le agregó como contacto familiar.`,
    whyReply: "¿No esperaba este correo? Responda y le quitaremos.",
  },
  toSign: {
    subject: "Tiene algo pendiente de firmar",
    preheader: (agency) => `De ${agency}, en el portal familiar.`,
    lede: (from, agency) => (from ? `${from} le pidió leer y firmar algo en el portal familiar.` : `${agency} le envió algo para leer y firmar en el portal familiar.`),
    button: "Revisar y firmar",
    signIn: "Entre con este correo. Le enviamos un código.",
    why: "Por su privacidad, este correo nunca dice qué es el documento. Lo verá después de entrar.",
  },
  referralReceived: {
    subject: (reference) => `Referencia recibida: ${reference}`,
    preheader: (due) => `Responderemos a más tardar el ${due}.`,
    heading: "Recibimos su referencia",
    note: "Su número de referencia. Menciónelo si necesita agregar algo.",
    received: "Recibida",
    replyBy: "Respondemos antes de",
    addMore: "Para agregar la autorización u otra cosa, responda a este correo y mencione el número.",
    why: (site) => `Por privacidad, este correo no nombra a la persona que refirió. Envió esta referencia desde ${site}.`,
  },
  referralAnswer: {
    note: "Su número de referencia",
    accepted: {
      subject: (reference) => `Referencia aceptada: ${reference}`,
      heading: "Aceptamos su referencia",
      lede: "El siguiente paso es la autorización. Podemos empezar las visitas cuando la tengamos.",
      call: (phone) => `Para enviarla o hacer una pregunta, responda a este correo o llame al ${phone}.`,
    },
    waitlisted: {
      subject: (reference) => `Referencia en lista de espera: ${reference}`,
      heading: "Su referencia está en nuestra lista de espera",
      lede: "No podemos empezar ahora. Le avisaremos cuando podamos.",
      call: (phone) => `Si no puede esperar, o si algo cambia, responda a este correo o llame al ${phone}.`,
    },
    declined: {
      subject: (reference) => `No podemos tomar esta referencia: ${reference}`,
      heading: "No podemos tomar esta referencia",
      lede: "Envíela a otro proveedor, para que la persona no nos espere.",
      call: (phone) => `Para hablar de esto, responda a este correo o llame al ${phone}.`,
    },
    why: "Por privacidad, este correo no nombra a la persona que refirió. Lo recibió porque nos envió esta referencia.",
  },
  walkthroughRequest: {
    subject: (agency) => `Solicitud de demostración: ${agency}`,
    preheader: "Alguien pidió una demostración en tendline.app.",
    heading: "Llegó una solicitud de demostración",
    lede: (name, agency) => `${name}, de ${agency}, pidió una demostración en tendline.app.`,
    name: "Nombre",
    agency: "Agencia",
    email: "Correo",
    phone: "Teléfono",
    button: "Abrir Walkthroughs",
    next: "Responda a este correo para escribirle. Su mensaje, si dejó uno, está en la consola de Tendline, en Walkthroughs. Márquela como respondida allí cuando lo haga.",
    why: "Recibe esto porque su dirección está configurada para recibir las solicitudes de demostración de tendline.app.",
  },
  newMessage: {
    subject: "Nuevo mensaje de su sitio web",
    preheader: "Léalo y respóndalo en Mensajes.",
    heading: "Alguien envió un mensaje desde su sitio web",
    lede: "Léalo y respóndalo en Mensajes. Este correo no dice quién lo envió ni qué dice.",
    open: "Abrir Mensajes",
    why: "Se envía al buzón de admisión de la agencia por cada mensaje de la página de contacto de su sitio web.",
  },
  newReferral: {
    subject: (reference) => `Nueva referencia del sitio web: ${reference}`,
    preheader: (due) => `La respuesta vence el ${due}.`,
    heading: "Llegó una referencia del sitio web",
    lede: "Léala en Referidos. Este correo no dice para quién es.",
    note: "El número que tiene el coordinador.",
    replyBy: "Responder antes de",
    open: "Abrir Referidos",
    why: "Se envía al buzón de admisión de la agencia por cada referencia de su sitio web.",
  },
  setPassword: {
    subject: "Elija su contraseña",
    preheader: (hours) => `El enlace sirve por ${hours} horas.`,
    heading: "Elija una contraseña para entrar",
    lede: (agency) => `${agency} le creó una cuenta. Elija una contraseña para entrar.`,
    resetSubject: "Cambie su contraseña",
    resetHeading: "Elija una contraseña nueva",
    resetLede: (agency) => `Alguien pidió cambiar su contraseña de ${agency}. Elija una nueva para entrar. Mientras no lo haga, su contraseña no cambia.`,
    button: "Elegir contraseña",
    note: (hours) => `El enlace sirve por ${hours} horas. ¿No esperaba este correo? Puede ignorarlo.`,
    why: "Se envía porque su agencia le agregó, o alguien pidió cambiar su contraseña.",
  },
  contentNew: {
    subject: (agency) => `Nuevo anuncio de ${agency}`,
    preheader: "Léalo en el portal.",
    heading: "Hay algo nuevo para usted",
    lede: (agency) => `${agency} compartió algo nuevo con usted. Léalo en el portal, en Documentos.`,
    button: "Abrir el portal",
    signIn: "Entre con este correo. Le enviamos un código.",
    why: (agency) => `Se envía porque ${agency} comparte noticias y guías con usted en el portal familiar.`,
  },
  course: {
    subject: (agency) => `Un curso para usted de ${agency}`,
    preheader: "Cada lección es corta.",
    heading: "Tiene un curso nuevo",
    lede: (agency, title) => `${agency} le asignó un curso: ${title}. Cada lección es corta. Véala y luego conteste unas preguntas.`,
    button: "Empezar el curso",
    signIn: "Entre con este correo. Le enviamos un código.",
    whyFamily: (agency) => `Se envía porque ${agency} le asignó este curso en el portal familiar.`,
    whyStaff: (agency) => `Se envía porque ${agency} le asignó este curso.`,
  },
  invoice: {
    subject: (number, agency) => `Factura ${number} de ${agency}`,
    preheader: "El PDF va adjunto.",
    heading: (number) => `Factura ${number}`,
    lede: "La factura va adjunta en PDF.",
    amount: "Monto",
    due: "Vence",
    balance: "Saldo pendiente",
    ask: (phone) => (phone ? `Si tiene preguntas, responda a este correo o llame al ${phone}.` : "Si tiene preguntas, responda a este correo."),
    why: (agency) => `Se envía porque usted paga a ${agency} directamente por los servicios.`,
  },
  invoiceReminder: {
    subject: (number, agency) => `Recordatorio: factura ${number} de ${agency}`,
    preheader: "Hay un pago atrasado. La factura va adjunta.",
    heading: (number) => `Recordatorio: factura ${number}`,
    lede: (number, due, owed) => `La factura ${number} venció el ${due}. Aún se deben ${owed}.`,
    attached: "La factura va adjunta en PDF.",
    ignore: "Si ya pagó, gracias. Puede ignorar este correo.",
  },
  domainSteps: {
    subject: (agency) => `Conectar una dirección web de ${agency}`,
    preheader: (host, count) => (count === 1 ? `Un registro DNS para ${host}.` : `${count} registros DNS para ${host}.`),
    heading: (host) => `Conectar ${host}`,
    lede: (agency, host) => `${agency} usa Tendline y quiere que ${host} abra su aplicación. Agregue los registros de abajo en los ajustes de DNS donde está registrado ${host}.`,
    steps: (count) => [
      "Inicie sesión donde está registrado el dominio y abra sus ajustes de DNS.",
      count === 1 ? "Agregue el registro de abajo, copiando el valor tal como está." : `Agregue los ${count} registros de abajo, copiando cada valor tal como está.`,
      "Deje apagado cualquier proxy o redirección (solo DNS). El cambio puede tardar hasta una hora.",
    ],
    recordOf: (n, total) => `Registro ${n} de ${total}`,
    type: "Tipo",
    name: "Nombre",
    fullName: "Nombre completo, si su proveedor de DNS lo pide",
    value: "Valor",
    after: (count) => `Tendline revisa por su cuenta y conecta la dirección cuando ${count === 1 ? "el registro esté listo" : "los registros estén listos"}. No hay que hacer nada más.`,
    why: (agency) => `Se envía porque alguien de ${agency} pidió a Tendline que le enviara estos pasos. No incluye datos de clientes.`,
  },
  releaseNotes: {
    language: "es",
    subject: "Qué cambia en la próxima versión de Tendline",
    preheader: (n) => (n === 1 ? "1 cambio." : `${n} cambios.`),
    heading: "Qué cambia en Tendline",
    lede: (agency) => `Estos cambios van a llegar a ${agency}. Nadie tiene que instalar nada.`,
    after: "Cuando estén disponibles, la misma lista estará en la aplicación: abra el menú en su nombre y elija Novedades.",
    why: (agency, version) => `Tendline lo envía a quien dirige el proyecto en ${agency} antes de la versión ${version}.`,
  },
  releaseOut: {
    subject: (n) => `Tendline se actualizó: ${n === 1 ? "1 cambio" : `${n} cambios`}`,
    heading: "Tendline se actualizó",
    lede: "Estos cambios ya están en la aplicación. Nadie tiene que instalar nada.",
    others: "Cambios para otras personas, como consultores y familias:",
    button: "Abrir Novedades",
    why: "Recibe este correo después de cada versión porque es Dueño o de Operaciones.",
  },
  reportReady: {
    subject: (report) => `${terms("es").report[report]}: su informe está listo`,
    preheader: "Entre para leerlo.",
    heading: (report) => `${terms("es").report[report]} está listo para leer`,
    lede: "Está en la página Informes. Entre para leerlo.",
    button: "Abrir el informe",
    why: (every) =>
      `Se envía ${every === "week" ? "cada lunes" : "el día 1 de cada mes"} porque lo pidió en la página del informe, donde puede detenerlo. Este correo no incluye las cifras ni datos de clientes a propósito.`,
  },
  notices: {
    title: (kind, days) => terms("es").notification[kind](days),
    action: {
      authorization_ending: "Pida al coordinador una nueva autorización antes de que termine esta.",
      authorization_units_low: "Planee las visitas que quedan o pida más unidades al coordinador.",
      credential_expiring: "Suba la credencial renovada antes de que venza.",
      referral_due_soon: "Hable con el coordinador para detener el reloj.",
      referral_overdue: "Hable con el coordinador lo antes posible.",
      referral_next_step: "Abra el referido para ver lo que sigue.",
      visit_sent_back: "Corrija la visita y envíela de nuevo.",
      card_inactive_scan: "Revise la visita y el código de visita.",
      card_far_scans: "Revise dónde se guarda la carpeta o imprima un código de visita nuevo.",
      card_reprint_needed: "Imprima la página del código de visita y póngala en la carpeta.",
      records_due: "Revise los expedientes en la página Conservación de expedientes.",
      content_reminder: "Léalo y confírmelo.",
      content_published: "Léalo cuando tenga un momento.",
      task_assigned: "Abra sus tareas para verla.",
      task_overdue: "Hable con esa persona sobre ella.",
      task_moved: "Abra la tarea para ver el nuevo día.",
      report_due: "Empiece el informe, o revise cuánto avanzó.",
      report_late: "Termine el informe y déjelo como final.",
      question_asked: "Respóndala desde Noticias y biblioteca.",
      question_answered: "Ábrala para leer la respuesta.",
      time_sent_back: "Corrija el tiempo y envíelo de nuevo.",
      incident_reported: "Léalo y revíselo.",
      incident_reviewed: "Ábralo para leer la revisión.",
      time_off_approved: "Ábralo para ver los días.",
      time_off_declined: "Ábralo para ver por qué.",
      message_received: "Inicie sesión para leerlo.",
      course_given: "Inicie sesión para empezarlo.",
    },
    open: {
      authorization_ending: "Abrir la autorización",
      authorization_units_low: "Abrir la autorización",
      credential_expiring: "Abrir la credencial",
      referral_due_soon: "Abrir el referido",
      referral_overdue: "Abrir el referido",
      referral_next_step: "Abrir el referido",
      visit_sent_back: "Abrir la visita",
      card_inactive_scan: "Abrir la visita",
      card_far_scans: "Abrir el código",
      card_reprint_needed: "Abrir el código",
      records_due: "Abrir Conservación de expedientes",
      content_reminder: "Abrir el aviso",
      content_published: "Abrir el aviso",
      task_assigned: "Abrir la tarea",
      task_overdue: "Abrir la tarea",
      task_moved: "Abrir la tarea",
      report_due: "Abrir los planes del cliente",
      report_late: "Abrir los planes del cliente",
      question_asked: "Abrir la pregunta",
      question_answered: "Leer la respuesta",
      time_sent_back: "Abrir su tiempo",
      incident_reported: "Abrir el incidente",
      incident_reviewed: "Abrir el incidente",
      time_off_approved: "Abrir su tiempo libre",
      time_off_declined: "Abrir su tiempo libre",
      message_received: "Abrir sus mensajes",
      course_given: "Abrir el curso",
    },
    subject: (count, first, same) => (same ? `${first} (${count})` : `${count} avisos nuevos: ${first} y más`),
    heading: (count) => `Tiene ${count} avisos nuevos`,
    preheader: "Entre para leerlos.",
    button: "Leer sus avisos",
    why: "Por privacidad, este correo no tiene datos de clientes. Entre para verlos.",
  },
  supportAccess: {
    subject: "El soporte de Tendline tiene acceso a su agencia",
    preheader: (until) => `Termina antes de ${until}.`,
    heading: (write) => (write ? "Alguien de Tendline puede ver y cambiar los datos de su agencia" : "Alguien de Tendline puede ver los datos de su agencia"),
    lede: (who, write) => `${who}, del soporte de Tendline, puede ${write ? "ver y cambiar" : "ver"} los expedientes de su agencia por poco tiempo. Cada página que abra queda en su registro de auditoría.`,
    who: "Quién",
    approvedBy: "Aprobado por",
    access: "Acceso",
    read: "Solo lectura",
    readWrite: "Lectura y cambios",
    reason: "Motivo",
    ends: "Termina",
    button: "Ver el registro de auditoría",
    unexpected: "¿No esperaba este correo? Avise al soporte de Tendline.",
    why: "Se envía a los dueños de la agencia cada vez que personal de Tendline puede ver sus datos. Este correo no se puede desactivar.",
  },
};

export function mailWords(lang: Lang): MailWords {
  return lang === "es" ? es : en;
}
