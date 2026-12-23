"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, useToast } from "@wizeworks/silicaui-react";
import type { PortalShift, PortalShiftView } from "@tendline/contracts";
import { portalWords, type Lang } from "@tendline/i18n";
import { guardAppUpdated } from "@tendline/ui/app-updated";
import { ConsequenceDialog } from "@tendline/ui/consequence-dialog";
import { MoreMenu } from "@tendline/ui/more-menu";
import { Pencil } from "@tendline/ui/icons";
import { removeShift, restoreShift, type ShiftResult } from "../actions";
import { ShiftDialog } from "../shift-dialog";
import { removeWithUndo } from "./remove-flow";

/** A failed call that is not a refusal: after a release the page says so and reloads; else the caller says it failed. */
const guarded = (call: Promise<ShiftResult>): Promise<ShiftResult> =>
  call.catch((e: unknown) => {
    guardAppUpdated(e);
    return { ok: false, message: null };
  });

/**
 * PORTAL-04: Change opens the form in a dialog (D-105). Remove is rare and takes the shift away, so it waits behind
 * More, last (D-131); it asks first, then the roster offers Undo. On a phone the two share the width.
 */
export function ShiftActions({
  lang,
  shift,
  named,
  back,
  people,
  facilities,
  view,
  today,
}: {
  lang: Lang;
  shift: PortalShift;
  named: string;
  back: string;
  people: { id: string; name: string }[];
  facilities: { id: string; name: string }[];
  view: PortalShiftView;
  today: string;
}) {
  const t = portalWords(lang);
  const router = useRouter();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function remove() {
    setError(null);
    start(async () => {
      const why = await removeWithUndo(shift, {
        remove: (id) => guarded(removeShift(id)),
        restore: (input) => guarded(restoreShift(input)),
        toast,
        go: (href) => router.push(href),
        back,
        refresh: () => router.refresh(),
        t,
      });
      if (why) setError(why);
      else setAsking(false);
    });
  }

  return (
    <div className="flex flex-wrap gap-2 max-sm:*:min-h-11 max-sm:[&>:first-child]:flex-1">
      <ShiftDialog
        lang={lang}
        title={t.changeShiftTitle}
        lede={t.changeShiftLede}
        people={people}
        facilities={facilities}
        day={shift.start.day}
        shift={shift}
        view={view}
        today={today}
        trigger={
          <Button>
            <Pencil aria-hidden className="size-4" />
            {t.changeShift}
          </Button>
        }
      />
      <MoreMenu label={t.more} items={[{ label: t.removeShiftMenu, onSelect: () => setAsking(true), danger: true }]} />
      <ConsequenceDialog
        open={asking}
        onOpenChange={(open) => {
          setAsking(open);
          if (!open) setError(null);
        }}
        title={t.removeShiftTitle}
        lines={[
          { tone: "main", result: t.shiftOff, detail: named },
          { tone: "none", result: t.nothingElse, detail: t.undoNote },
        ]}
        error={error}
        pending={pending}
        onConfirm={remove}
        confirmLabel={t.removeShift}
        cancelLabel={t.keepShift}
        pendingLabel={t.removingShift}
        loadingLabel=""
      />
    </div>
  );
}
