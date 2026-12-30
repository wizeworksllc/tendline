// The staff app's Service logs words, English and Spanish (D-146): the list, one
// log, Add service log (VISIT-30) and Settings: Service log templates (VISIT-28).

const en = {
  lede: "One for each visit. A visit can't be billed until its log is approved.",
  add: "Add service log",
  open: "Open service log",
  one: "Service log",
  /** The bar over the list: visits that happened and have no submitted log. */
  serviceDone: "Service and what was done",
  notWritten: "Not written yet",
  statusHead: "Status",
  noLog: "No log yet",
  /** One log's page. */
  logFor: (day: string, staff: string) => `Service log for ${day}, by ${staff}`,
  openVisit: "Open visit",
  /** After the one check that failed. */
  othersPassed: (n: number): string => `The other ${n} checks passed.`,
  /** "38 of 80 hours left". */
  authLeft: (left: number, of: string): string => (left < 0 ? `${-left} over ${of}` : `${left} of ${of} left`),
  /** D-177: units for each month, in the visit's month. */
  authLeftIn: (left: number, of: string, month: string): string => (left < 0 ? `${-left} over ${of} in ${month}` : `${left} of ${of} left in ${month}`),
  nothingWritten: "Nothing written",
  timePlace: "Time and location",
  units: "Units",
  times: "Time in and out",
  checkedInWith: "Checked in with",
  typedTimes: "Nobody. The times were typed.",
  now: "Now",
  submittedOn: "Submitted",
  pdf: "PDF",
  optional: "Optional",
  noNote: "No note was written for this visit.",
  waitingToSubmit: (staff: string) => `${staff} finishes this log and submits it.`,
  editTemplate: "Edit template",
  noteTemplates: "Note templates",
  /** VISIT-30: the form. */
  form: {
    lede: "For a visit that has no log yet, or one that nobody booked",
    service: "Service",
  },
  templates: {
    lede: "What the consultant fills in after a visit, for each service.",
    standard: "Standard form",
    notChanged: "Not changed yet",
    keeps: "Logs already submitted keep the version they used.",
    always: "Always required",
    alwaysText: "This field is on every service log. You can move it, but not remove it.",
    everyLog: "The day, times, units, location, miles and expenses are on every log. You don't add them here.",
    editTitle: (service: string) => `Edit ${service} service log`,
    editText: (next: number) => `Saving makes version ${next}. Logs already submitted keep the version they used.`,
    requiredBefore: "Required before the log can be submitted",
    minSentencesHint: "The log can't be submitted until the answer has this many. Leave blank for no rule.",
  },
};

const es: typeof en = {
  lede: "Uno por cada visita. Una visita no se puede facturar hasta que se apruebe su registro.",
  add: "Agregar registro",
  open: "Abrir registro de servicio",
  one: "Registro de servicio",
  serviceDone: "Servicio y lo que se hizo",
  notWritten: "Aún sin escribir",
  statusHead: "Estado",
  noLog: "Sin registro",
  logFor: (day, staff) => `Registro de servicio del ${day}, de ${staff}`,
  openVisit: "Abrir visita",
  othersPassed: (n) => `Las otras ${n} verificaciones están bien.`,
  authLeft: (left, of) => (left < 0 ? `${-left} más de ${of}` : `Quedan ${left} de ${of}`),
  authLeftIn: (left, of, month) => (left < 0 ? `${-left} más de ${of} en ${month}` : `Quedan ${left} de ${of} en ${month}`),
  nothingWritten: "Nada escrito",
  timePlace: "Hora y ubicación",
  units: "Unidades",
  times: "Entrada y salida",
  checkedInWith: "Llegada registrada con",
  typedTimes: "Nadie la registró. Las horas se escribieron a mano.",
  now: "Ahora",
  submittedOn: "Enviado",
  pdf: "PDF",
  optional: "Opcional",
  noNote: "No se escribió una nota de esta visita.",
  waitingToSubmit: (staff) => `${staff} termina este registro y lo envía.`,
  editTemplate: "Editar plantilla",
  noteTemplates: "Plantillas de notas",
  form: {
    lede: "Para una visita que aún no tiene registro, o una que nadie programó",
    service: "Servicio",
  },
  templates: {
    lede: "Lo que el consultor llena después de una visita, para cada servicio.",
    standard: "Formulario estándar",
    notChanged: "Aún sin cambios",
    keeps: "Los registros ya enviados conservan la versión que usaron.",
    always: "Siempre obligatorio",
    alwaysText: "Este campo está en todos los registros de servicio. Puede moverlo, pero no quitarlo.",
    everyLog: "El día, las horas, las unidades, la ubicación, las millas y los gastos están en todos los registros. No se agregan aquí.",
    editTitle: (service) => `Editar registro de ${service}`,
    editText: (next) => `Al guardar se crea la versión ${next}. Los registros ya enviados conservan la versión que usaron.`,
    requiredBefore: "Obligatorio antes de poder enviar el registro",
    minSentencesHint: "El registro no se puede enviar hasta que la respuesta tenga esta cantidad. Déjelo en blanco si no hay regla.",
  },
};

export const serviceLogs = { en, es };
