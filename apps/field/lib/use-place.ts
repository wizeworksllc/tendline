import { useCallback, useEffect, useRef, useState } from "react";
import { locate, type Located } from "./geo";

export interface Place {
  /** Null while the phone looks. */
  located: Located | null;
  /** The reading to send: the one under way, or the last one. */
  read: () => Promise<Located>;
  again: () => void;
}

/** The phone's location, read once as the screen opens and again only when asked. `on`: false where nothing is checked. */
export function usePlace(on = true): Place {
  const [located, setLocated] = useState<Located | null>(null);
  const reading = useRef<Promise<Located> | null>(null);
  const again = useCallback(() => {
    setLocated(null);
    reading.current = locate().then((l) => (setLocated(l), l));
  }, []);
  useEffect(() => {
    if (on) again();
  }, [on, again]);
  return { located, read: useCallback(() => reading.current ?? locate(), []), again };
}
