"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useState, useTransition } from "react";
import { AlertContent, AlertDescription, AlertTitle, Button } from "@wizeworks/silicaui-react";
import type { NoteCheck } from "@tendline/contracts";
import { ClipboardCheck } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { checkNote } from "./log-actions";

/**
 * CLIENT-08 (AI pack): the reviewer asks for the note's documentation gaps.
 * The answer is a list of suggestions under the note; it decides nothing.
 */
export function NoteGaps({ id, fields }: { id: string; fields: { key: string; label: string }[] }) {
  const t = useWords().t.visits.approvals;
  const [result, setResult] = useState<NoteCheck | "failed" | null>(null);
  const [busy, start] = useTransition();
  const label = (key: string | null) => (key ? (fields.find((f) => f.key === key)?.label ?? t.aiWhole) : t.aiWhole);

  return (
    <div className="flex flex-col gap-2">
      {result === null || result === "failed" ? (
        <Button
          type="button"
          size="sm"
          className="self-start"
          loading={busy}
          onClick={() => start(async () => setResult((await checkNote(id)) ?? "failed"))}
        >
          <ClipboardCheck aria-hidden />
          {busy ? t.aiChecking : t.aiCheck}
        </Button>
      ) : null}
      <div aria-live="polite">
        {result === "failed" && (
          <PageNote color="error">
            <AlertContent>
              <AlertTitle>{t.aiFailed}</AlertTitle>
            </AlertContent>
          </PageNote>
        )}
        {result && result !== "failed" && (
          <PageNote color={result.findings.length ? "warning" : "success"}>
            <AlertContent>
              <AlertTitle>{result.findings.length ? t.aiFound(result.findings.length) : t.aiClean}</AlertTitle>
              {result.findings.length > 0 && (
                <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                  {result.findings.map((x, i) => (
                    <li key={i}>
                      <span className="font-medium">{label(x.field)}:</span> {x.issue}
                    </li>
                  ))}
                </ul>
              )}
              <AlertDescription className="text-secondary">{t.aiAbout}</AlertDescription>
            </AlertContent>
          </PageNote>
        )}
      </div>
    </div>
  );
}
