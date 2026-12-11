// Email words, English and Spanish (PLAT-10, D-38). One entry per template and
// the frame every agency email shares. The agency's name comes from its
// settings; nothing here names an agency or a client.
import type { Lang } from "./index.ts";

export interface MailWords {
  frame: {
    crisis: string;
    poweredBy: string;
  };
  signInCode: {
    subject: (code: string) => string;
    preheader: (minutes: number) => string;
    heading: string;
    note: (minutes: number) => string;
    ignore: string;
    why: (agency: string) => string;
  };
  portalInvite: {
    subject: (name: string, agency: string) => string;
    preheader: string;
    heading: string;
    lede: (agency: string) => string;
    steps: [string, string, string];
    button: string;
    why: (agency: string) => string;
    whyReply: string;
  };
  toSign: {
    subject: string;
    preheader: (agency: string) => string;
    lede: (from: string | null, agency: string) => string;
    button: string;
    signIn: string;
    why: string;
  };
  referralReceived: {
    subject: (reference: string) => string;
    preheader: (due: string) => string;
    heading: string;
    note: string;
    received: string;
    replyBy: string;
    addMore: string;
    why: (site: string) => string;
  };
  supportAccess: {
    subject: string;
    preheader: (until: string) => string;
    heading: (write: boolean) => string;
    lede: (who: string, write: boolean) => string;
    who: string;
    approvedBy: string;
    access: string;
    read: string;
    readWrite: string;
    reason: string;
    ends: string;
    button: string;
    unexpected: string;
    why: string;
  };
}

const en: MailWords = {
  frame: {
    crisis: "Need help right now? Our crisis line is open day and night.",
    poweredBy: "Powered by Tendline",
  },
  signInCode: {
    subject: (code) => `Your sign-in code: ${code}`,
    preheader: (minutes) => `It works for ${minutes} minutes.`,
    heading: "Here’s your code",
    note: (minutes) => `Works for ${minutes} minutes. Never share it, even with our staff.`,
    ignore: "Didn’t try to sign in? You can ignore this email. Nobody can get in without the code.",
    why: (agency) => `Sent because someone asked to sign in to the ${agency} portal with this email address.`,
  },
  portalInvite: {
    subject: (name, agency) => `${name}, ${agency} invited you to its family portal`,
    preheader: "See plans, visits and training on your phone or computer.",
    heading: "Your family portal is ready",
    lede: (agency) => `${agency} set up a place for you to see plans, upcoming visits and parent training, on your phone or computer.`,
    steps: ["Tap the button below.", "Enter this email address. We email you a 6-digit code.", "That’s it. There is no password to remember."],
    button: "Open the family portal",
    why: (agency) => `You got this because ${agency} added you as a family contact.`,
    whyReply: "If that’s a mistake, reply and we’ll remove you.",
  },
  toSign: {
    subject: "Something is waiting for your signature",
    preheader: (agency) => `From ${agency}, in the family portal.`,
    lede: (from, agency) => (from ? `${from} asked you to read and sign something in the family portal.` : `${agency} sent you something to read and sign in the family portal.`),
    button: "Review and sign",
    signIn: "Sign in with this email address. We email you a code.",
    why: "For your privacy, this email never says what the document is. You’ll see it after you sign in.",
  },
  referralReceived: {
    subject: (reference) => `Referral received: ${reference}`,
    preheader: (due) => `We will reply by ${due}.`,
    heading: "We have your referral",
    note: "Your reference. Quote it if you need to add anything.",
    received: "Received",
    replyBy: "We reply by",
    addMore: "To add the authorization or anything else, reply to this email and quote the reference.",
    why: (site) => `For privacy, this email does not name the person you referred. You sent this referral through ${site}.`,
  },
  supportAccess: {
    subject: "Tendline support has access to your agency",
    preheader: (until) => `It ends by ${until}.`,
    heading: (write) => (write ? "Someone from Tendline can see and change your agency’s data" : "Someone from Tendline can see your agency’s data"),
    lede: (who, write) => `${who} from Tendline support can ${write ? "see and change" : "see"} your agency’s records for a short time. Every page they open is recorded in your audit log.`,
    who: "Who",
    approvedBy: "Approved by",
    access: "Access",
    read: "Read only",
    readWrite: "Read and change",
    reason: "Reason",
    ends: "Ends",
    button: "See the audit log",
    unexpected: "Did not expect this? Tell Tendline support.",
    why: "Sent to the agency’s Owners whenever Tendline staff can see agency data. You can’t turn this email off.",
  },
};

