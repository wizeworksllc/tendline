"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

/** A form a link can open: "?open=rate" on the page. Closing it takes the word out of the address. */
export function useOpenLink(form: string) {
  const asked = useSearchParams().get("open") === form;
  const [own, setOwn] = useState(false);
  const setOpen = (open: boolean) => {
    setOwn(open);
    if (!open && asked) window.history.replaceState(null, "", window.location.pathname);
  };
  return [asked || own, setOpen] as const;
}
