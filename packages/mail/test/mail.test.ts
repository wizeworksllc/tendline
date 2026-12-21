// PLAT-10, D-38: every email as HTML with a plain-text twin, in the agency's
// colours and the reader's language. Synthetic agencies and data only.
import { describe, expect, it, vi } from "vitest";
import { memoryEmail, type EmailAdapter } from "@tendline/adapter-email";
import { NOTIFICATION_KINDS, type NotificationKind } from "@tendline/contracts";
import { mailWords, terms } from "@tendline/i18n";
import {
  TENDLINE_BRAND,
  courseFamily,
  courseStaff,
  domainSteps,
  releaseNotes,
  releaseOut,
  invoice,
  invoiceReminder,
  mailBrand,
  mailLanguage,
  newReferral,
  notices,
  reportReady,
  portalInvite,
  referralAnswer,
  referralReceived,
  render,
  sendMail,
  wordsOf,
  setPassword,
  signInCode,
  supportAccess,
  toSign,
  walkthroughRequest,
} from "../src/index.ts";
import { contrast } from "../src/brand.ts";

const ZONE = "America/Los_Angeles";
import { SAMPLE_AGENCIES, SAMPLES } from "../src/preview.ts";

const tk = mailBrand(SAMPLE_AGENCIES.tk!);
const demo = mailBrand(SAMPLE_AGENCIES.demo!);

