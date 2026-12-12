// The words under a file box when a file is refused (@tendline/ui/file-drop),
// English and Spanish. The box's own hint already says which files it takes.
import type { Lang } from "./index.ts";

export interface FileDropWords {
  /** The file is not a kind this box takes. */
  type: (file: string) => string;
  /** The file is over this box's size limit. */
  size: (file: string) => string;
}

const en: FileDropWords = {
  type: (file) => `${file} can't be added here. Check the kinds of file above.`,
  size: (file) => `${file} is too big. Check the size limit above.`,
};

const es: FileDropWords = {
  type: (file) => `${file} no se puede agregar aquí. Revise los tipos de archivo arriba.`,
  size: (file) => `${file} es demasiado grande. Revise el límite de tamaño arriba.`,
};

export const fileDropWords = (lang: Lang): FileDropWords => (lang === "es" ? es : en);
