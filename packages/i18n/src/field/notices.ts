// The consultant app's notices words, English and Spanish (PLAT-04, VISIT-11).
// The words for each kind of notice are terms().notification.

const en = {
  title: "Notices",
  backToMe: "Back to Me",
  lede: "Visits sent back to you and credentials to renew. Open a sent-back visit to fix its note.",
  unread: (n: number) => (n === 1 ? "1 unread" : `${n} unread`),
  noneUnread: "Nothing unread",
  isNew: "New",
  markAll: "Mark all as read",
  empty: "No notices yet",
  emptyText: "A visit sent back to you, or a credential about to expire, shows here. An email tells you when one arrives.",
  gone: "The record is no longer on file",
  /** Under a notice the consultant app has no screen for. */
  atOffice: "The office has the details",
  /** Today, when there are unread notices. */
  homeNew: (n: number) => (n === 1 ? "1 new notice" : `${n} new notices`),
};

const es: typeof en = {
  title: "Avisos",
  backToMe: "Volver a Yo",
  lede: "Visitas que le devolvieron y credenciales por renovar. Abra una visita devuelta para corregir su nota.",
  unread: (n) => (n === 1 ? "1 sin leer" : `${n} sin leer`),
  noneUnread: "Nada sin leer",
  isNew: "Nuevo",
  markAll: "Marcar todo como leído",
  empty: "Todavía no hay avisos",
  emptyText: "Aquí aparece una visita que le devolvieron o una credencial por vencer. Un correo le avisa cuando llega uno.",
  gone: "El registro ya no está en el archivo",
  atOffice: "La oficina tiene los detalles",
  homeNew: (n) => (n === 1 ? "1 aviso nuevo" : `${n} avisos nuevos`),
};

export const notices = { en, es };
