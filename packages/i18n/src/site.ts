// The agency website's words, English and Spanish (WEB-01, REF-01, WEB-06).
// Every agency's site uses these; its name, phone numbers and Regional Centers
// come from its own settings, never from here.
import type { ClientService } from "@tendline/contracts";
import type { Lang } from "./index.ts";

export interface SiteWords {
  /** The link to the other language, in that language. */
  otherLanguage: string;
  mainNav: string;
  footerNav: string;
  services: string;
  makeReferral: string;
  staffSignIn: string;
  familySignIn: string;
  privacy: string;
  terms: string;
  poweredBy: string;
  skipToContent: string;
  /** Home */
  heroTitle: string;
  heroBody: string;
  crisisQuestion: string;
  crisisAnswered: string;
  whatWeDo: string;
  serviceAbout: Record<ClientService, string>;
  serviceCodes: (codes: string[]) => string;
  howReferralsWork: string;
  howReferralsBody: string;
  steps: { title: string; body: string }[];
  whereWeWork: string;
  whereBody: (centers: string[]) => string;
  countiesServed: string;
  outsideArea: string;
  /** Referral form */
  referralTitle: string;
  referralLede: string;
  you: string;
  yourName: string;
  regionalCenter: string;
  chooseCenter: string;
  workEmail: string;
  workEmailHint: string;
  workPhone: string;
  optional: string;
  person: string;
  firstName: string;
  lastName: string;
  dob: string;
  uci: string;
  uciHint: string;
  homeLanguage: string;
  city: string;
  request: string;
  service: string;
  howSoon: string;
  reason: string;
  reasonHint: string;
  attach: string;
  attachHint: string;
  attachChosen: (name: string) => string;
  removeFile: string;
  send: string;
  sending: string;
  sendNote: string;
  nextTitle: string;
  nextSteps: string[];
  secure: string;
  atRisk: (crisisLine: string | null) => string;
  fixBelow: (n: number) => string;
  sendFailed: string;
  /** Messages under a field, said when the person leaves it. */
  errors: {
    name: string;
    center: string;
    email: string;
    firstName: string;
    lastName: string;
    dob: string;
    dobFuture: string;
    uci: string;
    service: string;
    reason: string;
    fileType: string;
    fileSize: string;
  };
  /** Referral sent */
  sentTitle: string;
  sentLede: string;
  sentReference: string;
  sentReplyBy: string;
  sentReplyTo: string;
  sentAddMore: string;
  sendAnother: string;
  backHome: string;
  /** Card page */
  cardTitle: (agency: string) => string;
  cardBody: string;
  call: (phone: string) => string;
  dayOrNight: string;
  call911: string;
  cardCode: (code: string) => string;
  cardStaffTitle: (agency: string) => string;
  cardStaffBody: string;
  cardInactive: string;
  cardUnknown: string;
  /** Not found */
  notFoundTitle: string;
  notFoundBody: string;
}

