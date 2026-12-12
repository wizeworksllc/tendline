// Text messages (PLAT-10, PORTAL-01): portal sign-in codes, later reminders.
// A text never names a client or their care. The company that sends them must
// sign a BAA; until one is chosen, production has no sender and the portal
// offers sign-in by email only. Locally a text goes to Mailpit as an email, so
// a developer can read it; tests keep texts in memory.
import { createTransport } from "nodemailer";

export interface TextMessage {
  /** E.164: "+15595550177". */
  to: string;
  body: string;
}

export interface SmsAdapter {
  send(m: TextMessage): Promise<void>;
}

/** Tests: every text kept in order. */
export function memorySms(): SmsAdapter & { sent: TextMessage[] } {
  const sent: TextMessage[] = [];
  return {
    sent,
    async send(m) {
      sent.push(m);
    },
  };
}

/**
 * Development only: each text arrives in Mailpit as an email to
 * <number>@text.localhost, so it can be read without a phone.
 */
export function mailpitSms(opts: { url: string }): SmsAdapter {
  const transport = createTransport(opts.url);
  return {
    async send(m) {
      const digits = m.to.replace(/\D/g, "");
      await transport.sendMail({
        from: { name: "Text message", address: "texts@tendline.localhost" },
        to: `${digits}@text.localhost`,
        subject: `Text to ${m.to}`,
        text: m.body,
      });
    },
  };
}

/** A US number written any way, as E.164; null when it is not 10 digits (an optional leading 1 is allowed). */
export function usNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(ten) ? `+1${ten}` : null;
}

/**
 * SMS_DRIVER=mailpit with SMTP_URL (a laptop). No driver: null, and nothing
 * offers texts. A real sender is added here once one signs a BAA.
 */
export function smsFromEnv(env: Record<string, string | undefined>): SmsAdapter | null {
  if (env.SMS_DRIVER === "mailpit") {
    if (env.NODE_ENV === "production") throw new Error("SMS_DRIVER=mailpit is for development only");
    if (!env.SMTP_URL) throw new Error("SMS_DRIVER=mailpit needs SMTP_URL");
    return mailpitSms({ url: env.SMTP_URL });
  }
  // "log" was the placeholder before any sender existed: it means no sender. Texts are never written to logs.
  if (env.SMS_DRIVER && env.SMS_DRIVER !== "log") throw new Error(`SMS_DRIVER=${env.SMS_DRIVER} is not a known sender`);
  return null;
}
