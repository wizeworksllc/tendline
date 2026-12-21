// MKT-08 (D-115): the release notes marked for the website. Read when the site
// is built: the page only changes with a release.
import { resolve } from "node:path";
import { loadReleases, websiteReleases } from "@tendline/releases";
import type { ReleaseNote } from "@tendline/contracts";
import { whatsNewWords } from "@tendline/i18n";

const words = whatsNewWords("en");

/** The notes folder, from the app's own folder, where Next.js and the tests run. */
export const siteReleases = () => websiteReleases(loadReleases(resolve(process.cwd(), "../../packages/releases/notes")).released);

/** "Office app", or "Office app, Consultant app" for a change in both. */
export const appsOf = (n: ReleaseNote) => (["staff", "field", "portal"] as const).filter((a) => n.apps[a]).map((a) => words.app[a]).join(", ");
