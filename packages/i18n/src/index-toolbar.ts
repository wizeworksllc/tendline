// D-131: the words of an index page around its search bar (Export, Table and Cards), the same in every app.
// The staff words carry them as shared.index; the field words as index.
const en = {
  filters: "Filters",
  exportList: "Export this list",
  views: "View",
  table: "Table",
  cards: "Cards",
  /** The last column of a list, whose rows open. */
  open: "Open",
  /** The words typed, or the filters, leave no rows. */
  noMatch: "Nothing matches",
  noMatchText: "Try other words, or change the filters.",
  view: "View",
};

const es: typeof en = {
  filters: "Filtros",
  exportList: "Exportar esta lista",
  views: "Vista",
  table: "Tabla",
  cards: "Tarjetas",
  open: "Abrir",
  noMatch: "Nada coincide",
  noMatchText: "Pruebe otras palabras o cambie los filtros.",
  view: "Vista",
};

export const indexToolbar = { en, es };
export type IndexToolbarWords = typeof en;
