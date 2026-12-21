// Where the tests go and who they sign in as. Synthetic people only, from the
// dev seed (pnpm --filter @tendline/auth dev-logins). The demo agency is the
// second brand, so these screens also check white-label (TEN-03).

// An app run from a branch on its own port can stand in for the shared one: E2E_STAFF_ORIGIN and the others.
export const ORIGINS = {
  staff: process.env.E2E_STAFF_ORIGIN ?? "http://app.demo.localhost:3000",
  field: process.env.E2E_FIELD_ORIGIN ?? "http://field.demo.localhost:3001",
  site: process.env.E2E_SITE_ORIGIN ?? "http://demo.localhost:3002",
  // Only T&K has portal contacts in the seed.
  portal: process.env.E2E_PORTAL_ORIGIN ?? "http://portal.tk.localhost:3003",
  console: process.env.E2E_CONSOLE_ORIGIN ?? "http://console.localhost:3004",
  // T&K's staff app: the portal flow needs staff of the agency whose family signs.
  staffTk: process.env.E2E_STAFF_TK_ORIGIN ?? "http://app.tk.localhost:3000",
  // T&K's consultant app: only T&K's seed has FBS plans with target behaviors (VISIT-08).
  fieldTk: process.env.E2E_FIELD_TK_ORIGIN ?? "http://field.tk.localhost:3001",
} as const;

/** A login signs in at its app's origin, or at `origin` when it belongs to another agency. */
export type Login = { name: string; app: "staff" | "field" | "console"; email: string; origin?: string } | { name: string; app: "portal"; email: string };

export const LOGINS = {
  owner: { name: "owner", app: "staff", email: "renata.alvarez@demo.example.org" },
  consultant: { name: "consultant", app: "field", email: "nhia.vue@demo.example.org" },
  family: { name: "family", app: "portal", email: "family.alvarado@example.test" },
  operator: { name: "operator", app: "console", email: "casey@ops.tendline.test" },
  // The demo agency's Operations person, told to reprint a card after a check-in by hand (flow 2, VISIT-05).
  operations: { name: "operations", app: "staff", email: "daniela.ortiz@demo.example.org" },
  // Nhia Vue's supervisor, who reviews her flagged visits (flows 2 and 3).
  bcba: { name: "bcba", app: "staff", email: "priya.natarajan@demo.example.org" },
  // T&K's BCBA of the Alvarado family's client and of Tou Yang, who sends plans to sign (flow 9) and books a visit (flow 2).
  tkBcba: { name: "tkBcba", app: "staff", email: "tomas.herrera@tk.example.org", origin: ORIGINS.staffTk },
  // A T&K consultant on Tou Yang's team, who counts behaviors at a visit (flow 2, VISIT-08).
  tkConsultant: { name: "tkConsultant", app: "field", email: "harpreet.mann@tk.example.org", origin: ORIGINS.fieldTk },
} as const satisfies Record<string, Login>;

export type LoginName = keyof typeof LOGINS;

/** The two-step logins: their keys are kept in .auth/keys.json between runs. */
export const TWO_STEP: readonly LoginName[] = ["owner", "consultant", "operator", "operations", "bcba", "tkBcba", "tkConsultant"];

/** Where a login signs in. */
export const originOf = (login: Login): string => ("origin" in login && login.origin) || ORIGINS[login.app];

/** Saved sign-ins. A stack of your own keeps its own (E2E_AUTH_DIR), so the shared ones stay as they are. */
export const AUTH_DIR = process.env.E2E_AUTH_DIR ?? ".auth";
export const stateFile = (name: LoginName) => `${AUTH_DIR}/${name}.json`;
export const KEYS_FILE = `${AUTH_DIR}/keys.json`;
export const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";

/** The API the dev servers use. Node reaches it by its IP; the agency comes from the forwarded host (TEN-02). */
export const API = process.env.FLOW_API_URL ?? "http://127.0.0.1:4000/api/v1";
