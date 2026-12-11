"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, AlertContent, AlertDescription, AlertTitle, Heading, Loading } from "@wizeworks/silicaui-react";
import { enterSupport } from "./actions";

/**
 * TEN-10: reads the one-time ticket from the address fragment, which the
 * browser never sends to a server or puts in a log, wipes it from the address
 * bar, and trades it for a support cookie.
 */
export function EnterSupport({ agency }: { agency: string }) {
  const [problem, setProblem] = useState<string | null>(null);
  const once = useRef(false);

  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const ticket = window.location.hash.slice(1);
    window.history.replaceState(null, "", window.location.pathname);
    if (!ticket) {
      setProblem("This address has no support link in it. Open the agency from the console");
      return;
    }
    enterSupport(ticket).then(setProblem, () => setProblem("This link did not work. Open the agency again from the console"));
  }, []);

  if (problem) {
    return (
      <>
        <Heading level={1} size={4}>Support access</Heading>
        <Alert role="alert" color="error" variant="soft">
          <AlertContent>
            <AlertTitle>You are not in {agency}</AlertTitle>
            <AlertDescription>{problem}.</AlertDescription>
          </AlertContent>
        </Alert>
      </>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center" role="status">
      <Loading aria-hidden />
      <p className="text-sm text-secondary">Opening {agency} for Tendline support</p>
    </div>
  );
}
