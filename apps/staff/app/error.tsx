"use client";

import { Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Button } from "@wizeworks/silicaui-react";

/** Any page that cannot reach the API lands here, inside the shell. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <Alert color="error" variant="soft">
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
        <Button onClick={reset}>Load the page again</Button>
      </AlertActions>
    </Alert>
  );
}
