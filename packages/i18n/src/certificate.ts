import type { Lang } from "./index.ts";

/** The words printed on a course certificate (LMS-03), in the person's language. */
export interface CertificateWords {
  heading: string;
  certifies: string;
  completed: string;
  lessons: (n: number) => string;
  finishedOn: (day: string) => string;
  issuedBy: (agency: string) => string;
  number: (code: string) => string;
}

const words: Record<Lang, CertificateWords> = {
  en: {
    heading: "Certificate of completion",
    certifies: "This certifies that",
    completed: "completed the course",
    lessons: (n) => (n === 1 ? "1 lesson" : `${n} lessons`),
    finishedOn: (day) => `Finished ${day}`,
    issuedBy: (agency) => `Issued by ${agency}`,
    number: (code) => `Certificate ${code}`,
  },
  es: {
    heading: "Certificado de finalización",
    certifies: "Se certifica que",
    completed: "completó el curso",
    lessons: (n) => (n === 1 ? "1 lección" : `${n} lecciones`),
    finishedOn: (day) => `Terminado el ${day}`,
    issuedBy: (agency) => `Emitido por ${agency}`,
    number: (code) => `Certificado ${code}`,
  },
};

export const certificateWords = (lang: Lang): CertificateWords => words[lang];
