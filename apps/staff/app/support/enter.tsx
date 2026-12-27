"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useEffect, useRef, useState } from "react";
import { AlertContent, AlertDescription, AlertTitle, Heading, Loading } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";
import { enterSupport } from "./actions";

/**
 * TEN-10: reads the one-time ticket from the address fragment, which the
 * browser never sends to a server or puts in a log, wipes it from the address
 * bar, and trades it for a support cookie.
 */
export function EnterSupport({ agency }: { agency: string }) {
  const t = useWords().t.visits.support;
  const [problem, setProblem] = useState<string | null>(null);
  const once = useRef(false);

  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const ticket = window.location.hash.slice(1);
    window.history.replaceState(null, "", window.location.pathname);
    if (!ticket) {
      setProblem(t.noLink);
      return;
    }
    enterSupport(ticket).then(setProblem, () => setProblem(t.unusable));
  }, [t]);

  if (problem) {
    return (
      <>
        <Heading level={1} size={4}>{t.title}</Heading>
        <PageNote role="alert" color="error">
          <AlertContent>
            <AlertTitle>{t.notIn(agency)}</AlertTitle>
            <AlertDescription>{problem}.</AlertDescription>
          </AlertContent>
        </PageNote>
      </>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center" role="status">
      <Loading aria-hidden />
      <p className="text-sm text-secondary">{t.opening(agency)}</p>
    </div>
  );
}
