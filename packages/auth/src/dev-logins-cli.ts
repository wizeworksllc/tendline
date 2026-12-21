// pnpm --filter @tendline/auth dev-logins   (a local database, or tendline_dev)
//
// Gives every active synthetic staff member a sign-in with DEV_STAFF_PASSWORD,
// so local dev can sign in with every role. Also makes three synthetic Tendline
// operators for the console (D-32): two platform admins, because a suspension
// or support access needs a second one to approve it, and one support person. Nobody gets a second factor: the
// two-step setup page asks for one on first sign-in (unless AUTH_REQUIRE_MFA=0).
// Lets the seeded family and facility contacts (DEV_PORTAL_EMAILS) into each
// agency's portal, where they sign in with an emailed code, and fills the
// console's walkthrough list and audit log once the operators exist.
// Safe to run again.
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { memoryEmail } from "@tendline/adapter-email";
import { clientContacts, connect, DEV_PORTAL_EMAILS, seedConsole, staff, syntheticDataAllowed, tenants, withTenant } from "@tendline/db";
import { addMember, createAuth, MIN_PASSWORD_LENGTH } from "./index.ts";

const url = process.env.DATABASE_OWNER_URL ?? "";
const password = process.env.DEV_STAFF_PASSWORD ?? "";

if (!syntheticDataAllowed(url)) {
  process.stderr.write("dev-logins runs only against a local database or tendline_dev\n");
  process.exit(1);
}
if (password.length < MIN_PASSWORD_LENGTH) {
  process.stderr.write(`Set DEV_STAFF_PASSWORD in .env (at least ${MIN_PASSWORD_LENGTH} characters)\n`);
  process.exit(1);
}

const { db, close } = connect(url, { max: 2 });
const auth = createAuth({
  db,
  email: memoryEmail(),
  secret: process.env.BETTER_AUTH_SECRET ?? "local-only-secret-at-least-32-characters-long",
  allowedHosts: ["localhost"],
  hostOf: () => "",
  trustProxyHeaders: false,
  secureCookies: false,
  rateLimit: false,
});
const ctx = await auth.$context;
const hash = await ctx.password.hash(password);

for (const tenant of await db.select({ id: tenants.id, slug: tenants.slug }).from(tenants)) {
  const people = await withTenant(db, { tenantId: tenant.id }, (tx) =>
    // The agency is named, not left to row-level security: on Azure the owner has BYPASSRLS.
    tx.select({ id: staff.id, name: staff.name, email: staff.email }).from(staff).where(and(eq(staff.tenantId, tenant.id), eq(staff.active, true))),
  );
  for (const person of people) {
    const userId = await addMember(auth, db, { tenantId: tenant.id, email: person.email, name: person.name, role: "staff" });
    const accounts = await ctx.internalAdapter.findAccounts(userId);
    if (accounts.some((a) => a.providerId === "credential")) await ctx.internalAdapter.updatePassword(userId, hash);
    else await ctx.internalAdapter.linkAccount({ userId, providerId: "credential", accountId: userId, password: hash });
    await withTenant(db, { tenantId: tenant.id }, (tx) => tx.update(staff).set({ userId }).where(eq(staff.id, person.id)));
  }
  process.stdout.write(`  ${tenant.slug}: ${people.length} staff can sign in\n`);

  // PORTAL-01: the seeded portal contacts, let in the way staff invite them.
  const contacts = await withTenant(db, { tenantId: tenant.id }, (tx) =>
    tx
      .select({ id: clientContacts.id, name: clientContacts.name, email: clientContacts.email })
      .from(clientContacts)
      .where(and(eq(clientContacts.tenantId, tenant.id), inArray(clientContacts.email, [...DEV_PORTAL_EMAILS]), isNull(clientContacts.archivedAt))),
  );
  for (const k of contacts) {
    const userId = await addMember(auth, db, { tenantId: tenant.id, email: k.email!, name: k.name, role: "portal" });
    await withTenant(db, { tenantId: tenant.id }, (tx) =>
      tx.update(clientContacts).set({ userId, portalInvitedAt: sql`coalesce(${clientContacts.portalInvitedAt}, now())` }).where(eq(clientContacts.id, k.id)),
    );
  }
  if (contacts.length) process.stdout.write(`  ${tenant.slug}: ${new Set(contacts.map((k) => k.email)).size} contacts can sign in to the portal\n`);
}
// D-32: synthetic operators. The console signs them in on CONSOLE_HOST.
const OPERATORS = [
  { name: "Avery Lane", email: "avery@ops.tendline.test", roles: "{platform_admin}" },
  { name: "Jordan Pike", email: "jordan@ops.tendline.test", roles: "{platform_admin}" },
  { name: "Riley Chen", email: "riley@ops.tendline.test", roles: "{platform_support}" },
  // The browser tests sign in as this one (tests/e2e), so a person's own two-step key is never reset.
  { name: "Casey Moss", email: "casey@ops.tendline.test", roles: "{platform_admin}" },
];
for (const op of OPERATORS) {
  const found = await ctx.internalAdapter.findUserByEmail(op.email);
  const user = found?.user ?? (await ctx.internalAdapter.createUser({ email: op.email, name: op.name }, { method: "admin" }));
  const accounts = await ctx.internalAdapter.findAccounts(user.id);
  if (accounts.some((a) => a.providerId === "credential")) await ctx.internalAdapter.updatePassword(user.id, hash);
  else await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: hash });
  await db.execute(sql`insert into platform.operators (user_id, name, email, roles) values (${user.id}, ${op.name}, ${op.email}, ${op.roles}::text[])
    on conflict (email) do update set user_id = excluded.user_id, name = excluded.name, roles = excluded.roles, active = true`);
}
process.stdout.write(`  console: ${OPERATORS.length} operators can sign in\n`);
const records = await seedConsole(db);
if (records) process.stdout.write(`  console: ${records} walkthrough requests, courses and audit log rows\n`);
await close();
