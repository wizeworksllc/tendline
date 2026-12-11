// The staff app's shared words, English and Spanish (NAV-12): actions and
// states that many screens use, the page frame and the person's language
// setting. Screen words live in one file per part of the app.

const en = {
  common: {
    save: "Save",
    saveChanges: "Save changes",
    cancel: "Cancel",
    close: "Close",
    back: "Back",
    edit: "Edit",
    remove: "Remove",
    search: "Search",
    clearSearch: "Clear search",
    export: "Export",
    show: "Show",
    hide: "Hide",
    none: "None",
    everyone: "Everyone",
    today: "Today",
    yes: "Yes",
    no: "No",
    loading: "Loading",
    previousPage: "Previous page",
    nextPage: "Next page",
    pageOf: (page: number, pages: number) => `Page ${page} of ${pages}`,
    saved: "Saved",
    notSaved: "That was not saved. Try again.",
  },
  language: {
    title: "Language",
    summary: "The language you read Tendline in.",
    lede: "Choose the language for your screens. It follows you to every device you sign in on. Families and consultants choose their own.",
    failed: "Your language was not saved. Try again.",
  },
};

type Words = typeof en;

const es: Words = {
  common: {
    save: "Guardar",
    saveChanges: "Guardar cambios",
    cancel: "Cancelar",
    close: "Cerrar",
    back: "Volver",
    edit: "Editar",
    remove: "Quitar",
    search: "Buscar",
    clearSearch: "Borrar la búsqueda",
    export: "Exportar",
    show: "Mostrar",
    hide: "Ocultar",
    none: "Ninguno",
    everyone: "Todos",
    today: "Hoy",
    yes: "Sí",
    no: "No",
    loading: "Cargando",
    previousPage: "Página anterior",
    nextPage: "Página siguiente",
    pageOf: (page: number, pages: number) => `Página ${page} de ${pages}`,
    saved: "Guardado",
    notSaved: "No se guardó. Vuelva a intentarlo.",
  },
  language: {
    title: "Idioma",
    summary: "El idioma en que lee Tendline.",
    lede: "Elija el idioma de sus pantallas. Le sigue a cada dispositivo donde inicie sesión. Las familias y los consultores eligen el suyo.",
    failed: "No se guardó su idioma. Vuelva a intentarlo.",
  },
};

export const frame = { en, es };
