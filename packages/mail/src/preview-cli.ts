// pnpm --filter @tendline/mail preview
//
// Writes every template, for each sample agency, in English and Spanish, to
// packages/mail/.preview/ as HTML and as its plain-text twin. Open the HTML in
// a browser, or send it to Mailpit with EMAIL_DRIVER=smtp (PLAT-10).
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { emailFromEnv } from "@tendline/adapter-email";
import { mailBrand } from "./brand.ts";
import { render } from "./render.ts";
import { SAMPLE_AGENCIES, SAMPLES } from "./preview.ts";

const out = join(import.meta.dirname, "..", ".preview");
await mkdir(out, { recursive: true });
const mail = process.env.EMAIL_DRIVER === "smtp" ? emailFromEnv(process.env) : null;
for (const [slug, input] of Object.entries(SAMPLE_AGENCIES)) {
  const brand = mailBrand(input);
  for (const language of ["en", "es"] as const) {
    for (const { template, data } of SAMPLES) {
      const m = render(template, data as never, { brand, language });
      const name = `${template.id}.${slug}.${language}`;
      await writeFile(join(out, `${name}.html`), m.html);
      await writeFile(join(out, `${name}.txt`), `Subject: ${m.subject}\n\n${m.text}`);
      if (mail) await mail.send({ to: `preview@${slug}.example.test`, fromName: brand.name, subject: m.subject, text: m.text, html: m.html });
      process.stdout.write(`${name}\n`);
    }
  }
}
