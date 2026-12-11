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
};

export function mailWords(lang: Lang): MailWords {
  return lang === "es" ? es : en;
}
