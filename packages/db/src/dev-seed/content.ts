// Local development only: made-up announcements and library articles
// (CONTENT-01 to CONTENT-08), and who has read and confirmed them. Every word
// is invented; none of it is agency policy.
import { eq, inArray, sql } from "drizzle-orm";
import type { ContentAudience, ContentBlock } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { contentItems, contentVersions, staff } from "../schema.ts";

interface Seeded {
  kind: "announcement" | "article";
  audience: ContentAudience[];
  pinned?: boolean;
  confirm?: boolean;
  /** Days from today it went out; null for a draft. A negative number is still to come. */
  publishedDaysAgo: number | null;
  /** Days from today an announcement ends. */
  endsInDays?: number;
  versions: { en: [string, ContentBlock[]]; es?: [string, ContentBlock[]] }[];
}

const ITEMS: Seeded[] = [
  {
    kind: "announcement",
    audience: ["consultant", "bcba"],
    pinned: true,
    confirm: true,
    publishedDaysAgo: 3,
    endsInDays: 20,
    versions: [
      {
        en: [
          "New mileage form starts January 4",
          [
            { kind: "text", text: "From **January 4**, mileage goes on the visit itself. The paper form is no longer accepted." },
            { kind: "heading", text: "What changes" },
            { kind: "list", items: ["Enter miles when you check out of a visit.", "Facility sessions count once per day.", "Your first and last trip of the day is not paid."] },
            { kind: "text", text: "Ask your BCBA if a trip does not fit these rules." },
          ],
        ],
        es: [
          "El nuevo formulario de millaje empieza el 4 de enero",
          [
            { kind: "text", text: "Desde el **4 de enero**, el millaje se anota en la visita. Ya no se acepta el formulario en papel." },
            { kind: "heading", text: "Qué cambia" },
            { kind: "list", items: ["Anote las millas al salir de la visita.", "Las sesiones en un centro cuentan una vez al día.", "El primer y el último viaje del día no se pagan."] },
            { kind: "text", text: "Pregunte a su BCBA si un viaje no encaja con estas reglas." },
          ],
        ],
      },
    ],
  },
  {
    kind: "announcement",
    audience: ["owner", "operations", "billing", "bcba", "consultant", "crisis", "family", "facility"],
    publishedDaysAgo: 1,
    endsInDays: 16,
    versions: [
      {
        en: ["The office is closed December 24 and 25", [{ kind: "text", text: "The office is closed on **December 24 and 25**. The crisis line stays open. Visits on those days go ahead only when the family asks for them." }]],
        es: ["La oficina cierra el 24 y 25 de diciembre", [{ kind: "text", text: "La oficina cierra el **24 y 25 de diciembre**. La línea de crisis sigue abierta. Las visitas de esos días solo se hacen si la familia las pide." }]],
      },
    ],
  },
  {
    kind: "article",
    audience: ["bcba", "consultant", "crisis"],
    publishedDaysAgo: 40,
    versions: [
      {
        en: ["How to log a crisis call", [{ kind: "text", text: "Log every call before the end of your shift." }]],
      },
      {
        en: [
          "How to log a crisis call",
          [
            { kind: "text", text: "Log every call **before the end of your shift**, even a short one." },
            { kind: "heading", text: "Steps" },
            { kind: "list", items: ["Open Crisis and choose Log a call.", "Pick the client and the time the call came in.", "Write what happened and what you advised.", "Mark whether the BCBA needs to follow up."] },
            { kind: "link", text: "Open Crisis", href: "/crisis" },
          ],
        ],
      },
    ],
  },
  {
    kind: "article",
    audience: ["family", "public"],
    publishedDaysAgo: 60,
    versions: [
      {
        en: [
          "What Regional Center funding pays for",
          [
            { kind: "text", text: "A Regional Center can pay for behavior services when a child qualifies. The family does not pay for approved hours." },
            { kind: "heading", text: "How it starts" },
            { kind: "list", items: ["Ask your service coordinator for a referral.", "We contact you to book an assessment.", "The Regional Center approves a number of hours."] },
          ],
        ],
        es: [
          "Qué paga el Centro Regional",
          [
            { kind: "text", text: "Un Centro Regional puede pagar servicios de conducta cuando el niño califica. La familia no paga las horas aprobadas." },
            { kind: "heading", text: "Cómo empieza" },
            { kind: "list", items: ["Pida una referencia a su coordinador de servicios.", "Le llamamos para hacer una evaluación.", "El Centro Regional aprueba un número de horas."] },
          ],
        ],
      },
    ],
  },
  {
    kind: "article",
    audience: ["family"],
    publishedDaysAgo: 25,
    versions: [
      {
        en: [
          "Getting ready for your first home visit",
          [
            { kind: "text", text: "A first visit takes about an hour. The consultant meets your child and talks with you about goals." },
            { kind: "list", items: ["Choose a quiet room.", "Have your child's favorite toys nearby.", "Write down questions before the visit."] },
          ],
        ],
      },
    ],
  },
  {
    kind: "article",
    audience: ["family", "facility"],
    publishedDaysAgo: null,
    versions: [{ en: ["Spring parent workshop", [{ kind: "text", text: "Dates and places to come." }]] }],
  },
  {
    kind: "announcement",
    audience: ["crisis", "bcba"],
    publishedDaysAgo: -1,
    endsInDays: 10,
    versions: [{ en: ["Holiday on-call roster", [{ kind: "text", text: "The on-call roster for the holidays is in Crisis. Check your shifts and swap them before December 20." }]] }],
  },
];

