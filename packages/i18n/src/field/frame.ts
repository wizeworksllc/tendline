// The consultant app's frame, home and Me screens, English and Spanish
// (VISIT-11). Spanish uses "usted" and the glossary's words: visita, nota de
// sesión, registrar llegada y salida, centro, línea de crisis.

const en = {
  places: { main: "Main", today: "Today", clients: "Individuals", crisis: "Crisis", chat: "Chat", me: "Me", unreadWord: "unread", unread: (n: number) => (n === 1 ? "1 unread" : `${n} unread`) },
  /** The six fixed status words (components.md), for a visit or session. */
  state: {
    scheduled: "Scheduled",
    inProgress: "In progress",
    waitingForYou: "Note due",
    needsReview: "Needs review",
    verified: "Verified",
    done: "Done",
  },
  back: "Back",
  /** After a field's label, through <OptionalMark /> (PLAT-08). */
  optional: "(optional)",
  noAgency: "No agency uses this address",
  noAgencyText: "is not linked to an agency. Check the address, or ask your agency for the right one.",
  missing: "We couldn't find that page",
  missingText: "The link may be old, or it is not yours to see.",
  goToday: "Go to Today",
  home: {
    title: "Today",
    noVisits: "No visits today",
    noVisitsText: "Visits the office books for you show here, in time order.",
    laterToday: "Later today",
    earlierToday: "Earlier today",
    atFacility: "At a facility",
    notesToFinish: "Notes to finish",
    notesToFinishText: "Sign each note so the office can review the visit.",
    sentBack: "Sent back",
    noNotes: "No notes to finish",
    noNotesText: "Notes you still owe show here.",
    training: (done: number, of: number) => `Training · ${done} of ${of} lessons done`,
    late: (time: string) => `Late · was due ${time}`,
    nowSince: (time: string) => `Now · since ${time}`,
    next: (time: string) => `Next · ${time}`,
    booked: (range: string) => `Booked ${range}`,
    openVisit: "Open the visit",
    checkIn: "Check in",
    /** The drive to the next visit, from the stop before it. */
    leaveBy: (time: string) => `Leave by ${time} to arrive on time`,
    /** VISIT-01: the units left on the visit's authorization, such as "12.5 hours" or "6 units". */
    unitsLeft: (units: string) => `${units} left on the authorization`,
    /** The same, short, in a row of later visits. */
    left: (units: string) => `${units} left`,
    /** A visit whose authorization has no units left: it cannot be billed. Badge, 1–2 words (D-62). */
    noUnits: "No units",
    /** The line under it: what to do. */
    noUnitsText: "Call the office before this visit.",
    /** On a visit whose client moved since this person last went there. */
    newAddress: "New address",
    thisWeek: "This week",
    hours: (hours: string) => `${hours} hours`,
    hoursText: "Checked-in time on visits and facility sessions, Monday to Sunday.",
    /** The line under the date on a laptop. */
    summary: (n: number) => (n === 1 ? "1 visit today." : `${n} visits today.`),
  },
  me: {
    title: "Me",
    /** The groups on Me, as section headings. */
    yourLists: "Your lists",
    settings: "Settings",
    account: "Account",
    /** PLAT-01: the app lock code. */
    lockCode: "Lock code",
    lockCodeText: "It opens the app after it locks. It is kept only on this phone.",
    myTraining: "My training",
    coursesToFinish: (n: number) => `${n} ${n === 1 ? "course" : "courses"} to finish`,
    allFinished: "All finished. Open them again or get your certificate.",
    twoStepOn: "Two-step sign-in is on",
    twoStepText: "Signing in asks for a code from your authenticator app.",
    waitingToSend: (n: number) =>
      n === 1
        ? "1 item waits to send. It stays on this device and sends after you sign in again."
        : `${n} items wait to send. They stay on this device and send after you sign in again.`,
    language: "Language",
    languageText: "The app's words, dates and times. Individuals' names and notes stay as they were written.",
    languageSaved: "Language saved",
    languageFailed: "The language was not saved. Check the connection and try again.",
    /** STAFF-01: how the person's title reads in Spanish on the family portal. */
    titleForm: "Your title in Spanish",
    titleFormText: "Families who read the portal in Spanish see your role this way. Pick the one you use.",
    titleForms: { masculine: "Consultor de conducta", feminine: "Consultora de conducta", neutral: "Especialista en conducta" },
    titleFormFailed: "Your choice was not saved. Check the connection and try again.",
  },
};

