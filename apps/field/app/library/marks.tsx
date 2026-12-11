import { Badge } from "@wizeworks/silicaui-react";
import type { ContentCard, ContentRow } from "@tendline/contracts";
import type { FieldWords } from "@tendline/i18n";
import { BookOpen, Megaphone } from "@tendline/ui/icons";

type Mark = { text: string; color: "warning" | "primary" | "success" | "neutral" };

/**
 * CONTENT-03, CONTENT-04: what an item asks of the reader, in one word. A
 * confirmation still owed comes first, then a change since they read it, then
 * an item not opened yet.
 */
export function rowMark(x: ContentRow, w: FieldWords["library"]): Mark | null {
  if (x.requireConfirm && (!x.confirmedByMe || x.updated)) return { text: w.toConfirm, color: "warning" };
  if (x.updated) return { text: w.updated, color: "primary" };
  if (x.unread) return { text: w.unread, color: "primary" };
  if (x.requireConfirm) return { text: w.confirmed, color: "success" };
  return null;
}

/** A Today card waits for the reader by definition; say why. */
export function cardMark(x: ContentCard, w: FieldWords["library"]): Mark | null {
  if (x.requireConfirm) return { text: w.toConfirm, color: "warning" };
  if (x.updated) return { text: w.updated, color: "primary" };
  if (x.pinned) return { text: w.pinned, color: "neutral" };
  return null;
}

export function MarkBadge({ mark }: { mark: Mark | null }) {
  return mark ? (
    <Badge color={mark.color} variant="soft" className="mt-1 shrink-0">
      {mark.text}
    </Badge>
  ) : null;
}

/** An announcement or a library article, at a glance. */
export function KindIcon({ kind }: { kind: ContentCard["kind"] }) {
  const Icon = kind === "announcement" ? Megaphone : BookOpen;
  return <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />;
}
