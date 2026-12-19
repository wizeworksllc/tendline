// The consultant app's notices words, English and Spanish (PLAT-04, VISIT-11).
// The words for each kind of notice are terms().notification.

const en = {
  title: "Notices",
  unread: (n: number) => (n === 1 ? "1 unread" : `${n} unread`),
  tabs: "Which notices",
  unreadTab: "Unread",
  allTab: "All",
  allRead: "Nothing unread",
  allReadText: "You have read every notice. Open All to see them again.",
  /** Day headings over the list, on the reader's clock. Earlier days use f.longDay. */
  today: "Today",
  yesterday: "Yesterday",
  isNew: "New",
  markAll: "Mark all read",
  empty: "No notices yet",
  emptyText: "A visit sent back to you, a credential about to expire, or news from the office shows here. An email tells you when one arrives.",
  gone: "The record is no longer on file",
  /** Under a notice the consultant app has no screen for. */
  atOffice: "The office has the details",
  /** Today, when there are unread notices. */
  homeNew: (n: number) => (n === 1 ? "1 new notice" : `${n} new notices`),
};

const es: typeof en = {
  title: "Avisos",
  unread: (n) => (n === 1 ? "1 sin leer" : `${n} sin leer`),
  tabs: "Qué avisos",
  unreadTab: "Sin leer",
  allTab: "Todos",
  allRead: "Nada sin leer",
  allReadText: "Ya leyó todos los avisos. Abra Todos para verlos de nuevo.",
  today: "Hoy",
  yesterday: "Ayer",
  isNew: "Nuevo",
  markAll: "Marcar todo leído",
  empty: "Todavía no hay avisos",
  emptyText: "Aquí aparece una visita que le devolvieron, una credencial por vencer o una noticia de la oficina. Un correo le avisa cuando llega uno.",
  gone: "El registro ya no está en el archivo",
  atOffice: "La oficina tiene los detalles",
  homeNew: (n) => (n === 1 ? "1 aviso nuevo" : `${n} avisos nuevos`),
};

export const notices = { en, es };
