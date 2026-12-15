import { describe, expect, it } from "vitest";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { crisisFrameWords } from "@tendline/i18n";
import { callClock, callDuration, currentStep, leaveTarget, type LinkClick } from "../src/components/crisis-frame/crisis-call";
import { CrisisBand, PinnedSteps, type CrisisBandProps } from "../src/components/crisis-frame/crisis-frame";

// components.md, Crisis mode (CrisisFrame).

const w = crisisFrameWords("en");
const band = (over: Partial<CrisisBandProps> = {}): CrisisBandProps => ({
  w,
  seconds: 252,
  initials: "YR",
  caller: "Mother",
  status: w.kept("screen", null),
  offline: false,
  ending: false,
  onEndCall: () => {},
  onSendConsultant: () => {},
  summary: w.running(4),
  ...over,
});

/** Every element in a rendered tree, depth first. */
function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  return [node, ...elements(node.props.children as ReactNode)];
}

describe("CrisisFrame timer", () => {
  it("CRISIS-02 formats the running clock as MM:SS, and H:MM:SS past an hour", () => {
    expect(callClock(0)).toBe("00:00");
    expect(callClock(7)).toBe("00:07");
    expect(callClock(252)).toBe("04:12");
    expect(callClock(3599)).toBe("59:59");
    expect(callClock(3723)).toBe("1:02:03");
  });

  it("CRISIS-02 gives the same length as an ISO duration for <time>", () => {
    expect(callDuration(7)).toBe("PT7S");
    expect(callDuration(252)).toBe("PT4M12S");
    expect(callDuration(3723)).toBe("PT1H2M3S");
    expect(callDuration(3600)).toBe("PT1H0M0S");
  });

  it("CRISIS-02 reads the call out at most once a minute, in words", () => {
    expect(w.running(0)).toBe("Call started");
    expect(w.running(1)).toBe("Call running for 1 minute");
    expect(w.running(4)).toBe("Call running for 4 minutes");
  });
});

describe("CrisisFrame band", () => {
  it("CRISIS-02 is a labelled region with the clock in <time>, the initials, the caller and both actions", () => {
    const out = renderToStaticMarkup(<CrisisBand {...band()} />);
    expect(out).toContain('role="region"');
    expect(out).toContain('aria-label="Crisis call in progress"');
    expect(out).toContain('<time dateTime="PT4M12S"');
    expect(out).toContain(">04:12</time>");
    expect(out).toContain(">YR<");
    expect(out).toContain("Caller: Mother");
    expect(out).toContain("Send a consultant");
    expect(out).toContain("End and save");
    expect(out).toContain("bg-neutral");
    expect(out).toContain("Live crisis call");
    // Ending the call saves it: not a red, destructive button.
    expect(out).not.toContain("btn-error");
  });

  it("CRISIS-02 PLAT-08 shows both actions in words on a phone, the clock in the body font, and the caller in full", () => {
    const out = renderToStaticMarkup(<CrisisBand {...band()} />);
    // No action is an icon alone, at any width (F17).
    expect(out).not.toContain("sr-only\">Send a consultant");
    expect(out).not.toContain("@max-2xl:w-11");
    // Under 42 rem the actions take their own row, two across, and their words may wrap.
    expect(out).toContain("grid w-full grid-cols-2");
    expect(out).toContain("@max-2xl:whitespace-normal");
    // The clock reads in the body font with even digits, not the code font.
    expect(out).not.toMatch(/<time[^>]*font-mono/);
    expect(out).toMatch(/<time[^>]*tabular-nums/);
    // The caller is never cut short.
    expect(out).not.toContain("truncate");
  });

  it("CRISIS-02 keeps the live summary apart from the ticking clock", () => {
    const out = renderToStaticMarkup(<CrisisBand {...band()} />);
    expect(out).toMatch(/aria-live="polite">Call running for 4 minutes</);
    expect(out).not.toMatch(/<time[^>]*aria-live/);
  });

  it("CRISIS-02 says when the connection drops", () => {
    const out = renderToStaticMarkup(<CrisisBand {...band({ offline: true, status: w.offline("screen") })} />);
    expect(out).toContain("No connection. Keep typing: it stays on this screen");
  });

  it("CRISIS-02 End call runs the screen's save", () => {
    const ran: string[] = [];
    const tree = elements(CrisisBand(band({ onEndCall: () => ran.push("save"), onSendConsultant: () => ran.push("send") })));
    const end = tree.find((e) => "data-end-call" in e.props);
    (end!.props.onClick as () => void)();
    expect(ran).toEqual(["save"]);
  });

  it("CRISIS-02 shows that the call is saving and cannot be ended twice", () => {
    const end = elements(CrisisBand(band({ ending: true }))).find((e) => "data-end-call" in e.props);
    expect(end!.props.disabled).toBe(true);
    expect(renderToStaticMarkup(<CrisisBand {...band({ ending: true })} />)).toContain("Saving…");
  });
});

