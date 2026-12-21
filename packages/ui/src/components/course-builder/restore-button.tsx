"use client";

import { useState, useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { courseBuilderWords } from "@tendline/i18n";
import type { BuilderApp } from "./app";

/** Puts a retired course back on the list. */
export function RestoreButton({ courseId, app }: { courseId: string; app: BuilderApp }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button
        type="button"
        color="primary"
        loading={pending}
        onClick={() =>
          start(async () => {
            const refused = await app.actions.restore(courseId);
            setError(refused);
            if (!refused) app.refresh();
          })
        }
      >
        {courseBuilderWords(app.lang).build.restore}
      </Button>
      {error && <span role="alert" className="basis-full text-sm text-error">{error}</span>}
    </>
  );
}