/**
 * CONTENT-02: guides for facility staff, so a facility contact's Help has common questions and Documents has guides.
 * Added after the items above existed on dev, so each is added on any run where no item has its English title,
 * and a guide whose live words are older than these gets these as its next version (refreshFacilityGuides).
 */
const FACILITY_GUIDES: Seeded[] = [
  {
    kind: "article",
    audience: ["family", "facility"],
    publishedDaysAgo: 12,
    versions: [
      {
        en: [
          "Using the crisis line",
          [
            { kind: "text", text: "Call the crisis line when a resident's behavior is not settling with the steps in their crisis plan. It is answered day and night." },
            { kind: "list", items: ["Have the resident's crisis plan open.", "Say which steps you tried and when.", "Stay on the line until the person on call says what happens next."] },
            { kind: "text", text: "If someone is in danger, call **911** first." },
          ],
        ],
        es: [
          "Cómo usar la línea de crisis",
          [
            { kind: "text", text: "Llame a la línea de crisis cuando la conducta de un residente no se calma con los pasos de su plan de crisis. Se contesta de día y de noche." },
            { kind: "list", items: ["Tenga abierto el plan de crisis del residente.", "Diga qué pasos probó y cuándo.", "Siga en la línea hasta que la persona de guardia diga qué sigue."] },
            { kind: "text", text: "Si alguien está en peligro, llame primero al **911**." },
          ],
        ],
      },
    ],
  },
  {
    kind: "article",
    audience: ["facility"],
    publishedDaysAgo: 9,
    versions: [
      {
        en: [
          "Adding a shift",
          [
            { kind: "text", text: "The house manager keeps the shift roster. Staff see who is on shift on the home page." },
            { kind: "list", items: ["Open Shifts and choose Add shift.", "Pick who works, the day and the start and end times.", "Under the times the form says when the shift ends, with \"next day\" when it runs past midnight."] },
            { kind: "text", text: "Month, Week, Day and List show the same roster in different ways. The arrows move through it, and Today comes back to now." },
            { kind: "text", text: "Someone missing from the list? Ask the office to add them as a contact for your residents." },
          ],
        ],
        es: [
          "Cómo agregar un turno",
          [
            { kind: "text", text: "El encargado de la casa lleva los turnos. El personal ve quién está en turno en la página de inicio." },
            { kind: "list", items: ["Abra Turnos y elija Agregar turno.", "Elija quién trabaja, el día y las horas de inicio y fin.", "Debajo de las horas, el formulario dice cuándo termina el turno, con \"día siguiente\" si pasa de la medianoche."] },
            { kind: "text", text: "Mes, Semana, Día y Lista muestran los mismos turnos de distintas formas. Las flechas avanzan o retroceden, y Hoy vuelve al día de hoy." },
            { kind: "text", text: "¿Falta alguien en la lista? Pida a la oficina que lo agregue como contacto de sus residentes." },
          ],
        ],
      },
    ],
  },
  {
    kind: "article",
    audience: ["facility"],
    publishedDaysAgo: 5,
    versions: [
      {
        en: [
          "When a plan changes",
          [
            { kind: "text", text: "When the BCBA makes a new version of a resident's plan, the home page marks it **Updated** for 7 days." },
            { kind: "list", items: ["Open the plan and read what changed.", "Tell the staff on each shift before they work with the resident.", "Follow the new steps from that day on."] },
            { kind: "text", text: "If a plan needs your signature, it shows at the top of the home page until you sign." },
          ],
        ],
        es: [
          "Cuando cambia un plan",
          [
            { kind: "text", text: "Cuando el BCBA hace una nueva versión del plan de un residente, la página de inicio la marca como **Actualizado** durante 7 días." },
            { kind: "list", items: ["Abra el plan y lea qué cambió.", "Avise al personal de cada turno antes de que trabaje con el residente.", "Siga los nuevos pasos desde ese día."] },
            { kind: "text", text: "Si un plan necesita su firma, aparece arriba en la página de inicio hasta que firme." },
          ],
        ],
      },
    ],
  },
];

/** Adds the facility guides an agency has none of yet, live. Returns how many. */
export async function seedFacilityGuides(tx: Tx): Promise<number> {
  const had = new Set(
    (await tx.select({ title: contentVersions.titleEn }).from(contentVersions).where(inArray(contentVersions.titleEn, FACILITY_GUIDES.map((g) => g.versions[0]!.en[0])))).map((v) => v.title),
  );
  const missing = FACILITY_GUIDES.filter((g) => !had.has(g.versions[0]!.en[0]));
  if (missing.length) await addItems(tx, missing);
  return missing.length;
}

