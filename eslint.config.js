// Root ESLint config. The portability rule (PLAT-10) lives here: no cloud
// vendor SDK may be imported outside packages/adapters/*.
import js from "@eslint/js";
import tseslint from "typescript-eslint";

const CLOUD_SDKS = [
  "@azure/*", "@aws-sdk/*", "aws-sdk", "@google-cloud/*", "googleapis",
  "firebase", "firebase-admin", "@vercel/*", "@supabase/*",
];

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/dist/**", "**/.next/**", "deploy/compose/data/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [
          {
            group: CLOUD_SDKS,
            message: "Cloud vendor SDKs belong in packages/adapters/* only (PLAT-10). Use the adapter's interface.",
          },
          {
            group: ["maplibre-gl", "maplibre-gl/*", "pmtiles"],
            message: "The map library belongs in packages/adapters/map only (D-47). Use @tendline/adapter-map.",
          },
          {
            group: ["../../packages/*", "../../../packages/*", "../../apps/*", "../../../apps/*"],
            message: "Import other workspaces by package name (@tendline/...), never by relative path.",
          },
        ],
      }],
    },
  },
  {
    files: ["packages/adapters/**"],
    rules: { "no-restricted-imports": "off" },
  },
);
