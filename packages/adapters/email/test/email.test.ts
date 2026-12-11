// PLAT-10: email through Azure Communication Services (D-34). Synthetic addresses only.
import { createHash, createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { acsEmail, emailFromEnv, parseAcsConnectionString, signAcs, type Fetch } from "../src/index.ts";

const KEY = Buffer.from("synthetic-test-key-not-a-real-one").toString("base64");
const CONN = `endpoint=https://acs-test.unitedstates.communication.azure.com/;accesskey=${KEY}`;
const AT = new Date("2026-12-10T18:30:00Z");

describe("PLAT-10 email through Azure Communication Services", () => {
  it("reads the endpoint and key from a connection string", () => {
    expect(parseAcsConnectionString(CONN)).toEqual({ endpoint: "https://acs-test.unitedstates.communication.azure.com", accessKey: KEY });
    expect(() => parseAcsConnectionString("endpoint=https://x/")).toThrow(/accesskey/);
  });

  it("signs method, path and query, date, host and body hash with the decoded key", () => {
    const url = new URL("https://acs-test.unitedstates.communication.azure.com/emails:send?api-version=2023-03-31");
    const h = signAcs(KEY, { method: "POST", url, body: "{}", at: AT });
    const hash = createHash("sha256").update("{}").digest("base64");
    const toSign = `POST\n/emails:send?api-version=2023-03-31\nThu, 10 Dec 2026 18:30:00 GMT;acs-test.unitedstates.communication.azure.com;${hash}`;
    const sig = createHmac("sha256", Buffer.from(KEY, "base64")).update(toSign).digest("base64");
    expect(h).toEqual({
      "x-ms-date": "Thu, 10 Dec 2026 18:30:00 GMT",
      "x-ms-content-sha256": hash,
      authorization: `HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=${sig}`,
    });
  });

  it("sends plain text with tracking off, a reply-to and attachments", async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const fake: Fetch = async (url, init) => {
      seen = { url, init };
      return new Response(null, { status: 202 });
    };
    await acsEmail({ connectionString: CONN, from: "DoNotReply@test.azurecomm.net", fetch: fake, now: () => AT }).send({
      to: "dana.whitfield@example.org",
      fromName: "Harbor Behavioral (Demo)",
      replyTo: "office@example.org",
      subject: "Invoice 1042",
      text: "Invoice 1042 is attached.",
      attachments: [{ filename: "invoice-1042.pdf", contentType: "application/pdf", content: new TextEncoder().encode("%PDF") }],
    });
    expect(seen!.url).toBe("https://acs-test.unitedstates.communication.azure.com/emails:send?api-version=2023-03-31");
    expect(JSON.parse(seen!.init.body as string)).toEqual({
      senderAddress: "DoNotReply@test.azurecomm.net",
      recipients: { to: [{ address: "dana.whitfield@example.org" }] },
      content: { subject: "Invoice 1042", plainText: "Invoice 1042 is attached." },
      replyTo: [{ address: "office@example.org" }],
      attachments: [{ name: "invoice-1042.pdf", contentType: "application/pdf", contentInBase64: "JVBERg==" }],
      userEngagementTrackingDisabled: true,
    });
    expect((seen!.init.headers as Record<string, string>).authorization).toMatch(/^HMAC-SHA256 /);
  });

  it("D-38 sends the HTML twin beside the plain text", async () => {
    let body: { content: Record<string, string> } | undefined;
    const fake: Fetch = async (_url, init) => {
      body = JSON.parse(init.body as string);
      return new Response(null, { status: 202 });
    };
    await acsEmail({ connectionString: CONN, from: "DoNotReply@test.azurecomm.net", fetch: fake, now: () => AT }).send({
      to: "dana.whitfield@example.org",
      fromName: "x",
      subject: "Your sign-in code: 481209",
      text: "Your sign-in code is 481209.",
      html: "<p>Your sign-in code is 481209.</p>",
    });
    expect(body!.content).toEqual({ subject: "Your sign-in code: 481209", plainText: "Your sign-in code is 481209.", html: "<p>Your sign-in code is 481209.</p>" });
  });

  it("throws with the status and error code only, never the message text", async () => {
    const fake: Fetch = async () =>
      Response.json({ error: { code: "InvalidRecipient", message: "dana.whitfield@example.org is not valid" } }, { status: 400 });
    const mail = acsEmail({ connectionString: CONN, from: "DoNotReply@test.azurecomm.net", fetch: fake });
    const err = await mail.send({ to: "dana.whitfield@example.org", fromName: "x", subject: "s", text: "t" }).catch((e: Error) => e);
    expect((err as Error).message).toBe("The email service refused the message (400 InvalidRecipient)");
  });

  it("picks the driver from settings, and production refuses to run without one", () => {
    expect(() => emailFromEnv({ EMAIL_DRIVER: "acs", EMAIL_FROM: "a@b.c" })).toThrow(/ACS_CONNECTION_STRING/);
    expect(() => emailFromEnv({ EMAIL_DRIVER: "acs", ACS_CONNECTION_STRING: CONN, EMAIL_FROM: "a@b.c" })).not.toThrow();
    expect(() => emailFromEnv({ NODE_ENV: "production" })).toThrow(/EMAIL_DRIVER/);
    expect(() => emailFromEnv({ NODE_ENV: "development" })).not.toThrow();
  });
});
