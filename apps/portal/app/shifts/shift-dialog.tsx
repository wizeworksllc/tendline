"use client";

import { useCallback, useMemo, useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import type { PortalShift, PortalShiftView } from "@tendline/contracts";
import { overlayWords, portalWords, type Lang } from "@tendline/i18n";
import { FormModal, FormModalBody } from "@tendline/ui/form-modal";
import { Pencil, Plus } from "@tendline/ui/icons";
import { ShiftForm } from "./new/shift-form";

/**
 * PORTAL-04, D-152: the Add shift button, or Change on a `shift`, and its form in a modal over the page, so the roster
 * stays in view. `/shifts/new` and `/shifts/:id/change` open the same form, for a link from elsewhere.
 */
export function ShiftDialog({
  lang,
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
  const words = useMemo(() => overlayWords(lang), [lang]);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      {shift ? (
        <Button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <Pencil aria-hidden className="size-4" />
          {t.changeShift}
        </Button>
      ) : (
        <Button type="button" aria-haspopup="dialog" color="primary" className="max-sm:w-full" onClick={() => setOpen(true)}>
          <Plus aria-hidden className="size-5" />
          {t.addShift}
        </Button>
      )}
      {/* Mounted only while open, so each opening starts from the day shown. */}
      {open && (
        <FormModal title={title} sub={lede} size="short" words={words} onClose={close}>
          {people.length === 0 ? (
            <FormModalBody>
              <p>{t.noPeople}</p>
            </FormModalBody>
          ) : (
            <ShiftForm lang={lang} people={people} facilities={facilities} day={day} {...(shift ? { shift } : {})} view={view} today={today} onSaved={close} />
          )}
        </FormModal>
      )}
    </>
  );
}
