// English and Spanish strings, with each tenant's terminology layered on top
// (TEN-04): the navigation keys (navigation.md §12) and the words for every
// fixed list in @tendline/contracts (terms.ts).

import type { Localized } from "@tendline/contracts";

export type Lang = "en" | "es";

export { possessive } from "./possessive.ts";
export { indexToolbar, type IndexToolbarWords } from "./index-toolbar.ts";
export { overlayWords, type OverlayWords } from "./overlays.ts";
export { crisisCallWords, type CrisisCallWords } from "./crisis-call.ts";
export { usageWords, type UsageWords } from "./usage.ts";
export { milesSource, milesText, visitCostsTitle, visitCostWords, type VisitCostWords } from "./visit-costs.ts";
export { listPageWords, type ListPageWords } from "./list-page.ts";
export { homeParts, type HomeWords } from "./home-parts.ts";
export { wizardParts, type WizardWords } from "./wizard-parts.ts";
export { todayBoardWords, type TodayBoardWords } from "./today-board.ts";
export { fileDropWords, type FileDropWords } from "./file-drop.ts";
export { courseBuilderWords, type CourseBuilderWords } from "./course-builder.ts";
export { domainSetupWords, type DomainSetupWords } from "./domain-setup.ts";
export { pausedAgencyWords, type PausedAgencyWords } from "./paused-agency.ts";
export { appUpdatedWords, type AppUpdatedWords } from "./app-updated.ts";
export { releasePlaceName, whatsNewWords, type WhatsNewWords } from "./whats-new.ts";
export { aiPackWords, type AiPackWords } from "./ai-pack.ts";
export { submitImpactWords, type SubmitImpactWords } from "./submit-impact.ts";
export { callForHelpWords, planVersion, type CallForHelpWords } from "./call-for-help.ts";
export { hoursWords, timeKindName, timeOffKindName, type HoursWords } from "./hours.ts";
export { calendarSyncWords, type CalendarSyncWords } from "./calendar-sync.ts";

/** A course's words in this language; English when there is no Spanish. */
export function localize(text: Localized, lang: Lang): string {
  return (lang === "es" && text.es) || text.en;
}

/** The locale each language formats dates and numbers in. */
export const LOCALES: Record<Lang, string> = { en: "en-US", es: "es-US" };

/** A tenant's overrides: { "<key>": { en, es } }, from tenants/<slug>/branding. */
export type Terminology = Record<string, { en: string; es: string }>;

