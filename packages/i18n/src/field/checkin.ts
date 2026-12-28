// The consultant app's checkin words, English and Spanish (VISIT-11): the visit
// code scanner, the facility check-in and the check-in by hand. Times, durations and
// meters arrive already formatted by fieldFormat().

/** "a la 1:00 p. m." but "a las 9:00 a. m.". */
const aLas = (time: string) => `${time.startsWith("1:") ? "a la" : "a las"} ${time}`;

const en = {
  title: "Check in",
  /** The same on a phone, beside the crisis line. */
  barTitle: "Check in",
  backToVisit: "Back to the visit",
  /** What the outbox calls a check-in that waits to send. */
  outboxWhat: "Check-in",
  checkingIn: "Checking in…",
  findingLocation: "Finding your location…",
  /** One retry, the same for the camera and the location. */
  tryAgain: "Try again",
  scanner: {
    scanCard: (firstName: string) => `Scan ${firstName}’s visit code`,
    cardText: "It is in the binder at the home. It does not hold a name.",
    notACard: "That code isn’t a visit code. Scan the visit code in the individual’s binder.",
    cameraView: "Camera view",
    cameraStarting: "Starting the camera. If your browser asks, allow it.",
    /** The browser's own question is still open: waiting, not a failure. */
    cameraAsking: "Your browser is asking to use the camera. Choose Allow.",
    /** Why the camera did not start (apps/field/lib/camera.ts): what is wrong, then what to do. */
    cameraOff: {
      blocked: { title: "The camera is blocked", text: "Allow the camera for this site in your browser, then try again." },
      none: { title: "No camera found", text: "This device has no camera to scan with." },
      busy: { title: "The camera is in use", text: "Another app may be using it. Close that app, then try again." },
      failed: { title: "The camera didn’t start", text: "Try again. If it still doesn’t start, check in by hand." },
      slow: { title: "The camera hasn’t started", text: "If your browser asks, choose Allow. Or try again." },
      unsupported: { title: "No camera here", text: "This browser can’t use the camera." },
    },
    holdInFrame: "Hold the code inside the frame",
    /** The line beside the by-hand button: the button itself says only what it does. */
    cantScan: "Can’t scan the code?",
    /** The same line once the camera can't be used: by hand is then the way in. */
    cameraIsOff: "The camera is off, so check in by hand.",
    byHand: "Check in by hand",
    scanInstead: "Scan instead",
    /** The code was read: shown until the visit opens. */
    checkedIn: (time: string) => `Checked in at ${time}`,
    opening: "Opening the visit…",
    /** On a laptop: open this check-in on the phone instead. */
    onPhone: "Use your phone instead",
    onPhoneText: "Point your phone’s camera at this code. It opens this page.",
    onPhoneLabel: "Code that opens this check-in on a phone",
  },
  /**
   * VISIT-22: what can be told before check-in: the place, the time and the
   * units left, each a short fact with a line under it.
   */
  before: {
    title: "Before you check in",
    /** A facility session under way: only the place is left to check. */
    endTitle: "Before you end it",
    ready: "Ready",
    review: (n: number) => `${n} to review`,
    place: {
      findingText: "It is recorded once, when you check in or out.",
      /** While the browser still asks: neutral, not a warning. */
      asking: "Allow your location",
      askingText: "Your browser is asking. It shows you were there.",
      right: "You are at the right location",
      onFile: "This is a location on file.",
      moved: "New address since your last visit.",
      away: (distance: string) => `You are ${distance} away`,
      from: (address: string) => `From ${address}.`,
      fromFile: "From the address on file.",
      rough: "Your location is rough",
      roughText: (distance: string) => `It is right to within ${distance}. Go outside or near a window, then try again.`,
      blocked: "Your location is blocked",
      blockedText: "Allow it in your browser’s settings.",
      notFound: "Your location wasn’t found",
      notFoundText: "Go outside or near a window, then try again.",
      notOnMap: "The address isn’t on the map",
      /**
       * After any of these. The session screen passes its own act, who and what.
       * In Spanish, `what` is a feminine noun with no article ("visita",
       * "sesión"): the sentence adds "la".
       */
      still: (act: string, who: string, what: string) => `You can still ${act}, and ${who} reviews the ${what}.`,
      act: "check in",
      who: "your supervisor",
      what: "visit",
    },
    time: {
      onTime: "On time",
      startsIn: (by: string, at: string) => `Starts in ${by}, at ${at}`,
      bookedFor: (at: string) => `Booked for ${at}`,
      early: (by: string) => `${by} early`,
      tooSoon: "Not today",
      late: (by: string) => `${by} late`,
      wasDue: (at: string) => `Was due at ${at}`,
    },
    units: {
      left: (units: string) => `${units} left`,
      enough: "Enough for this visit",
      short: (units: string) => `This visit takes ${units}. Call the office before you start.`,
      none: "No units left",
      noneText: "Call the office before you start.",
    },
  },
  /** At a facility: no visit code. */
  site: {
    title: "No code needed here",
    text: (facility: string) => `At ${facility}, your location is enough.`,
    once: "Your location is recorded once, when you check in.",
    checkIn: "Check in",
  },
  manual: {
    title: "Check in by hand",
    barTitle: "By hand",
    backToScanning: "Back to scanning",
    outboxWhat: "Check-in by hand",
    why: "Why can’t you scan?",
    chooseWhy: "Choose why you can’t scan",
    noteLabel: "Anything your supervisor should know",
    charsLeft: (n: string) => `${n} characters left`,
    noteHint: "For example, where the binder is",
    alwaysReviewed: "Your supervisor approves every check-in by hand. Your location is still recorded.",
    checkIn: "Check in",
  },
};

