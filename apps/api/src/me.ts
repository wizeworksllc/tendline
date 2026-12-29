// The signed-in person's own day (VISIT-01, VISIT-07): the consultant app's
// Today screen. Reads only that person's visits, and is audited like the
// visits list.
import { Hono, type Context } from "hono";
import { and, asc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { auditEvents, clients, domainsOf, staff, userPinnedClients, userPreferences, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { MAX_PINS, TITLE_FORMS, type Me, type MyDay, type MyPreferences, type MyPreferencesInput, type PinnedClientRow, type TitleForm } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { agencyRules } from "./holidays.ts";
import { type Env, fail, pgCode, UUID, zoneOf } from "./http.ts";
import { dayStart, viewerToday } from "./time.ts";
import { rowsQuery, summaryOut } from "./visits.ts";
import { sessionsOnDay } from "./facility-sessions.ts";
import { drivesFor, newAddressFor, onCallFor, placesFor, sentBackWords, unitsLeftFor, weekFor } from "./my-day.ts";
import { photosOf } from "./photos.ts";
import type { RoutingAdapter } from "@tendline/adapter-routing";

export function meRoutes(db: Db, routing: RoutingAdapter, fieldOrigin = "https://{host}") {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // PLAT-01: who is signed in, for the staff app's sidebar and its role-based navigation.
  // PLAT-01 automatic logoff: the browser says the person is still working (typing, scrolling) between page loads. The sign-in check has already marked the session used.
  r.post("/me/still-here", (c) => c.body(null, 204));

  r.get("/me", async (c) => {
    // TEN-10: a Tendline operator under support access. The staff app shows a banner from this.
    const support = c.var.support;
    if (support) {
      const { operatorId, ...access } = support;
      return c.json({ id: operatorId, name: support.operatorName, email: "", title: "Tendline support", roles: [...c.var.roles], milesPaid: (await inTenant(c, agencyRules)).payMiles, support: access } satisfies Me);
    }
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
    const [person] = await inTenant(c, (tx) =>
      tx
        .select({ id: staff.id, name: staff.name, email: staff.email, title: staff.title, roles: staff.roles })
        .from(staff)
        .where(and(eq(staff.id, me), eq(staff.active, true))),
    );
    if (!person) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
    // VISIT-11: a consultant is invited to the staff app; Today points them on to the app they check in with.
    const field = (await domainsOf(db, c.var.tenantId)).find((d) => d.kind === "field" && d.is_primary);
    const photoId = (await inTenant(c, (tx) => photosOf(tx, "staffId", [person.id]))).get(person.id) ?? null;
    return c.json({ ...person, visitApp: field ? fieldOrigin.replace("{host}", field.host) : null, milesPaid: (await inTenant(c, agencyRules)).payMiles, photoId } satisfies Me);
  });

  r.get("/me/day", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your day");
    const body = await inTenant(c, async (tx): Promise<MyDay | null> => {
      const [person] = await tx.select({ id: staff.id, name: staff.name }).from(staff).where(and(eq(staff.id, me), eq(staff.active, true)));
      if (!person) return null;
      const [today] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
      const day = today!.d;
      const todays = await rowsQuery(
        tx,
        and(
          eq(visits.staffId, me),
          ne(visits.status, "cancelled"),
          sql`${visits.scheduledStart} >= ${dayStart(day)}`,
          sql`${visits.scheduledStart} < ${dayStart(day, 1)}`,
        ),
      );
      const earlier = await rowsQuery(
        tx,
        and(
          eq(visits.staffId, me),
          inArray(visits.status, ["in_progress", "sent_back"]),
          isNotNull(visits.checkOutAt),
          sql`${visits.scheduledStart} < ${dayStart(day)}`,
        ),
      );
      const sessions = await sessionsOnDay(tx, me, day);
      // Nothing left to do today: the next visit after it takes the top of the screen.
      const left = todays.some((r) => r.v.status === "scheduled" || (r.v.status === "in_progress" && !r.v.checkOutAt)) || sessions.some((s) => s.status === "scheduled" || s.status === "in_progress");
      const next = left ? [] : await rowsQuery(tx, and(eq(visits.staffId, me), eq(visits.status, "scheduled"), sql`${visits.scheduledStart} >= ${dayStart(day, 1)}`)).limit(1);
      const places = await placesFor(tx, todays, sessions);
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: "my_day", count: todays.length + earlier.length + next.length }));
      return {
        today: day,
        person,
        visits: todays.map(summaryOut),
        // D-175: an agency may keep drive times out of the consultant app.
        drives: (await agencyRules(tx)).driveTimes ? await drivesFor(tx, routing, me, places) : [],
        stops: [...places, ...(await placesFor(tx, next, []))].map((p) => p.stop),
        next: next[0] ? summaryOut(next[0]) : null,
        newAddress: await newAddressFor(tx, me, todays),
        week: await weekFor(tx, me),
        toSubmit: earlier.map(summaryOut),
        sentBack: await sentBackWords(tx, [...todays, ...earlier]),
        onCall: await onCallFor(tx, me),
        sessions,
        unitsLeft: await unitsLeftFor(tx, [...todays, ...next]),
      };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No active staff member with that ID");
  });

  // NAV-05: the sidebar choice follows the person to every device.
  r.get("/me/preferences", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
    const [row, form] = await inTenant(c, (tx) => Promise.all([tx.select().from(userPreferences).where(eq(userPreferences.staffId, me)).then((r) => r[0]), titleFormOf(tx, me)]));
    return c.json({ sidebarCollapsed: row?.sidebarCollapsed ?? null, showPinned: row?.showPinned ?? true, language: row?.language ?? null, titleForm: form } satisfies MyPreferences);
  });

  r.patch("/me/preferences", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
    const input = parsePreferences(await c.req.json().catch(() => null));
    if (!input) return fail(c, 400, "VALIDATION", "Send sidebarCollapsed (true, false or null), showPinned (true or false), language (en, es or null) or titleForm (masculine, feminine or neutral)");
    const { titleForm, ...prefs } = input;
    const [row, form] = await inTenant(c, async (tx) => {
      // The title form is on the person's own staff record: the portal reads it there.
      if (titleForm) {
        await tx.update(staff).set({ titleForm, updatedAt: new Date(), updatedBy: me }).where(eq(staff.id, me));
        await tx.insert(auditEvents).values(audit(c, "update", "staff", me, null, { fields: ["titleForm"] }));
      }
      const [saved] = Object.keys(prefs).length
        ? await tx
            .insert(userPreferences)
            .values({ staffId: me, ...prefs })
            .onConflictDoUpdate({ target: [userPreferences.tenantId, userPreferences.staffId], set: { ...prefs, updatedAt: sql`now()` } })
            .returning()
        : await tx.select().from(userPreferences).where(eq(userPreferences.staffId, me));
      return [saved, await titleFormOf(tx, me)] as const;
    });
    return c.json({ sidebarCollapsed: row?.sidebarCollapsed ?? null, showPinned: row?.showPinned ?? true, language: row?.language ?? null, titleForm: form } satisfies MyPreferences);
  });

  // NAV-08: pinned clients. Initials and services only; the client page view is what is audited.
  r.get("/me/pins", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
    return c.json(await inTenant(c, (tx) => pinsOf(tx, me)));
  });

  r.put("/me/pins/:clientId", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
    const clientId = c.req.param("clientId");
    if (!UUID.test(clientId)) return fail(c, 404, "NOT_FOUND", "No individual with that ID");
    try {
      const pins = await inTenant(c, async (tx) => {
        // A client outside the person's scope is not visible here, so it can't be pinned.
        const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId));
        if (!client) return null;
        await tx.insert(userPinnedClients).values({ staffId: me, clientId }).onConflictDoNothing();
        return pinsOf(tx, me);
      });
      return pins ? c.json(pins) : fail(c, 404, "NOT_FOUND", "No individual with that ID");
    } catch (e) {
      if (pgCode(e) === "23514") return fail(c, 400, "PIN_LIMIT", `You can pin up to ${MAX_PINS} individuals. Unpin one first`);
      throw e;
    }
  });

  r.delete("/me/pins/:clientId", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
    const clientId = c.req.param("clientId");
    if (!UUID.test(clientId)) return fail(c, 404, "NOT_FOUND", "No individual with that ID");
    return c.json(
      await inTenant(c, async (tx) => {
        await tx.delete(userPinnedClients).where(and(eq(userPinnedClients.staffId, me), eq(userPinnedClients.clientId, clientId)));
        return pinsOf(tx, me);
      }),
    );
  });

  return r;
}

