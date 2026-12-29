"use client";

import { createContext, use, useCallback, useEffect, useId, useMemo, useRef, useState, type ElementType, type ReactNode } from "react";
import { Avatar, Badge, Button, Card, CardBody, Heading, Input, List, ListRow, Skeleton, Tooltip } from "@wizeworks/silicaui-react";
import { crisisCallWords, overlayWords, type CrisisCallWords, type Lang } from "@tendline/i18n";
import { Check, ChevronRight, Phone, Search, ShieldAlert } from "../../icons";
import { initials } from "../../initials";
import { callClock } from "../crisis-frame/crisis-call";
import { FormModal, FormModalBody } from "../form-modal/form-modal";
import { PageNote } from "../page-note/page-note";
import { findPeople, type CrisisCallPerson } from "./people";

export type { CrisisCallPerson } from "./people";

// CRISIS-07 (D-162): the one red button of the office and consultant apps. It
// is at the top of the sidebar, and in the top bar under 1024 px, on every
// page. It opens a box with both things people mean by "crisis call": ring the
// line, or log a call they answered. An app that has no provider has no button.

export interface CrisisCallInfo {
  /** "Alyssa Kimura is on call until 8 PM.", or null when it cannot be read. */
  onCall: string | null;
  people: CrisisCallPerson[];
}

/** A call still open: the button goes back to it. */
export interface OpenCrisisCall {
  /** Null when it is the page the reader is on. */
  href: string | null;
  /** On the device clock. */
  startedAt: number;
  /** How long it lasted, when it is over and not saved yet. */
  endedSeconds: number | null;
}

/** What this person may do with the crisis log: write it, only read it, or neither. */
export type CrisisCallRight = "log" | "read" | "none";

interface Shared {
  w: CrisisCallWords;
  open: () => void;
  running: OpenCrisisCall | null;
  register: (call: OpenCrisisCall | null) => void;
  link: ElementType;
}
const Context = createContext<Shared | null>(null);

export interface CrisisCallProps {
  lang: Lang;
  /** The agency's crisis line, from its settings. */
  number: { text: string; href: string } | null;
  right: CrisisCallRight;
  /** Who is on call and who a call can be about, asked for when the box opens. */
  load: () => Promise<CrisisCallInfo>;
  /** The individual whose page is open. */
  here: string | null;
  /** A call kept on this device while another page is open (the consultant app). */
  running?: OpenCrisisCall | null;
  link: ElementType;
  children: ReactNode;
}

/** Around everything that has the button. */
export function CrisisCall({ lang, number, right, load, here, running = null, link, children }: CrisisCallProps) {
  const w = useMemo(() => crisisCallWords(lang), [lang]);
  const [shown, setShown] = useState(false);
  const [onPage, setOnPage] = useState<OpenCrisisCall | null>(null);
  const open = useCallback(() => setShown(true), []);
  const close = useCallback(() => setShown(false), []);
  const call = onPage ?? running;
  const value = useMemo(() => ({ w, open, running: call, register: setOnPage, link }), [w, open, call, link]);
  // Nothing to call and nothing to read: no button that opens an empty box.
  if (!number && right === "none") return children;
  return (
    <Context value={value}>
      {children}
      {shown && (
        <FormModal title={w.title} size="mid" fill words={overlayWords(lang)} onClose={close}>
          <CrisisCallBox w={w} number={number} right={right} load={load} here={here} link={link} close={close} />
        </FormModal>
      )}
    </Context>
  );
}

/** For the call screen itself: the button shows this call's time while the screen is open. */
export function useOpenCrisisCall(startedAt: number, endedSeconds: number | null) {
  const register = use(Context)?.register;
  useEffect(() => {
    if (!register) return;
    register({ href: null, startedAt, endedSeconds });
    return () => register(null);
  }, [register, startedAt, endedSeconds]);
}

