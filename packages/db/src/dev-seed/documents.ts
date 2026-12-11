// Local development only: synthetic files on each served client's record
// (CLIENT-07). Each is a one-page PDF that says it is synthetic. The bytes go
// through the storage the API uses, so opening one in the app works end to end.
import { createHash, randomUUID } from "node:crypto";
import { asc, ne, sql } from "drizzle-orm";
import type { DocumentKind } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { clients, documents, staff } from "../schema.ts";
import { random } from "./random.ts";

/** Stores bytes at a key; the seed command passes the storage adapter's put. */
export type PutFile = (key: string, bytes: Uint8Array, contentType: string) => Promise<void>;

const SET: { kind: DocumentKind; title: string; file: string; chance: number; family: boolean }[] = [
  { kind: "consent", title: "Consent to services", file: "consent-signed.pdf", chance: 1, family: true },
  { kind: "authorization", title: "Regional Center authorization letter", file: "RC-authorization-letter.pdf", chance: 0.85, family: false },
  { kind: "referral", title: "Referral packet", file: "referral-packet.pdf", chance: 0.6, family: false },
  { kind: "assessment", title: "Functional behavior assessment", file: "FBA-report.pdf", chance: 0.5, family: true },
  { kind: "report", title: "Quarterly progress report", file: "progress-report-Q3.pdf", chance: 0.4, family: true },
  { kind: "other", title: "School IEP summary", file: "IEP-summary-scan.pdf", chance: 0.2, family: false },
];

/** A valid one-page PDF with two lines of text. */
export function syntheticPdf(lines: string[]): Uint8Array {
  const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const text = lines.map((l, i) => `BT /F1 ${i === 0 ? 18 : 12} Tf 72 ${720 - i * 28} Td (${esc(l)}) Tj ET`).join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

export async function seedDocuments(tx: Tx, slug: string, tenantId: string, put: PutFile): Promise<number> {
  const [any] = await tx.select({ n: sql<number>`count(*)::int` }).from(documents);
  if (any!.n > 0) return 0;
  const r = random(`${slug}:documents`);
  const office = await tx.select({ id: staff.id }).from(staff).where(sql`${staff.active} and ${staff.roles} && array['operations','owner']::text[]`);
  const list = await tx.select({ id: clients.id, since: sql<string>`${clients.createdAt}::date::text` }).from(clients).where(ne(clients.status, "discharged")).orderBy(asc(clients.lastName));
  let made = 0;
  for (const c of list) {
    for (const d of SET) {
      if (r.next() > d.chance) continue;
      const id = randomUUID();
      const blobKey = `tenants/${tenantId}/clients/${c.id}/documents/${id}`;
      const bytes = syntheticPdf([`${d.title}`, "SYNTHETIC DEVELOPMENT DOCUMENT. Not a real record.", `Reference ${id.slice(0, 8)}`]);
      await put(blobKey, bytes, "application/pdf");
      const daysAgo = r.int(3, 240);
      await tx.insert(documents).values({
        id,
        clientId: c.id,
        kind: d.kind,
        title: d.title,
        fileName: d.file,
        contentType: "application/pdf",
        sizeBytes: bytes.byteLength,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        blobKey,
        familyCanSee: d.family && r.next() < 0.7,
        uploadedAt: new Date(Date.now() - daysAgo * 86_400_000 - r.int(0, 8) * 3_600_000),
        uploadedBy: office.length ? r.pick(office).id : null,
      });
      made++;
    }
  }
  return made;
}
