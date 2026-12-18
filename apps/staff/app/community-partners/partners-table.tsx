import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { Facility } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { BASE } from "@/lib/private-pay";
import type { Partner } from "./partners";

/** Where a facility's check-ins stand: the distance, or why the location can't be checked. */
export async function CheckInState({ facility, radius }: { facility: Facility; radius: number }) {
  const w = (await getWords()).t.settings.facilities;
  if (!facility.active) return <StateLabel text={w.inactive} tone="muted" />;
  return facility.mapped ? <StateLabel text={w.within(facility.radiusMeters ?? radius)} tone="ok" /> : <StateLabel text={w.notFound} tone="warning" />;
}

/** VISIT-17: every partner. A place opens its own page; a customer with no place opens its billing page. */
export async function PartnersTable({ partners, radius }: { partners: Partner[]; radius: number }) {
  const { t, terms } = await getWords();
  const w = t.settings.facilities;
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <th scope="col">{w.facility}</th>
            <th scope="col" className="hidden @2xl:table-cell">{w.address}</th>
            <th scope="col" className="hidden @3xl:table-cell">{w.clients}</th>
            <th scope="col" className="hidden @4xl:table-cell">{w.privatePay}</th>
            <th scope="col" className="hidden @xl:table-cell">{w.checkIn}</th>
          </tr>
        </thead>
        <tbody>
          {partners.map(({ facility: f, customer: c }) => {
            const { id, name, active } = f ?? c;
            const billed = f ? f.customer?.name : w.paysDirectly;
            const state = f ? <CheckInState facility={f} radius={radius} /> : !active && <StateLabel text={w.inactive} tone="muted" />;
            return (
              <tr key={id} className={`row-link-host ${active ? "" : "text-secondary"}`}>
                <th scope="row" className="font-normal @max-2xl:w-full">
                  <Link href={f ? `/community-partners/${id}` : `${BASE}/customers/${id}`} className="row-link font-semibold">
                    {name}
                  </Link>
                  <span className="block text-sm text-secondary">{f ? terms.facilityType[f.type] : w.privatePay}</span>
                  {/* Narrow: the address and check-in state under the name. */}
                  <span className="mt-1 flex flex-col items-start gap-1 @2xl:hidden">
                    {f ? <span>{f.addressLine}, {f.city} {f.zip}</span> : c.city && <span>{c.city}</span>}
                    {state && <span className="@xl:hidden">{state}</span>}
                  </span>
                </th>
                <td className="hidden @2xl:table-cell">
                  {f ? (
                    <>
                      <span className="block whitespace-nowrap">{f.addressLine}</span>
                      <span className="block whitespace-nowrap text-sm text-secondary">{f.city} {f.zip}</span>
                    </>
                  ) : (
                    c.city ?? <span className="text-secondary">{w.noAddress}</span>
                  )}
                </td>
                <td className="hidden whitespace-nowrap tabular-nums @3xl:table-cell">{f?.clients ? w.clientsN(f.clients) : <span className="text-secondary">{t.common.none}</span>}</td>
                <td className="hidden @4xl:table-cell">{billed ?? <span className="text-secondary">{t.common.none}</span>}</td>
                <td className="hidden whitespace-nowrap @xl:table-cell">{state || <span className="text-secondary">{t.common.none}</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
