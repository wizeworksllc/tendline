"use client";

import { PageNote } from "@tendline/ui/page-note";
import { AppUpdated, isAppUpdated } from "@tendline/ui/app-updated";
import { AlertActions, AlertContent, AlertDescription, AlertTitle, Button } from "@wizeworks/silicaui-react";

/** Any page that cannot reach the API lands here, inside the shell. */
export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  // REL-02: a release reached the server while this page was open.
  if (isAppUpdated(error)) return <AppUpdated />;
  return <ApiError reset={reset} />;
}

function ApiError({ reset }: { reset: () => void }) {
  return (
    <PageNote color="error">
      <AlertContent>
        <AlertTitle>This page could not load its data</AlertTitle>
        <AlertDescription>
          The Tendline API did not answer.
          {process.env.NODE_ENV !== "production" && (
            <> Check that <code>pnpm dev</code> is still running in your terminal.</>
          )}
        </AlertDescription>
      </AlertContent>
      <AlertActions>
        <Button onClick={reset}>Reload</Button>
      </AlertActions>
    </PageNote>
  );
}
