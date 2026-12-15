// REL-02 PLAT-08: what every app says when a release reached the server while
// a page was open, and the open page asks for something the new version no
// longer has. A reload fixes it; nothing else does.
import type { Lang } from "./index.ts";

export interface AppUpdatedWords {
  title: string;
  text: string;
  reload: string;
  /** REL-16: a newer version is live; this page still works on its own until the person reloads. */
  readyTitle: string;
  readyText: string;
  /** Field app only: work waiting to send is kept on the device through the reload. */
  outboxSafe: string;
  /** Any other error, on an app with no page error of its own. */
  errorTitle: string;
  errorText: string;
  tryAgain: string;
}

const en: AppUpdatedWords = {
  title: "The app was updated",
  text: "Reload to go on.",
  reload: "Reload",
  readyTitle: "A new version is ready",
  readyText: "Finish what you are typing, then reload.",
  outboxSafe: "Anything waiting to send stays on this device.",
  errorTitle: "This page couldn’t load",
  errorText: "Try again. If it still doesn’t load, reload the page.",
  tryAgain: "Try again",
};

const es: AppUpdatedWords = {
  title: "La aplicación se actualizó",
  text: "Vuelva a cargar para seguir.",
  reload: "Volver a cargar",
  readyTitle: "Hay una versión nueva",
  readyText: "Termine lo que está escribiendo y vuelva a cargar.",
  outboxSafe: "Lo que espera envío se queda en este dispositivo.",
  errorTitle: "Esta página no pudo cargar",
  errorText: "Inténtelo de nuevo. Si aún no carga, vuelva a cargar la página.",
  tryAgain: "Intentar de nuevo",
};

export function appUpdatedWords(lang: Lang): AppUpdatedWords {
  return lang === "es" ? es : en;
}
