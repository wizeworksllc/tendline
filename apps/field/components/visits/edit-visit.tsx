"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import type { LocalTime, VisitDetail, VisitOptions } from "@tendline/contracts";
import { visitFormWords } from "@tendline/i18n";
import { useToast } from "@tendline/ui/alerts";
import { isAppUpdated } from "@tendline/ui/app-updated";
import { refreshAfterClose } from "@tendline/ui/page-behind";
import { VisitForm, type VisitFormProps } from "@tendline/ui/visit-form";
import { CancelForm } from "@/app/visits/[id]/edit/cancel-form";
import { saveVisit } from "@/app/visits/actions";
import { useWords } from "@/components/lang";
import { failedWords } from "@/lib/settle";
import { visitHref } from "@/lib/visits";

/**
 * VISIT-37, SCHED-06 (D-170): the shared visit form for the person's own visits, so it never asks who makes them. A new
 * visit opens once it is saved; a weekly set shows its month. Cancelling a booked visit is one step further, in the same modal.
 */
export function EditVisit({ options, visit, self, start, now, when }: { options: VisitOptions; visit: VisitDetail | null; self: string; start?: NonNullable<VisitFormProps["start"]>; now: LocalTime; /** The visit's day and time, for the question before it is cancelled. */ when?: string }) {
  const { lang, t } = useWords();
  const router = useRouter();
  const toast = useToast();
  const [cancelling, setCancelling] = useState(false);
  const w = visitFormWords(lang);
  if (cancelling && visit) return <CancelForm visitId={visit.id} later={visit.series?.later ?? 0} when={when ?? ""} back={() => setCancelling(false)} />;
  return (
    <VisitForm
      lang={lang}
      options={options}
      visit={visit}
      self={self}
      {...(start ? { start } : {})}
      now={now}
      openHref={(b) => (b.staff.id === self ? visitHref(b.visitId) : null)}
      send={saveVisit}
      failed={(e) => {
        // A release while the form was open: the app's own message says to load it again.
        if (isAppUpdated(e)) throw e;
        return failedWords(e, t.outbox);
      }}
      onSaved={({ id, made, day }, close) => {
        if (!visit && made > 1) return router.replace(`/visits/month?month=${day.slice(0, 7)}&booked=${made}`, { scroll: false });
        toast.add({ title: visit ? w.updated : w.booked(1), type: "success" });
        if (!visit) return router.replace(visitHref(id), { scroll: false });
        refreshAfterClose();
        close();
      }}
      footStart={visit?.status === "scheduled" && <Button type="button" color="error" variant="ghost" onClick={() => setCancelling(true)}>{t.change.cancelHeading}</Button>}
    />
  );
}
