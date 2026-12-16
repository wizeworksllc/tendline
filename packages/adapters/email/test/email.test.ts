// PLAT-10: email through Azure Communication Services (D-34). Synthetic addresses only.
import { createHash, createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { acsEmail, emailFromEnv, isTestAddress, memoryEmail, parseAcsConnectionString, parseTestMap, signAcs, testInbox, type Fetch } from "../src/index.ts";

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

describe("PLAT-10 dev test inbox", () => {
  const INBOX = "tester+{user}@inbox.example.net";
  const message = (to: string) => ({ to, fromName: "Sierra Foothill", subject: "Your sign-in code", text: "Code 204913" });

  it("knows the domains kept for tests", () => {
    for (const a of ["renata.alvarez@tk.example.org", "avery@ops.tendline.test", "family.alvarado@example.test", "x@example.com", "x@a.invalid", "x@b.localhost"]) {
      expect(isTestAddress(a), a).toBe(true);
    }
    for (const a of ["hello@wize.works", "x@notexample.org", "x@example.org.uk", "x@testing.com"]) expect(isTestAddress(a), a).toBe(false);
  });

  it("sends mail for made-up people to the test inbox, named by the part before the @, and other mail as it is", async () => {
    const inner = memoryEmail();
    const mail = testInbox(inner, { inbox: INBOX });
    await mail.send(message("Renata.Alvarez@tk.example.org"));
    await mail.send(message("o'brien+x@demo.example.org"));
    await mail.send(message("hello@wize.works"));
    expect(inner.sent.map((m) => m.to)).toEqual(["tester+renata.alvarez@inbox.example.net", "tester+o-brien-x@inbox.example.net", "hello@wize.works"]);
    expect(inner.sent[0]).toMatchObject({ subject: "Your sign-in code", text: "Code 204913" });
  });

  it("runs only in dev, and only with an email address", () => {
    expect(() => testInbox(memoryEmail(), { inbox: "not an address" })).toThrow(/email address/);
    expect(() => testInbox(memoryEmail(), { inbox: "shared@inbox.example.net" })).not.toThrow();
    expect(() => emailFromEnv({ EMAIL_TEST_INBOX: INBOX, TENDLINE_ENV: "dev" })).not.toThrow();
    expect(() => emailFromEnv({ EMAIL_TEST_INBOX: INBOX, TENDLINE_ENV: "staging" })).toThrow(/dev only/);
    expect(() => emailFromEnv({ EMAIL_TEST_INBOX: INBOX })).toThrow(/dev only/);
    expect(() => emailFromEnv({ EMAIL_TEST_MAP: "a@tk.example.org = b@agency.example.net" })).toThrow(/dev only/);
  });

  it("sends a tester's mail to the tester's own inbox from the map, then the rest to the one inbox", async () => {
    const map = parseTestMap(
      "# T&K testers\nMonique.Ferris@tk.example.org = monique@agency.example.net\n pao.chang@tk.example.org=pao@agency.example.net ; kevin.tran@example.test = \n",
    );
    expect([...map]).toEqual([
      ["monique.ferris@tk.example.org", "monique@agency.example.net"],
      ["pao.chang@tk.example.org", "pao@agency.example.net"],
    ]);
    const inner = memoryEmail();
    const mail = testInbox(inner, { inbox: "shared@inbox.example.net", map });
    await mail.send(message("monique.ferris@TK.example.org"));
    await mail.send(message("kevin.tran@example.test"));
    await mail.send(message("hello@wize.works"));
    expect(inner.sent.map((m) => m.to)).toEqual(["monique@agency.example.net", "shared@inbox.example.net", "hello@wize.works"]);
  });

  it("sends no mail for a made-up person with no map entry and no inbox", async () => {
    const inner = memoryEmail();
    const mail = emailFromEnv({ TENDLINE_ENV: "dev", EMAIL_TEST_MAP: "pao.chang@tk.example.org = pao@agency.example.net" });
    await mail.send(message("renata.alvarez@tk.example.org"));
    expect(inner.sent).toEqual([]);
    const direct = testInbox(inner, { map: parseTestMap("pao.chang@tk.example.org = pao@agency.example.net") });
    await direct.send(message("renata.alvarez@tk.example.org"));
    await direct.send(message("pao.chang@tk.example.org"));
    expect(inner.sent.map((m) => m.to)).toEqual(["pao@agency.example.net"]);
  });

  it("refuses a map that could take a real person's mail", () => {
    expect(() => parseTestMap("jane@agency.example.net.uk = x@agency.example.net")).toThrow(/made-up/);
    expect(() => parseTestMap("pao.chang@tk.example.org = not-an-address")).toThrow(/right side/);
    expect(() => parseTestMap("pao.chang@tk.example.org")).toThrow(/made-up = real/);
  });
});
