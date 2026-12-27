import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { PlaceKind, PlaceStaffList } from "@tendline/contracts";
import { UserPlus } from "@tendline/ui/icons";
import { api } from "@/lib/api";
import { PersonAvatar } from "@/components/person-avatar";
import { RecordSection } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { AssignDialog, EndAssignmentButton } from "./dialogs";

async function peopleAt(kind: PlaceKind, id: string): Promise<PlaceStaffList> {
  const res = await api(`/place-assignments?kind=${kind}&place=${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`GET /place-assignments failed with ${res.status}`);
  return (await res.json()) as PlaceStaffList;
}

interface Place {
  kind: PlaceKind;
  id: string;
  name: string;
  path: string;
  active: boolean;
}

/** VISIT-18 (D-110, D-131): the same people as a side column section of a record: its heading with Assign, then a card. */
export async function PlacePeopleCard({ kind, id, name, path, active }: Place) {
  const [{ items, choices }, { t, f }] = await Promise.all([peopleAt(kind, id), getWords()]);
  const w = t.shared.placePeople;
  return (
    <RecordSection id="place-people" title={w.title} action={active && choices.length > 0 && <AssignDialog small place={{ kind, id, name, path }} choices={choices} />}>
      <CardBody className="gap-3">
        <p className="text-sm text-secondary">{w.shortText}</p>
        {items.length ? (
          <ul className="flex flex-col">
            {items.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 border-t border-base-200 py-3 last:pb-0">
                <PersonAvatar name={x.staff.name} photoId={null} size="sm" label={false} className="flex-none" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold">{x.staff.name}</span>
                  <span className="text-sm text-secondary">{x.staff.title} · {w.sinceDay(f.dateShort(x.since))}</span>
                </span>
                <EndAssignmentButton item={x} path={path} placeName={name} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-secondary">{w.none}</p>
        )}
      </CardBody>
    </RecordSection>
  );
}

/**
 * VISIT-18 (D-91): the people the office assigned to a Regional Center or
 * community partner, for the Owner and Operations only: the page shows it when
 * they may change it. An inactive place takes nobody new.
 */
export async function PlacePeople({ kind, id, name, path, active, level = 2 }: Place & { level?: 2 | 3 }) {
  const [{ items, choices }, { t, f }] = await Promise.all([peopleAt(kind, id), getWords()]);
  const w = t.shared.placePeople;
  return (
    <section aria-labelledby="place-people" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <Heading level={level} size={level === 2 ? 5 : 6} id="place-people">{w.title}</Heading>
        {active && choices.length > 0 && <AssignDialog place={{ kind, id, name, path }} choices={choices} />}
      </div>
      <p className="max-w-prose text-secondary">{w.text}</p>
      <Card className="@container">
        {items.length ? (
          <Table size="sm" stack="xl">
            <caption className="sr-only">{w.title}</caption>
            <thead>
              <tr>
                <th scope="col">{w.person}</th>
                <th scope="col">{w.since}</th>
                <th scope="col" className="w-px"><span className="sr-only">{w.end}</span></th>
              </tr>
            </thead>
            <tbody>
              {items.map((x) => (
                <tr key={x.id}>
                  <th scope="row">
                    {x.staff.name}
                    <div className="font-normal text-secondary">{x.staff.title}</div>
                  </th>
                  <td data-label={w.since} className="whitespace-nowrap">{f.date(x.since)}</td>
                  <td className="text-end"><EndAssignmentButton item={x} path={path} placeName={name} /></td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <EmptyState size="sm" icon={<UserPlus aria-hidden />} title={w.none} description={w.noneText} />
          </CardBody>
        )}
      </Card>
    </section>
  );
}
