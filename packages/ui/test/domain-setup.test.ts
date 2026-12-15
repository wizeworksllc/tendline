// TEN-02: the words an address's status shows on Settings: Domains and the console.
import { describe, expect, it } from "vitest";
import { DOMAIN_PROBLEMS, type DomainRecord, type DomainSetupRow } from "@tendline/contracts";
import { domainSetupWords } from "@tendline/i18n";
import { domainStatus } from "../src/components/domain-setup/status.ts";

const records: DomainRecord[] = [
  { type: "CNAME", purpose: "route", name: "app", fqdn: "app.lakeside.example.org", value: "edge.dev.tendline.app" },
  { type: "TXT", purpose: "own", name: "_tendline.app", fqdn: "_tendline.app.lakeside.example.org", value: "tendline-verify=0f1e2d3c4b5a69788796a5b4c3d2e1f0" },
];
const row = (over: Partial<DomainSetupRow>): Pick<DomainSetupRow, "state" | "problems" | "records"> => ({ state: "waiting", problems: [], records, ...over });

describe("TEN-02 an address's status in words", () => {
  const en = domainSetupWords("en");
  const es = domainSetupWords("es");

  it("TEN-02 says Connected with nothing to fix", () => {
    expect(domainStatus(row({ state: "connected" }), en)).toEqual({ badge: "Connected", tone: "success", line: "Connected. The address opens your app.", fixes: [] });
    expect(domainStatus(row({ state: "connected" }), es).badge).toBe("Conectada");
  });

  it("TEN-02 says it is waiting for the change, and which record is not there yet", () => {
    const s = domainStatus(row({ problems: [{ code: "token_missing", found: null }] }), en);
    expect(s.tone).toBe("info");
    expect(s.line).toBe("Waiting for the change. This can take up to an hour.");
    expect(s.fixes).toEqual(["We don't see the TXT record yet."]);
    expect(domainStatus(row({ problems: [{ code: "pointer_missing", found: null }] }), es).line).toBe("Esperando el cambio. Puede tardar hasta una hora.");
  });

  it("TEN-02 says something is wrong, with the value found and the value to set", () => {
    const s = domainStatus(row({ state: "wrong", problems: [{ code: "pointer_other", found: "parking.example.net" }] }), en);
    expect(s.badge).toBe("Fix needed");
    expect(s.tone).toBe("warning");
    expect(s.line).toBe("Something is wrong. The fix is below.");
    expect(s.fixes).toEqual(["Your address points to parking.example.net, not to Tendline. Change that record to edge.dev.tendline.app."]);
    const t = domainStatus(row({ state: "wrong", problems: [{ code: "token_other", found: "tendline-verify=old" }] }), es);
    expect(t.fixes[0]).toBe(`El registro TXT tiene otro valor: tendline-verify=old. Cámbielo a ${records[1]!.value}.`);
  });

  it("TEN-02 a taken address gets the neutral words, naming no other agency", () => {
    const s = domainStatus(row({ state: "wrong", problems: [{ code: "taken", found: null }] }), en);
    expect(s.fixes).toEqual(["This address can't be connected here. If it is yours, contact Tendline support."]);
  });

  it("TEN-02 every problem has words in both languages", () => {
    for (const w of [en, es]) {
      for (const code of DOMAIN_PROBLEMS) expect(w.problem[code]("x", "y").length, code).toBeGreaterThan(10);
    }
  });

  it("TEN-02 badges are one or two words (D-62)", () => {
    for (const w of [en, es]) for (const b of Object.values(w.badge)) expect(b.split(" ").length).toBeLessThanOrEqual(2);
  });
});
