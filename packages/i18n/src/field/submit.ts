// D-127: the consultant app's Submit visit words, English and Spanish (VISIT-11).
// Submitting sends the visit's service log, the billable record, to review.

const en = {
  submit: "Submit visit",
  needsCheckOut: "Check out first. Then you can submit the visit.",
  /** VISIT-26: where the service took place. */
  location: "Location",
  chooseLocation: "Choose a location",
  facilities: "Facilities",
  otherPlaces: "Other places",
  needsLocation: "Choose the location. Then you can submit the visit.",
  /** VISIT-29: Community Outing and Other ask where. */
  whereCommunity: "Where in the community",
  whereOther: "Where",
  needsWhere: "Write where the visit was. Then you can submit it.",
  /** VISIT-27: Services performed is empty at Submit visit. */
  performedNeeded: "Write what was done. A service log can't be submitted without it.",
  detailsSaved: (time: string) => `Saved ${time}`,
  timePlace: "Time and place",
  nothingWritten: "Nothing written",
  noteOptional: "You can submit without a note.",
  detailsNotSaved: "What you wrote on the service log is not saved yet. Check your connection, then submit again.",
  confirmTitle: (client: string) => `Submit the visit with ${client}?`,
  impactLoading: "Working out what submitting changes…",
  impactFailed: "We couldn't work out what submitting changes. Check your connection and try again.",
  submitting: "Submitting…",
  keepEditing: "Keep editing",
  approvedTitle: "Submitted and approved",
  approvedText: "Every check passed, so the visit is approved on its own.",
  sentTitle: "Submitted for review",
  sentText: "The office reviews it next.",
  sentBackBy: (name: string) => `${name} sent this visit back`,
  sentBackOffice: "The office sent this visit back",
  sentBackText: "Fix the service log, then submit the visit again. The comment stays on file.",
};

const es: typeof en = {
  submit: "Enviar visita",
  needsCheckOut: "Primero registre la salida. Luego puede enviar la visita.",
  location: "Lugar",
  chooseLocation: "Elija un lugar",
  facilities: "Centros",
  otherPlaces: "Otros lugares",
  needsLocation: "Elija el lugar. Luego puede enviar la visita.",
  whereCommunity: "En qué lugar de la comunidad",
  whereOther: "Dónde",
  needsWhere: "Escriba dónde fue la visita. Luego puede enviarla.",
  performedNeeded: "Escriba lo que se hizo. Un registro de servicio no se puede enviar sin eso.",
  detailsSaved: (time) => `Guardado ${time}`,
  timePlace: "Hora y lugar",
  nothingWritten: "Nada escrito",
  noteOptional: "Puede enviar la visita sin una nota.",
  detailsNotSaved: "Lo que escribió en el registro de servicio aún no se guardó. Revise la conexión y envíe otra vez.",
  confirmTitle: (client) => `¿Enviar la visita con ${client}?`,
  impactLoading: "Calculando qué cambia al enviar…",
  impactFailed: "No pudimos calcular qué cambia al enviar. Revise la conexión e intente de nuevo.",
  submitting: "Enviando…",
  keepEditing: "Seguir editando",
  approvedTitle: "Enviada y aprobada",
  approvedText: "Pasó todas las revisiones, así que la visita se aprobó sola.",
  sentTitle: "Enviada a revisión",
  sentText: "La oficina la revisa ahora.",
  sentBackBy: (name) => `${name} devolvió esta visita`,
  sentBackOffice: "La oficina devolvió esta visita",
  sentBackText: "Corrija el registro de servicio y envíe la visita otra vez. El comentario queda archivado.",
};

export const submit = { en, es };
