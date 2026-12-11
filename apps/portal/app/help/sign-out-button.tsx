"use client";
import { useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { signOut } from "@tendline/ui/auth";

/** PORTAL-01: ends the session and goes back to sign-in with a "You signed out" note. */
export function SignOutButton({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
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
