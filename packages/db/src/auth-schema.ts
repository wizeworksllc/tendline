// Better Auth's tables (migration 0030, PLAT-01). The keys match Better Auth's
// model names, so this object is the drizzle adapter's schema as it is. No
// client data lives here; see the migration for why there is no row-level
// security on this schema.
import { boolean, integer, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

const auth = pgSchema("auth");
const at = (name: string) => timestamp(name, { withTimezone: true });

export const user = auth.table("user", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  createdAt: at("created_at").notNull().defaultNow(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

export const organization = auth.table("organization", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logo: text("logo"),
  metadata: text("metadata"),
  createdAt: at("created_at").notNull().defaultNow(),
});

export const member = auth.table("member", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull(),
  userId: uuid("user_id").notNull(),
  role: text("role", { enum: ["staff", "portal"] }).notNull(),
  createdAt: at("created_at").notNull().defaultNow(),
});

export const session = auth.table("session", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: at("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  activeOrganizationId: uuid("active_organization_id"),
  createdAt: at("created_at").notNull().defaultNow(),
  updatedAt: at("updated_at").notNull().defaultNow(),
  /** 0100 (PLAT-01): when it was last used. Tendline's own column: the API ends a web session idle past the idle limit (idleMinutesFrom). */
  lastSeenAt: at("last_seen_at").notNull().defaultNow(),
  /** 0191: the app it was made on; null for one made before. */
  app: text("app", { enum: ["staff", "field", "portal", "console"] }), // slop-ok: a column's own values
  /** 0191 (PLAT-03): when it was ended, and logged, for being idle. */
  idleAt: at("idle_at"),
});

export const account = auth.table("account", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: at("access_token_expires_at"),
  refreshTokenExpiresAt: at("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: at("created_at").notNull().defaultNow(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

export const verification = auth.table("verification", {
  id: uuid("id").primaryKey().defaultRandom(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: at("expires_at").notNull(),
  createdAt: at("created_at").notNull().defaultNow(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

export const invitation = auth.table("invitation", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull(),
  email: text("email").notNull(),
  role: text("role"),
  status: text("status").notNull().default("pending"),
  expiresAt: at("expires_at").notNull(),
  inviterId: uuid("inviter_id").notNull(),
  createdAt: at("created_at").notNull().defaultNow(),
});

export const twoFactor = auth.table("two_factor", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  secret: text("secret").notNull(),
  backupCodes: text("backup_codes").notNull(),
  verified: boolean("verified").notNull().default(true),
  failedVerificationCount: integer("failed_verification_count").notNull().default(0),
  lockedUntil: at("locked_until"),
});

/** The adapter's schema: Better Auth's model names to these tables. */
export const authTables = { user, organization, member, session, account, verification, invitation, twoFactor };
