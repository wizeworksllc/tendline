import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Branding } from "@tendline/contracts";
import { AuthFrame } from "../src/components/auth/auth-frame";
import { SignInForm } from "../src/components/auth/sign-in-form";

// PLAT-01, TEN-03 (D-60): the sign-in frame: the logo above the form, the panel, the keyboard order.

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

  it("PLAT-01 opens the panel with what the app is for, then the agency's line, then the help", () => {
    const html = render(branding({ signIn: { logoHeight: null, line: { en: "Serving Fresno and Tulare since 2009.", es: "En Fresno y Tulare desde 2009." }, photo: null } }), { app: "staff" });
    const panel = html.slice(html.indexOf("<aside"));
    const title = panel.indexOf("Valley Oak Behavior staff app");
    const body = panel.indexOf("For the office and supervisors: individuals, plans, visits, approvals and billing.");
    const line = panel.indexOf("Serving Fresno and Tulare since 2009.");
    const help = panel.indexOf("Can&#x27;t sign in?");
    expect(title).toBeGreaterThan(-1);
    expect(title).toBeLessThan(body);
    expect(body).toBeLessThan(line);
    expect(line).toBeLessThan(help);
  });

  it("PLAT-01 says what the consultant app and the portal are for, in Spanish too", () => {
    expect(render(branding(), { app: "field" })).toContain("Valley Oak Behavior consultant app");
    const es = render(branding(), { app: "portal", lang: "es" });
    expect(es).toContain("Portal de Valley Oak Behavior para familias y personal del hogar");
    expect(es).toContain("Lea y firme los planes que le envían");
  });

  it("PLAT-01 leaves the description off the phone layout: only the panel, hidden under 1024 px, holds it", () => {
    const html = render(branding(), { app: "staff" });
    expect(html.indexOf("Valley Oak Behavior staff app")).toBeGreaterThan(html.indexOf("<aside"));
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
