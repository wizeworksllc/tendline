// REL-18 (D-115): What's new in the office app, the consultant app and on
// tendline.app. The notes themselves are in @tendline/releases, in both languages.
import type { ReleaseApp, ReleaseNoteKind, ReleasePlace } from "@tendline/contracts";
import { navText, type Lang, type NavKey, type Terminology } from "./index.ts";

export interface WhatsNewWords {
  title: string;
  lede: string;
  /** Names the two tabs for a screen reader. */
  /** The filter that picks For you or Every change (D-159). */
  show: string;
  forYou: string;
  every: string;
  unread: string;
  /** Read out after the count on the menu item: "4 not read". */
  countLabel: string;
  version: (version: string) => string;
  kind: Record<Exclude<ReleaseNoteKind, "internal">, string>;
  app: Record<Exclude<ReleaseApp, "console">, string>;
  /** The toast after a release. */
  updatedTitle: string;
  updatedText: (count: number) => string;
  see: string;
  noneTitle: string;
  noneText: string;
  /** Under For you, when the releases so far changed nothing this person uses. */
  noneForYouText: string;
}

const en: WhatsNewWords = {
  title: "What’s new",
  lede: "What changed in Tendline, newest first.",
  show: "Which changes",
  forYou: "For you",
  every: "Every change",
  unread: "Unread",
  countLabel: "not read",
  version: (v) => `Version ${v}`,
  kind: { new: "New", changed: "Changed", fixed: "Fixed" },
  app: { staff: "Office app", field: "Consultant app", portal: "Family portal" },
  updatedTitle: "Tendline was updated",
  updatedText: (n) => (n === 1 ? "1 change is for you." : `${n} changes are for you.`),
  see: "See changes",
  noneTitle: "Nothing new yet",
  noneText: "The next changes to Tendline show here.",
  noneForYouText: "Changes to the pages you use show here. Every change lists the rest.",
};

const es: WhatsNewWords = {
  title: "Novedades",
  lede: "Lo que cambió en Tendline, lo más nuevo primero.",
  show: "Qué cambios",
  forYou: "Para usted",
  every: "Todos los cambios",
  unread: "Sin leer",
  countLabel: "sin leer",
  version: (v) => `Versión ${v}`,
  kind: { new: "Nuevo", changed: "Cambio", fixed: "Corregido" },
  app: { staff: "App de la oficina", field: "App de consultores", portal: "Portal familiar" },
  updatedTitle: "Tendline se actualizó",
  updatedText: (n) => (n === 1 ? "1 cambio es para usted." : `${n} cambios son para usted.`),
  see: "Ver cambios",
  noneTitle: "Todavía no hay novedades",
  noneText: "Los próximos cambios de Tendline aparecen aquí.",
  noneForYouText: "Aquí aparecen los cambios de las páginas que usted usa. Los demás están en Todos los cambios.",
};

export function whatsNewWords(lang: Lang): WhatsNewWords {
  return lang === "es" ? es : en;
}

/** The pages the menu has a name for, which an agency may have changed (TEN-04). */
const NAV: Partial<Record<ReleasePlace, NavKey>> = {
  authorizations: "authorizations",
  billing: "billing",
  clients: "clients",
  communityPartners: "communityPartners",
  conversations: "conversations",
  crisis: "crisis",
  incidents: "incidents",
  individualNotes: "individualNotes",
  referrals: "referrals",
  regionalCenters: "regionalCenters",
  reports: "reports",
  sessionNotes: "serviceLogs",
  services: "services",
  settings: "settings",
  tasks: "tasks",
  time: "time",
  timeOff: "timeOff",
  today: "today",
  training: "training",
  visits: "visits",
};

/** The pages under Billing, which the menu does not name. */
const UNDER_BILLING = {
  customers: { en: "Customers", es: "Clientes de pago" },
  payroll: { en: "Payroll", es: "Nómina" },
  privatePay: { en: "Private pay", es: "Pago privado" },
} as const satisfies Partial<Record<ReleasePlace, Record<Lang, string>>>;

/** The name of the page a note opens, as this agency's menu says it. */
export function releasePlaceName(place: ReleasePlace, lang: Lang, terminology: Terminology = {}): string {
  const key = NAV[place];
  return key ? navText(key, lang, terminology) : UNDER_BILLING[place as keyof typeof UNDER_BILLING][lang];
}