const nav = {
  en: {
    main: "Main",
    today: "Today",
    approvals: "Service logs",
    approvalsCount: "need review",
    myTraining: "My training",
    myTrainingCount: "to finish",
    notices: "Notices",
    noticesCount: "unread",
    library: "News and library",
    /** The phone dock's one-line label for the same place (navigation.md §11). */
    libraryDock: "News",
    libraryCount: "waiting for you",
    tasks: "Tasks",
    tasksCount: "overdue or due today",
    incidents: "Incidents",
    incidentsCount: "waiting for your review",
    conversations: "Team messages",
    conversationsDock: "Chat",
    conversationsCount: "unread",
    caseload: "Caseload",
    referrals: "Referrals",
    referralsCount: "due within a day",
    messages: "Messages",
    messagesCount: "waiting",
    clients: "Individuals",
    authorizations: "Authorizations",
    authorizationsCount: "to renew",
    regionalCenters: "Regional Centers",
    services: "Services",
    communityPartners: "Community partners",
    visits: "Visits",
    clinicalNotes: "Clinical notes",
    plans: "Plans",
    operations: "Operations",
    crisis: "Crisis line",
    staff: "Staff",
    staffCount: "people with credentials to renew",
    directory: "Directory",
    calendar: "Calendar",
    training: "Training",
    billing: "Billing",
    billingCount: "visits on hold",
    reports: "Reports",
    time: "Time and mileage",
    timeCount: "to approve",
    timeOff: "Time off",
    timeOffCount: "to decide",
    pinned: "Pinned individuals",
    collapse: "Collapse sidebar",
    expand: "Expand sidebar",
    search: "Search…",
    switchAgency: "Switch agency",
    settings: "Settings",
    /** D-104: the heading of the menu on the person's name in the sidebar. */
    you: "Your settings",
    poweredBy: "Powered by",
    close: "Close",
    more: "More",
    goTo: "Go to",
    /** D-147: the search palette's heading over actions such as "Add service". */
    doThis: "Do",
    searchPlaceholder: "Search individuals, staff or pages",
    searchEmpty: "No matches. Try a last name or a UCI.",
    inactive: "Inactive",
    onCallUntil: "On call until",
    // The consultant app's own places (D-91).
    schedule: "Schedule",
    serviceLogs: "Service logs",
    individualNotes: "Clinical notes",
    notesDock: "Notes",
    serviceLogsCount: "to submit",
    crisisDock: "Crisis",
    team: "Team",
    myJob: "My job",
    timeAndMileage: "Time and mileage",
    timeAndExpenses: "Time and expenses",
    mySupervision: "My supervision",
    visitUnderWay: "Visit under way",
    sessionUnderWay: "Session under way",
    fieldSearchPlaceholder: "Search individuals, centers, staff or pages",
    fieldSearchEmpty: "No matches. Try a last name.",
  },
  es: {
    main: "Principal",
    today: "Hoy",
    approvals: "Registros de servicio",
    approvalsCount: "por revisar",
    myTraining: "Mi capacitación",
    myTrainingCount: "por terminar",
    notices: "Avisos",
    noticesCount: "sin leer",
    library: "Noticias y biblioteca",
    libraryDock: "Noticias",
    libraryCount: "le esperan",
    tasks: "Tareas",
    tasksCount: "vencidas o para hoy",
    incidents: "Incidentes",
    incidentsCount: "esperan su revisión",
    conversations: "Mensajes del equipo",
    conversationsDock: "Chat",
    conversationsCount: "sin leer",
    caseload: "Casos",
    referrals: "Referidos",
    referralsCount: "vencen en un día",
    messages: "Mensajes",
    messagesCount: "en espera",
    clients: "Personas",
    authorizations: "Autorizaciones",
    authorizationsCount: "por renovar",
    regionalCenters: "Centros Regionales",
    services: "Servicios",
    communityPartners: "Socios comunitarios",
    visits: "Visitas",
    clinicalNotes: "Notas clínicas",
    plans: "Planes",
    operations: "Operaciones",
    crisis: "Línea de crisis",
    staff: "Personal",
    staffCount: "personas con credenciales por renovar",
    directory: "Directorio",
    calendar: "Calendario",
    training: "Capacitación",
    billing: "Facturación",
    billingCount: "visitas retenidas",
    reports: "Informes",
    time: "Tiempo y millaje",
    timeCount: "por aprobar",
    timeOff: "Tiempo libre",
    timeOffCount: "por decidir",
    pinned: "Personas fijadas",
    collapse: "Contraer barra lateral",
    expand: "Expandir barra lateral",
    search: "Buscar…",
    switchAgency: "Cambiar de agencia",
    settings: "Configuración",
    you: "Su configuración",
    poweredBy: "Con la tecnología de",
    close: "Cerrar",
    more: "Más",
    goTo: "Ir a",
    doThis: "Hacer",
    searchPlaceholder: "Buscar personas, personal o páginas",
    searchEmpty: "Sin resultados. Pruebe un apellido o un UCI.",
    inactive: "Inactivo",
    onCallUntil: "De guardia hasta",
    schedule: "Horario",
    serviceLogs: "Registros de servicio",
    individualNotes: "Notas clínicas",
    notesDock: "Notas",
    serviceLogsCount: "por enviar",
    crisisDock: "Crisis",
    team: "Equipo",
    myJob: "Mi trabajo",
    timeAndMileage: "Tiempo y millaje",
    timeAndExpenses: "Tiempo y gastos",
    mySupervision: "Mi supervisión",
    visitUnderWay: "Visita en curso",
    sessionUnderWay: "Sesión en curso",
    fieldSearchPlaceholder: "Buscar personas, centros, personal o páginas",
    fieldSearchEmpty: "Sin resultados. Pruebe un apellido.",
  },
} as const satisfies Record<Lang, Record<string, string>>;

export type NavKey = keyof (typeof nav)["en"];

/** A navigation string in `lang`, replaced by the tenant's own word when it has one for `key`. */
export function navText(key: NavKey, lang: Lang, terminology: Terminology = {}): string {
  return terminology[key]?.[lang] ?? nav[lang][key];
}

export const NAV_KEYS = Object.keys(nav.en) as NavKey[];
/** TEN-04: the sidebar pages an agency can give its own name, in the sidebar's order. */
export const TERM_KEYS = ["today", "notices", "library", "visits", "clinicalNotes", "myTraining", "referrals", "clients", "plans", "crisis", "staff", "training", "billing", "reports", "settings"] as const satisfies readonly NavKey[];
export type TermKey = (typeof TERM_KEYS)[number];
/** The longest name an agency can give a page, so the sidebar still fits. */
export const TERM_MAX = 32;
export const navStrings = nav;

export { terms, type Terms } from "./terms.ts";
export { siteWords, type SiteWords } from "./site.ts";
export { authWords, type AuthApp, type AuthWords } from "./auth.ts";
export { crisisFrameWords, type CrisisFrameWords, type CrisisKeep } from "./crisis-frame.ts";
export { portalWords, type PortalWords } from "./portal.ts";
export { certificateWords, type CertificateWords } from "./certificate.ts";
export { planPdfWords, type PlanPdfWords } from "./plan-pdf.ts";
export { goalsPdfWords, type GoalsPdfWords } from "./goals-pdf.ts";
export { visitFormWords, type VisitFormWords } from "./visit-form.ts";
export { logFieldLabel, logPlaceText, logTemplateText, visitPlaceText } from "./service-log-fields.ts";
export { serviceLogPdfWords, type ServiceLogPdfWords } from "./service-log-pdf.ts";
export { fieldWords, fieldFormat, type FieldWords, type FieldFormat } from "./field/index.ts";
export { staffWords, staffFormat, type StaffWords, type StaffFormat } from "./staff/index.ts";
export { consoleWords, type ConsoleWords } from "./console.ts";
export { mailWords, type MailWords } from "./mail.ts";
