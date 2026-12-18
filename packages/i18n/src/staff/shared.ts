// The staff app's shared words, English and Spanish (NAV-12): the helpers in
// apps/staff/lib and the components in apps/staff/components that many
// screens use. Values arrive already formatted (times, days, amounts, units),
// so each language only orders the words around them.
import type { PrivatePayUnit, ServiceUnit } from "@tendline/contracts";

const en = {
  /** When something happens, around a time or day already formatted. */
  when: {
    todayAt: (time: string) => `Today ${time}`,
    tomorrowAt: (time: string) => `Tomorrow ${time}`,
    today: (time: string) => `Today, ${time}`,
    yesterday: (time: string) => `Yesterday, ${time}`,
    timeToday: (time: string) => `${time} today`,
    timeTomorrow: (time: string) => `${time} tomorrow`,
    /** A deadline at exactly midnight: the end of the day before. */
    endOfToday: "the end of today",
    endOfTomorrow: "the end of tomorrow",
    endOf: (day: string) => `the end of ${day}`,
  },
  /** VISIT-01, VISIT-04: where a visit stands and why it was flagged. */
  visit: {
    notCheckedIn: "No check-in",
    detail: {
      outsideRadius: (meters: number, radius: number) =>
        `Checked in ${meters} m from the address on file. The radius for this address is ${radius} m.`,
      lowAccuracy: (meters: number) => `The phone reported its location to within ${meters} m. Under 100 m is needed to check the address.`,
      offSchedule: (by: string, late: boolean) => `Checked in ${by} ${late ? "after" : "before"} the scheduled start.`,
      durationUnusual: (lasted: string, from: string, to: string) =>
        `The visit lasted ${lasted}. A visit booked for this long usually lasts ${from} to ${to}.`,
      clockSkew: (by: string, ahead: boolean) => `The phone's clock was ${by} ${ahead ? "ahead" : "behind"}.`,
      milesNoRoad: (claimed: string) => `Claimed ${claimed} where no road distance could be worked out.`,
      milesRoad: (claimed: string, workedOut: string) => `Claimed ${claimed}. The road distance worked out was ${workedOut}.`,
      noLocation: "The phone did not share its location, so the address could not be checked.",
      noAddressPoint: "The client's address is not on the map yet, so the location could not be checked.",
      unitsOver: (units: string) => `This visit would use ${units} past the authorization.`,
    },
    reason: {
      outsideRadius: (meters: number) => `Checked in ${meters} m from the address`,
      lowAccuracy: (meters: number) => `Location only known to within ${meters} m`,
      offSchedule: (by: string, late: boolean) => `Started ${by} ${late ? "late" : "early"}`,
      durationUnusual: (longer: boolean, from: string, to: string) => `${longer ? "Longer" : "Shorter"} than usual (usually ${from} to ${to})`,
      unitsOver: (units: string) => `Would use ${units} past the authorization`,
    },
    note: {
      radius: (meters: number) => `The radius for this address is ${meters} m.`,
      accuracy: "Under 100 m is needed to check the address.",
      lasted: (lasted: string) => `The visit lasted ${lasted}.`,
      manual: "A manual check-in is always reviewed. The reason given is under Checks.",
    },
  },
  /** CLIENT-02: plans. */
  plan: {
    draftReview: "In review",
    readyForYou: "Your review",
    /** D-62: the badge says "In review"; who has it shows in the row's last-change column. */
    withReviewer: (name: string, day: string) => `With ${name} since ${day}`,
    reviewFrom: (name: string | null, day: string) => (name ? `From ${name}, ${day}` : `Asked ${day}`),
    review: "Review",
    /** CLIENT-02, PORTAL-03: a portal signer asked for a change. */
    changesBy: "Changes asked",
    seeComment: "See comment",
    waiting: (n: number) => `${n} to sign`,
    reviewOverdue: "Review overdue",
    /** D-62: a badge is one or two words; the date shows in the row's last-change column. */
    reviewDue: "Review due",
    reviewBy: (day: string) => `Review by ${day}`,
    continue: "Continue",
    recordSignatures: "Record signatures",
    startReview: "Start review",
    open: "Open",
    sent: (day: string) => `Sent ${day}`,
    finalSince: (day: string) => `Final since ${day}`,
    editedToday: (time: string) => `Edited today, ${time}`,
    edited: (day: string) => `Edited ${day}`,
    signatures: (signed: number, total: number) => `${signed} of ${total}`,
    noneListed: "None listed",
  },
  /** BILL-01 to BILL-07: a center's month, held visits and private-pay invoices. */
  billing: {
    paidShort: (short: string) => `${short} short`,
    /** D-62: badge words. The date or amount rides beside the badge as small text. */
    partPaid: "Part paid",
    /** The ellipsis button that holds a header's rare actions (Void, Delete, Make inactive). */
    owed: (amount: string) => `${amount} owed`,
    awaitingPayment: "Awaiting payment",
    needsSample: "Needs sample",
    nothingToBill: "Nothing billable",
    someHeld: "Some held",
    draft: "Draft",
    held: {
      sentBack: "Sent back to the consultant. It bills once it is approved.",
      waiting: "Waiting for review. It bills once it is approved.",
      reviewerFixes: "The consultant's supervisor reviews it.",
      officeSetsRates: "An Owner or Operations manager sets rates.",
      authEnded: (auth: string, day: string) => `Authorization ${auth} ended ${day}`,
      authStarts: (auth: string, day: string) => `Authorization ${auth} starts ${day}`,
      overUnits: (auth: string) => `Over the units on authorization ${auth}. Ask the Regional Center for more units.`,
      noRate: (day: string) => `No rate is set for this service on ${day}`,
      afterEntry: "Approved after the month was entered. Add it in eBilling as a correction.",
      openVisit: "Open visit",
      reviewVisit: "Review visit",
      fixAuthorization: "Fix authorization",
      openClient: "Open client",
      setRate: "Set the rate",
    },
    invoice: (n: number) => `Invoice ${n}`,
    invoiceDraft: "Draft",
    quantity: (n: string, unit: PrivatePayUnit, one: boolean) =>
      `${n} ${{ hour: one ? "hour" : "hours", session: one ? "session" : "sessions" }[unit]}`,
    draftNotIssued: "Draft",
    overdueSince: (day: string) => `Overdue since ${day}`,
    overdue: "Overdue",
    since: (day: string) => `since ${day}`,
    dueWord: "Due",
    void: "Void",
  },
  /** STAFF-02: credentials. */
  credential: {
    notOnFile: "Missing",
    expired: "Expired",
    /** D-62: the badge is one word; when it happens reads beside it. */
    expiring: "Expiring",
    ago: (days: number) => (days === 1 ? "yesterday" : `${days} days ago`),
    inDays: (days: number) => (days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`),
    current: "Current",
    allCurrent: "Current",
    someCredential: "A credential",
  },
  /** AUTH-01: an authorization today. */
  authorization: {
    ended: "Ended",
    notStarted: "Not started",
    renewalRequested: "Renewal requested",
    endsToday: "Ends today",
    endsIn: (days: number) => `Ends in ${days} ${days === 1 ? "day" : "days"}`,
    inEffect: "In effect",
  },
  /** PAY-01: pay periods. */
  payroll: {
    /** D-62: badge words; the date rides beside the badge as small text. */
    exported: "Exported",
    ready: "Ready",
    open: "Open",
    until: (day: string) => `until ${day}`,
  },
  /** CRISIS-01 to CRISIS-04: shifts, calls and follow-ups. */
  crisis: {
    span: (from: string, to: string) => `${from} – ${to}`,
    /** The second line of a roster card: "to Tue 8 AM". */
    until: (to: string) => `to ${to}`,
    weekSameMonth: (month: string, first: string, last: string) => `${month} ${first} to ${last}`,
    weekTwoMonths: (first: string, last: string) => `${first} to ${last}`,
    /** "Dec 7", from the month and day already formatted. */
    monthDay: (month: string, day: string) => `${month} ${day}`,
    handoffs: (time: string) => `Handoffs at ${time}`,
    done: (kind: string) => `${kind} done`,
  },
  /** REF-04: the 24-hour answer clock. */
  referral: {
    answeredLate: (took: string, late: string) => `Answered in ${took}, ${late} late`,
    answered: (took: string) => `Answered in ${took}`,
    overdue: (by: string) => `Overdue by ${by}`,
    left: (left: string) => `${left} left to respond`,
  },
  /** DASH-02: reports. */
  report: {
    monthToDate: (month: string) => `${month} to date`,
    days: (n: number) => `${n} days`,
  },
  /** AUTH-03: "26.5 of 40 h", "48 of 120 units". */
  unitsOf: (used: string, authorized: string, unit: ServiceUnit) =>
    `${used} of ${authorized} ${{ "15min": "units", hour: "h", day: "days", visit: "visits" }[unit]}`,
  /** AUTH-03: the same with "used", where no column heading says so: "32 of 160 units used" (DASH-01). */
  unitsUsedOf: (used: string, authorized: string, unit: ServiceUnit) =>
    `${used} of ${authorized} ${{ "15min": "units", hour: "h", day: "days", visit: "visits" }[unit]} used`,
  /** AUTH-03: units used past the authorization, which are not billable under it. */
  unitsOver: (over: string, unit: ServiceUnit) => `${over} ${{ "15min": "units", hour: "h", day: "days", visit: "visits" }[unit]} over`,
  /** In a narrow column, after "123 of 96 units", which already names the unit. */
  overShort: (over: string) => `${over} over`,
  /** What a scrolling row of filter pills holds; it names its scroll buttons ("Scroll filters forward"). */
  filterPills: "filters",
  /** D-26: a spreadsheet's clock when the device sent none. */
  agencyTime: "agency time",
  /** PLAT-07: the settings sub-menu. */
  settingsNav: {
    title: "Settings",
    groups: { you: "You", agency: "Agency", billing: "Billing", clinical: "Clinical", security: "Security" },
    pages: {
      profile: { label: "Profile", summary: "Your photo, your documents and your onboarding steps." },
      language: { label: "Language", summary: "The language you read Tendline in." },
      calendar: { label: "My calendar", summary: "Your visits, sessions and time off in your own Google or Microsoft 365 calendar." },
      "calendar-sync": { label: "Calendar sync", summary: "Whether staff may put their own work in their own calendar, and with which providers." },
      onboarding: { label: "Onboarding", summary: "The steps for someone who joins, and for someone who leaves." },
      "incident-kinds": { label: "Incident kinds", summary: "The kinds staff choose from when they report an incident." },
      import: { label: "Import", summary: "Bring in clients, contacts, staff and authorizations from a spreadsheet." },
      sidebar: { label: "Sidebar", summary: "Your pinned clients, and whether the sidebar shows them." },
      general: { label: "General", summary: "The agency's name, time zone, referral email and default language." },
      branding: { label: "Branding", summary: "Logos, colors, fonts and the support contact families see." },
      domains: { label: "Domains", summary: "Your web addresses, and the steps to connect your own." },
      website: { label: "Website", summary: "What the public website's footer shows: email, phone hours, tagline and BCBA certificate." },
      users: { label: "Users and roles", summary: "Who has a staff account, their roles, and what each role can do." },
      "regional-centers": { label: "Regional Centers", summary: "" },
      holidays: { label: "Holidays", summary: "" },
      mileage: { label: "Mileage", summary: "The mileage rate and how drive distance is measured." },
      "payroll-file": { label: "Payroll file", summary: "How the pay period file is laid out for the payroll system." },
      "time-kinds": { label: "Kinds of time", summary: "The work staff log outside visits, and the earning code each is paid under." },
      "time-off-kinds": { label: "Kinds of time off", summary: "The time off staff can ask for, and whether and how each is paid." },
      "note-templates": { label: "Note templates", summary: "Session note and document templates, per service." },
      "plan-templates": { label: "Plan templates", summary: "The sections, signers and review time of each kind of plan." },
      facilities: {
        label: "Facilities",
        summary: "Group homes, day programs and supported living sites, with the address check-in is measured against.",
      },
      "visit-verification": { label: "Visit verification", summary: "Check-in radius and the thresholds that flag a visit for review." },
      "report-deadlines": { label: "Report deadlines", summary: "When the writer of a clinical report and their supervisor hear it is due." },
      supervision: { label: "Supervision", summary: "The monthly supervision each consultant needs: a share of their hours and a number of meetings." },
      "audit-log": { label: "Audit log", summary: "" },
      "data-export": { label: "Data export", summary: "Every record and file the agency holds, as one download." },
      "record-retention": {
        label: "Record retention",
        summary: "How long a discharged client's records are kept, and which are held past their date.",
      },
    },
    arrives: (page: string, when: string) => `${page} arrives in ${when}`,
    requirement: "Requirement",
    notFound: "Not found",
  },
  /** Components. */
  form: {
    understand: "I understand. Save it anyway.",
    /** An empty calendar date field. */
    pickDate: "Pick a date",
  },
  uci: { show: "Show UCI", hide: "Hide UCI" },
  pager: {
    showing: (range: string, total: number) => `Showing ${range} of ${total}`,
    pages: "Pages",
  },
  pin: { pin: "Pin to sidebar", unpin: "Unpin" },
  /** PLAT-12: a staff member's, client's or facility's photo. */
  photo: {
    add: "Add photo",
    change: "Change photo",
    remove: "Remove photo",
    save: "Save photo",
    title: (name: string) => `Photo of ${name}`,
    text: "A JPEG, PNG or WebP photo at least 128 pixels wide and tall. It is cut square around the face and kept without the camera's details, such as where it was taken.",
    clientText: "Only staff who work with this client see it. It never shows in the family portal, an email or a notice.",
    staffText: "Everyone at the agency sees it in the staff directory.",
    drop: "Drop a photo here, or choose one",
    limits: "JPEG, PNG or WebP, up to 8 MB",
    uploading: (file: string) => `Uploading ${file}`,
    chooseFile: "Choose a photo first.",
    notFinished: "The photo was not saved. Try again.",
    checkConnection: "The photo did not reach Tendline. Check your connection and try again.",
    cancelUpload: "Cancel upload",
    /** Settings: Profile. */
    yours: "Your photo",
    yoursText: "Everyone at the agency sees it beside your name in the staff directory and on your staff record. Without one, your initials show.",
    noPerson: "Sign in as a staff member to add your own photo.",
  },
  removing: {
    working: "Working out what this changes…",
    failed: "What this changes could not be worked out. Try again.",
  },
  signIn: {
    noPassword: "No password yet",
    switchedOff: "Deactivated",
    twoStepOn: "Two-step on",
    twoStepNext: "Two-step at next sign-in",
  },
  /** TEN-10: the banner while Tendline support is in the agency. */
  support: {
    title: (operator: string, access: string, until: string) => `${operator}, Tendline support · ${access} until ${until}`,
    write: "read and change",
    read: "read only",
    recorded: "Everything you open or change is recorded under your name and shown to the agency's Owners.",
    leave: "Leave",
  },
  /** TEN-02: an address no agency owns. */
  unknownHost: {
    pageTitle: "Unknown address",
    title: "No agency uses this address",
    notLinked: "is not linked to an agency. Check the address, or ask your agency for the right one.",
    localAt: "On this computer, each agency is at",
    localSlug: ", where the slug is in its",
  },
  /** Local development with sign-in off, after the role in the sidebar. */
  signInOff: "sign-in off",
  /** An address with nothing behind it, or a record of another agency: the same answer, so nothing leaks. */
  missing: {
    title: "We couldn't find that page",
    text: "The link may be old, or the record is not in this agency.",
    home: "Go to Today",
  },
};

type Words = typeof en;

const es: Words = {
  when: {
    todayAt: (time) => `Hoy ${time}`,
    tomorrowAt: (time) => `Mañana ${time}`,
    today: (time) => `Hoy, ${time}`,
    yesterday: (time) => `Ayer, ${time}`,
    timeToday: (time) => `hoy, ${time}`,
    timeTomorrow: (time) => `mañana, ${time}`,
    endOfToday: "el final de hoy",
    endOfTomorrow: "el final de mañana",
    endOf: (day) => `el final del ${day}`,
  },
  visit: {
    notCheckedIn: "Sin llegada",
    detail: {
      outsideRadius: (meters, radius) =>
        `Registró la llegada a ${meters} m de la dirección registrada. El radio para esta dirección es de ${radius} m.`,
      lowAccuracy: (meters) => `El teléfono dio su ubicación con un margen de ${meters} m. Se necesitan menos de 100 m para revisar la dirección.`,
      offSchedule: (by, late) => `Registró la llegada ${by} ${late ? "después" : "antes"} de la hora programada.`,
      durationUnusual: (lasted, from, to) =>
        `La visita duró ${lasted}. Una visita programada por este tiempo suele durar de ${from} a ${to}.`,
      clockSkew: (by, ahead) => `El reloj del teléfono estaba ${by} ${ahead ? "adelantado" : "atrasado"}.`,
      milesNoRoad: (claimed) => `Se reclamaron ${claimed} sin una distancia por carretera calculada.`,
      milesRoad: (claimed, workedOut) => `Se reclamaron ${claimed}. La distancia por carretera calculada fue de ${workedOut}.`,
      noLocation: "El teléfono no compartió su ubicación, así que no se pudo revisar la dirección.",
      noAddressPoint: "La dirección del cliente aún no está en el mapa, así que no se pudo revisar la ubicación.",
      unitsOver: (units) => `Esta visita usaría ${units} más allá de la autorización.`,
    },
    reason: {
      outsideRadius: (meters) => `Llegada a ${meters} m de la dirección`,
      lowAccuracy: (meters) => `Ubicación con margen de ${meters} m`,
      offSchedule: (by, late) => `Empezó ${by} ${late ? "tarde" : "antes"}`,
      durationUnusual: (longer, from, to) => `${longer ? "Más larga" : "Más corta"} de lo normal (suele durar de ${from} a ${to})`,
      unitsOver: (units) => `Usaría ${units} más allá de la autorización`,
    },
    note: {
      radius: (meters) => `El radio para esta dirección es de ${meters} m.`,
      accuracy: "Se necesitan menos de 100 m para revisar la dirección.",
      lasted: (lasted) => `La visita duró ${lasted}.`,
      manual: "Un registro manual siempre se revisa. La razón dada está en Controles.",
    },
  },
  plan: {
    draftReview: "En revisión",
    readyForYou: "Su revisión",
    withReviewer: (name, day) => `Con ${name} desde el ${day}`,
    reviewFrom: (name, day) => (name ? `De ${name}, ${day}` : `Pedido el ${day}`),
    review: "Revisar",
    changesBy: "Cambios pedidos",
    seeComment: "Ver comentario",
    waiting: (n) => `Faltan ${n}`,
    reviewOverdue: "Revisión vencida",
    reviewDue: "Revisión próxima",
    reviewBy: (day) => `Revisar antes del ${day}`,
    continue: "Continuar",
    recordSignatures: "Registrar firmas",
    startReview: "Empezar revisión",
    open: "Abrir",
    sent: (day) => `Enviado el ${day}`,
    finalSince: (day) => `Final desde el ${day}`,
    editedToday: (time) => `Editado hoy, ${time}`,
    edited: (day) => `Editado el ${day}`,
    signatures: (signed, total) => `${signed} de ${total}`,
    noneListed: "Nadie en la lista",
  },
  billing: {
    paidShort: (short) => `Faltan ${short}`,
    partPaid: "Pago parcial",
    owed: (amount) => `se deben ${amount}`,
    awaitingPayment: "Pago pendiente",
    needsSample: "Falta muestra",
    nothingToBill: "Nada facturable",
    someHeld: "Con retenidas",
    draft: "Borrador",
    held: {
      sentBack: "Devuelta al consultor. Se factura cuando se apruebe.",
      waiting: "En espera de revisión. Se factura cuando se apruebe.",
      reviewerFixes: "Lo revisa el supervisor del consultor.",
      officeSetsRates: "Las tarifas las fija un Dueño o un gerente de Operaciones.",
      authEnded: (auth, day) => `La autorización ${auth} terminó el ${day}`,
      authStarts: (auth, day) => `La autorización ${auth} empieza el ${day}`,
      overUnits: (auth) => `Supera las unidades de la autorización ${auth}. Pida más unidades al Centro Regional.`,
      noRate: (day) => `No hay tarifa para este servicio el ${day}`,
      afterEntry: "Aprobada después de registrar el mes. Agréguela en eBilling como corrección.",
      openVisit: "Abrir visita",
      reviewVisit: "Revisar visita",
      fixAuthorization: "Corregir autorización",
      openClient: "Abrir cliente",
      setRate: "Fijar la tarifa",
    },
    invoice: (n) => `Factura ${n}`,
    invoiceDraft: "Borrador",
    quantity: (n, unit, one) => `${n} ${{ hour: one ? "hora" : "horas", session: one ? "sesión" : "sesiones" }[unit]}`,
    draftNotIssued: "Borrador",
    overdueSince: (day) => `Vencida desde el ${day}`,
    overdue: "Vencida",
    since: (day) => `desde el ${day}`,
    dueWord: "Vence",
    void: "Anulada",
  },
  credential: {
    notOnFile: "Falta",
    expired: "Vencida",
    expiring: "Por vencer",
    ago: (days) => (days === 1 ? "ayer" : `hace ${days} días`),
    inDays: (days) => (days === 0 ? "hoy" : days === 1 ? "mañana" : `en ${days} días`),
    current: "Vigente",
    allCurrent: "Vigentes",
    someCredential: "Una credencial",
  },
  authorization: {
    ended: "Terminada",
    notStarted: "Sin empezar",
    renewalRequested: "Renovación pedida",
    endsToday: "Termina hoy",
    endsIn: (days) => `Termina en ${days} ${days === 1 ? "día" : "días"}`,
    inEffect: "Vigente",
  },
  payroll: {
    exported: "Exportado",
    ready: "Listo",
    open: "Abierto",
    until: (day) => `hasta el ${day}`,
  },
  crisis: {
    span: (from, to) => `${from} – ${to}`,
    until: (to) => `hasta ${to}`,
    weekSameMonth: (month, first, last) => `${first} al ${last} de ${month}`,
    weekTwoMonths: (first, last) => `${first} al ${last}`,
    monthDay: (month, day) => `${day} ${month}`,
    handoffs: (time) => `Cambio de turno a las ${time}`,
    done: (kind) => `${kind} hecha`,
  },
  referral: {
    answeredLate: (took, late) => `Respondido en ${took}, ${late} tarde`,
    answered: (took) => `Respondido en ${took}`,
    overdue: (by) => `Vencido por ${by}`,
    left: (left) => `Quedan ${left} para responder`,
  },
  report: {
    monthToDate: (month) => `${month} hasta hoy`,
    days: (n) => `${n} días`,
  },
  unitsOf: (used, authorized, unit) =>
    `${used} de ${authorized} ${{ "15min": "unidades", hour: "h", day: "días", visit: "visitas" }[unit]}`,
  unitsUsedOf: (used, authorized, unit) =>
    `${used} de ${authorized} ${{ "15min": "unidades usadas", hour: "h usadas", day: "días usados", visit: "visitas usadas" }[unit]}`,
  unitsOver: (over, unit) => `${over} ${{ "15min": "unidades", hour: "h", day: "días", visit: "visitas" }[unit]} de más`,
  overShort: (over) => `${over} de más`,
  filterPills: "filtros",
  agencyTime: "hora de la agencia",
  settingsNav: {
    title: "Configuración",
    groups: { you: "Usted", agency: "Agencia", billing: "Facturación", clinical: "Clínica", security: "Seguridad" },
    pages: {
      profile: { label: "Perfil", summary: "Su foto, sus documentos y sus pasos de incorporación." },
      calendar: { label: "Mi calendario", summary: "Sus visitas, sesiones y tiempo libre en su propio calendario de Google o Microsoft 365." },
      "calendar-sync": { label: "Sincronizar calendarios", summary: "Si el personal puede poner su propio trabajo en su propio calendario, y con qué proveedores." },
      language: { label: "Idioma", summary: "El idioma en que lee Tendline." },
      onboarding: { label: "Incorporación", summary: "Los pasos para quien se incorpora y para quien se va." },
      "incident-kinds": { label: "Tipos de incidente", summary: "Los tipos que el personal elige al reportar un incidente." },
      import: { label: "Importar", summary: "Traiga clientes, contactos, personal y autorizaciones desde una hoja de cálculo." },
      sidebar: { label: "Barra lateral", summary: "Sus clientes fijados, y si la barra lateral los muestra." },
      general: { label: "General", summary: "El nombre de la agencia, su zona horaria, el correo de referidos y el idioma predeterminado." },
      branding: { label: "Marca", summary: "Logotipos, colores, fuentes y el contacto de ayuda que ven las familias." },
      domains: { label: "Dominios", summary: "Sus direcciones web y los pasos para conectar la suya." },
      website: {
        label: "Sitio web",
        summary: "Lo que muestra el pie del sitio web público: correo, horario telefónico, lema y certificado de BCBA.",
      },
      users: { label: "Usuarios y roles", summary: "Quién tiene cuenta del personal, sus roles y lo que puede hacer cada rol." },
      "regional-centers": { label: "Centros Regionales", summary: "" },
      holidays: { label: "Días festivos", summary: "" },
      mileage: { label: "Millaje", summary: "La tarifa por milla y cómo se mide la distancia manejada." },
      "payroll-file": { label: "Archivo de nómina", summary: "Cómo se organiza el archivo del período de pago para el sistema de nómina." },
      "time-kinds": { label: "Tipos de tiempo", summary: "El trabajo fuera de visitas que registra el personal y el código de pago de cada uno." },
      "time-off-kinds": { label: "Tipos de tiempo libre", summary: "El tiempo libre que puede pedir el personal, y si se paga y cómo." },
      "note-templates": { label: "Plantillas de notas", summary: "Plantillas de notas de sesión y de documentos, por servicio." },
      "plan-templates": { label: "Plantillas de planes", summary: "Las secciones, los firmantes y el plazo de revisión de cada tipo de plan." },
      facilities: {
        label: "Centros",
        summary: "Hogares grupales, programas de día y sitios de vida con apoyo, con la dirección con la que se mide la llegada.",
      },
      "visit-verification": {
        label: "Verificación de visitas",
        summary: "El radio de llegada y los límites que marcan una visita para revisión.",
      },
      "report-deadlines": {
        label: "Plazos de informes",
        summary: "Cuándo reciben aviso quien escribe un informe clínico y su supervisor.",
      },
      supervision: {
        label: "Supervisión",
        summary: "La supervisión mensual que necesita cada consultor: una parte de sus horas y un número de reuniones.",
      },
      "audit-log": { label: "Registro de auditoría", summary: "" },
      "data-export": { label: "Exportar datos", summary: "Cada expediente y archivo de la agencia, en una sola descarga." },
      "record-retention": {
        label: "Conservación de expedientes",
        summary: "Cuánto tiempo se guardan los expedientes de un cliente dado de alta, y cuáles se guardan más allá de su fecha.",
      },
    },
    arrives: (page, when) => `${page} llega en ${when}`,
    requirement: "Requisito",
    notFound: "No se encontró",
  },
  form: {
    understand: "Entiendo. Guardar de todos modos.",
    pickDate: "Elija una fecha",
  },
  uci: { show: "Mostrar UCI", hide: "Ocultar UCI" },
  pager: {
    showing: (range, total) => `Se muestran ${range} de ${total}`,
    pages: "Páginas",
  },
  pin: { pin: "Fijar en barra lateral", unpin: "Quitar de la barra" },
  photo: {
    add: "Agregar foto",
    change: "Cambiar foto",
    remove: "Quitar foto",
    save: "Guardar foto",
    title: (name: string) => `Foto de ${name}`,
    text: "Una foto JPEG, PNG o WebP de al menos 128 píxeles de ancho y de alto. Se recorta en cuadrado alrededor de la cara y se guarda sin los datos de la cámara, como dónde se tomó.",
    clientText: "Solo la ve el personal que trabaja con este cliente. Nunca aparece en el portal familiar, en un correo ni en un aviso.",
    staffText: "Todo el personal de la agencia la ve en el directorio.",
    drop: "Suelte una foto aquí o elija una",
    limits: "JPEG, PNG o WebP, hasta 8 MB",
    uploading: (file: string) => `Subiendo ${file}`,
    chooseFile: "Primero elija una foto.",
    notFinished: "La foto no se guardó. Vuelva a intentarlo.",
    checkConnection: "La foto no llegó a Tendline. Revise su conexión y vuelva a intentarlo.",
    cancelUpload: "Cancelar subida",
    yours: "Su foto",
    yoursText: "Todo el personal de la agencia la ve junto a su nombre en el directorio y en su expediente. Sin foto, se muestran sus iniciales.",
    noPerson: "Inicie sesión como miembro del personal para agregar su propia foto.",
  },
  removing: {
    working: "Calculando qué cambia…",
    failed: "No se pudo calcular qué cambia. Vuelva a intentarlo.",
  },
  signIn: {
    noPassword: "Sin contraseña aún",
    switchedOff: "Desactivado",
    twoStepOn: "Dos pasos activado",
    twoStepNext: "Dos pasos al próximo acceso",
  },
  support: {
    title: (operator, access, until) => `${operator}, soporte de Tendline · ${access} hasta las ${until}`,
    write: "ver y cambiar",
    read: "solo ver",
    recorded: "Todo lo que abra o cambie queda registrado a su nombre y lo ven los dueños de la agencia.",
    leave: "Salir",
  },
  unknownHost: {
    pageTitle: "Dirección desconocida",
    title: "Ninguna agencia usa esta dirección",
    notLinked: "no está vinculada a ninguna agencia. Revise la dirección o pida a su agencia la correcta.",
    localAt: "En esta computadora, cada agencia está en",
    localSlug: ", donde el slug está en su",
  },
  signInOff: "sin inicio de sesión",
  missing: {
    title: "No encontramos esa página",
    text: "El enlace puede ser antiguo, o el expediente no está en esta agencia.",
    home: "Ir a Hoy",
  },
};

export const shared = { en, es };
