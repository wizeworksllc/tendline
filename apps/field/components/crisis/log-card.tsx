"use client";

import { PageNote } from "@tendline/ui/page-note";
import { AlertDescription, Card, CardBody, Field, FieldControl, FieldLabel, Textarea } from "@wizeworks/silicaui-react";
import { UserCheck } from "@tendline/ui/icons";
import { CardHead } from "@/components/card-head";
import { useWords } from "@/components/lang";
import { CallerPick, ConcernPick, type Caller, type CallProps } from "./picks";

/** CRISIS-02: the little to write down while the caller talks: two taps and a few words. */
export function LogCard({ call, set, callers, going }: CallProps & { callers: Caller[]; /** Who was picked to go. */ going: string | null }) {
  const w = useWords().t.crisis;
  return (
    <Card>
      <CardBody className="gap-5">
        <CardHead title={w.logTitle} />
        {going && (
          <PageNote color="success" role="status" icon={<UserCheck aria-hidden />}>
            <AlertDescription>
              <strong className="font-semibold">{w.goingNow(going)}</strong> {w.goingText}
            </AlertDescription>
          </PageNote>
        )}
        <CallerPick call={call} set={set} callers={callers} />
        <ConcernPick call={call} set={set} />
        <Field>
          <FieldLabel className="font-semibold">{w.youHear}</FieldLabel>
          <FieldControl
            render={<Textarea rows={3} maxLength={2000} placeholder={w.youHearHint} />}
            value={call.situation}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ situation: e.target.value })}
          />
        </Field>
      </CardBody>
    </Card>
  );
}
