// PLAT-08 D-152 (components.md, Overlays): a click on the backdrop never closes a form.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const root = fileURLToPath(new URL("../../..", import.meta.url)).replaceAll("\\", "/");
/** Pop-ups with nothing to type in, so nothing is lost. */
const READ_ONLY = ["apps/staff/app/referrals/form-link-dialog.tsx"];

it("PLAT-08 D-152 a click on the backdrop never closes a form", () => {
  const files = ["apps/staff", "apps/field", "apps/portal", "apps/console"]
    .flatMap((a) => ["app", "components"].map((d) => `${a}/${d}`))
    .concat("packages/ui/src")
    .flatMap((d) => readdirSync(`${root}/${d}`, { recursive: true, encoding: "utf8" }).map((f) => `${d}/${f.replaceAll("\\", "/")}`))
    .filter((f) => f.endsWith(".tsx") && !READ_ONLY.includes(f));
  const closes = files.filter((f) => [...readFileSync(`${root}/${f}`, "utf8").matchAll(/<Dialog(\s[^>]*)/g)].some((m) => !m[0].includes("disablePointerDismissal")));
  expect(closes).toEqual([]);
});