/** The call's length, each second, or null when no call is open. */
function useClock(call: OpenCrisisCall | null): string | null {
  const [now, setNow] = useState(0);
  const ticking = call !== null && call.endedSeconds === null;
  useEffect(() => {
    if (!ticking) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [ticking]);
  if (!call) return null;
  return callClock(call.endedSeconds ?? Math.max(0, Math.floor((Math.max(now, call.startedAt) - call.startedAt) / 1000)));
}

/**
 * `sidebar`: full width under the agency. `rail`: its icon alone, named by a
 * tooltip. `bar`: in the top bar under 1024 px. `panel`: inside a panel that
 * covers that bar on a phone.
 */
export function CrisisCallButton({ place }: { place: "sidebar" | "rail" | "bar" | "panel" }) {
  const shared = use(Context);
  const call = shared?.running ?? null;
  const clock = useClock(call);
  if (!shared) return null;
  const { w, open, link: Link } = shared;
  const rail = place === "rail";
  const words = clock === null ? w.title : `${place === "bar" ? w.backShort : w.back} · ${clock}`;
  const look = { sidebar: "w-full shrink-0", rail: "mx-auto shrink-0", bar: "shrink-0 px-3 whitespace-nowrap max-[359px]:px-2 lg:hidden", panel: "whitespace-nowrap lg:hidden" }[place];
  const toCall = () => document.querySelector("[data-crisis-frame]")?.scrollIntoView({ block: "start" });
  const button = (
    <Button
      color="error"
      data-crisis-call-button={place}
      className={look}
      {...(rail ? { shape: "square" as const } : {})}
      // The rail is an icon. Elsewhere the name is the words shown, the time too.
      aria-label={rail ? (clock === null ? w.title : w.back) : undefined}
      {...(call?.href ? { render: <Link href={call.href} /> } : { onClick: call ? toCall : open })}
    >
      {/* The smallest phones have no room for the icon and the Spanish words: the words stay. */}
      <Phone aria-hidden className={place === "bar" ? "max-[359px]:hidden" : undefined} />
      {!rail && <span className={clock === null ? undefined : "tabular-nums"}>{words}</span>}
    </Button>
  );
  return rail ? (
    <Tooltip content={words} side="right" delay={300}>
      {button}
    </Tooltip>
  ) : (
    button
  );
}

type BoxProps = Omit<CrisisCallProps, "lang" | "children" | "running"> & { w: CrisisCallWords; close: () => void };

/** What the button opens. Exported for the tests. */
export function CrisisCallBox({ w, number, right, load, here, link: Link, close }: BoxProps) {
  const [info, setInfo] = useState<CrisisCallInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState(0);
  const id = useId();
  const reads = right !== "none";

  useEffect(() => {
    if (!reads) return;
    let gone = false;
    setFailed(false);
    load().then(
      (found) => !gone && setInfo(found),
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
    };
  }, [reads, load, asked]);

  return (
    <FormModalBody>
      <PageNote color="error" icon={<ShieldAlert aria-hidden />} role="note" className="shrink-0 font-semibold">
        {w.danger}
      </PageNote>

      <section aria-labelledby={`${id}-help`} className="flex flex-col gap-2">
        <div>
          <Heading level={3} size={6} id={`${id}-help`}>{w.needHelp}</Heading>
          {reads && !failed && (info ? info.onCall && <p className="text-sm text-secondary">{info.onCall}</p> : <Skeleton className="mt-1 h-4 w-56" />)}
        </div>
        {number ? <TheNumber number={number} w={w} /> : <p className="text-secondary">{w.noNumber}</p>}
      </section>

      {right === "log" && (
        <section aria-labelledby={`${id}-answered`} className="flex flex-col gap-2">
          <div>
            <Heading level={3} size={6} id={`${id}-answered`}>{w.answered}</Heading>
            <p className="text-sm text-secondary">{w.answeredText}</p>
          </div>
          {failed ? (
            <div className="flex flex-wrap items-center justify-between gap-3" role="alert">
              <p>{w.failed}</p>
              <Button onClick={() => setAsked((n) => n + 1)}>{w.again}</Button>
            </div>
          ) : (
            <People people={info?.people ?? null} here={here} w={w} link={Link} close={close} />
          )}
        </section>
      )}

      {right === "read" && (
        <section aria-labelledby={`${id}-calls`} className="flex flex-col items-start gap-2">
          <div>
            <Heading level={3} size={6} id={`${id}-calls`}>{w.calls}</Heading>
            <p className="text-sm text-secondary">{w.callsText}</p>
          </div>
          <Button render={<Link href="/crisis/calls" />} onClick={close}>{w.seeCalls}</Button>
        </section>
      )}
    </FormModalBody>
  );
}

/** The number to read out, copy to a desk phone, or ring. On a phone, one wide button. */
function TheNumber({ number, w }: { number: { text: string; href: string }; w: CrisisCallWords }) {
  const [said, setSaid] = useState<"copied" | "failed" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(number.text);
      setSaid("copied");
    } catch {
      setSaid("failed");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaid(null), 2000);
  };
  return (
    <Card>
      <CardBody className="gap-3 p-4 sm:flex-row sm:items-center">
        <span className="flex-1 text-xl font-semibold whitespace-nowrap tabular-nums select-all">{number.text}</span>
        <span className="flex gap-2">
          <Button onClick={copy} className="max-sm:hidden">
            {said === "copied" && <Check aria-hidden />}
            {said === "copied" ? w.copied : w.copy}
          </Button>
          {/* A tel: link is not a button: a plain link with the button look. */}
          <a href={number.href} className="btn btn-error max-sm:min-h-12 max-sm:w-full">
            <Phone aria-hidden />
            <span className="sm:hidden">{w.callLine}</span>
            <span className="max-sm:hidden">{w.call}</span>
          </a>
        </span>
        <span role="status" className="text-sm text-error empty:hidden">{said === "failed" ? w.copyFailed : ""}</span>
      </CardBody>
    </Card>
  );
}

