// The consultant app's checkin words, English and Spanish (VISIT-11): the card
// scanner, the facility check-in and the check-in by hand. Times, durations and
// meters arrive already formatted by fieldFormat().

/** "a la 1:00 p. m." but "a las 9:00 a. m.". */
const aLas = (time: string) => `${time.startsWith("1:") ? "a la" : "a las"} ${time}`;

const en = {
  title: "Check in",
  backToVisit: "Back to the visit",
  /** What the outbox calls a check-in that waits to send. */
  outboxWhat: "Check-in",
  bookedFor: (time: string) => `booked for ${time}`,
  checkingIn: "Checking in…",
  findingLocation: "Finding your location…",
  scanner: {
    scanCard: (firstName: string) => `Scan ${firstName}’s card`,
    cardText: "The code is on the back of the card. It doesn’t contain the client’s name.",
    notACard: "That code isn't a client card. Scan the code on the back of the client's card.",
    cameraView: "Camera view",
    cameraStarting: "Starting the camera. If your browser asks, allow it.",
    /** Why the camera did not start (apps/field/lib/camera.ts). */
    cameraOff: {
      blocked: "The camera is blocked for this site. Allow it in your browser’s settings, or check in by hand.",
      none: "This device has no camera. Check in by hand.",
      busy: "The camera didn’t start. Another app may be using it. Close that app and try again, or check in by hand.",
      unsupported: "This browser can’t use the camera here. Check in by hand.",
    },
    tryCamera: "Try the camera again",
    holdInFrame: "Hold the code inside the frame",
    notOnMap: "This address isn’t on the map yet, so your supervisor reviews the visit.",
    byHand: "Can’t scan? Check in by hand",
    /** On a laptop with no camera: open this check-in on the phone instead. */
    onPhone: "Check in on your phone",
    onPhoneText: "Point your phone’s camera at this code. It opens this check-in. The code holds no client details.",
    onPhoneLabel: "Code that opens this check-in on a phone",
  },
  /**
   * Where the phone is. The session screen passes its own act, who and what;
   * these are the visit's. In Spanish, `what` is a feminine noun with no
   * article ("visita", "sesión"): the sentence adds "la".
   */
  place: {
    act: "check in",
    who: "your supervisor",
    what: "visit",
    rough: (m: string) => `Location is rough, to within ${m} m. Step outside or near a window for a better fix.`,
    found: (m: string) => `Location found, accurate to ${m} m`,
    blocked: (act: string, who: string, what: string) => `Location is off for this site. You can still ${act}, and ${who} reviews the ${what}.`,
    notFound: (act: string, who: string, what: string) => `Your location wasn’t found. You can still ${act}, and ${who} reviews the ${what}.`,
    tryAgain: "Try again",
  },
  time: {
    onTime: (booked: string) => `On time: booked for ${booked}`,
    early: (by: string, booked: string) => `${by} early: booked for ${booked}`,
    late: (by: string, booked: string) => `${by} late: booked for ${booked}`,
  },
  site: {
    at: "At",
    text: "No card needed. Your location is checked against the facility’s address.",
    notOnMap: "The facility’s address isn’t on the map yet, so your supervisor reviews the visit.",
    checkInAt: (facility: string) => `Check in at ${facility}`,
  },
  manual: {
    title: "Check in by hand",
    backToScanning: "Back to scanning",
    outboxWhat: "Check-in by hand",
    now: (time: string) => `Now ${time}`,
    why: "Why can’t you scan?",
    chooseWhy: "Choose why you can’t scan",
    noteLabel: "Anything your supervisor should know",
    optional: "(optional)",
    charsLeft: (n: string) => `${n} characters left`,
    noteHint: "For example, where the card is, or what happened to it.",
    alwaysReviewed: "A check-in by hand always goes to your supervisor to approve. Your location is still recorded.",
    checkIn: "Check in",
  },
};

const es: typeof en = {
  title: "Registrar llegada",
  backToVisit: "Volver a la visita",
  outboxWhat: "Llegada",
  bookedFor: (time) => `programada ${aLas(time)}`,
  checkingIn: "Registrando llegada…",
  findingLocation: "Buscando su ubicación…",
  scanner: {
    scanCard: (firstName) => `Escanee la tarjeta de ${firstName}`,
    cardText: "El código está en el reverso de la tarjeta. No contiene el nombre del cliente.",
    notACard: "Ese código no es de una tarjeta de cliente. Escanee el código del reverso de la tarjeta del cliente.",
    cameraView: "Vista de la cámara",
    cameraStarting: "Iniciando la cámara. Si su navegador lo pide, permítalo.",
    cameraOff: {
      blocked: "La cámara está bloqueada para este sitio. Permítala en la configuración del navegador, o registre la llegada a mano.",
      none: "Este dispositivo no tiene cámara. Registre la llegada a mano.",
      busy: "La cámara no se inició. Puede que otra aplicación la esté usando. Cierre esa aplicación e inténtelo de nuevo, o registre la llegada a mano.",
      unsupported: "Este navegador no puede usar la cámara aquí. Registre la llegada a mano.",
    },
    tryCamera: "Probar la cámara de nuevo",
    holdInFrame: "Mantenga el código dentro del marco",
    notOnMap: "Esta dirección aún no está en el mapa, así que su supervisor revisa la visita.",
    byHand: "¿No puede escanear? Registre la llegada a mano",
    onPhone: "Registre la llegada en su teléfono",
    onPhoneText: "Apunte la cámara de su teléfono a este código. Abre este registro. El código no tiene datos del cliente.",
    onPhoneLabel: "Código que abre este registro en un teléfono",
  },
  place: {
    act: "registrar la llegada",
    who: "su supervisor",
    what: "visita",
    rough: (m) => `La ubicación es aproximada, con margen de ${m} m. Salga afuera o acérquese a una ventana para mejorarla.`,
    found: (m) => `Ubicación encontrada, con precisión de ${m} m`,
    blocked: (act, who, what) => `La ubicación está desactivada para este sitio. Aún puede ${act}, y ${who} revisa la ${what}.`,
    notFound: (act, who, what) => `No se encontró su ubicación. Aún puede ${act}, y ${who} revisa la ${what}.`,
    tryAgain: "Intentar de nuevo",
  },
  time: {
    onTime: (booked) => `A tiempo: programada ${aLas(booked)}`,
    early: (by, booked) => `${by} antes: programada ${aLas(booked)}`,
    late: (by, booked) => `${by} tarde: programada ${aLas(booked)}`,
  },
  site: {
    at: "En",
    text: "No necesita tarjeta. Su ubicación se compara con la dirección del centro.",
    notOnMap: "La dirección del centro aún no está en el mapa, así que su supervisor revisa la visita.",
    checkInAt: (facility) => `Registrar llegada en ${facility}`,
  },
  manual: {
    title: "Registrar llegada a mano",
    backToScanning: "Volver a escanear",
    outboxWhat: "Llegada a mano",
    now: (time) => `Ahora ${time}`,
    why: "¿Por qué no puede escanear?",
    chooseWhy: "Elija por qué no puede escanear",
    noteLabel: "Algo que su supervisor deba saber",
    optional: "(opcional)",
    charsLeft: (n) => `Quedan ${n} caracteres`,
    noteHint: "Por ejemplo, dónde está la tarjeta o qué le pasó.",
    alwaysReviewed: "Una llegada registrada a mano siempre pasa a su supervisor para aprobarla. Su ubicación se registra igual.",
    checkIn: "Registrar llegada",
  },
};

export const checkin = { en, es };
