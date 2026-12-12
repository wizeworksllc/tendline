import type { Lang } from "./index.ts";

/** The fixed words printed on a plan's PDF (CLIENT-02), in the reader's language. The plan's own words print as written. */
export interface PlanPdfWords {
  client: string;
  regionalCenter: string;
  kind: string;
  version: string;
  status: string;
  started: string;
  sent: string;
  final: string;
  reviewDue: string;
  /** Across each page of a draft. */
  draftMark: string;
  draftNote: string;
  nothingYet: string;
  doLabel: string;
  sayLabel: string;
  signatures: string;
  nobodyListed: string;
  notSigned: string;
  signed: (method: string, day: string) => string;
  printed: (day: string) => string;
  page: (n: number, of: number) => string;
}

const words: Record<Lang, PlanPdfWords> = {
  en: {
    client: "Client",
    regionalCenter: "Regional Center",
    kind: "Plan type",
    version: "Version",
    status: "Status",
    started: "Started",
    sent: "Sent for signature",
    final: "Final",
    reviewDue: "Review due",
    draftMark: "Draft",
    draftNote: "Draft. This version is not signed and is not in use.",
    nothingYet: "Nothing yet.",
    doLabel: "Do: ",
    sayLabel: "Say: ",
    signatures: "Signatures",
    nobodyListed: "Nobody is listed to sign yet.",
    notSigned: "Not signed yet",
    signed: (method, day) => `${method}, ${day}`,
    printed: (day) => `Printed ${day}`,
    page: (n, of) => `Page ${n} of ${of}`,
  },
  es: {
    client: "Cliente",
    regionalCenter: "Centro Regional",
    kind: "Tipo de plan",
    version: "Versión",
    status: "Estado",
    started: "Empezado",
    sent: "Enviado para firmar",
    final: "Final",
    reviewDue: "Revisión",
    draftMark: "Borrador",
    draftNote: "Borrador. Esta versión no está firmada y no está en uso.",
    nothingYet: "Aún no hay nada.",
    doLabel: "Hacer: ",
    sayLabel: "Decir: ",
    signatures: "Firmas",
    nobodyListed: "Todavía no hay nadie para firmar.",
    notSigned: "Sin firmar todavía",
    signed: (method, day) => `${method}, ${day}`,
    printed: (day) => `Impreso el ${day}`,
    page: (n, of) => `Página ${n} de ${of}`,
  },
};

export const planPdfWords = (lang: Lang): PlanPdfWords => words[lang];
