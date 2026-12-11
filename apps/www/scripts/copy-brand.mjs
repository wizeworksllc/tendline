// Copies the Tendline brand (/brand) into public/brand: the logos in the header
// and footer, and the tab, home-screen and app-manifest icons.
// One source of truth: edit /brand, never public/brand.
import { cpSync, mkdirSync } from "node:fs";
import { URL, fileURLToPath } from "node:url";

const from = (p) => fileURLToPath(new URL(`../../../brand/${p}`, import.meta.url));
const to = (p) => fileURLToPath(new URL(`../public/brand/${p}`, import.meta.url));
mkdirSync(to(""), { recursive: true });
for (const f of ["tendline-horizontal.svg", "tendline-horizontal-reversed.svg", "tendline-symbol.svg"]) {
  cpSync(from(`svg/${f}`), to(f));
}
for (const f of ["favicon.svg", "favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "maskable-512.png"]) {
  cpSync(from(`web/${f}`), to(f));
}
cpSync(from("png/tendline-horizontal-1200.png"), to("tendline-horizontal-1200.png"));