const es: typeof en = {
  places: { main: "Principal", today: "Hoy", clients: "Personas", crisis: "Crisis", chat: "Chat", me: "Yo", unreadWord: "sin leer", unread: (n: number) => (n === 1 ? "1 sin leer" : `${n} sin leer`) },
  state: {
    scheduled: "Programada",
    inProgress: "En curso",
    waitingForYou: "Nota pendiente",
    needsReview: "Por revisar",
    verified: "Verificada",
    done: "Terminada",
  },
  back: "Volver",
  optional: "(opcional)",
  noAgency: "Ninguna agencia usa esta dirección",
  noAgencyText: "no está vinculada a una agencia. Revise la dirección o pida a su agencia la correcta.",
  missing: "No encontramos esa página",
  missingText: "El enlace puede ser antiguo, o no es suyo para ver.",
  goToday: "Ir a Hoy",
  home: {
    title: "Hoy",
    noVisits: "No hay visitas hoy",
    noVisitsText: "Las visitas que la oficina le programe aparecen aquí, en orden de hora.",
    laterToday: "Más tarde hoy",
    earlierToday: "Más temprano hoy",
    atFacility: "En un centro",
    notesToFinish: "Notas por terminar",
    notesToFinishText: "Firme cada nota para que la oficina pueda revisar la visita.",
    sentBack: "Devuelta",
    noNotes: "No hay notas por terminar",
    noNotesText: "Las notas que aún debe aparecen aquí.",
    training: (done, of) => `Capacitación · ${done} de ${of} lecciones hechas`,
    late: (time) => `Tarde · era a las ${time}`,
    nowSince: (time) => `Ahora · desde las ${time}`,
    next: (time) => `Siguiente · ${time}`,
    booked: (range) => `Programada ${range}`,
    openVisit: "Abrir la visita",
    checkIn: "Registrar llegada",
    leaveBy: (time) => `Salga a las ${time} para llegar a tiempo`,
    unitsLeft: (units) => `Quedan ${units} en la autorización`,
    left: (units) => `Quedan ${units}`,
    noUnits: "Sin unidades",
    noUnitsText: "Llame a la oficina antes de esta visita.",
    newAddress: "Dirección nueva",
    thisWeek: "Esta semana",
    hours: (hours) => `${hours} horas`,
    hoursText: "Tiempo registrado en visitas y sesiones en centros, de lunes a domingo.",
    summary: (n) => (n === 1 ? "1 visita hoy." : `${n} visitas hoy.`),
  },
  me: {
    title: "Yo",
    yourLists: "Sus listas",
    settings: "Configuración",
    account: "Cuenta",
    lockCode: "Código de bloqueo",
    lockCodeText: "Abre la aplicación cuando se bloquea. Se guarda solo en este teléfono.",
    myTraining: "Mi capacitación",
    coursesToFinish: (n) => `${n} ${n === 1 ? "curso" : "cursos"} por terminar`,
    allFinished: "Todo terminado. Ábralos de nuevo u obtenga su certificado.",
    twoStepOn: "El inicio de sesión en dos pasos está activado",
    twoStepText: "Al iniciar sesión se le pide un código de su app de autenticación.",
    waitingToSend: (n) =>
      n === 1
        ? "1 elemento espera para enviarse. Se queda en este dispositivo y se envía cuando vuelva a iniciar sesión."
        : `${n} elementos esperan para enviarse. Se quedan en este dispositivo y se envían cuando vuelva a iniciar sesión.`,
    language: "Idioma",
    languageText: "Las palabras, fechas y horas de la app. Los nombres de las personas y las notas quedan como se escribieron.",
    languageSaved: "Idioma guardado",
    languageFailed: "El idioma no se guardó. Revise la conexión e intente de nuevo.",
    titleForm: "Su cargo en español",
    titleFormText: "Las familias que leen el portal en español ven su función así. Elija la forma que usa.",
    titleForms: { masculine: "Consultor de conducta", feminine: "Consultora de conducta", neutral: "Especialista en conducta" },
    titleFormFailed: "No se guardó su elección. Revise la conexión e intente de nuevo.",
  },
};

export const frame = { en, es };