describe("CrisisFrame leaving", () => {
  const here = new URL("http://app.demo.localhost/crisis/new?client=c1");
  const click = (over: Partial<LinkClick>): LinkClick => ({ button: 0, modified: false, defaultPrevented: false, href: "/clients", target: "", download: false, ...over });

  it("CRISIS-02 asks before a link takes the tab away from the call", () => {
    expect(leaveTarget(click({}), here)).toBe("/clients");
    expect(leaveTarget(click({ href: "http://app.demo.localhost/crisis?x=1#top" }), here)).toBe("/crisis?x=1#top");
    expect(leaveTarget(click({ href: "https://example.org/" }), here)).toBe("https://example.org/");
  });

  it("CRISIS-02 lets the call stay: a new tab, a download, a jump on the page, a phone number", () => {
    expect(leaveTarget(click({ modified: true }), here)).toBeNull();
    expect(leaveTarget(click({ button: 1 }), here)).toBeNull();
    expect(leaveTarget(click({ target: "_blank" }), here)).toBeNull();
    expect(leaveTarget(click({ download: true }), here)).toBeNull();
    expect(leaveTarget(click({ href: "#call-form" }), here)).toBeNull();
    expect(leaveTarget(click({ href: "tel:+15595550100" }), here)).toBeNull();
    expect(leaveTarget(click({ defaultPrevented: true }), here)).toBeNull();
  });

  it("CRISIS-02 asks in the words the spec gives, in English and Spanish", () => {
    expect(w.leaveTitle).toBe("Call still running. Leave anyway?");
    expect(crisisFrameWords("es").leaveTitle).toBe("La llamada sigue en curso. ¿Salir de todos modos?");
    expect(w.stay).not.toMatch(/^(Yes|No|OK|Cancel)$/);
    expect(w.leave).not.toMatch(/^(Yes|No|OK)$/);
  });
});

describe("CrisisFrame plan steps", () => {
  const steps = [{ title: "Lower your voice" }, { title: "Offer the quiet room", say: "\"Want to sit down?\"" }, { title: "Call the BCBA" }];

  it("CRISIS-03 the current step is the first one not tried", () => {
    const titles = steps.map((s) => s.title);
    expect(currentStep(titles, {})).toBe(0);
    expect(currentStep(titles, { "Lower your voice": 1 })).toBe(1);
    expect(currentStep(titles, { "Offer the quiet room": 1 })).toBe(0);
    expect(currentStep(titles, { "Lower your voice": 1, "Offer the quiet room": 2, "Call the BCBA": null })).toBe(-1);
  });

  it("CRISIS-03 outlines the current step, shows when ticked steps were tried, at the lg step", () => {
    const at = new Date(2026, 11, 11, 15, 42).getTime();
    const out = renderToStaticMarkup(<PinnedSteps w={w} lang="en" title="H.E.L.P." steps={steps} tried={{ "Lower your voice": at }} onTry={() => {}} />);
    expect(out.match(/data-step="(\w+)"/g)).toEqual(['data-step="tried"', 'data-step="current"', 'data-step="todo"']);
    expect(out).toMatch(/aria-current="step"[^>]*bg-primary\/10 outline outline-primary/);
    expect(out).toMatch(/font-mono[^>]*>1</);
    expect(out).toContain("Tried at 3:42");
    expect(out).toContain("Current step");
    expect(out).toContain("text-lg leading-tight font-semibold");
    expect(out).toContain("Say: “Want to sit down?”");
  });

  it("CRISIS-03 a step tried before a refused save shows as tried without a time", () => {
    const out = renderToStaticMarkup(<PinnedSteps w={w} lang="en" title="H.E.L.P." steps={steps} tried={{ "Lower your voice": null }} onTry={() => {}} />);
    expect(out).toContain(">Tried<");
    expect(out).not.toContain("Tried at");
  });
});

describe("S26 CrisisFrame band sticks where the app says", () => {
  it("CRISIS-02 PLAT-08 takes a stick class so nothing shows above the band", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { CrisisBand } = await import("../src/components/crisis-frame/crisis-frame.tsx");
    const { crisisFrameWords } = await import("@tendline/i18n");
    const props = { w: crisisFrameWords("en"), seconds: 5, initials: "AG", caller: "", status: "", summary: "", ended: false, offline: false, ending: false, onEndCall: () => {}, onSendConsultant: () => {} } as unknown as Parameters<typeof CrisisBand>[0];
    expect(renderToStaticMarkup(<CrisisBand {...props} stick="top-14 lg:-top-7" />)).toContain("lg:-top-7");
    expect(renderToStaticMarkup(<CrisisBand {...props} />)).toContain("lg:top-0");
  });
});
