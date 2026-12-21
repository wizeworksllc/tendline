"use client";

import { useCallback, useState } from "react";
import { Alert, AlertContent, AlertTitle, Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@wizeworks/silicaui-react";
import type { PortalShift, PortalShiftView } from "@tendline/contracts";
import { portalWords, type Lang } from "@tendline/i18n";
import { X } from "@tendline/ui/icons";
import { ShiftForm } from "./new/shift-form";

/**
 * PORTAL-04: Add shift, and Change on a shift, open the form in a dialog over the page (canvas board "Add a shift",
 * D-105), so the roster stays in view. The trigger is the page's own button. Closing with something changed asks
 * "Discard changes?" inside the dialog first (components.md: never a dialog from a dialog). `/shifts/new` and
 * `/shifts/:id/change` still open the same form as a page, for a link from elsewhere.
 */
export function ShiftDialog({
  lang,
  trigger,
  title,
  lede,
  people,
  facilities,
  day,
  shift,
  view,
  today,
}: {
  lang: Lang;
  trigger: React.ReactElement;
  title: string;
  lede: string;
  people: { id: string; name: string }[];
  facilities: { id: string; name: string }[];
  day: string;
  shift?: PortalShift;
  view: PortalShiftView;
  today: string;
}) {
  const t = portalWords(lang);
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const close = useCallback(() => {
    setOpen(false);
    setAsking(false);
    setDirty(false);
  }, []);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setOpen(true);
        else if (dirty) setAsking(true);
        else close();
      }}
    >
      <DialogTrigger>{trigger}</DialogTrigger>
      {/* Focus starts on Who, the first field, not on the X (components.md). */}
      <DialogContent className="w-full sm:max-w-[28.75rem]" initialFocus={() => document.getElementById("shift-person") ?? true}>
        <DialogHeader className="flex items-start justify-between gap-3">
          <DialogTitle>{title}</DialogTitle>
          <DialogClose>
            <Button type="button" variant="ghost" color="neutral" shape="square" aria-label={t.closeDialog} className="-me-2 -mt-1">
              <X aria-hidden className="size-5" />
            </Button>
          </DialogClose>
        </DialogHeader>
        <DialogDescription>{lede}</DialogDescription>
        {asking && (
          <Alert role="alert" color="warning" variant="soft" className="flex-col items-start gap-3">
            <AlertContent>
              <AlertTitle>{t.discardAsk}</AlertTitle>
            </AlertContent>
            <span className="flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={close}>
                {t.discard}
              </Button>
              <Button type="button" size="sm" variant="ghost" color="neutral" onClick={() => setAsking(false)}>
                {t.keepEditing}
              </Button>
            </span>
          </Alert>
        )}
        {/* Mounted only while open, so each opening starts from the day shown. */}
        {open &&
          (people.length === 0 ? (
            <p>{t.noPeople}</p>
          ) : (
            <div className="mt-3">
              <ShiftForm lang={lang} people={people} facilities={facilities} day={day} shift={shift} view={view} today={today} dialog={{ onDirtyChange: setDirty, onSaved: close }} />
            </div>
          ))}
      </DialogContent>
    </Dialog>
  );
}