/**
 * Puts these words live where a facility guide still shows older ones ("Add a shift" before the button was "Add shift").
 * A version never changes, so the words go in as the guide's next version, as an edit in the app would. Runs on every
 * release; a guide already showing these words is left alone. Returns how many changed.
 */
export async function refreshFacilityGuides(tx: Tx): Promise<number> {
  let changed = 0;
  for (const g of FACILITY_GUIDES) {
    const { en, es } = g.versions.at(-1)!;
    // jsonb compares by value, so the stored key order does not count as a change.
    const [stale] = await tx.execute<{ id: string; version: number }>(sql`
      select i.id, i.version from app.content_items i
      join app.content_versions v on v.item_id = i.id and v.version = i.live_version
      where v.title_en = ${en[0]} and not (
        v.body_en = ${JSON.stringify(en[1])}::jsonb
        and v.title_es is not distinct from ${es?.[0] ?? null}
        and v.body_es is not distinct from ${es ? JSON.stringify(es[1]) : null}::jsonb)`);
    if (!stale) continue;
    const next = stale.version + 1;
    await tx.insert(contentVersions).values({ itemId: stale.id, version: next, titleEn: en[0], bodyEn: en[1], titleEs: es?.[0] ?? null, bodyEs: es?.[1] ?? null });
    await tx.update(contentItems).set({ version: next, liveVersion: next, updatedAt: sql`now()` }).where(eq(contentItems.id, stale.id));
    changed++;
  }
  return changed;
}

/** Adds the items once. Returns the ids of the live items that ask for a confirmation, for the reads the caller adds. */
export async function seedContent(tx: Tx): Promise<{ made: number; confirm: string[]; live: string[] }> {
  const [any] = await tx.select({ n: sql<number>`count(*)::int` }).from(contentItems);
  if (any!.n > 0) return { made: 0, confirm: [], live: [] };
  return { made: ITEMS.length, ...(await addItems(tx, ITEMS)) };
}

async function addItems(tx: Tx, list: Seeded[]): Promise<{ confirm: string[]; live: string[] }> {
  const [office] = await tx.select({ id: staff.id }).from(staff).where(sql`${staff.active} and ${staff.roles} && array['operations','owner']::text[]`).limit(1);
  const by = office?.id ?? null;
  const confirm: string[] = [];
  const live: string[] = [];
  for (const it of list) {
    const version = it.versions.length;
    const published = it.publishedDaysAgo !== null;
    const [row] = await tx
      .insert(contentItems)
      .values({
        kind: it.kind,
        audience: it.audience,
        pinned: it.pinned ?? false,
        requireConfirm: it.confirm ?? false,
        version,
        liveVersion: published ? version : null,
        publishAt: published ? sql`now() - make_interval(days => ${it.publishedDaysAgo})` : null,
        endsAt: it.endsInDays !== undefined ? sql`date_trunc('day', now()) + make_interval(days => ${it.endsInDays}) + interval '23 hours 59 minutes'` : null,
        createdBy: by,
        updatedBy: by,
      })
      .returning({ id: contentItems.id });
    for (const [n, v] of it.versions.entries()) {
      await tx.insert(contentVersions).values({
        itemId: row!.id,
        version: n + 1,
        titleEn: v.en[0],
        bodyEn: v.en[1],
        titleEs: v.es?.[0] ?? null,
        bodyEs: v.es?.[1] ?? null,
        createdBy: by,
        createdAt: published ? sql`now() - make_interval(days => ${Math.max(it.publishedDaysAgo! + it.versions.length - n - 1, 0)})` : sql`now()`,
      });
    }
    if (published && it.publishedDaysAgo! >= 0) {
      live.push(row!.id);
      if (it.confirm) confirm.push(row!.id);
    }
  }
  return { confirm, live };
}

/** One person's reads, written as that person: the row-level policy lets staff write only their own. */
export async function seedReads(tx: Tx, staffId: string, items: { id: string; confirm: boolean }[], pick: () => number): Promise<number> {
  let made = 0;
  for (const it of items) {
    const roll = pick();
    if (roll > 0.75) continue;
    const confirmed = it.confirm && roll < 0.5;
    await tx.execute(sql`
      insert into app.content_reads (item_id, staff_id, read_version, first_read_at, read_at, confirmed_version, confirmed_at)
      select i.id, ${staffId}::uuid, i.live_version, now() - interval '2 days', now() - interval '1 day',
             case when ${confirmed}::boolean then i.live_version end, case when ${confirmed}::boolean then now() - interval '1 day' end
      from app.content_items i
      where i.id = ${it.id}::uuid and i.audience::text[] && (select s.roles::text[] from app.staff s where s.id = ${staffId}::uuid)
      on conflict do nothing`);
    made++;
  }
  return made;
}
