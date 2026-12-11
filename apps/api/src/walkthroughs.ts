// MKT-07: an agency asks for a walkthrough on Tendline's own website. The site
// calls this from its server with the visitor's address. The request is saved
// first, so an email that fails loses nothing, then WizeWorks is told by email.
// The email names who asked and where to read it, never the message: a visitor
// could type anything there, and no email carries client data.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { WALKTHROUGH_MAX } from "@tendline/contracts";
import type { Db } from "@tendline/db";
import type { EmailAdapter } from "@tendline/adapter-email";
import { fail } from "./http.ts";
import { Invalid } from "./parse.ts";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** Requests allowed from one address in one window. Enough to fix a typo and send again. */
const SEND_LIMIT = 5;
const WINDOW_MS = 60 * 60 * 1000;

export interface WalkthroughOptions {
  email: EmailAdapter;
  /** Where WizeWorks reads new requests (WALKTHROUGH_EMAIL). Null: saved, no email. */
  notify: string | null;
  clientAddress: (c: Context) => string;
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function field(raw: Record<string, unknown>, name: keyof typeof WALKTHROUGH_MAX, label: string, required: boolean): string | null {
  const v = text(raw[name]);
  if (!v) {
    if (required) throw new Invalid(`Enter ${label}`);
    return null;
  }
  if (v.length > WALKTHROUGH_MAX[name]) throw new Invalid(`Shorten ${label} to ${WALKTHROUGH_MAX[name]} characters`);
  return v;
}

export function walkthroughRoutes(db: Db, opts: WalkthroughOptions) {
  const r = new Hono();
  const sends = new Map<string, number[]>();

  /** True when this sender may send now; counts the send. */
  const allowed = (key: string) => {
    const now = Date.now();
    const recent = (sends.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= SEND_LIMIT) {
      sends.set(key, recent);
      return false;
    }
    recent.push(now);
    sends.set(key, recent);
    if (sends.size > 5000) for (const [k, v] of sends) if (!v.some((t) => now - t < WINDOW_MS)) sends.delete(k);
    return true;
  };

  r.post("/", async (c) => {
    if (!allowed(opts.clientAddress(c))) return fail(c, 429, "TOO_MANY", "Too many requests from here in the last hour. Write to us instead.");
    const raw = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!raw) throw new Invalid("Send the form again");
    // A robot fills the field people never see: answer as if it worked, and keep nothing.
    if (text(raw.website)) return c.json({ received: true }, 201);

    const name = field(raw, "name", "your name", true)!;
    const email = field(raw, "email", "your work email", true)!.toLowerCase();
    if (!EMAIL.test(email)) throw new Invalid("Enter an email address, such as name@agency.org");
    const agency = field(raw, "agency", "your agency's name", true)!;
    const phone = field(raw, "phone", "your phone number", false);
    const message = field(raw, "message", "your message", false);

    await db.execute(sql`select platform.add_walkthrough_request(${name}, ${email}, ${phone}, ${agency}, ${message})`);

    if (opts.notify) {
      try {
        await opts.email.send({
          to: opts.notify,
          fromName: "Tendline",
          replyTo: email,
          subject: `Walkthrough request: ${agency}`,
          text: [`${name} at ${agency} asked for a walkthrough.`, "", "Read it in the Tendline console, under Walkthroughs. Reply to this email to write to them."].join("\n"),
        });
        // slop-ok: the request is saved and the console shows it; a mail outage must not tell the sender it failed.
      } catch {
        // Nothing about the sender goes in the log.
        console.error("walkthrough request saved; the notice email did not send");
      }
    }
    return c.json({ received: true }, 201);
  });

  return r;
}
