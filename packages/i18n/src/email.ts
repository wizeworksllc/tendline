import type { Lang } from "./index.ts";

/** An email's subject and plain-text body. */
export interface Mail {
  subject: string;
  text: string;
}

/**
 * The emails a family member gets (D-37), in their language. None names a
 * client or a document: only the agency and where to sign in (no PHI in email).
 */
export interface FamilyEmailWords {
  /** PORTAL-01: staff turned on the portal for this person. */
  invite: (p: { name: string; agency: string; link: string }) => Mail;
  /** PORTAL-03: something waits in the portal for them to sign. */
  toSign: (p: { name: string; agency: string; link: string }) => Mail;
  /** PORTAL-01: the one-time sign-in code. */
  code: (p: { otp: string; minutes: number }) => Mail;
}

const lines = (...l: string[]) => l.join("\n");

const words: Record<Lang, FamilyEmailWords> = {
  en: {
    invite: ({ name, agency, link }) => ({
      subject: `Your ${agency} family portal`,
      text: lines(
        `Hi ${name},`,
        "",
        `${agency} set up the family portal for you. There you can read and sign documents and see upcoming visits.`,
        "",
        link,
        "",
        "Sign in with this email address. There is no password: we email you a code each time.",
      ),
    }),
    toSign: ({ name, agency, link }) => ({
      subject: "Something is ready for you to sign",
      text: lines(`Hi ${name},`, "", `${agency} sent you something to read and sign in the family portal:`, link, "", "Sign in with this email address. We will email you a code."),
    }),
    code: ({ otp, minutes }) => ({
      subject: `Your sign-in code: ${otp}`,
      text: lines(`Your sign-in code is ${otp}.`, `It works for ${minutes} minutes.`, "", "Never share this code, even with our staff. If you did not ask for it, you can ignore this email."),
    }),
  },
  es: {
    invite: ({ name, agency, link }) => ({
      subject: `Su portal familiar de ${agency}`,
      text: lines(
        `Hola, ${name}:`,
        "",
        `${agency} abrió el portal familiar para usted. Allí puede leer y firmar documentos y ver las próximas visitas.`,
        "",
        link,
        "",
        "Inicie sesión con este correo electrónico. No hay contraseña: le enviamos un código por correo cada vez.",
      ),
    }),
    toSign: ({ name, agency, link }) => ({
      subject: "Tiene algo listo para firmar",
      text: lines(`Hola, ${name}:`, "", `${agency} le envió algo para leer y firmar en el portal familiar:`, link, "", "Inicie sesión con este correo electrónico. Le enviaremos un código por correo."),
    }),
    code: ({ otp, minutes }) => ({
      subject: `Su código para iniciar sesión: ${otp}`,
      text: lines(
        `Su código para iniciar sesión es ${otp}.`,
        `Funciona durante ${minutes} minutos.`,
        "",
        "Nunca comparta este código, ni siquiera con nuestro personal. Si usted no lo pidió, puede ignorar este correo.",
      ),
    }),
  },
};

export const familyEmailWords = (lang: Lang): FamilyEmailWords => words[lang];
