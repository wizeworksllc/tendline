"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { PlaceKind, PlaceStaff } from "@tendline/contracts";
import { ChoiceField, FormDialog } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { RemoveButton } from "@/components/remove-button";
import { assignToPlace, endAtPlace } from "./actions";

/** VISIT-18: assign one more person to the place. small: the button sits in a card's heading row. */
export function AssignDialog({ place, choices, small }: { place: { kind: PlaceKind; id: string; path: string; name: string }; choices: PlaceStaff["staff"][]; small?: boolean }) {
  const w = useWords().t.shared.placePeople;
  const people = Object.fromEntries([["", w.choose], ...choices.map((s) => [s.id, `${s.name}, ${s.title}`])]);
  return (
    <FormDialog trigger={small ? <Button size="sm" className="max-sm:min-h-11">{w.assign}</Button> : <Button>{w.assign}</Button>} title={w.assignTitle(place.name)} description={w.assignText} action={assignToPlace.bind(null, { kind: place.kind, id: place.id, path: place.path })} submitLabel={w.assign}>
      {(v) => <ChoiceField label={w.person} name="staffId" options={people} defaultValue={v?.staffId ?? ""} />}
    </FormDialog>
  );
}

/** VISIT-18: end one assignment. What it takes away is the same every time, so no server work is needed to say it. */
export function EndAssignmentButton({ item, path, placeName }: { item: PlaceStaff; path: string; placeName: string }) {
  const w = useWords().t.shared.placePeople;
  return (
    <RemoveButton
      label={w.end}
      name={`${w.end}: ${item.staff.name}`}
      title={w.endTitle(item.staff.name, placeName)}
      confirmLabel={w.end}
      pendingLabel={w.ending}
      cancelLabel={w.keep}
      impact={async () => ({ lines: [{ tone: "main", result: w.leaves, detail: w.leavesText }, { tone: "none", result: w.stays, detail: w.staysText }], error: null })}
      remove={() => endAtPlace(item.id, path)}
    />
  );
}
