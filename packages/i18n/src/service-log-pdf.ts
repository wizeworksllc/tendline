import type { Lang } from "./index.ts";

/** The fixed words printed on a visit's service log (VISIT-16), in the reader's language. Note answers print as written. */
export interface ServiceLogPdfWords {
  /** The document's title, and the browser tab's: never the client. */
  title: string;
  client: string;
  uci: string;
  service: string;
  day: string;
  booked: string;
  /** VISIT-26: where the service took place. */
  location: string;
  checkIn: string;
  checkOut: string;
  verification: string;
  verified: string;
  /** "Flagged: Checked in away from the address". */
  flagged: (why: string) => string;
  units: string;
  consultant: string;
  /** VISIT-27: the consultant's own words. */
  details: string;
  servicesPerformed: string;
  additionalDetails: string;
  submitted: string;
  /** "Ana Ruiz, Dec 3, 2026 at 4:10 PM". */
  submittedBy: (name: string, day: string, time: string) => string;
  approved: string;
  approvedBy: (name: string, day: string) => string;
  approvedAuto: (day: string) => string;
  notApproved: string;
  /** How a check-in or out was taken: "Code scan", or "Manual: The binder isn’t here". */
  how: (method: string, reason: string | null) => string;
  printed: (day: string) => string;
  page: (n: number, of: number) => string;
}

const words: Record<Lang, ServiceLogPdfWords> = {
  en: {
    title: "Service log",
    client: "Client",
    uci: "UCI",
    service: "Service",
    day: "Date",
    booked: "Booked",
    location: "Location",
    checkIn: "Check-in",
    checkOut: "Check-out",
    verification: "Verification",
    verified: "Every check passed",
    flagged: (why) => `Flagged: ${why}`,
    units: "Units",
    consultant: "Consultant",
    details: "Service details",
    servicesPerformed: "Services performed",
    additionalDetails: "Additional details",
    submitted: "Submitted",
    submittedBy: (name, day, time) => `${name}, ${day} at ${time}`,
    approved: "Approved",
    approvedBy: (name, day) => `${name}, ${day}`,
    approvedAuto: (day) => `Automatically, ${day}`,
    notApproved: "Not approved yet",
    how: (method, reason) => (reason ? `${method}: ${reason}` : method),
    printed: (day) => `Printed ${day}`,
    page: (n, of) => `Page ${n} of ${of}`,
  },
  es: {
    title: "Registro de servicio",
    client: "Cliente",
    uci: "UCI",
    service: "Servicio",
    day: "Fecha",
    booked: "Programada",
    location: "Lugar",
    checkIn: "Llegada",
    checkOut: "Salida",
    verification: "Verificación",
    verified: "Pasó todas las verificaciones",
    flagged: (why) => `Marcada: ${why}`,
    units: "Unidades",
    consultant: "Consultor",
    details: "Detalles del servicio",
    servicesPerformed: "Servicios realizados",
    additionalDetails: "Detalles adicionales",
    submitted: "Enviado",
    submittedBy: (name, day, time) => `${name}, ${day} a las ${time}`,
    approved: "Aprobada",
    approvedBy: (name, day) => `${name}, ${day}`,
    approvedAuto: (day) => `Automáticamente, ${day}`,
    notApproved: "Aún sin aprobar",
    how: (method, reason) => (reason ? `${method}: ${reason}` : method),
    printed: (day) => `Impreso el ${day}`,
    page: (n, of) => `Página ${n} de ${of}`,
  },
};

export const serviceLogPdfWords = (lang: Lang): ServiceLogPdfWords => words[lang];
