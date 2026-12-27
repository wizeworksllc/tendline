"use client";

import { PageNote } from "../page-note/page-note.tsx";
import { useEffect, useRef, useState, useTransition } from "react";
import { AlertDescription, Badge, Button, EmptyState, List, ListRow, SearchInput, Textarea } from "@wizeworks/silicaui-react";
import { LogOut, Send, Undo2, UserMinus } from "../../icons.ts";
import { ConsequenceDialog } from "../consequence-dialog/consequence-dialog.tsx";
import { ConversationAvatar } from "./messages.tsx";
import type { ConversationRow } from "./view.ts";

/** The words the list needs, worked out on the server. */
export interface ConversationListWords {
  conversations: string;
  find: string;
  noMatch: string;
  clearSearch: string;
}

/**
 * MSG-01, MSG-03: the conversations, newest first, with a find box. Each row opens
 * its conversation (D-64): who, their role or the group's size, when, and how many
 * are unread. Never a message's words (MSG-02). `link` is the app's own Link.
 */
export function ConversationList({ rows, chosenId, href, words, link: Link }: {
  rows: ConversationRow[];
  chosenId: string | null;
  href: (id: string) => string;
  words: ConversationListWords;
  link: React.ComponentType<{ href: string; className?: string; "aria-current"?: "page" | undefined; "aria-label"?: string; scroll?: boolean; children: React.ReactNode }>;
}) {
  const [q, setQ] = useState("");
  const find = q.trim().toLocaleLowerCase();
  const shown = find ? rows.filter((r) => r.search.includes(find)) : rows;
  return (
    <nav aria-label={words.conversations} className="flex min-h-0 flex-1 flex-col">
      <div className="p-3 lg:p-4">
        <SearchInput aria-label={words.find} placeholder={words.find} value={q} onValueChange={setQ} className="w-full" />
      </div>
      {shown.length ? (
        <List className="gap-0.5 px-2 pb-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {shown.map((r) => {
            const current = r.id === chosenId;
            return (
              <ListRow key={r.id} className={`row-link-host items-center gap-3 rounded-field px-3 py-2.5 hover:bg-base-200 ${current ? "bg-primary/10 hover:bg-primary/10" : ""}`}>
                <ConversationAvatar names={r.avatars} group={r.group} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-baseline gap-2">
                    <Link
                      href={href(r.id)}
                      scroll={false}
                      aria-current={current ? "page" : undefined}
                      aria-label={r.label}
                      className={`row-link min-w-0 flex-1 truncate text-base-content no-underline ${r.unread ? "font-bold" : "font-semibold"}`}
                    >
                      {r.name}
                    </Link>
                    {r.when && <span className={`shrink-0 text-sm ${r.unread ? "font-semibold text-primary" : "text-secondary"}`}>{r.when}</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm text-secondary">{r.sub}</span>
                    {r.unread > 0 && (
                      <Badge color="primary" size="sm" aria-hidden>
                        {r.unread > 99 ? "99+" : r.unread}
                      </Badge>
                    )}
                  </span>
                </span>
              </ListRow>
            );
          })}
        </List>
      ) : (
        <EmptyState
          size="sm"
          title={words.noMatch}
          actions={
            <Button variant="ghost" onClick={() => setQ("")}>
              {words.clearSearch}
            </Button>
          }
        />
      )}
    </nav>
  );
}

/**
 * MSG-01: the box to write in and Send. Enter starts a new line; Ctrl or Cmd with
 * Enter sends. The box grows with what is typed, and empties once it is sent.
 * `send` is the app's server action for this conversation; it says why it refused.
 */
