// Email for notifications and confirmations (PLAT-10). The provider must sign
// a BAA, and a body never carries client details: a reference number and a
// date, not a name (rules in CLAUDE.md). A message is plain text, with an HTML
// twin when the caller has one (D-38); opens and clicks are never tracked. Locally, SMTP goes to Mailpit; in
// Azure, mail goes through Azure Communication Services (D-34), whose requests
// this signs itself, so no vendor SDK is needed.
import { createHash, createHmac } from "node:crypto";
import { createTransport } from "nodemailer";

export interface EmailMessage {
  /** One address. */
  to: string;
  /** Shown as the sender's name; the address is the agency's own sender. */
  fromName: string;
  /** Where a reply goes: the agency's own inbox. */
  replyTo?: string | undefined;
  subject: string;
  /** Always sent: the whole message as plain text, for clients that show no HTML. */
  text: string;
  /** The same message as HTML (D-38). Inline styles only, no tracking pixel, no remote script. */
  html?: string | undefined;
  /** Files sent with it, such as an invoice PDF. Never a client record. */
  attachments?: EmailAttachment[] | undefined;
}

export interface EmailAttachment {
  filename: string;
  contentType: string;
  content: Uint8Array;
}

export interface EmailAdapter {
  send(message: EmailMessage): Promise<void>;
}

/** In memory, for tests. */
export function memoryEmail(): EmailAdapter & { sent: EmailMessage[] } {
  const sent: EmailMessage[] = [];
  return {
    sent,
    async send(message) {
      sent.push({ ...message });
    },
  };
}

export interface SmtpOptions {
  /** smtp://localhost:1025 for Mailpit; smtps://user:pass@host:465 for a provider. */
  url: string;
  /** The sending address, on a domain the provider has verified. */
  from: string;
}

export function smtpEmail(opts: SmtpOptions): EmailAdapter {
  const transport = createTransport(opts.url);
  return {
    async send(m) {
      await transport.sendMail({
        from: { name: m.fromName, address: opts.from },
        to: m.to,
        replyTo: m.replyTo,
        subject: m.subject,
        text: m.text,
        ...(m.html ? { html: m.html } : {}),
        attachments: m.attachments?.map((a) => ({ filename: a.filename, contentType: a.contentType, content: Buffer.from(a.content) })),
      });
    },
  };
}

/** The one call the ACS adapter makes; tests pass their own. */
export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface AcsOptions {
  /** endpoint=https://<resource>.communication.azure.com/;accesskey=<key>, from the vault. */
  connectionString: string;
  /** The sending address on a domain ACS has verified. */
  from: string;
  fetch?: Fetch;
  /** The time the request is signed at; tests fix it. */
  now?: () => Date;
}

const API_VERSION = "2023-03-31";

/** The endpoint and key in an ACS connection string. */
export function parseAcsConnectionString(s: string): { endpoint: string; accessKey: string } {
  const parts = Object.fromEntries(
    s.split(";").filter(Boolean).map((p) => {
      const at = p.indexOf("=");
      return [p.slice(0, at).trim().toLowerCase(), p.slice(at + 1).trim()];
    }),
  );
  if (!parts.endpoint || !parts.accesskey) throw new Error("The ACS connection string needs endpoint= and accesskey=");
  return { endpoint: parts.endpoint.replace(/\/$/, ""), accessKey: parts.accesskey };
}

/**
 * Signs one request as ACS asks (HMAC-SHA256 over method, path and query,
 * date, host and body hash) and returns the headers to send.
 */
export function signAcs(accessKey: string, req: { method: string; url: URL; body: string; at: Date }): Record<string, string> {
  const date = req.at.toUTCString();
  const contentHash = createHash("sha256").update(req.body).digest("base64");
  const toSign = `${req.method}\n${req.url.pathname}${req.url.search}\n${date};${req.url.host};${contentHash}`;
  const signature = createHmac("sha256", Buffer.from(accessKey, "base64")).update(toSign).digest("base64");
  return {
    "x-ms-date": date,
    "x-ms-content-sha256": contentHash,
    authorization: `HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=${signature}`,
  };
}

/**
 * Azure Communication Services email. ACS has no per-message sender name, so
 * `fromName` is not shown: the sender's name is set on the domain in Azure.
 * Returns when ACS has accepted the message; delivery happens after.
 */
export function acsEmail(o: AcsOptions): EmailAdapter {
  const { endpoint, accessKey } = parseAcsConnectionString(o.connectionString);
  const send: Fetch = o.fetch ?? fetch;
  const now = o.now ?? (() => new Date());
  return {
    async send(m) {
      const url = new URL(`${endpoint}/emails:send?api-version=${API_VERSION}`);
      const body = JSON.stringify({
        senderAddress: o.from,
        recipients: { to: [{ address: m.to }] },
        content: { subject: m.subject, plainText: m.text, ...(m.html ? { html: m.html } : {}) },
        ...(m.replyTo ? { replyTo: [{ address: m.replyTo }] } : {}),
        ...(m.attachments?.length
          ? { attachments: m.attachments.map((a) => ({ name: a.filename, contentType: a.contentType, contentInBase64: Buffer.from(a.content).toString("base64") })) }
          : {}),
        userEngagementTrackingDisabled: true,
      });
      const res = await send(url.toString(), {
        method: "POST",
        headers: { "content-type": "application/json", ...signAcs(accessKey, { method: "POST", url, body, at: now() }) },
        body,
      });
      if (res.status !== 202) {
        // The error code only: ACS's message text can repeat the address.
        const code = ((await res.json().catch(() => null)) as { error?: { code?: string } } | null)?.error?.code ?? "unknown";
        throw new Error(`The email service refused the message (${res.status} ${code})`);
      }
    },
  };
}

