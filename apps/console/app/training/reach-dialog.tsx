"use client";

import { useEffect, useState, useTransition } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Fieldset,
  FieldsetLegend,
  RadioGroup,
  RadioOption,
} from "@wizeworks/silicaui-react";
import { STAFF_ROLES, type PlatformCourseCount, type PlatformCourseReach, type TenantRef } from "@tendline/contracts";
import { consoleWords, terms } from "@tendline/i18n";
import { Send } from "@tendline/ui/icons";
import { countReach, saveReach } from "./reach-actions";

const t = consoleWords.training.reach;
const roleName = terms("en").staffRole;

interface ReachProps {
  courseId: string;
  title: string;
  description?: string;
  reach: PlatformCourseReach;
  agencies: TenantRef[];
  /** Publishing for the first time: what to do once it is saved who gets it. */
  publish?: () => Promise<string | null>;
  done: () => void;
}

/** LMS-11: which agencies get the course, and which staff take it by themselves (OTrnConSend). */
export function ReachDialog({ open, onOpenChange, ...p }: ReachProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{p.publish ? t.publishTitle(p.title) : t.editTitle}</DialogTitle>
        </DialogHeader>
        {p.description && <DialogDescription>{p.description}</DialogDescription>}
        {/* Mounted only while open, so each opening starts from what is saved. */}
        {open && <ReachForm {...p} close={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

const Choice = ({ title, text }: { title: string; text: string }) => (
  <span className="flex flex-col">
    <span className="font-semibold">{title}</span>
    <span className="text-sm text-secondary">{text}</span>
  </span>
);

/** Boxes in two columns, under the choice they belong to. */
function Boxes({ legend, items, on, set }: { legend: string; items: { id: string; name: string }[]; on: string[]; set: (next: string[]) => void }) {
  return (
    <div role="group" aria-label={legend} className="grid grid-cols-1 gap-x-4 gap-y-1 ps-8 sm:grid-cols-2 max-sm:[&>*]:min-h-11 max-sm:[&>*]:items-center">
      {items.map((x) => (
        <Checkbox key={x.id} color="primary" checked={on.includes(x.id)} onChange={(e) => set(e.target.checked ? [...on, x.id] : on.filter((y) => y !== x.id))}>
          {x.name}
        </Checkbox>
      ))}
    </div>
  );
}

/** What saving does now, counted by the API for what is chosen. Undefined while it counts, null when it could not. */
function useCount(courseId: string, reach: PlatformCourseReach): PlatformCourseCount | null | undefined {
  const [seen, setSeen] = useState<{ key: string; count: PlatformCourseCount | null } | null>(null);
  const key = JSON.stringify(reach);
  useEffect(() => {
    let old = false;
    // A row of boxes is ticked fast: count once the choice rests.
    const timer = setTimeout(async () => {
      const count = await countReach(courseId, JSON.parse(key) as PlatformCourseReach);
      if (!old) setSeen({ key, count });
    }, 300);
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [courseId, key]);
  return seen?.key === key ? seen.count : undefined;
}

function countWords(count: PlatformCourseCount | null | undefined, byRole: boolean): { lead: string | null; rest: string } {
  if (count === undefined) return { lead: null, rest: t.counting };
  if (count === null) return { lead: null, rest: t.notCounted };
  if (!count.agencies) return { lead: null, rest: t.noAgency };
  if (!byRole) return { lead: t.waits(count.agencies), rest: t.waitsText };
  return count.people ? { lead: t.now(count.people, count.agencies), rest: t.notice } : { lead: t.nobodyNew, rest: t.nobodyNewText };
}

function CountLine({ count, byRole }: { count: PlatformCourseCount | null | undefined; byRole: boolean }) {
  const { lead, rest } = countWords(count, byRole);
  return (
    <Alert color="info" variant="soft" aria-live="polite">
      <span>
        {lead && <strong className="font-semibold">{lead} </strong>}
        {rest}
      </span>
    </Alert>
  );
}

function ReachForm({ courseId, reach, agencies, publish, done, close }: Omit<ReachProps, "title" | "description"> & { close: () => void }) {
  const [every, setEvery] = useState(reach.allAgencies);
  const [some, setSome] = useState<string[]>(reach.allAgencies ? [] : reach.agencyIds);
  const [byRole, setByRole] = useState(reach.staffRoles.length > 0);
  const [roles, setRoles] = useState<string[]>(reach.staffRoles.length ? reach.staffRoles : [...STAFF_ROLES]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const next: PlatformCourseReach = { allAgencies: every, agencyIds: every ? [] : some, staffRoles: byRole ? STAFF_ROLES.filter((r) => roles.includes(r)) : [] };
  const count = useCount(courseId, next);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!every && !some.length) return setError(t.chooseAgency);
    if (byRole && !next.staffRoles.length) return setError(t.chooseRole);
    setError(null);
    start(async () => {
      const refused = (await saveReach(courseId, next)) ?? (publish ? await publish() : null);
      if (refused) return setError(refused);
      close();
      done();
    });
  }

  return (
    <form onSubmit={save} className="mt-4 flex flex-col gap-5">
      <Fieldset>
        <FieldsetLegend>{t.which}</FieldsetLegend>
        <RadioGroup className="mt-2" value={every ? "every" : "some"} onValueChange={(v) => setEvery(v === "every")} color="primary">
          <RadioOption value="every" className="items-start max-sm:min-h-11">
            <Choice title={t.every} text={t.everyText} />
          </RadioOption>
          <RadioOption value="some" className="items-start max-sm:min-h-11">
            <Choice title={t.only} text={t.onlyText} />
          </RadioOption>
        </RadioGroup>
        {!every && <Boxes legend={t.only} items={agencies} on={some} set={setSome} />}
      </Fieldset>
      <Fieldset>
        <FieldsetLegend>{t.who}</FieldsetLegend>
        <RadioGroup className="mt-2" value={byRole ? "these" : "agency"} onValueChange={(v) => setByRole(v === "these")} color="primary">
          <RadioOption value="these" className="items-start max-sm:min-h-11">
            <Choice title={t.these} text={t.theseText} />
          </RadioOption>
          {byRole && <Boxes legend={t.these} items={STAFF_ROLES.map((r) => ({ id: r, name: roleName[r] }))} on={roles} set={setRoles} />}
          <RadioOption value="agency" className="items-start max-sm:min-h-11">
            <Choice title={t.decides} text={t.decidesText} />
          </RadioOption>
        </RadioGroup>
      </Fieldset>
      <CountLine count={count} byRole={byRole} />
      {error && (
        <Alert role="alert" color="error" variant="soft">
          {error}
        </Alert>
      )}
      <DialogFooter>
        <DialogClose>
          <Button type="button" variant="ghost" color="neutral">
            {t.cancel}
          </Button>
        </DialogClose>
        <Button type="submit" color="primary" loading={pending}>
          {publish && <Send aria-hidden />}
          {publish ? t.publish : t.save}
        </Button>
      </DialogFooter>
    </form>
  );
}
