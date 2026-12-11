"use client";

import { useState } from "react";
import { useWords } from "./lang";

/**
 * A UCI shown as its last four digits ("•••• 4417"), as the mockups do, so it is
 * not read off a screen over a shoulder. "Show UCI" gives the whole number when it is needed.
 */
export function MaskedUci({ uci }: { uci: string }) {
  const { t } = useWords();
  const [shown, setShown] = useState(false);
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="font-mono">{shown ? uci : `•••• ${uci.slice(-4)}`}</span>
      <button type="button" className="link link-hover text-sm" aria-pressed={shown} onClick={() => setShown((s) => !s)}>
        {shown ? t.shared.uci.hide : t.shared.uci.show}
      </button>
    </span>
  );
}
