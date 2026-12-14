// The AI pack's refusals (REF-08, VISIT-13), English and Spanish: the API says
// them to the person in the language they read the app in.
import type { Lang } from "./index.ts";

export interface AiPackWords {
  tooLarge: string;
  choosePdf: string;
  pdfNoWords: string;
  pdfFailed: string;
  checkFailed: string;
  recordFirst: string;
  voiceFormat: string;
  noWordsHeard: string;
}

const en: AiPackWords = {
  tooLarge: "The file must be 20 MB or smaller",
  choosePdf: "Choose a PDF",
  pdfNoWords: "No words were found in this PDF. Type the referral in.",
  pdfFailed: "The PDF could not be read. Try again, or type the referral in.",
  checkFailed: "The AI check did not work. Try again.",
  recordFirst: "Record the note first",
  voiceFormat: "This phone recorded in a format the AI pack can't read",
  noWordsHeard: "No words were heard. Try again, closer to the phone.",
};

const es: AiPackWords = {
  tooLarge: "El archivo debe ser de 20 MB o menos",
  choosePdf: "Elija un PDF",
  pdfNoWords: "No se encontraron palabras en este PDF. Escriba el referido a mano.",
  pdfFailed: "No se pudo leer el PDF. Intente de nuevo, o escriba el referido a mano.",
  checkFailed: "La revisión con IA no funcionó. Intente de nuevo.",
  recordFirst: "Primero grabe la nota",
  voiceFormat: "Este teléfono grabó en un formato que el paquete de IA no puede leer",
  noWordsHeard: "No se oyeron palabras. Intente de nuevo, más cerca del teléfono.",
};

export const aiPackWords = (lang: Lang): AiPackWords => (lang === "es" ? es : en);
