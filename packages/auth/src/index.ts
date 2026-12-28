// Sign-in for every Tendline app (PLAT-01, PORTAL-01, TEN-02, D-14).
//
// One Better Auth instance serves every agency. A person is one user; each
// agency is an organization whose id is the tenant's id (migration 0030). A
// membership row says whether the person signs in as staff or to the portal.
// Every new session is stamped with the agency whose address it was made on,
// and the API refuses a session on any other agency's address. On the
// operator console's address (D-32) only an active operator gets a session,
// and it belongs to no agency.
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins/email-otp";
import { twoFactor } from "better-auth/plugins/two-factor";
import { and, eq } from "drizzle-orm";
import { authSchema, endMembership, getMailBranding, mirrorUser, recordAccess, recordOperatorAccess, normalizeHost, operatorForUser, portalContactLanguage, staffSwitchedOff, resolveTenant, staffLanguage, type AccessEvent, type Db } from "@tendline/db";
import type { EmailAdapter } from "@tendline/adapter-email";
import { TENDLINE_BRAND, mailBrand, sendMail, setPassword, signInCode } from "@tendline/mail";
import { accessHooks } from "./access-log.ts";
import { setPasswordLink } from "./set-password-link.ts";

/** Who signs in where: staff to the staff and consultant apps, families and facilities to the portal. */
export type MemberRole = "staff" | "portal";

/** What the console's own log calls each. */
const CONSOLE_ACTION = { sign_in: "signed_in", sign_in_failed: "sign_in_failed", sign_out: "signed_out", password: "password_set", two_step: "two_step_changed" } as const;

const ROLE_FOR_APP: Record<string, MemberRole | undefined> = { app: "staff", field: "staff", portal: "portal" };

// The limits live in contracts so the sign-in screens show the same numbers.
import { CODE_MINUTES, LANG_HEADER, MIN_PASSWORD_LENGTH, SESSION_HOURS, SET_PASSWORD_HOURS } from "@tendline/contracts";
export { CODE_MINUTES, MIN_PASSWORD_LENGTH, SET_PASSWORD_HOURS };

export interface AuthOptions {
  db: Db;
  email: EmailAdapter;
  /** At least 32 random characters. Signs cookies and encrypts second-factor secrets. */
  secret: string;
  /** Hosts Better Auth may build links for, with wildcards: "*.localhost", "*.tendline.app". */
  allowedHosts: string[];
  /** The agency address a request came to; the same rule the API uses (proxy header only behind our proxy). */
  hostOf: (headers: Headers) => string;
  /** Read the host and address from X-Forwarded-* headers: only behind a proxy we run, as the API does. */
  trustProxyHeaders: boolean;
  /** Cookies marked Secure. Off only for http on localhost. */
  secureCookies: boolean;
  /** Limit sign-in tries per address. On everywhere but tests, which send every request from one address. */
  rateLimit?: boolean;
  /** The name the authenticator app shows beside the code. */
  issuer?: string;
  /** D-32: the operator console's address ("console.tendline.app"). Without it nobody signs in to the console. */
  consoleHost?: string | null;
  /**
   * PLAT-01: runs each sign-in email (a reset link, a portal code) after the answer is sent, so
   * the answer takes as long for an address with an account as for one without. Only the
   * long-running API sets it; without it the request waits for the email (the CLIs, which
   * exit when they finish, and tests that read the email next).
   */
  background?: (task: Promise<unknown>) => void;
}

/**
 * D-124: Better Auth can report how it is used to Better Auth's own servers
 * (@better-auth/telemetry). Nothing leaves Tendline that T&K has not approved
 * under the BAA, so it is off in code (`telemetry: { enabled: false }`) and in
 * every image (BETTER_AUTH_TELEMETRY=0). Better Auth still turns it on when
 * BETTER_AUTH_TELEMETRY is set true, whatever the code says, so createAuth
 * refuses to start then. The message names the setting to take away.
 */
