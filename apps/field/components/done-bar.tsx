"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Button } from "@wizeworks/silicaui-react";
import { CircleCheck } from "@tendline/ui/icons";

interface Said {
  title: string;
  text: string;
  /** What was done, on its own address. */
  href: string;
}
interface Done {
  said: Said | null;
  show: (said: Said | null) => void;
}

const Context = createContext<Done | null>(null);

/** The bar's setter, or null outside the app's frame. */
export const useDoneBar = () => useContext(Context);

/**
 * VISIT-19 (D-99), QA-01 (D-100): something that cannot be undone, a note signed or a
 * report sent, leaves its list or moves in it, so the bar says it went and opens it.
 * It stays until the person leaves the list's pages. The form is a modal over any page (D-152),
 * so the bar is kept above every page.
 */
export function DoneBarProvider({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState<Said | null>(null);
  const path = usePathname();
  const away = said !== null && path.split("/")[1] !== said.href.split(/[/?]/)[1];
  if (away) setSaid(null);
  const value = useMemo<Done>(() => ({ said, show: setSaid }), [said]);
  return <Context value={value}>{children}</Context>;
}

/** Above the dock on a phone; above the list from 1024 px. `label`: the button's word, Open. */
export function DoneBar({ label }: { label: string }) {
  const done = useDoneBar();
  // Button types its ref as a button; rendered as a link it holds the link, which focuses the same.
  const link = useRef<HTMLButtonElement>(null);
  const said = done?.said;
  // What was done has left the list or moved in it, so the keyboard goes to the bar.
  useEffect(() => {
    if (said) link.current?.focus({ preventScroll: true });
  }, [said]);
  if (!said) return null;
  return (
    <div className="z-20 max-lg:fixed max-lg:inset-x-3 max-lg:bottom-[calc(var(--dock-h)+0.75rem)] md:max-lg:inset-x-8 lg:sticky lg:top-4">
      <Alert role="status" color="neutral" className="items-center">
        <CircleCheck aria-hidden />
        <AlertContent className="min-w-0">
          <AlertTitle>{said.title}</AlertTitle>
          <AlertDescription>{said.text}</AlertDescription>
        </AlertContent>
        <AlertActions>
          <Button ref={link} render={<Link href={said.href} />}>
            {label}
          </Button>
        </AlertActions>
      </Alert>
    </div>
  );
}