function People({ people, here, w, link: Link, close }: { people: CrisisCallPerson[] | null; here: string | null; w: CrisisCallWords; link: ElementType; close: () => void }) {
  // The words typed are a person's name: they stay here, never in the address.
  const [typed, setTyped] = useState("");
  const { shown, more } = useMemo(() => findPeople(people ?? [], typed, here), [people, typed, here]);
  return (
    <>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-secondary" />
        <Input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={w.search} aria-label={w.search} autoComplete="off" enterKeyHint="search" className="w-full pl-10 max-sm:min-h-12" />
      </div>
      {!people ? (
        <Card role="status" aria-label={w.loading}>
          <CardBody className="gap-3 p-4">
            {[0, 1, 2].map((n) => <Skeleton key={n} className="h-10 w-full" />)}
          </CardBody>
        </Card>
      ) : shown.length === 0 ? (
        <p className="py-2 text-secondary" role="status">{typed.trim() ? w.noMatch : w.noPeople}</p>
      ) : (
        <Card>
          <List role="list" aria-label={w.answered} className="divide-y divide-base-300">
            {shown.map((p) => (
              <ListRow key={p.id} role="listitem" className="row-link-host min-h-14 items-center gap-3 rounded-none px-4 py-2.5">
                <Avatar size="sm" color="primary" aria-hidden>{initials(null, p.name)}</Avatar>
                <span className="flex min-w-0 flex-1 flex-col">
                  <Link href={`/crisis/new?client=${p.id}`} onClick={close} className="row-link truncate font-semibold">{p.name}</Link>
                  <span className="truncate text-sm text-secondary">{p.id === here ? w.here : p.detail}</span>
                </span>
                {!p.plan && <Badge variant="soft" color="warning" className="shrink-0">{w.noPlan}</Badge>}
                <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
              </ListRow>
            ))}
          </List>
        </Card>
      )}
      {more > 0 && <p className="text-sm text-secondary">{w.moreToFind(more)}</p>}
    </>
  );
}