const es: typeof en = {
  title: "Registrar llegada",
  barTitle: "Llegada",
  backToVisit: "Volver a la visita",
  outboxWhat: "Llegada",
  checkingIn: "Registrando llegada…",
  findingLocation: "Buscando su ubicación…",
  tryAgain: "Intentar de nuevo",
  scanner: {
    scanCard: (firstName) => `Escanee el código de visita de ${firstName}`,
    cardText: "Está en la carpeta de la casa. No tiene ningún nombre.",
    notACard: "Ese no es un código de visita. Escanee el código de visita de la carpeta de la persona.",
    cameraView: "Vista de la cámara",
    cameraStarting: "Iniciando la cámara. Si su navegador lo pide, permítalo.",
    cameraAsking: "Su navegador pide permiso para usar la cámara. Elija Permitir.",
    cameraOff: {
      blocked: { title: "La cámara está bloqueada", text: "Permita la cámara para este sitio en su navegador e inténtelo de nuevo." },
      none: { title: "No se encontró una cámara", text: "Este dispositivo no tiene cámara para escanear." },
      busy: { title: "La cámara está en uso", text: "Puede que otra aplicación la esté usando. Cierre esa aplicación e inténtelo de nuevo." },
      failed: { title: "La cámara no se inició", text: "Inténtelo de nuevo. Si no se inicia, registre la llegada a mano." },
      slow: { title: "La cámara no se ha iniciado", text: "Si su navegador lo pide, elija Permitir. O inténtelo de nuevo." },
      unsupported: { title: "Aquí no hay cámara", text: "Este navegador no puede usar la cámara." },
    },
    holdInFrame: "Mantenga el código dentro del marco",
    cantScan: "¿No puede escanear el código?",
    cameraIsOff: "La cámara está apagada: registre a mano.",
    byHand: "Registrar a mano",
    scanInstead: "Mejor escanear",
    checkedIn: (time) => `Llegada registrada ${aLas(time)}`,
    opening: "Abriendo la visita…",
    onPhone: "Use su teléfono",
    onPhoneText: "Apunte la cámara de su teléfono a este código. Abre esta página.",
    onPhoneLabel: "Código que abre este registro en un teléfono",
  },
  before: {
    title: "Antes de registrar",
    endTitle: "Antes de terminar",
    ready: "Listo",
    review: (n) => `${n} por revisar`,
    place: {
      findingText: "Se registra una vez, al llegar o al salir.",
      asking: "Permita su ubicación",
      askingText: "Su navegador la pide. Muestra que usted estuvo allí.",
      right: "Está en la ubicación correcta",
      onFile: "Es una ubicación registrada.",
      moved: "Dirección nueva desde su última visita.",
      away: (distance) => `Está a ${distance}`,
      from: (address) => `De ${address}.`,
      fromFile: "De la dirección registrada.",
      rough: "Su ubicación es aproximada",
      roughText: (distance) => `Tiene un margen de ${distance}. Salga afuera o acérquese a una ventana e inténtelo de nuevo.`,
      blocked: "Su ubicación está bloqueada",
      blockedText: "Permítala en la configuración de su navegador.",
      notFound: "No se encontró su ubicación",
      notFoundText: "Salga afuera o acérquese a una ventana e inténtelo de nuevo.",
      notOnMap: "La dirección no está en el mapa",
      still: (act, who, what) => `Aún puede ${act}, y ${who} revisa la ${what}.`,
      act: "registrar la llegada",
      who: "su supervisor",
      what: "visita",
    },
    time: {
      onTime: "A tiempo",
      startsIn: (by, at) => `Empieza en ${by}, ${aLas(at)}`,
      bookedFor: (at) => `Programada ${aLas(at)}`,
      early: (by) => `${by} antes`,
      tooSoon: "No es hoy",
      late: (by) => `${by} tarde`,
      wasDue: (at) => `Era ${aLas(at)}`,
    },
    units: {
      left: (units) => `Quedan ${units}`,
      enough: "Alcanzan para esta visita",
      short: (units) => `Esta visita usa ${units}. Llame a la oficina antes de empezar.`,
      none: "No quedan unidades",
      noneText: "Llame a la oficina antes de empezar.",
    },
  },
  site: {
    title: "Aquí no necesita código",
    text: (facility) => `En ${facility}, su ubicación es suficiente.`,
    once: "Su ubicación se registra una vez, al registrar la llegada.",
    checkIn: "Registrar llegada",
  },
  manual: {
    title: "Registrar llegada a mano",
    barTitle: "A mano",
    backToScanning: "Volver a escanear",
    outboxWhat: "Llegada a mano",
    why: "¿Por qué no puede escanear?",
    chooseWhy: "Elija por qué no puede escanear",
    noteLabel: "Algo que su supervisor deba saber",
    charsLeft: (n) => `Quedan ${n} caracteres`,
    noteHint: "Por ejemplo, dónde está la carpeta",
    alwaysReviewed: "Su supervisor aprueba cada llegada registrada a mano. Su ubicación se registra igual.",
    checkIn: "Registrar llegada",
  },
};

export const checkin = { en, es };
