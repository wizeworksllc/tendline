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
} as const;

export type Login = { name: string; app: "staff" | "field" | "console"; email: string } | { name: string; app: "portal"; email: string };

export const LOGINS = {
  owner: { name: "owner", app: "staff", email: "renata.alvarez@demo.example.org" },
  consultant: { name: "consultant", app: "field", email: "nhia.vue@demo.example.org" },
  family: { name: "family", app: "portal", email: "family.alvarado@example.test" },
  operator: { name: "operator", app: "console", email: "casey@ops.tendline.test" },
} as const satisfies Record<string, Login>;

export type LoginName = keyof typeof LOGINS;

/** The two-step logins: their keys are kept in .auth/keys.json between runs. */
export const TWO_STEP: readonly LoginName[] = ["owner", "consultant", "operator"];

/** Saved sign-ins. A stack of your own keeps its own (E2E_AUTH_DIR), so the shared ones stay as they are. */
export const AUTH_DIR = process.env.E2E_AUTH_DIR ?? ".auth";
export const stateFile = (name: LoginName) => `${AUTH_DIR}/${name}.json`;
export const KEYS_FILE = `${AUTH_DIR}/keys.json`;
export const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";
