// D-152: the words every app's modals and side panels share.
import type { Lang } from "./index.ts";

const en = {
  close: "Close",
  /** On a phone, where the panel fills the screen. */
  back: "Back to the list",
  previous: "Previous",
  next: "Next",
  ask: "Discard what you typed?",
  keep: "Keep editing",
  discard: "Discard",
};
export type OverlayWords = typeof en;

const es: OverlayWords = {
  close: "Cerrar",
  back: "Volver a la lista",
  previous: "Anterior",
  next: "Siguiente",
  ask: "¿Descartar lo que escribió?",
  keep: "Seguir editando",
  discard: "Descartar",
};

export const overlayWords = (lang: Lang): OverlayWords => (lang === "es" ? es : en);
