// The staff app's words, English and Spanish (NAV-12). One file per part of
// the app; each part's Spanish is typed against its English, so a missing or
// extra word fails the typecheck. Value lists (statuses, services, roles)
// come from terms(); dates, times and amounts from staffFormat().
import type { Lang } from "../index.ts";
import { clients } from "./clients.ts";
import { clinical } from "./clinical.ts";
import { clinicalNotes } from "./notes.ts";
import { frame } from "./frame.ts";
import { office } from "./office.ts";
import { people } from "./people.ts";
import { dataImport } from "./data-import.ts";
import { authorizations } from "./authorizations.ts";
import { calendar } from "./calendar.ts";
import { settings } from "./settings.ts";
import { shared } from "./shared.ts";
import { visits } from "./visits.ts";
import { work } from "./work.ts";
import { serviceLogs } from "./service-logs.ts";
import { quality } from "./quality.ts";
import { chat } from "./chat.ts";
import { tasks as taskView } from "../field/tasks.ts";

const pick = (lang: Lang) => ({
  ...frame[lang],
  /** Helpers and components that many screens share. */
  shared: shared[lang],
  /** Settings. */
  settings: settings[lang],
  /** Clients, referrals, documents and plans. */
  clients: clients[lang],
  /** Visits, staff, training, Today, notices, approvals and the sign-in pages. */
  visits: visits[lang],
  /** Billing, reports, crisis line, library and expenses. */
  office: office[lang],
  /** Staff documents, onboarding and offboarding, and the directory (STAFF-05 to STAFF-07). */
  people: people[lang],
  /** Service logs and their templates (D-146). */
  serviceLogs: serviceLogs[lang],
  /** Clinical notes (VISIT-36, D-169). */
  clinicalNotes: clinicalNotes[lang],
  /** The list of authorizations (AUTH-08, D-171). */
  authorizations: authorizations[lang],
  /** Tasks between staff. */
  work: work[lang],
  /** Clinical work from the scope brief (D-68): report deadlines, goals, supervision. */
  clinical: clinical[lang],
  /** Settings: Import (PLAT-13). */
  dataImport: dataImport[lang],
  /** The company calendar (CONTENT-09). */
  calendar: calendar[lang],
  /** Incidents and corrective actions (QA-01 to QA-04). */
  quality: quality[lang],
  /** Team messages (MSG-01 to MSG-04). */
  chat: chat[lang],
  /** D-137: the shared Tasks page's words, the same as the consultant app's. */
  taskView: taskView[lang],
});

export type StaffWords = ReturnType<typeof pick>;

const all: Record<Lang, StaffWords> = { en: pick("en"), es: pick("es") };

/** Every staff-app word in `lang`. */
export const staffWords = (lang: Lang): StaffWords => all[lang];

export { staffFormat, type StaffFormat } from "./format.ts";