/** A domain kept for tests, which can never get mail (RFC 2606, RFC 6761). */
export function isTestAddress(address: string): boolean {
  const domain = address.slice(address.lastIndexOf("@") + 1).toLowerCase();
  return /(^|\.)(test|example|invalid|localhost)$/.test(domain) || /(^|\.)example\.(com|net|org)$/.test(domain);
}

/** One @, something before it, and a domain with a dot inside it; no spaces. */
function isAddress(s: string): boolean {
  const at = s.indexOf("@");
  if (at < 1 || at !== s.lastIndexOf("@") || /\s/.test(s)) return false;
  const domain = s.slice(at + 1);
  const dot = domain.indexOf(".");
  return dot > 0 && !domain.endsWith(".");
}

/**
 * The tester map: one "made-up = real" pair a line (a comma or a semicolon
 * also ends a pair), such as
 *   monique.ferris@tk.example.org = jane.doe@agency.com
 * A pair with no real address yet is left out. The made-up side must be at a
 * domain kept for tests, so the map can never take mail meant for a real person.
 */
export function parseTestMap(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const pair of text.split(/[\n;,]/)) {
    const line = pair.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) throw new Error("EMAIL_TEST_MAP: each pair is made-up = real");
    const madeUp = line.slice(0, eq).trim().toLowerCase();
    const real = line.slice(eq + 1).trim();
    if (!real) continue;
    if (!isAddress(madeUp) || !isTestAddress(madeUp)) throw new Error("EMAIL_TEST_MAP: the left side must be a made-up address at a domain kept for tests");
    if (!isAddress(real)) throw new Error("EMAIL_TEST_MAP: the right side must be an email address");
    map.set(madeUp, real);
  }
  return map;
}

/**
 * Dev only: mail to a made-up person, at a domain kept for tests, goes to a
 * real inbox instead, so a person trying dev gets the sign-in codes and links.
 * First `map`: the real inbox of the tester who holds that made-up account.
 * Then `inbox`: one address for the rest. It can hold {user}, the made-up
 * address's part before the @ (renata.alvarez@tk.example.org gives
 * renata.alvarez). With neither, the mail is not sent: no one can get it.
 * Mail to any other address is sent as it is.
 */
export function testInbox(inner: EmailAdapter, opts: { inbox?: string; map?: Map<string, string> }): EmailAdapter {
  const { inbox, map = new Map<string, string>() } = opts;
  if (inbox && !isAddress(inbox)) throw new Error("EMAIL_TEST_INBOX must be an email address, with {user} before the @ if you want one");
  return {
    async send(message) {
      if (!isTestAddress(message.to)) return inner.send(message);
      const to = map.get(message.to.toLowerCase());
      if (to) return inner.send({ ...message, to });
      if (!inbox) return;
      const user = message.to.slice(0, message.to.lastIndexOf("@")).toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
      return inner.send({ ...message, to: inbox.replace("{user}", user) });
    },
  };
}

/**
 * EMAIL_DRIVER=acs with ACS_CONNECTION_STRING and EMAIL_FROM (Azure), or
 * EMAIL_DRIVER=smtp with SMTP_URL and EMAIL_FROM (Mailpit locally). Without a
 * driver, production refuses to start; development and tests keep mail in memory.
 * EMAIL_TEST_MAP and EMAIL_TEST_INBOX (dev only, TENDLINE_ENV=dev) send mail
 * for made-up people to real inboxes (testInbox).
 */
export function emailFromEnv(env: Record<string, string | undefined>): EmailAdapter {
  const driver = emailDriverFromEnv(env);
  const inbox = env.EMAIL_TEST_INBOX?.trim() || undefined;
  const mapText = env.EMAIL_TEST_MAP?.trim() || undefined;
  if (!inbox && !mapText) return driver;
  if (env.TENDLINE_ENV !== "dev") throw new Error("EMAIL_TEST_INBOX and EMAIL_TEST_MAP are for dev only (TENDLINE_ENV=dev)");
  return testInbox(driver, { ...(inbox ? { inbox } : {}), ...(mapText ? { map: parseTestMap(mapText) } : {}) });
}

function emailDriverFromEnv(env: Record<string, string | undefined>): EmailAdapter {
  const need = (k: string) => {
    const v = env[k];
    if (!v) throw new Error(`EMAIL_DRIVER=${env.EMAIL_DRIVER} needs ${k}`);
    return v;
  };
  if (env.EMAIL_DRIVER === "acs") return acsEmail({ connectionString: need("ACS_CONNECTION_STRING"), from: need("EMAIL_FROM") });
  if (env.EMAIL_DRIVER === "smtp" && env.SMTP_URL) {
    return smtpEmail({ url: env.SMTP_URL, from: env.EMAIL_FROM ?? "no-reply@tendline.localhost" });
  }
  if (env.NODE_ENV === "production") throw new Error("EMAIL_DRIVER must be acs or smtp in production");
  return memoryEmail();
}
