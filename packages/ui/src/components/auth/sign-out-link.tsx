"use client";
import { useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { signOut } from "./auth-call";

/** PLAT-01: ends the session and goes back to sign-in. For the pages a signed-in person sees before the app. */
export function SignOutLink({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      variant="link"
      loading={busy}
      onClick={() => {
        setBusy(true);
        void signOut();
      }}
    >
      {label}
    </Button>
  );
}
