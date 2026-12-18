// CAL-01 to CAL-05 (D-86): a person's own calendar, kept up to date with their
// own work in Tendline, behind the calendar_sync switch. One way only: events
// are put, changed and removed, never read. The provider's SDK lives only here.
// Until a provider is picked there is a test provider for tests and laptops.
//
// An event carries a kind title, start and end, and a link by ID (CAL-04).
// Tokens never come back to Tendline: exchange() answers with an opaque
// reference, and a real driver keeps the tokens in the vault under it.

/** One event as the provider is sent it. All-day: start and end are days, the end the day after the last. Timed: ISO 8601 moments. */
export interface CalendarEvent {
  title: string;
  allDay: boolean;
  start: string;
  end: string;
  timeZone: string;
  place: string | null;
  link: string;
}

/** A connected calendar: which provider, and the reference its tokens are kept under. */
export interface CalendarAccess {
  provider: string;
  tokenRef: string;
}

/** Why a provider refused. "access_ended": the person took access back, or it ran out; they connect again. */
export type CalendarFailure = "access_ended" | "provider_failed";

/** Thrown by a driver when a call did not happen. The sync keeps going with the next person. */
export class CalendarRefused extends Error {
  readonly failure: CalendarFailure;
  constructor(failure: CalendarFailure) {
    super(failure === "access_ended" ? "The calendar no longer gives Tendline access" : "The calendar provider did not answer");
    this.name = "CalendarRefused";
    this.failure = failure;
  }
}

export interface CalendarAdapter {
  /** The providers this server can connect, by their CALENDAR_PROVIDERS code. */
  readonly providers: readonly string[];
  /** Where to send the person to allow access. The provider sends them back to redirectUri with a code and the same state. */
  authorizeUrl(provider: string, state: string, redirectUri: string): string;
  /** Trade the code for access. Resolves with the account's name (an email address) and the token reference. */
  exchange(provider: string, code: string, redirectUri: string): Promise<{ account: string; tokenRef: string }>;
  /** Add an event (eventId null) or change one. Resolves with the provider's event ID. */
  put(access: CalendarAccess, eventId: string | null, event: CalendarEvent): Promise<{ eventId: string }>;
  /** Remove an event Tendline added. An event already gone counts as removed. */
  remove(access: CalendarAccess, eventId: string): Promise<void>;
  /** Give access back and forget the tokens. */
  revoke(access: CalendarAccess): Promise<void>;
}

/**
 * The test provider: every connection is a calendar kept in memory. Its
 * authorize URL goes straight back to the callback with a test code, so the
 * whole connect flow runs on a laptop with no account anywhere.
 */
export interface TestCalendar extends CalendarAdapter {
  /** The events in one connection's calendar, by event ID. */
  events(tokenRef: string): ReadonlyMap<string, CalendarEvent>;
  /** Every call made, in order: for tests that count provider calls. */
  readonly calls: { op: "put" | "remove" | "revoke"; tokenRef: string; eventId: string | null }[];
  /** From now on this connection's calls fail as given, or work again with null. */
  fail(tokenRef: string, failure: CalendarFailure | null): void;
}

export function testCalendar(): TestCalendar {
  const calendars = new Map<string, Map<string, CalendarEvent>>();
  const failing = new Map<string, CalendarFailure>();
  const calls: TestCalendar["calls"] = [];
  let n = 0;
  const calendar = (access: CalendarAccess) => {
    const failure = failing.get(access.tokenRef);
    if (failure) throw new CalendarRefused(failure);
    if (!access.tokenRef.startsWith("test-")) throw new CalendarRefused("access_ended");
    let found = calendars.get(access.tokenRef);
    if (!found) calendars.set(access.tokenRef, (found = new Map()));
    return found;
  };
  return {
    providers: ["test"],
    calls,
    authorizeUrl(provider, state, redirectUri) {
      const url = new URL(redirectUri);
      url.searchParams.set("code", `test-code-${provider}`);
      url.searchParams.set("state", state);
      return url.toString();
    },
    async exchange(provider, code) {
      if (provider !== "test" || code !== "test-code-test") throw new CalendarRefused("access_ended");
      return { account: "Test calendar", tokenRef: `test-${crypto.randomUUID()}` };
    },
    async put(access, eventId, event) {
      const events = calendar(access);
      calls.push({ op: "put", tokenRef: access.tokenRef, eventId });
      const id = eventId && events.has(eventId) ? eventId : `test-event-${++n}`;
      events.set(id, event);
      return { eventId: id };
    },
    async remove(access, eventId) {
      const events = calendar(access);
      calls.push({ op: "remove", tokenRef: access.tokenRef, eventId });
      events.delete(eventId);
    },
    async revoke(access) {
      calls.push({ op: "revoke", tokenRef: access.tokenRef, eventId: null });
      calendars.delete(access.tokenRef);
    },
    events: (tokenRef) => calendars.get(tokenRef) ?? new Map(),
    fail(tokenRef, failure) {
      if (failure) failing.set(tokenRef, failure);
      else failing.delete(tokenRef);
    },
  };
}

/** The provider CALENDAR_DRIVER names, or null for none: the agency's page then says no provider is set up. */
export function calendarFromEnv(env: Record<string, string | undefined>): CalendarAdapter | null {
  if (env.CALENDAR_DRIVER === "test") {
    if (env.NODE_ENV === "production") throw new Error("CALENDAR_DRIVER=test is for development only");
    return testCalendar();
  }
  if (env.CALENDAR_DRIVER) throw new Error(`CALENDAR_DRIVER=${env.CALENDAR_DRIVER} is not a known calendar provider`);
  return null;
}
