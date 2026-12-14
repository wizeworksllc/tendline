// The consultant app's session words, English and Spanish (VISIT-11).
// A facility session (VISIT-10) is "sesión en un centro"; check in and check
// out are "registrar llegada" and "terminar".

const en = {
  title: "Facility session",
  titleInProgress: "Session in progress",
  backToToday: "Back to Today",
  booked: (range: string, checkedIn: string | null) => `Booked ${range}${checkedIn ? ` · checked in ${checkedIn}` : ""}`,
  noCard: "No card needed. Your location is checked against the facility’s address.",
  /** The words PlaceLine puts in "You can still {act}, and {who} reviews the {what}." */
  place: { what: "session", who: "the office", checkIn: "check in", end: "end it" },
  notOnMap: "The facility’s address isn’t on the map yet, so the office reviews the session.",
  locating: "Finding your location…",
  checkingIn: "Checking in…",
  ending: "Ending…",
  checkIn: "Check in",
  /** Opens the facility's address in a map app. A facility is a business: the link holds no client and no session. */
  directions: "Directions",
  placeMap: "Map of the facility’s location",
  callFacility: (name: string) => `Call ${name}`,
  endSession: "End session",
  done: (length: string, ended: string) => `Done · ${length}, ended ${ended}`,
  cancelled: (reason: string | null) => `Cancelled by the office${reason ? `: ${reason}` : ""}`,
  atFacility: "At the facility · location matches",
  officeReviews: "The office reviews this session.",
};

const es: typeof en = {
  title: "Sesión en un centro",
  titleInProgress: "Sesión en curso",
  backToToday: "Volver a Hoy",
  booked: (range, checkedIn) => `Programada ${range}${checkedIn ? ` · llegada ${checkedIn}` : ""}`,
  noCard: "No necesita tarjeta. Su ubicación se compara con la dirección del centro.",
  place: { what: "sesión", who: "la oficina", checkIn: "registrar la llegada", end: "terminarla" },
  notOnMap: "La dirección del centro aún no está en el mapa, así que la oficina revisa la sesión.",
  locating: "Buscando su ubicación…",
  checkingIn: "Registrando llegada…",
  ending: "Terminando…",
  checkIn: "Registrar llegada",
  directions: "Cómo llegar",
  placeMap: "Mapa de la ubicación del centro",
  callFacility: (name) => `Llamar a ${name}`,
  endSession: "Terminar sesión",
  done: (length, ended) => `Terminada · ${length}, terminó a las ${ended}`,
  cancelled: (reason) => `Cancelada por la oficina${reason ? `: ${reason}` : ""}`,
  atFacility: "En el centro · la ubicación coincide",
  officeReviews: "La oficina revisa esta sesión.",
};

export const session = { en, es };
