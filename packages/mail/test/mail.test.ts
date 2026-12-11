// PLAT-10, D-38: every email as HTML with a plain-text twin, in the agency's
// colours and the reader's language. Synthetic agencies and data only.
import { describe, expect, it } from "vitest";
import { memoryEmail } from "@tendline/adapter-email";
import { mailBrand, render, sendMail, signInCode } from "../src/index.ts";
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
        "Didn’t try to sign in? You can ignore this email. Nobody can get in without the code.",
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

describe("D-38 every template, for every sample agency and language", () => {
  const all = SAMPLES.flatMap(({ template, data }) =>
    [tk, demo].flatMap((brand) => (["en", "es"] as const).map((language) => ({ id: `${template.id} ${brand.name} ${language}`, m: render(template, data as never, { brand, language }) }))),
  );

  it.each(all)("$id stays under Gmail's 100 KB cut", ({ m }) => {
    expect(Buffer.byteLength(m.html)).toBeLessThan(100_000);
  });

  it.each(all)("$id has no tracking, no script and no plain-http link", ({ m }) => {
    expect(m.html).not.toMatch(/<script|<img[^>]+width="1"|href="http:/i);
  });

  it.each(all)("$id has dark-mode and phone rules", ({ m }) => {
    expect(m.html).toContain("prefers-color-scheme: dark");
    expect(m.html).toContain("max-width: 480px");
  });

  it.each(all)("$id leaves no merge token unfilled", ({ m }) => {
    expect(`${m.subject} ${m.preheader} ${m.html} ${m.text}`).not.toContain("{{");
  });
});
