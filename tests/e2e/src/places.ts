// Where the tests go and who they sign in as. Synthetic people only, from the
// dev seed (pnpm --filter @tendline/auth dev-logins). The demo agency is the
// second brand, so these screens also check white-label (TEN-03).

export const ORIGINS = {
  staff: "http://app.demo.localhost:3000",
  field: "http://field.demo.localhost:3001",
  site: "http://demo.localhost:3002",
  // Only T&K has portal contacts in the seed.
  portal: "http://portal.tk.localhost:3003",
  console: "http://console.localhost:3004",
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

export const stateFile = (name: LoginName) => `.auth/${name}.json`;
export const KEYS_FILE = ".auth/keys.json";
export const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";
