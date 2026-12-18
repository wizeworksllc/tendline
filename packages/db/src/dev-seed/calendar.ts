// Local development only: made-up events on the company calendar (CONTENT-09),
// spread over this month and the next two, so the page has something to show.
// Places are made up too; none is a client's home.
import { sql } from "drizzle-orm";
import type { StaffRole } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { companyEvents } from "../schema.ts";

const EVENTS: { title: string; titleEs: string; place: string | null; placeEs: string | null; offset: number; startsAt: string | null; endsAt: string | null; forRoles: StaffRole[] }[] = [
  { title: "All-staff meeting", titleEs: "Reunión de todo el personal", place: "Main office, room 2", placeEs: "Oficina principal, sala 2", offset: 3, startsAt: "09:00", endsAt: "10:30", forRoles: [] },
  { title: "Consultant case review", titleEs: "Revisión de casos de consultores", place: "Video call", placeEs: "Videollamada", offset: 9, startsAt: "13:00", endsAt: "14:00", forRoles: ["consultant", "bcba"] },
  { title: "Billing cut-off", titleEs: "Cierre de facturación", place: null, placeEs: null, offset: 12, startsAt: null, endsAt: null, forRoles: ["billing", "operations"] },
  { title: "Team picnic", titleEs: "Picnic del equipo", place: "Riverside park, north lawn", placeEs: "Parque Riverside, césped norte", offset: 20, startsAt: "11:00", endsAt: "14:00", forRoles: [] },
  { title: "Crisis line drill", titleEs: "Simulacro de la línea de crisis", place: "Main office", placeEs: "Oficina principal", offset: 34, startsAt: "15:00", endsAt: "16:00", forRoles: ["crisis"] },
  { title: "CPR renewal class", titleEs: "Clase de renovación de RCP", place: "Main office, room 1", placeEs: "Oficina principal, sala 1", offset: 41, startsAt: "08:30", endsAt: "12:30", forRoles: [] },
  { title: "Quarterly planning", titleEs: "Planeación trimestral", place: "Video call", placeEs: "Videollamada", offset: 55, startsAt: "10:00", endsAt: "11:30", forRoles: ["owner", "operations"] },
];

export async function seedCalendar(tx: Tx): Promise<number> {
  const [any] = await tx.select({ n: sql<number>`count(*)::int` }).from(companyEvents);
  if (any!.n > 0) return 0;
  const [t] = await tx.execute<{ first: string }>(sql`select date_trunc('month', current_date)::date::text as first`);
  const first = new Date(`${t!.first}T00:00:00Z`);
  const day = (offset: number) => new Date(first.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
  const rows = await tx
    .insert(companyEvents)
    .values(EVENTS.map(({ offset, ...e }) => ({ ...e, day: day(offset) })))
    .returning({ id: companyEvents.id });
  return rows.length;
}
