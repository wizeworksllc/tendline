"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type MouseEvent, type ReactNode } from "react";
import { openNotice } from "@tendline/ui/open-notice";
import { readNotice } from "./actions";

/**
 * Opens the record a notice is about. An unread notice is marked read first,
 * so the page it opens already shows the lower count; when that fails, the
 * record opens anyway and the notice stays unread. A click that opens a new
 * tab is left to the browser.
 */
export function NoticeLink({ id, href, read, className, children }: { id: string; href: string; read: boolean; className?: string; children: ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const open = (e: MouseEvent<HTMLAnchorElement>) => {
    if (read || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    start(async () => {
      await openNotice(() => readNotice(id), () => router.push(href));
    });
  };
  return (
    <Link href={href} prefetch={false} onClick={open} aria-busy={pending || undefined} className={className}>
      {children}
    </Link>
  );
}