const es: MailWords = {
  frame: {
    crisis: "¿Necesita ayuda ahora? Nuestra línea de crisis atiende día y noche.",
    poweredBy: "Con tecnología de Tendline",
  },
  signInCode: {
    subject: (code) => `Su código para entrar: ${code}`,
    preheader: (minutes) => `Sirve por ${minutes} minutos.`,
    heading: "Este es su código",
    note: (minutes) => `Sirve por ${minutes} minutos. No se lo dé a nadie, ni a nuestro personal.`,
    ignore: "¿No intentó entrar? Puede ignorar este correo. Nadie puede entrar sin el código.",
    why: (agency) => `Se lo enviamos porque alguien pidió entrar al portal de ${agency} con este correo.`,
  },
  portalInvite: {
    subject: (name, agency) => `${name}, ${agency} le invitó a su portal familiar`,
    preheader: "Vea planes, visitas y capacitación en su teléfono o computadora.",
    heading: "Su portal familiar está listo",
    lede: (agency) => `${agency} preparó un lugar para que vea planes, próximas visitas y capacitación para padres, en su teléfono o computadora.`,
    steps: ["Toque el botón de abajo.", "Escriba este correo. Le enviamos un código de 6 dígitos.", "Eso es todo. No necesita contraseña."],
    button: "Abrir el portal familiar",
    why: (agency) => `Recibió esto porque ${agency} le agregó como contacto familiar.`,
    whyReply: "Si es un error, responda y le quitaremos.",
  },
  toSign: {
    subject: "Tiene algo pendiente de firmar",
    preheader: (agency) => `De ${agency}, en el portal familiar.`,
    lede: (from, agency) => (from ? `${from} le pidió leer y firmar algo en el portal familiar.` : `${agency} le envió algo para leer y firmar en el portal familiar.`),
    button: "Revisar y firmar",
    signIn: "Entre con este correo. Le enviamos un código.",
    why: "Por su privacidad, este correo nunca dice qué es el documento. Lo verá después de entrar.",
  },
  referralReceived: {
    subject: (reference) => `Referencia recibida: ${reference}`,
    preheader: (due) => `Responderemos antes de ${due}.`,
    heading: "Recibimos su referencia",
    note: "Su número de referencia. Menciónelo si necesita agregar algo.",
    received: "Recibida",
    replyBy: "Respondemos antes de",
    addMore: "Para agregar la autorización u otra cosa, responda a este correo y mencione el número.",
    why: (site) => `Por privacidad, este correo no nombra a la persona que refirió. Envió esta referencia desde ${site}.`,
  },
  supportAccess: {
    subject: "El soporte de Tendline tiene acceso a su agencia",
    preheader: (until) => `Termina antes de ${until}.`,
    heading: (write) => (write ? "Alguien de Tendline puede ver y cambiar los datos de su agencia" : "Alguien de Tendline puede ver los datos de su agencia"),
    lede: (who, write) => `${who}, del soporte de Tendline, puede ${write ? "ver y cambiar" : "ver"} los expedientes de su agencia por poco tiempo. Cada página que abra queda en su registro de auditoría.`,
    who: "Quién",
    approvedBy: "Aprobado por",
    access: "Acceso",
    read: "Solo lectura",
    readWrite: "Lectura y cambios",
    reason: "Motivo",
    ends: "Termina",
    button: "Ver el registro de auditoría",
    unexpected: "¿No lo esperaba? Avise al soporte de Tendline.",
    why: "Se envía a los dueños de la agencia cada vez que personal de Tendline puede ver sus datos. Este correo no se puede desactivar.",
  },
};

export function mailWords(lang: Lang): MailWords {
  return lang === "es" ? es : en;
}
