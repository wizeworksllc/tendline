// The staff app's shared words, English and Spanish (NAV-12): actions and
// states that many screens use, the page frame and the person's language
// setting. Screen words live in one file per part of the app.

const en = {
  common: {
    /** A session note's behaviors answer when none happened, and its plan-steps answer when none was used. */
    noneSeen: "None of these happened",
    noneUsed: "No step was used",
    save: "Save",
    saveChanges: "Save changes",
    cancel: "Cancel",
    close: "Close",
    back: "Back",
    edit: "Edit",
    /** For a screen reader, when a page has several Edit buttons. */
    editNamed: (what: string) => `Edit ${what}`,
    remove: "Remove",
    search: "Search",
    clearSearch: "Clear search",
    /** Under a type-to-pick list when nothing matches what was typed. */
    noOptionMatch: "Nothing matches. Check the spelling.",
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
    /** STAFF-01: how the person's title reads in Spanish on the family portal. */
    titleForm: "Your title in Spanish",
    titleFormLede: "Families who read the portal in Spanish see your role this way. Spanish job titles change with the person. Pick the one you use.",
    titleForms: { masculine: "Consultor de conducta", feminine: "Consultora de conducta", neutral: "Especialista en conducta" },
    titleFormFailed: "Your choice was not saved. Try again.",
  },
};

type Words = typeof en;

const es: Words = {
  common: {
    noneSeen: "No pasó ninguna",
    noneUsed: "No se usó ningún paso",
    save: "Guardar",
    saveChanges: "Guardar cambios",
    cancel: "Cancelar",
    close: "Cerrar",
    back: "Volver",
    edit: "Editar",
    editNamed: (what: string) => `Editar ${what}`,
    remove: "Quitar",
    search: "Buscar",
    clearSearch: "Borrar la búsqueda",
    noOptionMatch: "Nada coincide. Revise cómo lo escribió.",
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
    titleForm: "Su cargo en español",
    titleFormLede: "Las familias que leen el portal en español ven su función así. Elija la forma que usa.",
    titleForms: { masculine: "Consultor de conducta", feminine: "Consultora de conducta", neutral: "Especialista en conducta" },
    titleFormFailed: "No se guardó su elección. Vuelva a intentarlo.",
  },
};

export const frame = { en, es };
