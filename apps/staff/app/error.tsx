"use client";

import { AppUpdated, isAppUpdated } from "@tendline/ui/app-updated";
import { Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Button } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";

/** Any page that cannot reach the API lands here, inside the shell. */
export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  // REL-02: a release reached the server while this page was open.
  if (isAppUpdated(error)) return <AppUpdated />;
  return <ApiError reset={reset} />;
}

function ApiError({ reset }: { reset: () => void }) {
  const t = useWords().t.visits.error;
  return (
    <Alert color="error" variant="soft">
      <AlertContent>
        <AlertTitle>{t.title}</AlertTitle>
        <AlertDescription>
          {t.text}
          {process.env.NODE_ENV !== "production" && (
            <>{t.checkThat} <code>pnpm dev</code> {t.stillRunning}</>
          )}
        </AlertDescription>
      </AlertContent>
      <AlertActions>
        <Button onClick={reset}>{t.reload}</Button>
      </AlertActions>
    </Alert>
  );
}
