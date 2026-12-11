"use client";

import { Button } from "@wizeworks/silicaui-react";
import { MAX_SERVICE_ZIPS } from "@tendline/contracts";
import { FormDialog, TextAreaField } from "@/components/form-dialog";
import { updateServiceZips } from "./actions";

/** WEB-12: the ZIP codes for "Do we come to you?" on the website, and the window to change them. */
export function ServiceZips({ zips }: { zips: string[] }) {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="service-zips">ZIP codes you serve</h2>
          <p className="text-secondary">
            For &quot;Do we come to you?&quot; in Where we work. A visitor types a ZIP code and sees yes or no at once. The check runs in their browser, so the ZIP code is not sent to us.
          </p>
        </div>
        <FormDialog
          trigger={<Button size="sm">{zips.length ? "Edit" : "Add ZIP codes"}</Button>}
          title="ZIP codes you serve"
          description={`Type 5-digit ZIP codes, or the first 3 digits for every ZIP that starts with them. Separate them with spaces, commas or lines. ${MAX_SERVICE_ZIPS} at most.`}
          action={updateServiceZips}
          submitLabel="Save"
        >
          {(v) => <TextAreaField label="ZIP codes" name="serviceZips" defaultValue={v?.serviceZips ?? zips.join(", ")} hint="Example: 936, 937, 93610. Leave blank to turn the ZIP check off." rows={6} />}
        </FormDialog>
      </div>
      {zips.length > 0 ? (
        <p className="font-mono text-sm break-words">{zips.join(", ")}</p>
      ) : (
        <p className="text-secondary">None yet. The website shows no ZIP check until you add some.</p>
      )}
    </>
  );
}
