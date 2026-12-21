import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { WhatsNew } from "@tendline/contracts";
import { ReleaseNotes } from "../src/components/whats-new/release-notes";
import { firstTime } from "../src/components/whats-new/whats-new-toast";

const words = { en: { title: "Plan reviews on one page", text: "See each review." }, es: { title: "Revisiones en una página", text: "Vea cada revisión." } };
const releases: WhatsNew["releases"] = [
  {
    version: "0.2.0",
    date: "2027-01-12",
    unread: true,
    items: [
      { id: "mine", kind: "new", words, forYou: true, place: { id: "timeOff", href: "/time-off" }, app: "staff", roles: null },
      { id: "theirs", kind: "fixed", words, forYou: false, place: null, app: "portal", roles: null },
    ],
  },
];
const html = (lang: "en" | "es", terminology = {}) => renderToStaticMarkup(<ReleaseNotes releases={releases} lang={lang} terminology={terminology} linkAs="a" />);

describe("REL-18 the release notes", () => {
  it("REL-18 a change for the reader is one link over its row; one for somebody else names their app and links nowhere", () => {
    const out = html("en");
    expect(out.match(/<a /g)).toHaveLength(1);
    expect(out).toMatch(/<a href="\/time-off" class="[^"]*row-link/);
    expect(out).toContain("Family portal");
    expect(out).toContain("January 12, 2027");
    expect(out).toContain("Version 0.2.0");
    expect(out).toContain("Unread");
  });

  it("REL-18 speaks Spanish, and calls a page what the agency calls it", () => {
    const out = html("es", { timeOff: { en: "Leave", es: "Permisos" } });
    expect(out).toContain("Revisiones en una página");
    expect(out).toContain("12 de enero de 2027");
    expect(out).toContain("Permisos");
    expect(out).toContain("Portal familiar");
  });
});

describe("REL-18 the toast after a release", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("REL-18 shows once for each release on a device", () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
    expect([firstTime("0.1.0"), firstTime("0.1.0"), firstTime("0.2.0"), firstTime("0.2.0")]).toEqual([true, false, true, false]);
  });

  it("REL-18 stays quiet when the browser keeps nothing, instead of showing on every page", () => {
    const off = () => {
      throw new DOMException("off", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: off, setItem: off });
    expect(firstTime("0.1.0")).toBe(false);
  });
});
