"use client";

import { Button, Heading } from "@wizeworks/silicaui-react";
import { MAX_SERVICE_ZIPS } from "@tendline/contracts";
import { FormDialog, TextAreaField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { updateServiceZips } from "./actions";

/** WEB-12: the ZIP codes for "Do we come to you?" on the website, and the window to change them. */
export function ServiceZips({ zips }: { zips: string[] }) {
  const { t } = useWords();
  const w = t.settings.website.zips;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={5} id="service-zips">{w.title}</Heading>
          <p className="text-secondary">{w.about}</p>
        </div>
        <FormDialog
          trigger={<Button size="sm" className="max-sm:min-h-11 max-sm:px-4">{zips.length ? w.edit : w.add}</Button>}
          title={w.title}
          description={w.howTo(MAX_SERVICE_ZIPS)}
          action={updateServiceZips}
          submitLabel={t.common.save}
        >
          {(v) => <TextAreaField label={w.field} name="serviceZips" defaultValue={v?.serviceZips ?? zips.join(", ")} hint={w.hint} rows={6} />}
        </FormDialog>
      </div>
      {zips.length > 0 ? (
        <p className="font-mono text-sm break-words">{zips.join(", ")}</p>
      ) : (
        <p className="text-secondary">{w.none}</p>
      )}
    </>
  );
}
