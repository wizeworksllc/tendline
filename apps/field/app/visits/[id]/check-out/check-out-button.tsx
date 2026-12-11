"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { CircleAlert } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { locate } from "@/lib/geo";
import { openOutbox, sendOrQueue } from "@/lib/send-or-queue";
import { checkOut } from "../actions";

type Step = "idle" | "locating" | "sending";

/** VISIT-03: end the visit. The location is read once more; the note is next. */
export function CheckOutButton({ visitId, client }: { visitId: string; client: string }) {
  const router = useRouter();
  const { t } = useWords();
  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setError(null);
    setStep("locating");
    const where = await locate();
    setStep("sending");
    const body = { point: where.point, deviceTime: new Date().toISOString() };
    const sent = await sendOrQueue(() => checkOut(visitId, body), "check_out", visitId, body, { client });
    if (sent.queued) return openOutbox();
    const result = sent.result;
    if (result.error !== null) {
      setError(result.error);
      setStep("idle");
      return;
    }
    router.replace(`/visits/${visitId}/note`);
  }

  return (
    <ActionFooter>
      {error ? (
        <p role="alert" className="flex items-start gap-2 text-sm text-error">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      ) : (
        <p className="text-sm text-base-content/70">{t.checkout.leaveText}</p>
      )}
      <Button color="primary" size="lg" className="w-full md:w-auto md:px-8" onClick={go} disabled={step !== "idle"}>
        {step === "locating" ? t.checkout.locating : step === "sending" ? t.checkout.sending : t.checkout.checkOut}
      </Button>
    </ActionFooter>
  );
}