/** The person's Spanish title form, from their staff record. */
async function titleFormOf(tx: Tx, me: string): Promise<TitleForm> {
  const [row] = await tx.select({ form: staff.titleForm }).from(staff).where(eq(staff.id, me));
  return row?.form ?? "neutral";
}

/** Only the keys sent, each of the right type; null when nothing usable was sent. */
function parsePreferences(body: unknown): MyPreferencesInput | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  const out: MyPreferencesInput = {};
  if ("sidebarCollapsed" in b) {
    if (b.sidebarCollapsed !== null && typeof b.sidebarCollapsed !== "boolean") return null;
    out.sidebarCollapsed = b.sidebarCollapsed;
  }
  if ("showPinned" in b) {
    if (typeof b.showPinned !== "boolean") return null;
    out.showPinned = b.showPinned;
  }
  if ("language" in b) {
    if (b.language !== null && b.language !== "en" && b.language !== "es") return null;
    out.language = b.language;
  }
  if ("titleForm" in b) {
    const form = TITLE_FORMS.find((f) => f === b.titleForm);
    if (!form) return null;
    out.titleForm = form;
  }
  return Object.keys(out).length ? out : null;
}

/** The person's pins still in their scope (RLS hides the rest), oldest first. */
async function pinsOf(tx: Tx, me: string): Promise<PinnedClientRow[]> {
  const rows = await tx
    .select({ clientId: clients.id, firstName: clients.firstName, lastName: clients.lastName, services: clients.services, status: clients.status })
    .from(userPinnedClients)
    .innerJoin(clients, eq(clients.id, userPinnedClients.clientId))
    .where(eq(userPinnedClients.staffId, me))
    .orderBy(asc(userPinnedClients.pinnedAt));
  // A discharged client drops off the sidebar; the pin stays, should they come back.
  return rows
    .filter((x) => x.status !== "discharged")
    .slice(0, MAX_PINS)
    .map((x) => ({ clientId: x.clientId, initials: `${x.firstName.charAt(0)}${x.lastName.charAt(0)}`, services: x.services }));
}