export function Composer({ send, label, placeholder, sendLabel, sendingLabel, hint, max }: {
  send: (body: string) => Promise<string | null>;
  label: string;
  placeholder: string;
  sendLabel: string;
  sendingLabel: string;
  hint: string;
  max: number;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const go = () => {
    const body = box.current?.value.trim() ?? "";
    if (!body || pending) return;
    start(async () => {
      const refused = await send(body);
      setError(refused);
      if (!refused && box.current) box.current.value = "";
    });
  };
  return (
    <form
      className="flex flex-col gap-2 px-3 py-3 lg:px-5 lg:pb-4"
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      {error && (
        <PageNote color="error" role="alert" className="py-2">
          <AlertDescription>{error}</AlertDescription>
        </PageNote>
      )}
      <div className="flex items-end gap-2">
        <Textarea
          ref={box}
          aria-label={label}
          placeholder={placeholder}
          rows={1}
          maxLength={max}
          className="field-sizing-content max-h-48 min-h-11 min-w-0 flex-1 resize-none"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              go();
            }
          }}
        />
        <Button type="submit" color="primary" disabled={pending}>
          <Send aria-hidden />
          {pending ? sendingLabel : sendLabel}
        </Button>
      </div>
      <p className="text-sm text-secondary max-lg:hidden">{hint}</p>
    </form>
  );
}

/** Words for a confirm: its title, the one effect, and the two buttons. */
export interface ConfirmWords {
  button: string;
  title: string;
  result: string;
  detail: string;
  confirm: string;
  pending: string;
  keep: string;
}

/** One action asked about first, with what it changes (components.md, ConsequenceDialog). */
function AskFirst({ words, run, trigger }: { words: ConfirmWords; run: () => Promise<string | null>; trigger: (open: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      {trigger(() => {
        setError(null);
        setOpen(true);
      })}
      <ConsequenceDialog
        open={open}
        onOpenChange={setOpen}
        title={words.title}
        lines={[{ tone: "main", result: words.result, detail: words.detail }]}
        error={error}
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const refused = await run();
            if (refused) setError(refused);
            else setOpen(false);
          })
        }
        confirmLabel={words.confirm}
        pendingLabel={words.pending}
        cancelLabel={words.keep}
        loadingLabel=""
      />
    </>
  );
}

/** MSG-03: under the sender's own message for 5 minutes; takes it back for everyone. */
export function TakeBackButton({ words, run }: { words: ConfirmWords; run: () => Promise<string | null> }) {
  return (
    <AskFirst
      words={words}
      run={run}
      trigger={(open) => (
        <Button variant="link" size="sm" className="px-1 text-secondary" onClick={open}>
          <Undo2 aria-hidden />
          {words.button}
        </Button>
      )}
    />
  );
}

/** MSG-01: leave a group, after saying what it changes. */
export function LeaveGroupButton({ words, run }: { words: ConfirmWords; run: () => Promise<string | null> }) {
  return (
    <AskFirst
      words={words}
      run={run}
      trigger={(open) => (
        <Button size="sm" onClick={open}>
          <LogOut aria-hidden />
          {words.button}
        </Button>
      )}
    />
  );
}

/** MSG-01: take someone else out of a group, after saying what it changes. Its name says who. */
export function TakeOutButton({ label, words, run }: { label: string; words: ConfirmWords; run: () => Promise<string | null> }) {
  return (
    <AskFirst
      words={words}
      run={run}
      trigger={(open) => (
        <Button variant="ghost" shape="square" size="sm" aria-label={label} title={label} className="shrink-0 text-secondary" onClick={open}>
          <UserMinus aria-hidden />
        </Button>
      )}
    />
  );
}

/**
 * Keeps the newest message in view: on opening, and when one comes or is sent.
 * From 1024 px the messages scroll in their own box; below that the page does, so
 * the end stops clear of the box to write in and the dock.
 */
export function ScrollToEnd({ count, off }: { count: number; off?: boolean }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (off) return;
    end.current?.scrollIntoView({ block: "end" });
  }, [count, off]);
  return <div ref={end} aria-hidden className="scroll-mb-[calc(var(--dock-h,4rem)+6rem)] lg:scroll-mb-0" />;
}

/** Looks for new messages every 20 seconds while the page is in view, and shows them when some came. */
export function NewMessagesWatch({ unread, refresh }: { unread: () => Promise<number>; refresh: () => void }) {
  useEffect(() => {
    const tick = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      if ((await unread()) > 0) refresh();
    }, 20_000);
    return () => window.clearInterval(tick);
  }, [unread, refresh]);
  return null;
}
