import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { CheckInRequest, VisitDetail } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";
import { openOutbox, sendOrQueue } from "@/lib/send-or-queue";
import type { Place } from "@/lib/use-place";
import { checkIn } from "../actions";

type How = Pick<CheckInRequest, "method" | "token" | "reason" | "note">;

export interface CheckIn {
  step: "idle" | "locating" | "sending";
  error: string | null;
  setError: (message: string | null) => void;
  /** "15:27" once the visit is checked into and is about to open. */
  done: string | null;
  /** Reads the location, then checks in. False when it did not go through: the button comes back. */
  send: (how: How, what: string) => Promise<boolean>;
}

/** VISIT-02, VISIT-05, VISIT-10: one check-in, however it is proved. With no signal it waits in the outbox (VISIT-06). */
export function useCheckIn({ id, client }: Pick<VisitDetail, "id" | "client">, { read }: Place): CheckIn {
  const router = useRouter();
  const { t } = useWords();
  const [step, setStep] = useState<CheckIn["step"]>("idle");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const label = clientName(client);
  const failed = t.outbox.failed;

  const send = useCallback(
    async (how: How, what: string) => {
      setError(null);
      setStep("locating");
      const where = await read();
      setStep("sending");
      const body: CheckInRequest = { ...how, point: where.point, deviceTime: new Date().toISOString() };
      const sent = await sendOrQueue(() => checkIn(id, body), "check_in", id, body, { client: label, what });
      if (sent.queued) {
        openOutbox();
        return true;
      }
      if (!sent.result || sent.result.error !== null) {
        setError(sent.result?.error ?? failed);
        setStep("idle");
        return false;
      }
      setDone(sent.result.visit.checkIn?.time ?? null);
      router.replace(`/visits/${id}/run`);
      return true;
    },
    [router, read, id, label, failed],
  );
  return { step, error, setError, done, send };
}
