import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { authWords } from "@tendline/i18n";
import { againProblem, SetPasswordForm } from "../src/components/auth/set-password-form";

// PLAT-01: the set-password page. Synthetic addresses only.

const en = authWords("en");
const es = authWords("es");

describe("PLAT-01 set password page", () => {
  it("shows a dead link at once, before any password is typed", () => {
    const html = renderToStaticMarkup(<SetPasswordForm lang="en" token="used-token" link={{ valid: false }} />);
    expect(html).toContain(en.badLink);
    expect(html).toContain(en.askAgain);
    expect(html).not.toContain("new-password");
  });

  it("names the account a good link sets the password for", () => {
    const html = renderToStaticMarkup(<SetPasswordForm lang="en" token="good-token" link={{ valid: true, email: "rowan@ops.example.test" }} />);
    expect(html).toContain("For rowan@ops.example.test");
    expect(html).toContain('name="new-password"');
  });

  it("shows the form when the check could not answer, and names nobody", () => {
    const html = renderToStaticMarkup(<SetPasswordForm lang="es" token="good-token" link={{ valid: "unknown" }} />);
    expect(html).toContain('name="new-password"');
    expect(html).not.toContain("Para ");
  });

  it("says the 12-character rule once", () => {
    const html = renderToStaticMarkup(<SetPasswordForm lang="en" token="good-token" link={{ valid: true, email: "rowan@ops.example.test" }} />);
    expect(html.split(en.tooShort(12)).length - 1).toBe(1);
    expect(html).toContain(en.setLede);
  });

  it("asks for the password again when the second box is empty, and says they differ only when they do", () => {
    expect(againProblem("", "a long test phrase", en)).toBe("Type the password again.");
    expect(againProblem("", "a long test phrase", es)).toBe("Escriba la contraseña otra vez.");
    expect(againProblem("a long test phrasf", "a long test phrase", en)).toBe(en.mismatch);
    expect(againProblem("a long test phrase", "a long test phrase", en)).toBeUndefined();
  });
});
