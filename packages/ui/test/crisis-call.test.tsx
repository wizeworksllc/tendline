// CRISIS-07 (D-162): the red Crisis call button and the box it opens.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { crisisCallWords } from "@tendline/i18n";
import { AppSidebar } from "../src/components/app-sidebar/app-sidebar";
import { CrisisCall, CrisisCallBox, CrisisCallButton, type CrisisCallProps } from "../src/components/crisis-call/crisis-call";
import { findPeople, PEOPLE_FIRST, type CrisisCallPerson } from "../src/components/crisis-call/people";

const number = { text: "(559) 555-0100", href: "tel:5595550100" };
const base: Omit<CrisisCallProps, "children"> = { lang: "en", number, right: "log", load: () => new Promise(() => {}), here: null, link: "a" };
const box = (over: Partial<typeof base> = {}) => renderToStaticMarkup(<CrisisCallBox {...base} {...over} w={crisisCallWords(over.lang ?? "en")} close={() => {}} />);

const sidebar = (over: Partial<typeof base> & { running?: CrisisCallProps["running"] } = {}, collapsed = false) =>
  renderToStaticMarkup(
    <CrisisCall {...base} {...over}>
      <AppSidebar
        tenant={{ name: "Harbor", initials: "HB", switchable: false, href: "/" }}
        sections={[]}
        user={{ name: "Dev", role: "Owner", initials: "D" }}
        collapsed={collapsed}
        onCollapsedChange={() => {}}
        onSearch={() => {}}
        poweredBy={false}
        labels={{ nav: "Main", collapse: "Collapse", expand: "Expand", search: "Search…", switchAgency: "Switch", settings: "Settings", poweredBy: "By", close: "Close", more: "More" }}
      />
    </CrisisCall>,
  );

const person = (id: string, name: string, over: Partial<CrisisCallPerson> = {}): CrisisCallPerson => ({ id, name, detail: "Home", uci: null, mine: false, plan: true, ...over });

describe("CRISIS-07 the Crisis call button", () => {
  it("CRISIS-07 is above search in the sidebar, outside what scrolls, and in the phone's top bar", () => {
    const out = sidebar();
    const side = out.slice(out.indexOf("data-sidebar"));
    expect(side.indexOf('data-crisis-call-button="sidebar"')).toBeGreaterThan(0);
    expect(side.indexOf('data-crisis-call-button="sidebar"')).toBeLessThan(side.indexOf("sidebar-content"));
    expect(out).toContain('data-crisis-call-button="bar"');
    expect(out).toContain("btn-error");
  });

  it("CRISIS-07 is an icon with its name in the folded sidebar", () => {
    expect(sidebar({}, true)).toMatch(/<button(?=[^>]*data-crisis-call-button="rail")(?=[^>]*aria-label="Crisis call")/);
  });

  it("CRISIS-07 goes back to an open call and shows its time", () => {
    const out = sidebar({ running: { href: "/crisis/new?client=c1", startedAt: 0, endedSeconds: 252 } });
    expect(out).toMatch(/<a(?=[^>]*data-crisis-call-button="sidebar")(?=[^>]*href="\/crisis\/new\?client=c1")/);
    expect(out).toContain("Back to call · 04:12");
  });

  it("CRISIS-07 is not there without a crisis log: other apps, or someone with nothing to call or read", () => {
    expect(renderToStaticMarkup(<CrisisCallButton place="sidebar" />)).toBe("");
    expect(sidebar({ number: null, right: "none" })).not.toContain("data-crisis-call-button");
    expect(sidebar({ number, right: "none" })).toContain("data-crisis-call-button");
  });
});

describe("CRISIS-07 the box", () => {
  it("CRISIS-07 says 911 first, then the number to ring, then who the call is about", () => {
    const out = box();
    const at = ["Danger to life? Call 911 first.", "I need help now", "(559) 555-0100", "I answered a call", "Find by name or UCI"].map((x) => out.indexOf(x));
    expect(at[0]).toBeGreaterThan(-1);
    expect(at).toEqual(at.toSorted((a, b) => a - b));
    expect(out).toContain('href="tel:5595550100"');
  });

  it("CRISIS-07 gives someone who only reads the log the number and the calls, and no way to start one", () => {
    const out = box({ right: "read" });
    expect(out).toContain('href="/crisis/calls"');
    expect(out).toContain("(559) 555-0100");
    expect(out).not.toContain("I answered a call");
  });

  it("CRISIS-07 gives someone with no crisis log only the number", () => {
    const out = box({ right: "none" });
    expect(out).toContain("(559) 555-0100");
    expect(out).not.toContain("/crisis");
  });

  it("CRISIS-07 says so when the agency has no number, and speaks Spanish", () => {
    expect(box({ number: null })).toContain("no crisis line number yet");
    expect(box({ lang: "es" })).toContain("Llame primero al 911");
  });
});

describe("CRISIS-07 who a call can be about", () => {
  const people = [person("a", "Ana Alba"), person("b", "Bo Cruz", { mine: true }), person("c", "Cy Diaz", { uci: "7712340" }), ...Array.from({ length: 8 }, (_, i) => person(`x${i}`, `Extra ${i}`))];

  it("CRISIS-07 puts the person whose page is open first, then the reader's own", () => {
    expect(findPeople(people, "", "c").shown.slice(0, 3).map((p) => p.id)).toEqual(["c", "b", "a"]);
  });

  it("CRISIS-07 shows a few, and says how many more there are to find", () => {
    const { shown, more } = findPeople(people, "", null);
    expect(shown).toHaveLength(PEOPLE_FIRST);
    expect(more).toBe(people.length - PEOPLE_FIRST);
  });

  it("CRISIS-07 finds by any part of the name or by UCI", () => {
    expect(findPeople(people, "cruz bo", null).shown.map((p) => p.id)).toEqual(["b"]);
    expect(findPeople(people, "77123", null).shown.map((p) => p.id)).toEqual(["c"]);
    expect(findPeople(people, "nobody", null).shown).toEqual([]);
  });
});

it("CRISIS-07 says who is on call in one sentence with one full stop, in both languages", () => {
  expect(crisisCallWords("es").onCall("Ana", "8 a. m.")).toMatch(/[^.]\.$/);
  expect(crisisCallWords("es").youOnCall("8 a. m.")).toMatch(/[^.]\.$/);
  expect(crisisCallWords("en").onCall("Ana", "8 PM")).toBe("Ana is on call until 8 PM.");
});
