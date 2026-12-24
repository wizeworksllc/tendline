"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Alert, AlertDescription, Button } from "@wizeworks/silicaui-react";
import { CircleAlert, CircleCheck } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { FOOTER_MAIN } from "@/components/visit/footer";
import { locate } from "@/lib/geo";
import { openOutbox, sendOrQueue } from "@/lib/send-or-queue";
import { failedWords } from "@/lib/settle";
import { serviceLogsHref } from "@/lib/service-logs";
import { checkOut } from "../actions";

type Step = "idle" | "locating" | "sending";

/**
 * VISIT-03: end the visit. The location is read once more; the note is next.
 * Whatever happens, the button comes back: a failed check-out says so beside
 * it and can be pressed again (a repeat of the same check-out is safe).
 */
export function CheckOutButton({ visitId, client }: { visitId: string; client: string }) {
  const router = useRouter();
  const { t } = useWords();
  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState<string | null>(null);
  const alert = useRef<HTMLDivElement>(null);

  function fail(message: string) {
    setError(message);
    setStep("idle");
    // After a failed submit, the error takes focus (components.md).
    requestAnimationFrame(() => alert.current?.focus());
  }

  async function go() {
    setError(null);
    setStep("locating");
    try {
      const where = await locate();
      setStep("sending");
      const body = { point: where.point, deviceTime: new Date().toISOString() };
      const sent = await sendOrQueue(() => checkOut(visitId, body), "check_out", visitId, body, { client });
      if (sent.queued) return openOutbox();
      if (sent.result === null) return fail(t.checkout.failed);
      if (sent.result.error !== null) return fail(sent.result.error);
      router.replace(serviceLogsHref("all", { open: visitId }));
    } catch (e) {
      fail(failedWords(e, { failed: t.checkout.failed, updated: t.outbox.updated }));
    }
  }

  return (
    <ActionFooter>
      {error ? (
        <Alert ref={alert} tabIndex={-1} color="error" variant="soft" size="sm" className="outline-none md:max-w-md">
          <CircleAlert aria-hidden />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <p className="text-sm text-secondary max-md:text-center">{t.checkout.locationOnceMore}</p>
      )}
      <Button color="primary" size="lg" className={FOOTER_MAIN} onClick={go} disabled={step !== "idle"}>
        {step === "idle" && <CircleCheck aria-hidden />}
        {step === "locating" ? t.checkout.locating : step === "sending" ? t.checkout.sending : t.checkout.checkOut}
      </Button>
    </ActionFooter>
  );
}
