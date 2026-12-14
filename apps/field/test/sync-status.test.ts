// VISIT-11 PLAT-08 (D-66): the sync card's state, words and icon name for each
// way sending can stand on this device. Counts and times only.
import { describe, expect, it } from "vitest";
import { fieldFormat, fieldWords } from "@tendline/i18n";
import { syncStatus, type SyncFacts } from "../components/sync-status";

const NB = " ";
const today = (h: number, m: number) => new Date().setHours(h, m, 0, 0);
const waiting = { refused: null };
const refused = { refused: "The server refused it" };
const en = (s: Partial<SyncFacts>) =>
  syncStatus({ entries: [], online: true, lastSent: null, offlineSince: null, ...s }, fieldWords("en").outbox.sync, fieldFormat("en"));

describe("sync card", () => {
  it("VISIT-11 all sent shows the last time something sent, and links to the outbox", () => {
    const s = en({ lastSent: today(11, 42) });
    expect(s).toEqual({
      state: "sent",
      title: "All sent",
      line: `Last sent 11:42${NB}AM`,
      label: `All sent, last sent 11:42${NB}AM`,
      count: 0,
      href: "/outbox",
    });
  });

  it("VISIT-11 all sent on a device that never sent anything says nothing waits", () => {
    const s = en({});
    expect(s.state).toBe("sent");
    expect(s.line).toBe("Nothing waiting");
    expect(s.label).toBe("All sent, nothing waiting");
  });

  it("VISIT-11 items waiting with signal say how many and that they send by themselves", () => {
    const s = en({ entries: [waiting, waiting], lastSent: today(9, 0) });
    expect(s).toMatchObject({ state: "waiting", title: "2 waiting to send", line: "They send by themselves when you have signal.", count: 2 });
    expect(en({ entries: [waiting] }).line).toBe("It sends by itself when you have signal.");
  });

  it("VISIT-11 no signal says since when and how many are saved, and leaves the count out at 0", () => {
    const s = en({ entries: [waiting, waiting], online: false, offlineSince: today(11, 20) });
    expect(s).toMatchObject({ state: "offline", title: "No signal", line: `Since 11:20${NB}AM · 2 saved on this device`, count: 2 });
    expect(s.label).toBe(`No signal, since 11:20${NB}AM, 2 saved on this device`);
    const none = en({ online: false, offlineSince: today(11, 20) });
    expect(none).toMatchObject({ state: "offline", line: `Since 11:20${NB}AM`, count: 0 });
  });

  it("VISIT-11 a refused item comes first, even with no signal", () => {
    const s = en({ entries: [refused, waiting], online: false, offlineSince: today(11, 20) });
    expect(s).toMatchObject({ state: "refused", title: "1 not accepted", line: "Open to see why, then tell the office.", count: 2 });
    expect(s.label).toBe("1 not accepted, open to see why, then tell the office.");
  });

  it("VISIT-11 says the same in Spanish", () => {
    const es = syncStatus({ entries: [], online: true, lastSent: today(11, 42), offlineSince: null }, fieldWords("es").outbox.sync, fieldFormat("es"));
    expect(es.title).toBe("Todo enviado");
    expect(es.label).toMatch(/^Todo enviado, último envío 11:42/);
  });
});