describe("PLAT-10 the agency's look", () => {
  it("uses the agency's hex colours and keeps Tendline's where the agency has none", () => {
    expect(demo.light.primary).toBe("#0F766E");
    expect(demo.light.canvas).toBe("#F6F1E7");
    expect(tk.light.primary).toBe("#3D5AFE");
    expect(mailBrand({ ...SAMPLE_AGENCIES.tk!, theme: { tokens: { "--color-primary": "oklch(0.5 0.1 200)" } } }).light.primary).toBe("#3D5AFE");
  });

  it("marks the header with up to two letters of the short name", () => {
    expect(tk.initials).toBe("TK");
    expect(demo.initials).toBe("HA");
  });

  it("WEB-08 puts the agency's uploaded logo in the header band, drawn for the band's colour, sized and named", () => {
    const at = (slot: string, width: number, height: number) => ({ src: `https://app.tk.example.invalid/media/${slot}?as=email`, width, height });
    const images = { logo: at("logo", 800, 200), logo_dark: at("logo-dark", 800, 200), icon: at("icon", 128, 128), wordmark: at("word", 600, 100), wordmark_dark: at("word-dark", 600, 100) };
    // T&K's band is blue with white text: the images drawn for dark backgrounds.
    const withLogo = render(signInCode, { code: "481209", minutes: 10 }, { brand: mailBrand({ ...SAMPLE_AGENCIES.tk!, emailImages: images }) }).html;
    expect(withLogo).toContain(`<img src="https://app.tk.example.invalid/media/logo-dark?as=email" width="160" height="40" alt="T&amp;K Innovators"`);
    expect(withLogo).not.toContain("media/logo?as=email");
    // The logo carries the name, so neither the initials nor the name in text show beside it.
    expect(withLogo).not.toContain(">TK</td>");

    // No logo for the band: the icon stands in for the initials, the wordmark for the name.
    const noDarkLogo = { logo: images.logo, icon: images.icon, wordmark: images.wordmark, wordmark_dark: images.wordmark_dark };
    const parts = render(signInCode, { code: "481209", minutes: 10 }, { brand: mailBrand({ ...SAMPLE_AGENCIES.tk!, emailImages: noDarkLogo }) }).html;
    expect(parts).toContain(`<img src="https://app.tk.example.invalid/media/icon?as=email" width="32" height="32" alt=""`);
    expect(parts).toContain(`<img src="https://app.tk.example.invalid/media/word-dark?as=email" width="156" height="26" alt="T&amp;K Innovators"`);

    // A light band with dark text takes the ordinary logo.
    const light = mailBrand({ ...SAMPLE_AGENCIES.tk!, theme: { tokens: { "--color-primary": "#F5D547", "--color-primary-content": "#111111" } }, emailImages: images });
    expect(light.art.logo?.src).toContain("media/logo?as=email");

    // Nothing uploaded: the initials and the name, as before.
    const plain = render(signInCode, { code: "481209", minutes: 10 }, { brand: tk }).html;
    expect(plain).toContain(">TK</td>");
    expect(plain).not.toContain("<img src=");
  });

  it("PLAT-08 the agency's colour on its tint reads at 4.5:1 in light and dark, whatever the colour", () => {
    for (const primary of ["#3D5AFE", "#0F766E", "#F5D547", "#E11D48", "#A3E635"]) {
      const b = mailBrand({ ...SAMPLE_AGENCIES.tk!, theme: { tokens: { "--color-primary": primary, "--color-warning": primary } } });
      for (const c of [b.light, b.dark]) {
        // A step's number and a ticket's note sit on the tint; a callout's chip sits on the card.
        expect(contrast(c.onTint, c.tint), `${primary} on tint`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(c.onTint, c.card), `${primary} on card`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(c.onWarnTint, c.warnTint), `${primary} warning`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("PLAT-08 a step's number and a callout's chip take the dark-mode colour, not the light one", () => {
    const m = render(portalInvite, { name: "Rosa Vargas", link: "https://portal.tk.example.test" }, { brand: tk });
    expect(m.html).toContain(`class="tl-tint tl-ontint"`);
    expect(m.html).toContain(`.tl-ontint { color: ${tk.dark.onTint} !important; }`);
    expect(contrast(tk.dark.onTint, tk.dark.tint)).toBeGreaterThanOrEqual(4.5);
  });

  it("uses the agency's own face first and Arial after it", () => {
    expect(tk.font).toBe("'DM Sans', Arial, sans-serif");
    expect(mailBrand({ ...SAMPLE_AGENCIES.tk!, theme: { fonts: { sans: { family: "Nunito" } } } }).font).toBe("'Nunito', Arial, sans-serif");
  });
});

describe("PLAT-10 the sign-in code", () => {
  it("says the code and how long it works, in the plain text and the HTML", () => {
    const m = render(signInCode, { code: "481209", minutes: 10 }, { brand: tk });
    expect(m.subject).toBe("Your sign-in code: 481209");
    expect(m.preheader).toBe("It works for 10 minutes.");
    expect(m.text).toBe(
      [
        "Here’s your code",
        "",
        "481209",
        "Works for 10 minutes. Never share it, even with our staff.",
        "",
        "Didn’t expect this email? You can ignore it. Nobody can get in without the code.",
        "",
        "Need help right now? Our crisis line is open day and night. (559) 555-0100",
        "",
        "Sent because someone asked to sign in to the T&K Innovators portal with this email address.",
        "T&K Innovators, 100 Example Way, Fresno, CA 93721",
        "(559) 555-0130",
        "Powered by Tendline",
        "",
      ].join("\n"),
    );
    expect(m.html).toContain("481209");
    expect(m.html).toContain("T&amp;K Innovators");
    expect(m.html).toContain("#3D5AFE");
  });

  it("speaks the reader's language, or the agency's when they have none", () => {
    expect(render(signInCode, { code: "481209", minutes: 10 }, { brand: tk, language: "es" }).subject).toBe("Su código para entrar: 481209");
    expect(render(signInCode, { code: "481209", minutes: 10 }, { brand: demo }).text).toContain("Con tecnología de Tendline");
    expect(render(signInCode, { code: "481209", minutes: 10 }, { brand: demo, language: "en" }).text).toContain("Powered by Tendline");
  });

  it("leaves out the address and phone the agency has not given", () => {
    const text = render(signInCode, { code: "481209", minutes: 10 }, { brand: demo }).text;
    expect(text).toContain("Harbor Behavioral (Demo)\n(000) 000-0002\n");
  });

  it("is sent from the agency, as text and HTML", async () => {
    const mail = memoryEmail();
    await sendMail(mail, signInCode, { code: "481209", minutes: 10 }, { to: "rosa.vargas@example.test", brand: tk });
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0]).toMatchObject({ to: "rosa.vargas@example.test", fromName: "T&K Innovators", subject: "Your sign-in code: 481209" });
    expect(mail.sent[0]!.html).toMatch(/^<!doctype html>/);
  });
});

describe("PORTAL-01 the portal invitation", () => {
  it("greets the reader by first name, gives the steps and the link, and offers removal only where a reply reaches the agency", () => {
    const m = render(portalInvite, { name: "Rosa Vargas", link: "https://portal.tk.example.test" }, { brand: tk });
    expect(m.subject).toBe("Rosa, T&K Innovators invited you to its family portal");
    expect(m.text).toContain("1. Tap the button below.\n2. Enter this email address. We email you a 6-digit code.");
    expect(m.text).toContain("Open the family portal:\nhttps://portal.tk.example.test");
    expect(m.text).toContain("Didn’t expect this email? Reply and we’ll remove you.");
    expect(render(portalInvite, { name: "Rosa Vargas", link: "https://x.example.test" }, { brand: demo }).text).not.toContain("responda");
  });
});

describe("PORTAL-03 something to sign", () => {
  it("names who asked, or else the agency, and never the document", () => {
    expect(render(toSign, { link: "https://x.example.test", from: "Renata Alvarez" }, { brand: tk }).text).toContain("Renata Alvarez asked you to read and sign something");
    expect(render(toSign, { link: "https://x.example.test", from: null }, { brand: tk }).text).toContain("T&K Innovators sent you something to read and sign");
  });
});

describe("REF-01 referral received", () => {
  const data = { reference: "R-D2E9-A2F1", received: new Date("2027-03-02T15:41:00Z"), due: new Date("2027-03-04T01:00:00Z"), zone: ZONE, site: "tk.example.test", canReply: true };

  it("gives the reference and the two times, and asks for a reply only where one reaches the agency", () => {
    const m = render(referralReceived, data, { brand: tk });
    expect(m.subject).toBe("Referral received: R-D2E9-A2F1");
    expect(m.text).toContain("Received: Tuesday, March 2 at 7:41 AM PST\nWe reply by: Wednesday, March 3 at 5:00 PM PST");
    // On the agency's clock, in the reader's language (D-26).
    expect(render(referralReceived, data, { brand: tk, language: "es" }).text).toContain("Respondemos antes de: miércoles, 3 de marzo a las 5:00 p.m. PST");
    expect(m.text).toContain("reply to this email and quote the reference");
    expect(render(referralReceived, { ...data, canReply: false }, { brand: tk }).text).not.toContain("reply to this email");
  });

  it("is partner mail: no crisis line", () => {
    expect(render(referralReceived, data, { brand: tk }).text).not.toContain("crisis line");
  });
});

describe("TEN-10 support access", () => {
  const data = { operator: "Marisol Ibarra", approvedBy: "Devin Okafor", write: false, reason: "The export stops halfway", ticket: "SUP-118", until: new Date("2027-03-02T23:00:00Z"), zone: ZONE, auditLog: "https://app.tk.example.test/settings/audit-log" };

  it("comes from Tendline in its own look and ends without the agency's footer", async () => {
    const mail = memoryEmail();
    await sendMail(mail, supportAccess, data, { to: "olga.reyes@example.test", brand: tk });
    const m = mail.sent[0]!;
    expect(m.fromName).toBe("Tendline");
    expect(m.replyTo).toBeUndefined();
    expect(m.text).toContain("Marisol Ibarra from Tendline support can see your agency’s records");
    expect(m.text).toContain("Access: Read only\nReason: The export stops halfway");
    expect(m.text).not.toContain("Powered by Tendline");
    expect(m.text).not.toContain("100 Example Way");
    expect(m.html).toContain("SUP-118");
    expect(m.html).toContain("#2B2B2E");
    // Tendline's mark, TL on Cobalt, beside its name, as an agency's badge sits beside its name.
    expect(m.html).toContain("background:#3D5AFE;color:#FFFFFF;font-size:13px;font-weight:700\">TL</td>");
    expect(m.html).toContain(">Tendline</td>");
  });

  it("says see and change for write access", () => {
    expect(render(supportAccess, { ...data, write: true }, { brand: tk }).text).toContain("Access: Read and change");
  });
});

describe("REF-01 the intake inbox's referral notice", () => {
  it("gives the reference, the deadline and a link to Referrals, from the agency", async () => {
    const mail = memoryEmail();
    await sendMail(mail, newReferral, { reference: "R-D2E9-A2F1", due: new Date("2027-03-04T01:00:00Z"), zone: ZONE, link: "https://app.tk.example.test/referrals" }, { to: "intake@tk.example.test", brand: tk });
    const m = mail.sent[0]!;
    expect(m.fromName).toBe("T&K Innovators");
    expect(m.subject).toBe("New referral from the website: R-D2E9-A2F1");
    expect(m.text).toContain("Reply due by: Wednesday, March 3 at 5:00 PM PST");
    expect(m.text).toContain("Open Referrals:\nhttps://app.tk.example.test/referrals");
  });
});

describe("REF-05 the answer to a referral", () => {
  it("says the answer, the reference and who to call, and asks for nothing more", () => {
    const subjects = (["accepted", "waitlisted", "declined"] as const).map((outcome) => {
      const m = render(referralAnswer, { reference: "R-D2E9-A2F1", outcome, phone: "(559) 555-0100" }, { brand: tk });
      expect(m.text).toContain("R-D2E9-A2F1");
      expect(m.text).toContain("(559) 555-0100");
      // Partner mail: no crisis line.
      expect(m.text).not.toContain("crisis line");
      return m.subject;
    });
    expect(new Set(subjects).size).toBe(3);
    expect(render(referralAnswer, { reference: "R-D2E9-A2F1", outcome: "accepted", phone: null }, { brand: tk, language: "es" }).text).not.toContain("null");
  });
});

describe("PLAT-01 set your password", () => {
  it("comes from the agency on its staff app, and from Tendline on the console", async () => {
    const mail = memoryEmail();
    const data = { link: "https://app.tk.example.test/set-password?token=sample", hours: 72 };
    await sendMail(mail, setPassword, data, { to: "new.hire@example.test", brand: tk });
    await sendMail(mail, setPassword, data, { to: "operator@example.test", brand: TENDLINE_BRAND, asTendline: true });
    expect(mail.sent.map((m) => m.fromName)).toEqual(["T&K Innovators", "Tendline"]);
    expect(mail.sent[0]!.text).toContain("T&K Innovators gave you an account.");
    expect(mail.sent[0]!.text).toContain("The link works for 72 hours.");
    expect(mail.sent[1]!.text).not.toContain("Powered by Tendline");
  });
});

describe("LMS-01 a course", () => {
  it("names the course and links to it; only the family one carries the crisis line", () => {
    const data = { title: "Calm mornings", link: "https://portal.tk.example.test/training" };
    const family = render(courseFamily, data, { brand: tk });
    const staff = render(courseStaff, data, { brand: tk });
    expect(family.subject).toBe("A course for you from T&K Innovators");
    expect(family.text).toContain("T&K Innovators added a course for you: Calm mornings.");
    expect(family.text).toContain("(559) 555-0100");
    expect(staff.text).not.toContain("(559) 555-0100");
  });
});

describe("BILL-07 a private-pay invoice", () => {
  const data = { number: "1042", amountCents: 48000, dueOn: "2027-03-31", balanceCents: null, phone: "(559) 555-0130" };

  it("gives the amount and the due day, or the balance once something is paid", () => {
    expect(render(invoice, data, { brand: tk }).text).toContain("Amount: $480.00\nDue: March 31, 2027");
    expect(render(invoice, { ...data, dueOn: null, balanceCents: 18000 }, { brand: tk }).text).toContain("Balance due: $180.00");
    expect(render(invoice, data, { brand: tk, language: "es" }).text).toContain("Vence: 31 de marzo de 2027");
  });

  it("keeps the attachment", async () => {
    const mail = memoryEmail();
    await sendMail(mail, invoice, data, { to: "payer@example.test", brand: tk, attachments: [{ filename: "invoice-1042.pdf", contentType: "application/pdf", content: new Uint8Array([37, 80]) }] });
    expect(mail.sent[0]!.attachments?.[0]?.filename).toBe("invoice-1042.pdf");
  });
});

describe("BILL-07 a reminder for a late invoice (D-109)", () => {
  const data = { number: "1042", dueOn: "2027-03-31", owedCents: 18000, phone: "(559) 555-0130" };

  it("says what is owed and since when, in the reader's language, and the words to read first are the words sent", () => {
    for (const language of ["en", "es"] as const) {
      const sent = render(invoiceReminder, data, { brand: tk, language });
      const words = wordsOf(invoiceReminder, data, { brand: tk, language });
      expect(words.subject).toBe(sent.subject);
      for (const p of words.text) expect(sent.text).toContain(p);
      expect(sent.text).toContain("$180.00");
    }
    expect(render(invoiceReminder, data, { brand: tk, language: "en" }).text).toContain("Invoice 1042 was due on March 31, 2027. $180.00 is still owed.");
  });
});

describe("DASH-05 the report email", () => {
  it("names the report and links to it, with no numbers, in the reader's language", () => {
    const m = render(reportReady, { report: "hours", every: "week", link: "https://app.tk.example.test/reports/hours" }, { brand: tk });
    expect(m.subject).toBe("Hours against target: your report is ready");
    expect(m.text).toContain("Open the report:\nhttps://app.tk.example.test/reports/hours");
    expect(m.text).toContain("each Monday");
    const es = render(reportReady, { report: "hours", every: "month", link: "https://x.example.test" }, { brand: tk, language: "es" });
    expect(es.text).toContain("el día 1 de cada mes");
    // Where it is and that it needs sign-in; never a number.
    expect(m.text).toContain("It’s on the Reports page. Sign in to read it.");
    expect(es.text).toContain("Está en la página Informes. Entre para leerlo.");
  });
});

describe("MKT-07 the walkthrough request", () => {
  const data = { name: "Rosa Diaz", agency: "Sunrise Behavior Services", email: "rosa@sunrise.example.test", phone: null, link: "https://console.tendline.example.test/walkthroughs" };

  it("MKT-07 opens the console's Walkthroughs page from a button, and has none when the console has no address", () => {
    const m = render(walkthroughRequest, data, { brand: TENDLINE_BRAND, language: "en" });
    expect(m.text).toContain("Open Walkthroughs:\nhttps://console.tendline.example.test/walkthroughs");
    expect(m.html).toContain('href="https://console.tendline.example.test/walkthroughs"');
    expect(render(walkthroughRequest, { ...data, link: null }, { brand: TENDLINE_BRAND, language: "en" }).text).not.toContain("Open Walkthroughs");
  });
});

describe("REL-06 the release notes sent before a release", () => {
  const data = {
    agency: "T&K Innovators",
    version: "0.2.0",
    notes: [{ en: { title: "Add a customer in one step", text: "Pick the place and save." }, es: { title: "Agregue un cliente en un paso", text: "Elija el lugar y guarde." } }],
  };

  it("REL-06 comes from Tendline, lists each change with its sentence in the reader's language, and has no link", () => {
    const en = render(releaseNotes, data, { brand: TENDLINE_BRAND, language: "en" });
    expect(en.text).toContain("Add a customer in one step\nPick the place and save.");
    expect(en.text).toContain("before release 0.2.0");
    expect(releaseNotes.fromTendline).toBe(true);
    expect(en.text).not.toMatch(/https?:/);
    const es = render(releaseNotes, data, { brand: TENDLINE_BRAND, language: "es" });
    expect(es.text).toContain("Agregue un cliente en un paso\nElija el lugar y guarde.");
    expect(es.text).not.toContain("Add a customer");
  });
});

describe("REL-19 the email after a release", () => {
  const note = (title: string) => ({ en: { title, text: "What it does." }, es: { title: `${title} (es)`, text: "Qué hace." } });
  const data = { forYou: [note("Mine")], others: [note("Theirs")], link: "https://app.tk.example.test/whats-new" };

  it("REL-19 lists the reader's own changes first, then other people's, and opens What's new", () => {
    const m = render(releaseOut, data, { brand: tk });
    expect(m.subject).toBe("Tendline was updated: 2 changes");
    expect(m.text.indexOf("Mine")).toBeLessThan(m.text.indexOf("Changes for other people"));
    expect(m.text.indexOf("Changes for other people")).toBeLessThan(m.text.indexOf("Theirs"));
    expect(m.text).toContain("Open What’s new:\nhttps://app.tk.example.test/whats-new");
    expect(render(releaseOut, { ...data, others: [] }, { brand: tk }).text).not.toContain("Changes for other people");
    const es = render(releaseOut, data, { brand: tk, language: "es" });
    expect(es.subject).toBe("Tendline se actualizó: 2 cambios");
    expect(es.text).toContain("Mine (es)");
  });
});

describe("TEN-02 the steps sent to IT", () => {
  const records = [
    { type: "CNAME" as const, purpose: "route" as const, name: "app", fqdn: "app.tk.example.test", value: "edge.dev.tendline.app" },
    { type: "TXT" as const, purpose: "own" as const, name: "_tendline.app", fqdn: "_tendline.app.tk.example.test", value: "tendline-verify=abc123abc123abc123" },
  ];
  it("TEN-02 names the address and each record with its value, in the agency's look and the reader's language", () => {
    const m = render(domainSteps, { agency: "T&K Innovators", host: "app.tk.example.test", records }, { brand: tk });
    expect(m.subject).toBe("Connect a web address for T&K Innovators");
    expect(m.html).toContain(tk.light.primary);
    // Each record numbered, each field on its own line, so the plain text copies as cleanly as the HTML.
    expect(m.text).toContain(
      [
        "Record 2 of 2",
        "Type:",
        "TXT",
        "Name:",
        "_tendline.app",
        "Full name, if your DNS host asks for it:",
        "_tendline.app.tk.example.test",
        "Value:",
        "tendline-verify=abc123abc123abc123",
      ].join("\n"),
    );
    expect(m.text).toContain("Record 1 of 2\nType:\nCNAME\nName:\napp\n");
    const es = render(domainSteps, { agency: "T&K Innovators", host: "app.tk.example.test", records }, { brand: tk, language: "es" });
    expect(es.text).toContain("Registro 2 de 2\nTipo:\nTXT\nNombre:\n_tendline.app");
  });

  it("TEN-02 shows each value whole, in monospace, on its own line, breaking anywhere rather than at a hyphen", () => {
    const html = render(domainSteps, { agency: "T&K Innovators", host: "app.tk.example.test", records }, { brand: tk }).html;
    expect(html).toMatch(/<p class="tl-text" style="[^"]*DM Mono[^"]*word-break:break-all[^"]*">tendline-verify=abc123abc123abc123<\/p>/);
    expect(html).toMatch(/DM Mono[^"]*">_tendline\.app\.tk\.example\.test<\/p>/);
    expect(html).not.toContain("Full name: app.tk.example.test");
    expect(html).not.toContain("·");
  });
});

describe("PLAT-04 E08 the email about new notices", () => {
  const OPEN = "https://app.tk.example.test/notifications/0c5e6f1a-2b3c-4d5e-8f90-1a2b3c4d5e6f";
  const LINK = "https://app.tk.example.test/notifications";
  const one = (kind: NotificationKind, language: "en" | "es" = "en", days: number | null = null) =>
    render(notices, { items: [{ kind, days }], open: OPEN, link: LINK }, { brand: tk, language });

  it("PLAT-04 E08 every kind has its line, what to do and its button, in English and Spanish", () => {
    for (const lang of ["en", "es"] as const) {
      const n = mailWords(lang).notices;
      for (const kind of NOTIFICATION_KINDS) {
        expect(n.title(kind, 30), `${lang} ${kind}`).toBe(terms(lang).notification[kind](30));
        expect(n.action[kind].length, `${lang} ${kind} action`).toBeGreaterThan(5);
        expect(n.open[kind].length, `${lang} ${kind} button`).toBeGreaterThan(3);
      }
    }
    expect(mailWords("es").notices.action.visit_sent_back).not.toBe(mailWords("en").notices.action.visit_sent_back);
  });

  it("PLAT-04 E08 one notice says what happened and what to do, and opens it", () => {
    const m = one("visit_sent_back");
    expect(m.subject).toBe("Visit sent back to you");
    expect(m.text).toContain("Fix the visit and send it again.");
    expect(m.text).toContain(`Open the visit:\n${OPEN}`);
    expect(m.text).toContain("For privacy, this email has no client details. Sign in to see them.");
    expect(one("referral_overdue", "es").subject).toBe("El referido pasó su hora de respuesta");
    expect(one("credential_expiring", "en", 30).subject).toBe("Credential expires in 30 days");
  });

  it("PLAT-04 E08 several notices: a line a kind, with how many", () => {
    const m = render(
      notices,
      { items: [{ kind: "referral_overdue", days: null }, { kind: "visit_sent_back", days: null }, { kind: "referral_overdue", days: null }], open: OPEN, link: LINK },
      { brand: tk },
    );
    expect(m.subject).toBe("3 new notices: Referral is past its answer time, and more");
    expect(m.text).toContain("Referral is past its answer time: 2");
    expect(m.text).toContain("Visit sent back to you: 1");
    expect(m.text).toContain(`Read your notices:\n${LINK}`);
    expect(m.text).not.toContain(OPEN);
    const same = render(notices, { items: [{ kind: "referral_overdue", days: null }, { kind: "referral_overdue", days: null }], open: OPEN, link: LINK }, { brand: tk });
    expect(same.subject).toBe("Referral is past its answer time (2)");
  });

  it("PLAT-04 E08 no kind carries a client detail: no name, initials, date or place", () => {
    for (const lang of ["en", "es"] as const)
      for (const kind of NOTIFICATION_KINDS) {
        const m = one(kind, lang, 30);
        const all = m.subject + m.preheader + m.text;
        // Initials ("D.K."), a date, a time or a street: none belongs in a notice email.
        expect(all, `${lang} ${kind}`).not.toMatch(/\b[A-Z]\.[A-Z]\./);
        expect(all, `${lang} ${kind}`).not.toMatch(/\b\d{1,2}:\d{2}\b/);
        expect(all.replace("100 Example Way", ""), `${lang} ${kind}`).not.toMatch(/\b\d+ [A-Z][a-z]+ (Way|St|Ave|Road)\b/);
      }
  });
});

describe("PLAT-10 a send that fails", () => {
  it("answers false and logs one line with the template and the code, never the address", async () => {
    const broken: EmailAdapter = {
      send: async () => {
        throw Object.assign(new Error("550 mailbox rosa.vargas@example.test unknown"), { code: "EENVELOPE" });
      },
    };
    const log = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    try {
      expect(await sendMail(broken, signInCode, { code: "481209", minutes: 10 }, { to: "rosa.vargas@example.test", brand: tk })).toBe(false);
      expect(log.mock.calls.map((c) => String(c[0]))).toEqual(["mail: sign-in-code not sent (EENVELOPE)\n"]);
    } finally {
      log.mockRestore();
    }
    expect(await sendMail(memoryEmail(), signInCode, { code: "481209", minutes: 10 }, { to: "rosa.vargas@example.test", brand: tk })).toBe(true);
  });
});

describe("PLAT-10 the reader's language", () => {
  it("is English or Spanish, or the agency's default for any other", () => {
    expect([mailLanguage("es"), mailLanguage("en"), mailLanguage("vi"), mailLanguage(null)]).toEqual(["es", "en", null, null]);
  });
});

describe("D-38 every template, for every sample agency and language", () => {
  // T&K once more with its images uploaded, so the image checks have images to check.
  const at = (slot: string) => ({ src: `https://app.tk.example.test/media/${slot}?as=email`, width: 400, height: 100 });
  const tkArt = mailBrand({ ...SAMPLE_AGENCIES.tk!, emailImages: { logo: at("logo"), logo_dark: at("logo-dark"), icon: { ...at("icon"), width: 128, height: 128 } } });
  const all = SAMPLES.flatMap(({ template, data }) =>
    [tk, demo, tkArt].flatMap((brand) => (["en", "es"] as const).map((language) => ({ id: `${template.id} ${brand.name} ${language}`, m: render(template, data as never, { brand, language }) }))),
  );

  it.each(all)("$id stays under Gmail's 100 KB cut", ({ m }) => {
    expect(Buffer.byteLength(m.html)).toBeLessThan(100_000);
  });

  it.each(all)("$id has no tracking, no script and no plain-http link", ({ m }) => {
    expect(m.html).not.toMatch(/<script|<img[^>]+width="1"|(href|src)="http:/i);
  });

  it.each(all)("$id gives every image alt text", ({ m }) => {
    for (const img of m.html.match(/<img\b[^>]*>/g) ?? []) expect(img).toMatch(/\salt="/);
  });

  it.each(all)("$id says Didn't expect this email in one form", ({ m }) => {
    for (const line of m.text.split("\n").filter((l) => /expect|esperaba/i.test(l))) expect(line).toMatch(/(Didn’t expect this email\? |¿No esperaba este correo\? )/);
    expect(m.text).not.toMatch(/Did not expect|Didn't|¿No lo esperaba/);
  });

  it.each(all)("$id has dark-mode and phone rules", ({ m }) => {
    expect(m.html).toContain("prefers-color-scheme: dark");
    expect(m.html).toContain("max-width: 480px");
  });

  it.each(all)("$id leaves no merge token unfilled", ({ m }) => {
    expect(`${m.subject} ${m.preheader} ${m.html} ${m.text}`).not.toContain("{{");
  });
});