const list = (items: string[], and: string) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`;

const en: SiteWords = {
  otherLanguage: "Español",
  mainNav: "Main",
  footerNav: "Footer",
  services: "Services",
  makeReferral: "Make a referral",
  staffSignIn: "Staff sign in",
  familySignIn: "Family sign in",
  privacy: "Privacy",
  terms: "Terms",
  poweredBy: "Powered by Tendline",
  skipToContent: "Skip to content",
  heroTitle: "Behavior and crisis support for people served by Regional Centers",
  heroBody: "We work with people, their families, and the homes and schools around them. In person, in English and Spanish.",
  crisisQuestion: "Already a client and in crisis?",
  crisisAnswered: "Answered day and night by our on-call team.",
  whatWeDo: "What we do",
  serviceAbout: {
    crisis: "Visits when behavior puts someone at risk, a written crisis plan, and an on-call line for the people who use it.",
    fbs: "An assessment and a behavior plan, then regular sessions at home, at school or in the community.",
    consulting: "Advice for the team around a person: what to try, what to stop, and how to tell if it works.",
    training: "Short lessons and coaching, so families and facility staff can follow the plan between visits.",
  },
  serviceCodes: (codes) => (codes.length === 1 ? `Service code ${codes[0]}` : `Service codes ${codes.join(", ")}`),
  howReferralsWork: "How referrals work",
  howReferralsBody: "Service Coordinators refer through the form. Families can ask their coordinator to send one.",
  steps: [
    { title: "Send the referral", body: "The person's details, the service you are asking for, and the authorization if you have it." },
    { title: "We reply within one business day", body: "You hear who will take the case, or why we can't." },
    { title: "First visit", body: "We call the family to book it, in their language." },
  ],
  whereWeWork: "Where we work",
  whereBody: (centers) => `We take referrals from ${list(centers, "and")}.`,
  countiesServed: "Counties",
  outsideArea: "Outside this area? Call us and we will tell you who can help.",
  referralTitle: "Make a referral",
  referralLede: "For Regional Center Service Coordinators. It takes about 5 minutes.",
  you: "You",
  yourName: "Your name",
  regionalCenter: "Regional Center",
  chooseCenter: "Choose a Regional Center",
  workEmail: "Work email",
  workEmailHint: "We send the confirmation here.",
  workPhone: "Work phone",
  optional: "(optional)",
  person: "The person you are referring",
  firstName: "First name",
  lastName: "Last name",
  dob: "Date of birth",
  uci: "UCI number",
  uciHint: "7 digits, from the Regional Center record.",
  homeLanguage: "Language at home",
  city: "City",
  request: "What you are asking for",
  service: "Service",
  howSoon: "How soon?",
  reason: "What is happening",
  reasonHint: "The behaviors, where they happen, and who is affected.",
  attach: "Attach the authorization (POS)",
  attachHint: "A PDF or a photo, up to 20 MB. You can send it later; we need it before the first visit.",
  attachChosen: (name) => `Attached: ${name}`,
  removeFile: "Remove",
  send: "Send referral",
  sending: "Sending…",
  sendNote: "You will get an email with a reference number. It does not name the person you refer.",
  nextTitle: "What happens next",
  nextSteps: ["We reply within one business day.", "If we can take the referral, we tell you who the consultant and the BCBA are.", "We call the family to book the first visit."],
  secure: "This form is sent encrypted. Only our intake team sees it.",
  atRisk: (line) => (line ? `Is someone at risk right now? Call 911. For a current client, call ${line}.` : "Is someone at risk right now? Call 911."),
  fixBelow: (n) => (n === 1 ? "1 answer needs a change. It is marked below." : `${n} answers need a change. They are marked below.`),
  sendFailed: "The referral did not send. Check your connection and send it again. Nothing you typed is lost.",
  errors: {
    name: "Enter your name.",
    center: "Choose the Regional Center.",
    email: "Enter your work email, for example name@rc.org.",
    firstName: "Enter the person's first name.",
    lastName: "Enter the person's last name.",
    dob: "Enter the date of birth.",
    dobFuture: "The date of birth can't be in the future.",
    uci: "A UCI number has 7 digits. Leave it empty if you don't have it.",
    service: "Choose a service.",
    reason: "Say what is happening, in a few words.",
    fileType: "Attach a PDF, or a JPEG, PNG or HEIC photo.",
    fileSize: "The file must be 20 MB or smaller.",
  },
  sentTitle: "Referral sent",
  sentLede: "Thank you. Our intake team has it. Keep the reference in case you need to add something.",
  sentReference: "Reference",
  sentReplyBy: "We reply by",
  sentReplyTo: "Our reply goes to",
  sentAddMore: "Need to add something, like the authorization? Reply to our email and quote the reference.",
  sendAnother: "Make another referral",
  backHome: "Back to home",
  cardTitle: (agency) => `This person gets behavior support from ${agency}`,
  cardBody: "If they seem upset or unsafe, stay calm, give them space, and call us. We know them and can talk you through it.",
  call: (phone) => `Call ${phone}`,
  dayOrNight: "Day or night",
  call911: "Danger to life? Call 911",
  cardCode: (code) => `Card ${code}. Give this code when you call, so we can find the right plan.`,
  cardStaffTitle: (agency) => `${agency} staff`,
  cardStaffBody: "Scan this card from the Tendline app to check in. This page never shows who the card belongs to.",
  cardInactive: "This card is no longer in use. If someone needs help now, call us.",
  cardUnknown: "We don't know this card. If someone needs help now, call us.",
  notFoundTitle: "Page not found",
  notFoundBody: "This page does not exist. Use the links above, or go back to the home page.",
};

const es: SiteWords = {
  otherLanguage: "English",
  mainNav: "Principal",
  footerNav: "Pie de página",
  services: "Servicios",
  makeReferral: "Enviar un referido",
  staffSignIn: "Acceso del personal",
  familySignIn: "Acceso para familias",
  privacy: "Privacidad",
  terms: "Términos",
  poweredBy: "Con tecnología de Tendline",
  skipToContent: "Ir al contenido",
  heroTitle: "Apoyo de conducta y en crisis para personas atendidas por los Centros Regionales",
  heroBody: "Trabajamos con cada persona, su familia, y los hogares y escuelas a su alrededor. En persona, en inglés y en español.",
  crisisQuestion: "¿Ya es cliente y está en crisis?",
  crisisAnswered: "Nuestro equipo de guardia contesta de día y de noche.",
  whatWeDo: "Lo que hacemos",
  serviceAbout: {
    crisis: "Visitas cuando la conducta pone a alguien en riesgo, un plan de crisis por escrito y una línea de guardia para quienes lo usan.",
    fbs: "Una evaluación y un plan de conducta, y luego sesiones regulares en casa, en la escuela o en la comunidad.",
    consulting: "Consejos para el equipo alrededor de la persona: qué probar, qué dejar de hacer y cómo saber si funciona.",
    training: "Lecciones cortas y acompañamiento, para que las familias y el personal de las residencias sigan el plan entre visitas.",
  },
  serviceCodes: (codes) => (codes.length === 1 ? `Código de servicio ${codes[0]}` : `Códigos de servicio ${codes.join(", ")}`),
  howReferralsWork: "Cómo funcionan los referidos",
  howReferralsBody: "Los coordinadores de servicios envían el referido con el formulario. Las familias pueden pedir a su coordinador que lo envíe.",
  steps: [
    { title: "Envíe el referido", body: "Los datos de la persona, el servicio que pide y la autorización si la tiene." },
    { title: "Respondemos en un día hábil", body: "Le decimos quién tomará el caso, o por qué no podemos." },
    { title: "Primera visita", body: "Llamamos a la familia para programarla, en su idioma." },
  ],
  whereWeWork: "Dónde trabajamos",
  whereBody: (centers) => `Recibimos referidos de ${list(centers, "y")}.`,
  countiesServed: "Condados",
  outsideArea: "¿Está fuera de esta zona? Llámenos y le diremos quién puede ayudar.",
  referralTitle: "Enviar un referido",
  referralLede: "Para coordinadores de servicios de los Centros Regionales. Toma unos 5 minutos.",
  you: "Sus datos",
  yourName: "Su nombre",
  regionalCenter: "Centro Regional",
  chooseCenter: "Elija un Centro Regional",
  workEmail: "Correo del trabajo",
  workEmailHint: "Aquí enviamos la confirmación.",
  workPhone: "Teléfono del trabajo",
  optional: "(opcional)",
  person: "La persona que refiere",
  firstName: "Nombre",
  lastName: "Apellido",
  dob: "Fecha de nacimiento",
  uci: "Número UCI",
  uciHint: "7 dígitos, del expediente del Centro Regional.",
  homeLanguage: "Idioma en casa",
  city: "Ciudad",
  request: "Lo que pide",
  service: "Servicio",
  howSoon: "¿Para cuándo?",
  reason: "Qué está pasando",
  reasonHint: "Las conductas, dónde ocurren y a quién afectan.",
  attach: "Adjunte la autorización (POS)",
  attachHint: "Un PDF o una foto, de hasta 20 MB. Puede enviarla después; la necesitamos antes de la primera visita.",
  attachChosen: (name) => `Adjunto: ${name}`,
  removeFile: "Quitar",
  send: "Enviar referido",
  sending: "Enviando…",
  sendNote: "Recibirá un correo con un número de referencia. No nombra a la persona que refiere.",
  nextTitle: "Lo que sigue",
  nextSteps: ["Respondemos en un día hábil.", "Si podemos tomar el referido, le decimos quiénes son el consultor y el BCBA.", "Llamamos a la familia para programar la primera visita."],
  secure: "Este formulario se envía cifrado. Solo nuestro equipo de admisión lo ve.",
  atRisk: (line) => (line ? `¿Alguien está en riesgo ahora? Llame al 911. Para un cliente actual, llame al ${line}.` : "¿Alguien está en riesgo ahora? Llame al 911."),
  fixBelow: (n) => (n === 1 ? "Una respuesta necesita un cambio. Está marcada abajo." : `${n} respuestas necesitan un cambio. Están marcadas abajo.`),
  sendFailed: "El referido no se envió. Revise su conexión y envíelo de nuevo. No se perdió nada de lo que escribió.",
  errors: {
    name: "Escriba su nombre.",
    center: "Elija el Centro Regional.",
    email: "Escriba su correo del trabajo, por ejemplo nombre@rc.org.",
    firstName: "Escriba el nombre de la persona.",
    lastName: "Escriba el apellido de la persona.",
    dob: "Escriba la fecha de nacimiento.",
    dobFuture: "La fecha de nacimiento no puede ser en el futuro.",
    uci: "El número UCI tiene 7 dígitos. Déjelo vacío si no lo tiene.",
    service: "Elija un servicio.",
    reason: "Diga en pocas palabras qué está pasando.",
    fileType: "Adjunte un PDF, o una foto JPEG, PNG o HEIC.",
    fileSize: "El archivo debe ser de 20 MB o menos.",
  },
  sentTitle: "Referido enviado",
  sentLede: "Gracias. Nuestro equipo de admisión lo recibió. Guarde la referencia por si necesita agregar algo.",
  sentReference: "Referencia",
  sentReplyBy: "Respondemos antes del",
  sentReplyTo: "Nuestra respuesta va a",
  sentAddMore: "¿Necesita agregar algo, como la autorización? Responda a nuestro correo y mencione la referencia.",
  sendAnother: "Enviar otro referido",
  backHome: "Volver al inicio",
  cardTitle: (agency) => `Esta persona recibe apoyo de conducta de ${agency}`,
  cardBody: "Si parece alterada o en peligro, mantenga la calma, dele espacio y llámenos. La conocemos y podemos guiarle.",
  call: (phone) => `Llame al ${phone}`,
  dayOrNight: "De día o de noche",
  call911: "¿Peligro de vida? Llame al 911",
  cardCode: (code) => `Tarjeta ${code}. Dé este código cuando llame, para encontrar el plan correcto.`,
  cardStaffTitle: (agency) => `Personal de ${agency}`,
  cardStaffBody: "Escanee esta tarjeta desde la app Tendline para registrar la llegada. Esta página nunca muestra de quién es la tarjeta.",
  cardInactive: "Esta tarjeta ya no se usa. Si alguien necesita ayuda ahora, llámenos.",
  cardUnknown: "No reconocemos esta tarjeta. Si alguien necesita ayuda ahora, llámenos.",
  notFoundTitle: "No encontramos la página",
  notFoundBody: "Esta página no existe. Use los enlaces de arriba, o vuelva al inicio.",
};

export function siteWords(lang: Lang): SiteWords {
  return lang === "es" ? es : en;
}
