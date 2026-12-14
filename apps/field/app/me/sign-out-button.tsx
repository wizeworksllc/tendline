"use client";
import { useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { signOut } from "@tendline/ui/auth";
import { LogOut } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { useOutbox } from "@/components/outbox-sync";

/**
 * PLAT-01: sign out of this phone. What waits to send stays here, sealed, and
 * sends after the next sign-in, so the button says so rather than asking.
 */
export function SignOutButton({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  const { t } = useWords();
  const waiting = useOutbox()?.filter((e) => !e.refused).length ?? 0;
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        size="lg"
        className="w-full sm:w-auto sm:self-start"
        loading={busy}
        onClick={() => {
          setBusy(true);
          void signOut();
        }}
      >
        <LogOut aria-hidden />
        {label}
      </Button>
      {waiting > 0 && (
        <p className="text-sm text-secondary">
          {t.me.waitingToSend(waiting)}
        </p>
      )}
    </div>
  );
}
