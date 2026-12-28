"use client";

import { Card, CardBody } from "@wizeworks/silicaui-react";
import { SERVICE_LOG_TEXT_MAX, LOG_KEYS, type NoteAnswer, type VisitDetail } from "@tendline/contracts";
import { logAnswers, logDetails } from "@tendline/domain";
import { logFieldLabel } from "@tendline/i18n";
import { CircleCheck } from "@tendline/ui/icons";
import { LogTemplate } from "@tendline/ui/log-template";
import { PageNote } from "@tendline/ui/page-note";
import { saveDetails } from "@/app/visits/[id]/note/actions";
import { CardHead } from "@/components/card-head";
import { useWords } from "@/components/lang";
import { NoteControl } from "@/components/note/note-control";
import { sendOrQueue } from "@/lib/send-or-queue";
import { useAutosave } from "@/lib/use-autosave";
import { useBeforeEnd } from "./running-visit";

/**
 * D-170: the service log while the visit runs, for who likes to write as they go. It saves by itself, waits on the phone
 * with no signal (VISIT-06), and is submitted from the visit once it is over.
 */
export function LogNow({ visit, client }: { visit: Pick<VisitDetail, "id" | "service" | "serviceLogDetails" | "serviceLogForm">; client: string }) {
  const { lang, t } = useWords();
  const w = t.serviceLogs;
  const b = t.visit.behavior;
  const { value, saving, change, flush } = useAutosave(logAnswers(visit.serviceLogDetails), "log", visit.id, t.outbox.failed, (answers) => {
    const details = logDetails(answers);
    return sendOrQueue(() => saveDetails(visit.id, details), "log", visit.id, details, { client, what: w.title });
  });
  useBeforeEnd("log", flush);
  const set = (key: string, answer: NoteAnswer | undefined) =>
    change((now) => {
      const next = { ...now };
      if (answer === undefined) delete next[key];
      else next[key] = answer;
      return next;
    });
  const status = saving === "queued" ? b.waitingToSend : saving === "saved" ? (Object.keys(value).length ? b.saved : "") : typeof saving === "object" ? b.notSaved : b.saving;
  return (
    <Card>
      <CardBody className="gap-4">
        <CardHead title={w.title}>
          <span role="status" className={`flex items-center gap-1.5 text-sm ${typeof saving === "object" ? "text-error" : "text-secondary"}`}>
            {saving === "saved" && status && <CircleCheck aria-hidden className="size-4 text-success" />}
            {status}
          </span>
        </CardHead>
        <LogTemplate kind={visit.service.kind} version={visit.serviceLogForm.version} newest={visit.serviceLogForm.newest} lang={lang} />
        {visit.serviceLogForm.fields.map((x) => (
          <NoteControl
            key={x.key}
            field={{ ...x, label: logFieldLabel(x, lang) }}
            value={value[x.key]}
            pills
            behaviors={[]}
            steps={[]}
            disabled={false}
            missing={false}
            max={x.key === LOG_KEYS.performed || x.key === LOG_KEYS.details ? SERVICE_LOG_TEXT_MAX : undefined}
            onChange={(answer) => set(x.key, answer)}
          />
        ))}
        {typeof saving === "object" && <PageNote role="alert" color="error">{saving.error}</PageNote>}
      </CardBody>
    </Card>
  );
}
