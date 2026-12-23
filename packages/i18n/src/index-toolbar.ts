// D-131: the words of the index page toolbar (filters, Clear filters, Table and Cards), the same in every
// app. The staff words carry them as shared.index; the field words as index.
const en = {
  filters: "Filters",
  filtersOn: (n: number) => `${n} ${n === 1 ? "filter" : "filters"} on`,
  clear: "Clear filters",
  done: "Done",
  exportList: "Export this list",
  withCount: (label: string, n: number) => `${label} (${n})`,
  views: "View",
  table: "Table",
  cards: "Cards",
};

const es: typeof en = {
  filters: "Filtros",
  filtersOn: (n) => `${n} ${n === 1 ? "filtro activo" : "filtros activos"}`,
  clear: "Borrar filtros",
  done: "Listo",
  exportList: "Exportar esta lista",
  withCount: (label, n) => `${label} (${n})`,
  views: "Vista",
  table: "Tabla",
  cards: "Tarjetas",
};

export const indexToolbar = { en, es };
export type IndexToolbarWords = typeof en;
