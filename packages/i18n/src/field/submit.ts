// D-127: the consultant app's Submit visit words, English and Spanish (VISIT-11).
// Submitting sends the visit's service log, the billable record, to review.

const en = {
  submit: "Submit visit",
  /** Beside Submit visit. */
  submitText: "Submitting sends the service log to the office. Your note is separate.",
  resubmitText: "Submitting sends the service log back to the office with your changes.",
  needsCheckOut: "Check out first. Then you can submit the visit.",
  /** VISIT-26: where the service took place. */
  location: "Location",
  chooseLocation: "Choose a location",
  facilities: "Facilities",
  otherPlaces: "Other places",
  needsLocation: "Choose the location first. Then you can submit the visit.",
  /** VISIT-27: the consultant's own words on the service log. */
  servicesPerformed: "Services performed",
  additionalDetails: "Additional details",
  detailsSaved: "Saved",
  detailsNotSaved: "What you wrote on the service log is not saved yet. Check your connection, then submit again.",
  confirmTitle: (client: string) => `Submit the visit with ${client}?`,
  impactLoading: "Working out what submitting changes…",
  impactFailed: "We couldn't work out what submitting changes. Check your connection and try again.",
  submitting: "Submitting…",
  keepEditing: "Keep editing",
  approvedTitle: "Submitted and approved",
  approvedText: "Every check passed, so the visit is approved on its own.",
  sentTitle: "Submitted for review",
  sentText: "The office reviews the visit next. You see it here if they send it back.",
  sentBackBy: (name: string) => `${name} sent this visit back`,
  sentBackOffice: "The office sent this visit back",
  sentBackText: "Fix the service log, then submit the visit again. The comment stays on file.",
};

const es: typeof en = {
  submit: "Enviar visita",
  submitText: "Al enviarla, el registro de servicio va a la oficina. Su nota va aparte.",
  resubmitText: "Al enviarla, el registro de servicio vuelve a la oficina con sus cambios.",
  needsCheckOut: "Primero registre la salida. Luego puede enviar la visita.",
  location: "Lugar",
  chooseLocation: "Elija un lugar",
  facilities: "Centros",
  otherPlaces: "Otros lugares",
  needsLocation: "Primero elija el lugar. Luego puede enviar la visita.",
  servicesPerformed: "Servicios realizados",
  additionalDetails: "Detalles adicionales",
  detailsSaved: "Guardado",
  detailsNotSaved: "Lo que escribió en el registro de servicio aún no se guardó. Revise la conexión y envíe otra vez.",
  confirmTitle: (client) => `¿Enviar la visita con ${client}?`,
  impactLoading: "Calculando qué cambia al enviar…",
  impactFailed: "No pudimos calcular qué cambia al enviar. Revise la conexión e intente de nuevo.",
  submitting: "Enviando…",
  keepEditing: "Seguir editando",
  approvedTitle: "Enviada y aprobada",
  approvedText: "Pasó todas las revisiones, así que la visita se aprobó sola.",
  sentTitle: "Enviada a revisión",
  sentText: "La oficina revisa la visita ahora. Si se la devuelven, la verá aquí.",
  sentBackBy: (name) => `${name} devolvió esta visita`,
  sentBackOffice: "La oficina devolvió esta visita",
  sentBackText: "Corrija el registro de servicio y envíe la visita otra vez. El comentario queda archivado.",
};

export const submit = { en, es };
