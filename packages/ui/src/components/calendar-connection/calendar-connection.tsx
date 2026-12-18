"use client";

// CAL-02 (D-86): a person's own calendar, the same in the staff app (Settings:
// My calendar) and the consultant app (Me: My calendar). What goes, what never
// goes, where the connection stands, and connect or disconnect. Each action is
// the app's own server action: connecting sends the person to the provider;
// the provider sends them back to the app's callback page.
//
// One column, full width at every size: on a phone the facts stack label over
// value and the buttons take the width; from 40 rem the facts sit two by two.
import { useFormStatus } from "react-dom";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Button, Card, CardBody, Heading, List, ListRow, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { CalendarNotice, CalendarProvider, CalendarState, MyCalendar } from "@tendline/contracts";
import { calendarSyncWords, terms, type Lang } from "@tendline/i18n";
import { AlertTriangle, CalendarCheck, CircleCheck, RefreshCw } from "../../icons";

export interface CalendarConnectionProps {
  lang: Lang;
  page: MyCalendar;
  /** The reader is a staff member who can connect a calendar of their own (not the sign-in-off developer, not support). */
  person: boolean;
  /** What came back from the last action, shown once at the top. */
  notice: CalendarNotice | null;
  /** The last sync, formatted on the reader's clock; null before the first. */
  syncedAt: string | null;
  connect: (form: FormData) => Promise<void>;
  disconnect: () => Promise<void>;
  retry: () => Promise<void>;
}

const STATE_ICON: Record<CalendarState, typeof CircleCheck> = { connected: CircleCheck, needs_attention: AlertTriangle, removing: RefreshCw };
const STATE_COLOR = { connected: "success", needs_attention: "warning", removing: "neutral" } as const;

/** A button that says what it is doing while its form is sent. */
function Pending({ label, busy, aria }: { label: string; busy: string; aria?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} aria-label={aria} className="max-sm:w-full">
      {pending ? busy : label}
    </Button>
  );
}

export function CalendarConnection({ lang, page, person, notice, syncedAt, connect, disconnect, retry }: CalendarConnectionProps) {
  const w = calendarSyncWords(lang).mine;
  const k = terms(lang);
  const conn = page.connection;
  const StateIcon = conn ? STATE_ICON[conn.state] : CircleCheck;

  return (
    <div className="flex flex-col gap-5">
      {notice === "connected" && (
        <Alert color="success" variant="soft" role="status">
          <AlertContent>
            <AlertTitle>{w.connected}</AlertTitle>
            <AlertDescription>{w.connectedText}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {notice === "disconnected" && (
        <Alert color="success" variant="soft" role="status">
          <AlertContent>
            <AlertTitle>{w.disconnected}</AlertTitle>
            <AlertDescription>{w.disconnectedText}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {notice === "failed" && (
        <Alert color="error" variant="soft" role="alert">
          <AlertContent>
            <AlertTitle>{w.failed}</AlertTitle>
            <AlertDescription>{w.tryAgain}</AlertDescription>
          </AlertContent>
        </Alert>
      )}

      <div className="flex max-w-prose flex-col gap-2 text-secondary">
        <p>{w.lede}</p>
        <p>{w.never}</p>
      </div>

      {!person ? (
        <Alert variant="soft">
          <AlertContent>
            <AlertDescription>{w.noPerson}</AlertDescription>
          </AlertContent>
        </Alert>
      ) : conn ? (
        <Card>
          <CardBody className="gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Heading level={2} size={5}>{k.calendarProvider[conn.provider]}</Heading>
              {conn.paused && conn.state === "connected" ? (
                <Badge color="neutral" variant="soft" className="shrink-0 whitespace-nowrap">{w.pausedBadge}</Badge>
              ) : (
                <Badge color={STATE_COLOR[conn.state]} variant="soft" className="shrink-0 whitespace-nowrap">
                  <StateIcon aria-hidden />
                  {k.calendarState[conn.state]}
                </Badge>
              )}
            </div>
            <MetadataList layout="stack">
              <MetadataItem label={w.account}>{conn.account}</MetadataItem>
              <MetadataItem label={w.synced}>{syncedAt ?? w.notSynced}</MetadataItem>
              <MetadataItem label={w.events}>
                <span className="tabular-nums">{w.eventCount(conn.events)}</span>
              </MetadataItem>
            </MetadataList>
            {conn.problem && (
              <Alert color="warning" variant="soft" role="status">
                <AlertContent>
                  <AlertDescription>{k.calendarProblem[conn.problem]}</AlertDescription>
                </AlertContent>
              </Alert>
            )}
            {conn.paused && (
              <Alert variant="soft" role="status">
                <AlertContent>
                  <AlertTitle>{w.paused}</AlertTitle>
                  <AlertDescription>{w.pausedText}</AlertDescription>
                </AlertContent>
              </Alert>
            )}
            {conn.state === "removing" ? (
              <p className="text-sm text-secondary" role="status">{w.removing(conn.account)}</p>
            ) : (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <form action={disconnect} className="max-sm:w-full">
                  <Pending label={w.disconnect} busy={w.disconnecting} />
                </form>
                {conn.state === "needs_attention" && !conn.paused && (
                  <form action={retry} className="max-sm:w-full">
                    <Pending label={w.retry} busy={w.retrying} />
                  </form>
                )}
                <span className="text-sm text-secondary">{w.disconnectText}</span>
              </div>
            )}
          </CardBody>
        </Card>
      ) : page.offered ? (
        <Card>
          <CardBody className="gap-3">
            <div className="flex items-start gap-3">
              <CalendarCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
              <div className="flex flex-col gap-0.5">
                <Heading level={2} size={5}>{w.choose}</Heading>
                <span className="text-sm text-secondary">{w.chooseText}</span>
              </div>
            </div>
            <List aria-label={w.choose}>
              {page.providers.map((p: CalendarProvider) => (
                <ListRow key={p} className="min-h-14 flex-wrap items-center justify-between gap-3 px-0 py-2">
                  <span className="font-semibold">{k.calendarProvider[p]}</span>
                  <form action={connect} className="max-sm:w-full">
                    <input type="hidden" name="provider" value={p} />
                    <Pending label={w.connect} busy={w.connecting} aria={w.connectLabel(k.calendarProvider[p])} />
                  </form>
                </ListRow>
              ))}
            </List>
          </CardBody>
        </Card>
      ) : (
        <Alert variant="soft">
          <AlertContent>
            <AlertTitle>{w.notOffered}</AlertTitle>
            <AlertDescription>{w.notOfferedText}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
    </div>
  );
}
