"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Button } from "@wizeworks/silicaui-react";
import { CircleCheck } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";

interface Said {
  title: string;
  text: string;
  /** The signed note on its new tab. */
  href: string;
}
interface Signed {
  said: Said | null;
  show: (said: Said | null) => void;
}

const Context = createContext<Signed | null>(null);

/** The bar's setter, or null on a screen outside Session notes (the visit's own note). */
export const useNoteSigned = () => useContext(Context);

/** VISIT-19 (D-99): signing locks the note, so there is no Undo; the bar says it went and opens it. It stays until the person leaves Session notes. */
export function NoteSignedProvider({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState<Said | null>(null);
  const value = useMemo<Signed>(() => ({ said, show: setSaid }), [said]);
  return <Context value={value}>{children}</Context>;
}

/** Above the dock on a phone; above the list from 1024 px. */
export function SignedBar() {
  const { t } = useWords();
  const signed = useNoteSigned();
  // Button types its ref as a button; rendered as a link it holds the link, which focuses the same.
  const link = useRef<HTMLButtonElement>(null);
  const said = signed?.said;
  // The note that was signed has left the list, so the keyboard goes to the bar.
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
            {t.notes.open}
          </Button>
        </AlertActions>
      </Alert>
    </div>
  );
}
