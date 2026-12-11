// Local development only: synthetic referrals around today. Most were accepted
// and became the seeded clients; a few are open on the clock (one overdue, one
// for someone younger than the crisis age), one is waitlisted, two declined.
import { isNotNull, sql } from "drizzle-orm";
import { respondBy } from "@tendline/domain";
import { REFERRAL_CLOCK_HOURS, type ClientService, type ReferralSource, type ReferralStatus } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { clients, holidays, referralEvents, referrals, regionalCenters } from "../schema.ts";
import { FIRST_NAMES, LAST_NAMES } from "./names.ts";
import { random } from "./random.ts";

const COORDINATORS = ["Sofia Vargas", "Mark Ellison", "Darnell Price", "Yer Lee", "Anita Grewal", "Ruben Solis", "Talin Hovsepian"];
const REASONS = [
  "Escalating self-injury at home after a change in school placement. Family asks for in-home crisis support.",
  "Two police contacts in the last month after leaving the house at night. Parents ask for a crisis plan.",
  "Aggression toward siblings has increased since a move. The family needs behavior support at home.",
  "Group home staff report property damage most evenings. The home asks for staff training and a plan.",
  "New diagnosis and frequent meltdowns at the day program. The coordinator asks for an assessment.",
  "Hospital discharge after a crisis stay. The team asks for crisis support for the first 90 days.",
];

/** A local "YYYY-MM-DDTHH:MM" moved by whole minutes. */
const shift = (stamp: string, minutes: number) => new Date(new Date(`${stamp}:00Z`).getTime() + minutes * 60_000).toISOString().slice(0, 16);
const at = (stamp: string) => sql`(${stamp.slice(0, 10)}::date + ${stamp.slice(11, 16)}::time)::timestamp::timestamptz`;
const email = (name: string) => `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@rc.example.org`;

interface Plan {
  hoursAgo: number;
  status: ReferralStatus;
  /** Minutes after receipt of the first response. */
  answeredAfter?: number;
  note?: string;
  service?: ClientService;
  age?: number;
  /** Use a seeded client: accepted referrals became clients, and one open referral is for someone already on file. */
  client?: boolean;
}

export async function seedReferrals(tx: Tx, slug: string): Promise<number> {
  const existing = await tx.select({ id: referrals.id }).from(referrals).limit(1);
  if (existing.length) return 0;
  const r = random(`${slug}:referrals`);
  const centers = await tx.select({ id: regionalCenters.id }).from(regionalCenters);
  if (!centers.length) return 0;
  const people = await tx
    .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName, dob: clients.dob, uci: clients.uci, language: clients.language, rc: clients.regionalCenterId, services: clients.services })
    .from(clients)
    // With a UCI, so the open referral for someone already on file can be matched.
    .where(isNotNull(clients.uci))
    .limit(14);
  const [n] = await tx.execute<{ now: string }>(sql`select to_char(now(), 'YYYY-MM-DD"T"HH24:MI') as now`);
  const now = n!.now;
  const off = new Set((await tx.select({ day: holidays.day }).from(holidays)).map((h) => h.day));

  const plans: Plan[] = [
    { hoursAgo: 3, status: "new", service: "crisis" },
    { hoursAgo: 20, status: "new", service: "crisis", age: 8 },
    { hoursAgo: 75, status: "new", service: "fbs" },
    { hoursAgo: 30, status: "new", service: "crisis", client: true },
    { hoursAgo: 26, status: "contacted", answeredAfter: 70, note: "Left a voicemail for the coordinator." },
    { hoursAgo: 52, status: "contacted", answeredAfter: 240, note: "Spoke with the coordinator. Waiting for the IPP." },
    { hoursAgo: 24 * 9, status: "waitlisted", answeredAfter: 300, note: "No Spanish-speaking consultant in the area until January." },
    { hoursAgo: 24 * 12, status: "declined", answeredAfter: 180, note: "Outside our service area." },
    { hoursAgo: 24 * 20, status: "declined", answeredAfter: 1700, note: "The family chose another provider." },
    ...people.slice(0, 10).map((_, i): Plan => ({ hoursAgo: 24 * (4 + i * 4), status: "accepted", answeredAfter: 60 + i * 47, client: true })),
  ];

  let made = 0;
  let used = 0;
  for (const p of plans) {
    const received = shift(now, -p.hoursAgo * 60 - r.int(0, 50));
    const due = respondBy(received, off, REFERRAL_CLOCK_HOURS);
    const person = p.client ? people[used++ % people.length]! : null;
    const coordinator = r.pick(COORDINATORS);
    const age = p.age ?? r.int(11, 34);
    const dob = person?.dob ?? `${Number(now.slice(0, 4)) - age - 1}-${String(r.int(1, 12)).padStart(2, "0")}-${String(r.int(1, 28)).padStart(2, "0")}`;
    const service: ClientService = p.service ?? (person?.services[0] as ClientService | undefined) ?? "crisis";
    const answered = p.answeredAfter === undefined ? null : shift(received, p.answeredAfter);
    const source: ReferralSource = r.next() < 0.6 ? "email" : "phone";
    const [row] = await tx
      .insert(referrals)
      .values({
        receivedAt: at(received),
        source,
        regionalCenterId: person?.rc ?? r.pick(centers).id,
        coordinatorName: coordinator,
        coordinatorEmail: email(coordinator),
        coordinatorPhone: `(559) 555-01${String(r.int(10, 99))}`,
        firstName: person?.firstName ?? r.pick(FIRST_NAMES),
        lastName: person?.lastName ?? r.pick(LAST_NAMES),
        dob,
        uci: person?.uci ?? null,
        language: person?.language ?? (r.next() < 0.3 ? "es" : "en"),
        service,
        reason: r.pick(REASONS),
        status: p.status,
        respondBy: at(due),
        respondedAt: answered ? at(answered) : null,
        clientId: p.status === "accepted" ? person!.id : null,
      })
      .returning({ id: referrals.id });
    const id = row!.id;
    await tx.insert(referralEvents).values({ referralId: id, status: "new", at: at(received) });
    if (answered) {
      // A contact first, then the decision a day later, for those that went further.
      if (p.status !== "contacted") await tx.insert(referralEvents).values({ referralId: id, status: "contacted", note: "Called the coordinator.", at: at(answered) });
      const last = p.status === "contacted" ? answered : shift(answered, 24 * 60);
      await tx.insert(referralEvents).values({ referralId: id, status: p.status, note: p.note ?? "", at: at(last < now ? last : answered) });
    }
    made++;
  }
  return made;
}
