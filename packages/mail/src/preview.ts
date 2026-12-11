// Synthetic agencies and data for previews and tests. Never a real person.
import type { BrandInput } from "./brand.ts";
import { signInCode } from "./templates/sign-in-code.ts";
import { portalInvite } from "./templates/portal-invite.ts";
import { toSign } from "./templates/to-sign.ts";
import { referralReceived } from "./templates/referral-received.ts";
import { supportAccess } from "./templates/support-access.ts";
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
export const SAMPLES: Array<{ template: Template<never>; data: unknown }> = [
  { template: signInCode as Template<never>, data: { code: "481209", minutes: 10 } },
  { template: portalInvite as Template<never>, data: { name: "Rosa Vargas", link: "https://portal.tk.example.test" } },
  { template: toSign as Template<never>, data: { link: "https://portal.tk.example.test", from: "Renata Alvarez" } },
  {
    template: referralReceived as Template<never>,
    data: { reference: "REF-27-0142", received: "Tue, Mar 2, 7:41 AM PST", due: "Wed, Mar 3, 5:00 PM PST", site: "tk.example.test", canReply: true },
  },
  {
    template: supportAccess as Template<never>,
    data: {
      operator: "Marisol Ibarra",
      approvedBy: "Devin Okafor",
      write: false,
      reason: "The March billing export stops halfway",
      ticket: "SUP-118",
      until: "Mar 2, 2027, 3:00 PM PST",
      auditLog: "https://app.tk.example.test/settings/audit-log",
    },
  },
];