export function authTelemetryProblem(env: Record<string, string | undefined>): string | null {
  const on = (env.BETTER_AUTH_TELEMETRY ?? "").trim().toLowerCase();
  if (on && on !== "0" && on !== "false") return "BETTER_AUTH_TELEMETRY must be 0: Better Auth would send usage reports outside Tendline (D-124)";
  if (env.BETTER_AUTH_TELEMETRY_ENDPOINT) return "BETTER_AUTH_TELEMETRY_ENDPOINT must not be set: it is where Better Auth sends usage reports (D-124)";
  return null;
}

export function createAuth(opts: AuthOptions) {
  const telemetry = authTelemetryProblem(process.env);
  if (telemetry) throw new Error(telemetry);
  const { db } = opts;

  const consoleHost = opts.consoleHost ? normalizeHost(opts.consoleHost) : null;
  const onConsole = (headers: Headers | undefined) => Boolean(headers && consoleHost && normalizeHost(opts.hostOf(headers)) === consoleHost);

  /** The agency and the kind of app a request came to, or null for an address no agency owns. */
  const placeOf = async (headers: Headers | undefined) => {
    if (!headers) return null;
    const tenant = await resolveTenant(db, opts.hostOf(headers));
    if (!tenant || !["onboarding", "active"].includes(tenant.tenantStatus)) return null;
    const role = ROLE_FOR_APP[tenant.domainKind];
    return role ? { tenantId: tenant.tenantId, role, app: tenant.domainKind as "app" | "field" | "portal" } : null;
  };

  const twoStepOn = async (userId: string) => {
    const [row] = await db.select({ on: authSchema.user.twoFactorEnabled }).from(authSchema.user).where(eq(authSchema.user.id, userId));
    return row?.on ?? false;
  };

  // PLAT-03: a sign-in, a failed one, a sign-out, a new password or a change to two-step, in the log of the place it was at. A failed one is
  // written after the answer, so an unknown address takes no longer than a known one.
  const log = async (headers: Headers | undefined, what: AccessEvent["what"], userId: string | null, more: Pick<AccessEvent, "idle" | "twoStep"> = {}) => {
    const task = (async () => {
      if (onConsole(headers)) {
        if (userId) await recordOperatorAccess(db, userId, CONSOLE_ACTION[what], more);
        return;
      }
      const place = await placeOf(headers);
      if (place) await recordAccess(db, { tenantId: place.tenantId, userId, app: place.app === "app" ? "staff" : place.app, what, ...more });
    })();
    if (opts.background && what === "sign_in_failed") opts.background(task);
    else await task;
  };

  const isMember = async (userId: string, tenantId: string, role: MemberRole) => {
    const [row] = await db
      .select({ id: authSchema.member.id })
      .from(authSchema.member)
      .where(and(eq(authSchema.member.userId, userId), eq(authSchema.member.organizationId, tenantId), eq(authSchema.member.role, role)));
    return Boolean(row);
  };

  return betterAuth({
    appName: opts.issuer ?? "Tendline",
    secret: opts.secret,
    basePath: "/api/v1/auth",
    // D-124: no usage reports to Better Auth. See authTelemetryProblem.
    telemetry: { enabled: false },
    baseURL: { allowedHosts: opts.allowedHosts, protocol: opts.secureCookies ? "https" : "http" },
    database: drizzleAdapter(db, { provider: "pg", schema: authSchema.authTables }),
    // The browser's origin must be an address of the agency the request came to.
    trustedOrigins: async (request) => {
      if (request && onConsole(request.headers)) return [`${opts.secureCookies ? "https" : "http"}://${opts.hostOf(request.headers)}`];
      const place = await placeOf(request?.headers);
      if (!place || !request) return [];
      const host = opts.hostOf(request.headers);
      return [`${opts.secureCookies ? "https" : "http"}://${host}`];
    },
    advanced: {
      database: { generateId: "uuid" },
      useSecureCookies: opts.secureCookies,
      cookiePrefix: "tendline",
      trustedProxyHeaders: opts.trustProxyHeaders,
      ...(opts.background ? { backgroundTasks: { handler: opts.background } } : {}),
    },
    hooks: accessHooks(db, log),
    user: { additionalFields: {} },
    session: {
      // PLAT-01 automatic logoff: a sign-in lasts SESSION_HOURS from when it was made. Use does not stretch it.
      expiresIn: 60 * 60 * SESSION_HOURS,
      disableSessionRefresh: true,
      additionalFields: { activeOrganizationId: { type: "string", required: false, input: false }, app: { type: "string", required: false, input: false } },
    },
    emailAndPassword: {
      enabled: true,
      // Nobody signs themselves up: Operations invites staff, and staff invite portal contacts.
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: SET_PASSWORD_HOURS * 60 * 60,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }, request) => log(request?.headers, "password", user.id),
      // An invite and a forgotten password are the same email: a link to the agency's own set-password page.
      sendResetPassword: async ({ user, token }, request) => {
        const host = request ? opts.hostOf(request.headers) : "";
        if (!host) return;
        const link = `${opts.secureCookies ? "https" : "http"}://${host}/set-password?token=${encodeURIComponent(token)}`;
        // An agency's staff app sends it as the agency; the operator console, where no agency answers, as Tendline (PLAT-10).
        const branding = await getMailBranding(db, host);
        // An invited person has no password yet; someone who has one asked to reset it.
        const [hasPassword] = await db
          .select({ id: authSchema.account.id })
          .from(authSchema.account)
          .where(and(eq(authSchema.account.userId, user.id), eq(authSchema.account.providerId, "credential")));
        await sendMail(opts.email, setPassword, { link, hours: SET_PASSWORD_HOURS, reset: Boolean(hasPassword) }, {
          to: user.email,
          brand: branding ? mailBrand(branding) : TENDLINE_BRAND,
          language: branding ? await staffLanguage(db, branding.tenantId, user.email) : "en",
          asTendline: !branding,
        });
      },
    },
    rateLimit: { enabled: opts.rateLimit ?? true, window: 60, max: 30 },
    databaseHooks: {
      // PLAT-03: a person's own two-step sign-in, turned on or off.
      user: {
        update: {
          after: async (user, ctx) => {
            if (!ctx?.path?.startsWith("/two-factor/")) return;
            await log(ctx.headers ?? ctx.request?.headers, "two_step", user.id, { twoStep: (user as { twoFactorEnabled?: boolean }).twoFactorEnabled ? "on" : "off" });
          },
        },
      },
      session: {
        create: {
          // TEN-02: a session belongs to the agency it was made on, and only a member of that agency gets one.
          before: async (session, ctx) => {
            const headers = ctx?.headers ?? ctx?.request?.headers;
            if (onConsole(headers)) {
              if (!(await operatorForUser(db, session.userId))) throw new APIError("FORBIDDEN", { message: "This account can't sign in here" });
              return { data: { ...session, activeOrganizationId: null, app: "console" } };
            }
            const place = await placeOf(headers);
            if (!place || !(await isMember(session.userId, place.tenantId, place.role))) {
              // PLAT-01: their password matched, so a deactivated person is told why, not sent to another address.
              if (place && place.role === "staff" && (await staffSwitchedOff(db, session.userId, place.tenantId))) {
                throw new APIError("FORBIDDEN", { message: "This account is switched off", code: "ACCOUNT_OFF" });
              }
              throw new APIError("FORBIDDEN", { message: "This account can't sign in here" });
            }
            return { data: { ...session, activeOrganizationId: place.tenantId, app: place.app === "app" ? "staff" : place.app } };
          },
          // PLAT-03: the sign-in goes in the agency's audit log, or the operator log on the console.
          // With two-step on, the password step's session is deleted at once by the two-factor plugin
          // (this app never offers "trust this device"): only the code step's session is a sign-in.
          after: async (session, ctx) => {
            const headers = ctx?.headers ?? ctx?.request?.headers;
            if (ctx?.path === "/sign-in/email" && (await twoStepOn(session.userId))) return;
            await log(headers, "sign_in", session.userId);
          },
        },
      },
    },
    plugins: [
      setPasswordLink(),
      twoFactor({ issuer: opts.issuer ?? "Tendline" }),
      emailOTP({
        otpLength: 6,
        expiresIn: CODE_MINUTES * 60,
        allowedAttempts: 5,
        disableSignUp: true,
        // The email never says what the code is for beyond signing in, and names no client.
        // It comes from the agency whose portal asked for it (PLAT-10), in the language of the
        // screen that asked (D-40), else the contact's own; a host no agency answers on has no
        // portal, so nobody there can be signing in.
        // PORTAL-01: a code goes only to a person who can sign in where it was asked for: a
        // portal member of this agency, asked on this agency's portal. Anyone else (an unknown
        // address, a staff member, another agency's contact, the staff app's address) gets the
        // same answer and no email. The plugin already stops for an unknown address; this runs
        // after the answer is sent (opts.background), so the check adds no time a caller can see.
        sendVerificationOTP: async ({ email, otp, type }, ctx) => {
          if (type !== "sign-in") return;
          const headers = ctx?.headers ?? ctx?.request?.headers;
          const place = await placeOf(headers);
          if (!place || place.app !== "portal") return;
          const [user] = await db.select({ id: authSchema.user.id }).from(authSchema.user).where(eq(authSchema.user.email, email.trim().toLowerCase()));
          if (!user || !(await isMember(user.id, place.tenantId, place.role))) return;
          const branding = headers ? await getMailBranding(db, opts.hostOf(headers)) : null;
          if (!branding) return;
          const screen = headers?.get(LANG_HEADER);
          // A failed send is logged by sendMail; the person asks for a new code.
          await sendMail(opts.email, signInCode, { code: otp, minutes: CODE_MINUTES }, {
            to: email,
            brand: mailBrand(branding),
            language: screen === "es" || screen === "en" ? screen : await portalContactLanguage(db, branding.tenantId, email),
          });
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

/**
 * Lets a person sign in to one agency: finds or makes their user by email and
 * adds the membership. Signing in still needs a password (staff, set from the
 * emailed link) or a code (portal). Returns the user's id.
 *
 * TEN-09: an agency in a dedicated database gets a key-only copy of the user
 * there, so its staff or contact row can point to it.
 */
export async function addMember(auth: Auth, db: Db, input: { tenantId: string; email: string; name: string; role: MemberRole }): Promise<string> {
  const ctx = await auth.$context;
  const email = input.email.trim().toLowerCase();
  const found = await ctx.internalAdapter.findUserByEmail(email);
  const user = found?.user ?? (await ctx.internalAdapter.createUser({ email, name: input.name }, { method: "admin" }));
  await db
    .insert(authSchema.member)
    .values({ organizationId: input.tenantId, userId: user.id, role: input.role })
    .onConflictDoUpdate({ target: [authSchema.member.organizationId, authSchema.member.userId], set: { role: input.role } });
  await mirrorUser(db, input.tenantId, user.id);
  return user.id;
}

/** Ends a person's membership of one agency and every session they hold there. The worker does the same when a last day ends. */
export const removeMember = endMembership;

/** The way a person with this email signs in to one agency, or null when they have no membership there. */
export async function memberRoleByEmail(db: Db, input: { tenantId: string; email: string }): Promise<MemberRole | null> {
  const [row] = await db
    .select({ role: authSchema.member.role })
    .from(authSchema.member)
    .innerJoin(authSchema.user, eq(authSchema.user.id, authSchema.member.userId))
    .where(and(eq(authSchema.member.organizationId, input.tenantId), eq(authSchema.user.email, input.email.trim().toLowerCase())));
  return row?.role ?? null;
}

export { addOperator, type NewOperator } from "./operators.ts";
