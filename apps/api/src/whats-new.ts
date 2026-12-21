// REL-18 (D-115): What's new in the office app and the consultant app: the
// changes in each release, the ones for the reader first, and how many they
// have not read. The notes are files in @tendline/releases, read once at start.
import { Hono, type Context } from "hono";
import { eq, sql } from "drizzle-orm";
import { staff, userPreferences, withTenant, type Db, type Tx } from "@tendline/db";
import { WHATS_NEW_APPS, type StaffRole, type WhatsNew, type WhatsNewApp, type WhatsNewCount } from "@tendline/contracts";
import { compareVersions, unreadCount, whatsNew, type Reader, type Releases } from "@tendline/releases";
import { type Env, fail, zoneOf } from "./http.ts";

const COLUMN = { staff: "readReleaseStaff", field: "readReleaseField" } as const satisfies Record<WhatsNewApp, keyof typeof userPreferences.$inferSelect>;

/** The app that asks, from ?app=. The office app when it does not say. */
export const appOf = (c: Context): WhatsNewApp | null => {
  const asked = c.req.query("app") ?? "staff";
  return WHATS_NEW_APPS.find((a) => a === asked) ?? null;
};

/** What this person has read. Nobody in particular (support access, sign-in off) has nothing unread. */
async function readerOf(tx: Tx, me: string | null | undefined, app: WhatsNewApp, roles: readonly StaffRole[]): Promise<Reader> {
  if (!me) return { app, roles, read: null, since: null };
  const [row] = await tx
    .select({ since: sql<string>`(${staff.createdAt} at time zone 'America/Los_Angeles')::date::text`, read: userPreferences[COLUMN[app]] })
    .from(staff)
    .leftJoin(userPreferences, eq(userPreferences.staffId, staff.id))
    .where(eq(staff.id, me));
  return { app, roles, read: row?.read ?? null, since: row?.since ?? null };
}

/** For the sidebar: the changes this person has not read, or null when there are none. */
export async function whatsNewWaiting(tx: Tx, releases: Releases, me: string, app: WhatsNewApp, roles: readonly StaffRole[]): Promise<WhatsNewCount | null> {
  return unreadCount(releases.released, await readerOf(tx, me, app, roles));
}

export function whatsNewRoutes(db: Db, releases: Releases) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const WRONG_APP = `Send app as one of: ${WHATS_NEW_APPS.join(", ")}`;

  r.get("/me/whats-new", async (c) => {
    const app = appOf(c);
    if (!app) return fail(c, 400, "VALIDATION", WRONG_APP);
    const me = c.var.support ? null : c.var.userId;
    const reader = await inTenant(c, (tx) => readerOf(tx, me, app, c.var.roles));
    return c.json({ releases: whatsNew(releases.released, reader) } satisfies WhatsNew);
  });

  // Reading a release reads the ones before it too. It never goes back, so an old page left open changes nothing.
  r.post("/me/whats-new/read", async (c) => {
    const app = appOf(c);
    if (!app) return fail(c, 400, "VALIDATION", WRONG_APP);
    const me = c.var.support ? null : c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
    const { version } = ((await c.req.json().catch(() => null)) ?? {}) as { version?: unknown };
    const release = releases.released.find((x) => x.version === version);
    if (!release) return fail(c, 400, "VALIDATION", "Send the version of a release");
    await inTenant(c, async (tx) => {
      const { read } = await readerOf(tx, me, app, c.var.roles);
      if (read && compareVersions(read, release.version) >= 0) return;
      const set = { [COLUMN[app]]: release.version };
      await tx
        .insert(userPreferences)
        .values({ staffId: me, ...set })
        .onConflictDoUpdate({ target: [userPreferences.tenantId, userPreferences.staffId], set: { ...set, updatedAt: sql`now()` } });
    });
    return c.body(null, 204);
  });

  return r;
}
