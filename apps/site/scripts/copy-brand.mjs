// Copies the Tendline platform brand (/brand) into public/brand, so the
// "Powered by Tendline" credit and the fallback tab icon use the real files.
// One source of truth: edit /brand, never public/brand.
import { cpSync, mkdirSync } from "node:fs";
import { URL, fileURLToPath } from "node:url";

const from = (p) => fileURLToPath(new URL(`../../../brand/${p}`, import.meta.url));
const to = (p) => fileURLToPath(new URL(`../public/brand/${p}`, import.meta.url));
mkdirSync(to(""), { recursive: true });
for (const f of ["tendline-horizontal.svg", "tendline-horizontal-reversed.svg", "tendline-symbol.svg"]) {
  cpSync(from(`svg/${f}`), to(f));
}
for (const f of ["favicon.svg", "favicon.ico", "apple-touch-icon.png"]) cpSync(from(`web/${f}`), to(f));
