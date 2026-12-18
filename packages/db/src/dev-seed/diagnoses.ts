// Local development only: synthetic diagnoses for the Profile tab (CLIENT-09).
// Most clients have one or two, some with a code and a date; a few have none yet.
import { asc } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { clientDiagnoses, clients } from "../schema.ts";
import { random } from "./random.ts";

const MAIN: [string, string][] = [
  ["Autism spectrum disorder", "F84.0"],
  ["Mild intellectual disability", "F70"],
  ["Moderate intellectual disability", "F71"],
  ["Cerebral palsy", "G80.9"],
  ["Down syndrome", "Q90.9"],
];
const ALSO: [string, string][] = [
  ["Epilepsy", "G40.909"],
  ["ADHD, combined type", "F90.2"],
  ["Generalized anxiety disorder", "F41.1"],
  ["Sleep disorder", "G47.9"],
];

export async function seedDiagnoses(tx: Tx, slug: string): Promise<number> {
  const existing = await tx.select({ id: clientDiagnoses.id }).from(clientDiagnoses).limit(1);
  if (existing.length) return 0;
  const r = random(`${slug}:diagnoses`);
  const people = await tx.select({ id: clients.id, dob: clients.dob }).from(clients).orderBy(asc(clients.lastName), asc(clients.id));
  const thisYear = new Date().getUTCFullYear();
  const rows = people.flatMap((c) => {
    const found = [r.next() < 0.92 ? r.pick(MAIN) : null, r.next() < 0.35 ? r.pick(ALSO) : null].filter((d) => d !== null);
    return found.map(([name, code]) => {
      const year = Math.min(Number(c.dob.slice(0, 4)) + r.int(3, 8), thisYear - 1);
      const dated = r.next() < 0.7;
      return {
        clientId: c.id,
        name,
        code: r.next() < 0.8 ? code : null,
        diagnosedOn: dated ? `${year}-${String(r.int(1, 12)).padStart(2, "0")}-${String(r.int(1, 28)).padStart(2, "0")}` : null,
      };
    });
  });
  if (rows.length) await tx.insert(clientDiagnoses).values(rows);
  return rows.length;
}
