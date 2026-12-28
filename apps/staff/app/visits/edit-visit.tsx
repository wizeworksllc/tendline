"use client";

import { useRouter } from "next/navigation";
import type { LocalTime, VisitDetail, VisitOptions } from "@tendline/contracts";
import { visitFormWords } from "@tendline/i18n";
import { useToast } from "@tendline/ui/alerts";
import { isAppUpdated } from "@tendline/ui/app-updated";
import { refreshAfterClose } from "@tendline/ui/page-behind";
import { VisitForm, type VisitFormProps } from "@tendline/ui/visit-form";
import { useWords } from "@/components/lang";
import { TemplateLink } from "@/components/template-link";
import { logTemplateHref, openLogHref } from "@/lib/service-logs";
import { saveVisit } from "./actions";

/** VISIT-37 (D-170): the shared visit form in the office: a new visit opens once it is saved, an edited one goes back to where it was opened. */
export function EditVisit({ options, visit, start, now, canEditTemplate }: { options: VisitOptions; visit: VisitDetail | null; start?: NonNullable<VisitFormProps["start"]>; now: LocalTime; canEditTemplate: boolean }) {
  const { lang, t } = useWords();
  const router = useRouter();
  const toast = useToast();
  const w = visitFormWords(lang);
  return (
    <VisitForm
      lang={lang}
      options={options}
      visit={visit}
      {...(start ? { start } : {})}
      now={now}
      templateLink={canEditTemplate ? (kind) => <TemplateLink href={logTemplateHref(kind)} label={w.editTemplate} newTab /> : undefined}
      openHref={(b) => openLogHref(b.visitId)}
      send={saveVisit}
      failed={(e) => {
        // A release while the form was open: the app's own message says to load it again.
        if (isAppUpdated(e)) throw e;
        return t.common.notSaved;
      }}
      onSaved={({ id, made }, close) => {
        toast.add({ title: visit ? w.updated : w.booked(made), type: "success" });
        if (!visit) return router.replace(openLogHref(id), { scroll: false });
        refreshAfterClose();
        close();
      }}
    />
  );
}
