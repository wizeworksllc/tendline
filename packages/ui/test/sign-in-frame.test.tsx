import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { contrastRatio, ON_PRIMARY_TEXT, TEXT_CONTRAST_MIN, type Branding } from "@tendline/contracts";
import { AuthFrame } from "../src/components/auth/auth-frame";
import { SignInForm } from "../src/components/auth/sign-in-form";
import { primaryContentFor, tenantCss } from "../src/theme";

// PLAT-01, TEN-03 (D-60): the sign-in frame. The logo above the form, the panel's text on the brand colour.

const branding = (over: { theme?: Branding["theme"]; signIn?: Branding["signIn"] } = {}): Branding => ({
  tenantSlug: "valley",
  domainKind: "app",
  defaultLanguage: "en",
  displayName: "Valley Oak Behavior",
  shortName: "Valley Oak",
  theme: over.theme ?? { name: "tenant", tokens: {} },
  logoLight: "/media/logo",
  logoDark: null,
  mark: null,
  wordmarkLight: null,
  wordmarkDark: null,
  homeScreenIcon: null,
  supportEmail: "office@valleyoak.example.org",
  supportPhone: "(559) 555-0142",
  crisisLineNumber: null,
  privacyUrl: null,
  termsUrl: null,
  terminology: {},
  fieldApp: null,
  signIn: over.signIn ?? { logoHeight: null, line: null, photo: null },
});

describe("PLAT-01 TEN-03 text on the agency's primary colour", () => {
  it("TEN-03 keeps the content colour the theme set when it reads", () => {
    expect(primaryContentFor({ "--color-primary": "#1f3a5f", "--color-primary-content": "#f5f4f1" })).toBe("#f5f4f1");
  });

  it("TEN-03 picks near-black on a light primary the tenant file set without a content colour", () => {
    // A teal like T&K's: white on it is under 4.5:1.
    const content = primaryContentFor({ "--color-primary": "#18a4bd" });
    expect(content).toBe(ON_PRIMARY_TEXT[1]);
    expect(contrastRatio("#18a4bd", content)! >= TEXT_CONTRAST_MIN).toBe(true);
  });

  it("TEN-03 replaces a content colour that does not read: dark text on a dark primary", () => {
    expect(primaryContentFor({ "--color-primary": "#14213d", "--color-primary-content": "#111111" })).toBe(ON_PRIMARY_TEXT[0]);
  });

  it("TEN-03 leaves a colour it cannot check as the theme set it", () => {
    expect(primaryContentFor({ "--color-primary": "oklch(0.5 0.2 260)", "--color-primary-content": "#111111" })).toBe("#111111");
  });

  it("TEN-03 writes the readable content colour into the agency's theme CSS", () => {
    const css = tenantCss(branding({ theme: { name: "tenant", tokens: { "--color-primary": "#18a4bd" } } }));
    expect(css).toMatch(/--color-primary-content:\s*#111111/);
  });
});

describe("PLAT-01 D-60 the sign-in frame", () => {
  const render = (b: Branding, props: Partial<Parameters<typeof AuthFrame>[0]> = {}) =>
    renderToStaticMarkup(
      <AuthFrame branding={b} lang="en" {...props}>
        <p>the form</p>
      </AuthFrame>,
    );

  it("PLAT-01 puts the agency's logo above the form, at the standard height when none is set, and not in the panel", () => {
    const html = render(branding());
    const logo = html.indexOf('alt="Valley Oak Behavior"');
    expect(logo).toBeGreaterThan(-1);
    expect(logo).toBeLessThan(html.indexOf("the form"));
    expect(html).toContain("height:56px");
    const panel = html.slice(html.indexOf("<aside"));
    expect(panel).not.toContain("/media/logo");
  });

  it("PLAT-01 draws the logo at the height the agency set", () => {
    expect(render(branding({ signIn: { logoHeight: 80, line: null, photo: null } }))).toContain("height:80px");
  });

  it("PLAT-01 shows the panel with the office's help as one group", () => {
    const html = render(branding());
    expect(html).toContain("<aside");
    expect(html).toContain("tel:5595550142");
    expect(html).toContain("mailto:office@valleyoak.example.org");
  });

  it("PLAT-01 has no panel when there is nothing to put in it (Tendline's console)", () => {
    const html = render(branding(), { help: false });
    expect(html).not.toContain("<aside");
    expect(html).not.toContain("lg:grid-cols-2");
  });
});

describe("PLAT-01 sign-in form keyboard order", () => {
  it("PLAT-01 goes from the email to the password, and the forgot link comes after the password", () => {
    const html = renderToStaticMarkup(<SignInForm agency="Valley Oak Behavior" lang="en" next="/today" />);
    const email = html.indexOf('name="email"');
    const password = html.indexOf('name="password"');
    const forgot = html.indexOf('href="/forgot-password"');
    const submit = html.indexOf('type="submit"');
    expect(email).toBeLessThan(password);
    expect(password).toBeLessThan(forgot);
    expect(forgot).toBeLessThan(submit);
  });
});
