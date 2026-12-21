import { fileURLToPath } from "node:url";

/** The notes folder, for Node code that runs from the sources. A Next.js build passes its own path. */
export const NOTES_DIR = fileURLToPath(new URL("../notes/", import.meta.url));
