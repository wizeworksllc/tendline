// CAL-02 (D-86): the card for a person's own calendar says one thing about where the connection stands.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CalendarConnection as Connection, MyCalendar } from "@tendline/contracts";
import { CalendarConnection } from "../src/components/calendar-connection/calendar-connection";

const act = async () => {};
const connection: Connection = {
  provider: "google",
  account: "sam@example.test",
  state: "connected",
  problem: null,
  connectedAt: "2026-12-01T10:00:00Z",
  syncedAt: null,
  events: 1,
  paused: false,
};
const render = (page: MyCalendar, lang: "en" | "es" = "en") =>
  renderToStaticMarkup(<CalendarConnection lang={lang} page={page} person notice={null} syncedAt={null} connect={act} disconnect={act} retry={act} />);

describe("my calendar", () => {
  it("CAL-02 a paused connection reads Paused, never Connected", () => {
    const paused = render({ offered: false, providers: [], connection: { ...connection, paused: true } });
    expect(paused).toContain("Paused");
    expect(paused).not.toContain("Connected");
    expect(render({ offered: true, providers: ["google"], connection })).toContain("Connected");
  });

  it("CAL-02 with nothing to connect to, the page says so and offers no button, in both languages", () => {
    const none: MyCalendar = { offered: false, providers: [], connection: null };
    expect(render(none)).toContain("when a calendar provider is set up");
    expect(render(none)).not.toContain("<button");
    expect(render(none, "es")).toContain("Todavía no puede conectar un calendario");
  });
});
