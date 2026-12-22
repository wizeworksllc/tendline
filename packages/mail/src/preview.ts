// Synthetic agencies and data for previews and tests. Never a real person.
import type { BrandInput } from "./brand.ts";
import { signInCode } from "./templates/sign-in-code.ts";
import { portalInvite } from "./templates/portal-invite.ts";
import { toSign } from "./templates/to-sign.ts";
import { referralAnswer } from "./templates/referral-answer.ts";
import { referralReceived } from "./templates/referral-received.ts";
import { supportAccess } from "./templates/support-access.ts";
import { newReferral } from "./templates/new-referral.ts";
import { newMessage } from "./templates/new-message.ts";
import { setPassword } from "./templates/set-password.ts";
import { courseFamily, courseStaff } from "./templates/course.ts";
import { contentNew } from "./templates/content-new.ts";
import { invoice } from "./templates/invoice.ts";
import { invoiceReminder } from "./templates/invoice-reminder.ts";
import { notices } from "./templates/notices.ts";
import { reportReady } from "./templates/report-ready.ts";
import { walkthroughRequest } from "./templates/walkthrough-request.ts";
import { releaseOut } from "./templates/release-out.ts";
import { releaseNotes } from "./templates/release-notes.ts";
import { domainSteps } from "./templates/domain-steps.ts";
import type { Template } from "./render.ts";

export const SAMPLE_AGENCIES: Record<string, BrandInput> = {
  // Tendline's own colours, as T&K has until its brand colours arrive.
  tk: {
    displayName: "T&K Innovators",
    shortName: "T&K",
    theme: {},
    defaultLanguage: "en",
    crisisLineNumber: "(559) 555-0100",
    supportPhone: null,
    supportEmail: "office@tk.example.test",
    mainPhone: "(559) 555-0130",
    mailingAddress: "100 Example Way, Fresno, CA 93721",
  },
  demo: {
    displayName: "Harbor Behavioral (Demo)",
    shortName: "Harbor",
    theme: { tokens: { "--color-primary": "#0f766e", "--color-base-200": "#f6f1e7", "--color-base-100": "#fffdf8", "--color-base-300": "#e8dfcf", "--color-base-content": "#2a2620", "--color-secondary": "#7c6f5a" } },
    defaultLanguage: "es",
    crisisLineNumber: "(000) 000-0001",
    supportPhone: "(000) 000-0002",
    supportEmail: null,
    mainPhone: null,
    mailingAddress: null,
  },
};

/** Each template with sample data, for the preview script and the tests. */
const ZONE = "America/Los_Angeles";

export const SAMPLES: Array<{ template: Template<never>; data: unknown }> = [
  { template: signInCode as Template<never>, data: { code: "481209", minutes: 10 } },
  { template: portalInvite as Template<never>, data: { name: "Rosa Vargas", link: "https://portal.tk.example.test" } },
  { template: toSign as Template<never>, data: { link: "https://portal.tk.example.test", from: "Renata Alvarez" } },
  {
    template: referralReceived as Template<never>,
    data: { reference: "R-D2E9-A2F1", received: new Date("2027-03-02T15:41:00Z"), due: new Date("2027-03-04T01:00:00Z"), zone: ZONE, site: "tk.example.test", canReply: true },
  },
  { template: referralAnswer as Template<never>, data: { reference: "R-D2E9-A2F1", outcome: "declined", phone: "(555) 010-0100" } },
  {
    template: supportAccess as Template<never>,
    data: {
      operator: "Marisol Ibarra",
      approvedBy: "Devin Okafor",
      write: false,
      reason: "The March billing export stops halfway",
      ticket: "SUP-118",
      until: new Date("2027-03-02T23:00:00Z"),
      zone: ZONE,
      auditLog: "https://app.tk.example.test/settings/audit-log",
    },
  },
  { template: walkthroughRequest as Template<never>, data: { name: "Rosa Diaz", agency: "Sunrise Behavior Services", email: "rosa@sunrise.example.test", phone: "(555) 010-0142", link: "https://console.tendline.example.test/walkthroughs" } },
  { template: newReferral as Template<never>, data: { reference: "R-D2E9-A2F1", due: new Date("2027-03-04T01:00:00Z"), zone: ZONE, link: "https://app.tk.example.test/referrals" } },
  { template: newMessage as Template<never>, data: { link: "https://app.tk.example.test/messages" } },
  { template: setPassword as Template<never>, data: { link: "https://app.tk.example.test/set-password?token=sample", hours: 72 } },
  { template: contentNew as Template<never>, data: { link: "https://portal.tk.example.test/documents#from-agency" } },
  { template: courseFamily as Template<never>, data: { title: "Calm mornings", link: "https://portal.tk.example.test/training" } },
  { template: courseStaff as Template<never>, data: { title: "Writing individual notes", link: "https://app.tk.example.test/my-training" } },
  { template: invoice as Template<never>, data: { number: "1042", amountCents: 48000, dueOn: "2027-03-31", balanceCents: null, phone: "(559) 555-0130" } },
  { template: invoiceReminder as Template<never>, data: { number: "1042", dueOn: "2027-03-31", owedCents: 18000, phone: "(559) 555-0130" } },
  { template: notices as Template<never>, data: { items: [{ kind: "visit_sent_back", days: null }], open: "https://app.tk.example.test/notifications/0c5e6f1a-2b3c-4d5e-8f90-1a2b3c4d5e6f", link: "https://app.tk.example.test/notifications" } },
  { template: reportReady as Template<never>, data: { report: "hours", every: "week", link: "https://app.tk.example.test/reports/hours" } },
  {
    template: releaseNotes as Template<never>,
    data: {
      agency: "T&K Innovators",
      version: "0.2.0",
      notes: [
        { en: { title: "Add a customer in one step", text: "Pick the place, type the first rates and save." }, es: { title: "Agregue un cliente de pago en un paso", text: "Elija el lugar, escriba las primeras tarifas y guarde." } },
        { en: { title: "A day off pays the hours you are scheduled to work", text: "It used to pay a fixed 8 hours." }, es: { title: "Un día libre paga las horas que tiene programadas", text: "Antes pagaba 8 horas fijas." } },
      ],
    },
  },
  {
    template: releaseOut as Template<never>,
    data: {
      forYou: [
        { en: { title: "Add a customer in one step", text: "Pick the place, type the first rates and save." }, es: { title: "Agregue un cliente de pago en un paso", text: "Elija el lugar, escriba las primeras tarifas y guarde." } },
      ],
      others: [{ en: { title: "Undo a task you marked done", text: "It works for 10 minutes." }, es: { title: "Deshaga una tarea que marcó como hecha", text: "Funciona durante 10 minutos." } }],
      link: "https://app.tk.example.test/whats-new",
    },
  },
  {
    template: domainSteps as Template<never>,
    data: {
      agency: "T&K Innovators",
      host: "app.tk.example.test",
      records: [
        { type: "CNAME", purpose: "route", name: "app", fqdn: "app.tk.example.test", value: "edge.dev.tendline.app" },
        { type: "TXT", purpose: "own", name: "_tendline.app", fqdn: "_tendline.app.tk.example.test", value: "tendline-verify=3f6a1c0e9b2d4e7f8a1b2c3d4e5f6a7b" },
      ],
    },
  },
];
