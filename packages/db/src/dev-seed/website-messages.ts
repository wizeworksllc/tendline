// Local development only: synthetic messages from the website's contact page
// (WEB-16). Some wait, two of them for days; the rest are done.
import { sql } from "drizzle-orm";
import type { MessageTopic } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { staff, websiteMessages } from "../schema.ts";

/** Name, email, phone, topic, language, hours since it came, hours until it was done (null: it waits), words. */
const SENT: [string, string | null, string | null, MessageTopic, "en" | "es", number, number | null, string][] = [
  ["Priya Raman", "priya.raman@example.test", "(559) 555-0142", "services", "en", 101, null, "Our son's coordinator told us about your agency. Do you have anyone who works weekday afternoons in Clovis?"],
  ["Marcus Bell", null, "(559) 555-0167", "private_pay", "en", 77, null, "I would like to pay for parent training myself. What does an hour cost, and how long is the wait?"],
  ["Lucía Herrera", "lucia.herrera@example.test", null, "services", "es", 30, null, "¿Tienen personal que hable español en Madera? Quisiera saber cómo empezar."],
  ["Owen Park", "owen.park@example.test", "(661) 555-0119", "careers", "en", 20, null, "I finish my degree in May and want to work as a behavior consultant. Who should I send my resume to?"],
  ["Dana Whitfield", "dana.whitfield@example.test", null, "general", "en", 3, null, "We run a community center in Visalia and would like to host one of your parent evenings."],
  ["Helen Cho", "helen.cho@example.test", "(559) 555-0188", "services", "en", 150, 20, "Do you serve Tulare County?"],
  ["Rafael Ortiz", null, "(559) 555-0123", "private_pay", "es", 190, 26, "¿Aceptan pagos por mes?"],
  ["Grace Lindqvist", "grace.lindqvist@example.test", null, "careers", "en", 240, 40, "Are you hiring for crisis shifts on weekends?"],
  ["Tom Avery", "tom.avery@example.test", "(661) 555-0175", "general", "en", 290, 12, "Your flyer has an old phone number on it."],
  ["Nadia Karim", "nadia.karim@example.test", null, "services", "en", 340, 30, "What should we have ready before the first visit?"],
  ["Joel Santos", null, "(559) 555-0136", "services", "en", 400, 22, "Can a first meeting be by video?"],
  ["Beth Orlova", "beth.orlova@example.test", null, "private_pay", "en", 460, 50, "Do you give receipts we can send to our insurance?"],
];

export async function seedWebsiteMessages(tx: Tx): Promise<number> {
  const existing = await tx.select({ id: websiteMessages.id }).from(websiteMessages).limit(1);
  if (existing.length) return 0;
  const [office] = await tx.select({ id: staff.id }).from(staff).where(sql`${staff.active} and ${staff.roles} && array['owner','operations']::text[]`).orderBy(staff.name).limit(1);
  if (!office) return 0;
  await tx.insert(websiteMessages).values(
    SENT.map(([name, email, phone, topic, lang, ago, doneAfter, body]) => ({
      name,
      email,
      phone,
      topic,
      lang,
      body,
      receivedAt: sql`now() - make_interval(hours => ${ago}::int)`,
      doneAt: doneAfter === null ? null : sql`now() - make_interval(hours => ${ago - doneAfter}::int)`,
      doneBy: doneAfter === null ? null : office.id,
    })),
  );
  return SENT.length;
}
