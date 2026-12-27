"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useState } from "react";
import { Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Field, FieldControl, FieldLabel } from "@wizeworks/silicaui-react";
import { Check, Copy, ExternalLink, Link as LinkIcon } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";

/**
 * WEB-03: the agency's public referral form, to paste into an email to a
 * Service Coordinator. Opening the form needs no account.
 */
export function ReferralFormLinkDialog({ url }: { url: string | null }) {
  const { t } = useWords();
  const w = t.clients.referrals;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };
  return (
    <Dialog onOpenChange={() => setCopied(false)}>
      <DialogTrigger>
        <Button>
          <LinkIcon aria-hidden />
          {w.formLink}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{w.formLinkTitle}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{w.formText}</DialogDescription>
        {url ? (
          <div className="mt-2 flex flex-col gap-3">
            <Field>
              <FieldLabel>{w.link}</FieldLabel>
              <FieldControl value={url} readOnly onFocus={(e) => e.currentTarget.select()} className="font-mono text-sm" />
            </Field>
            <p aria-live="polite" className="min-h-5 text-sm text-success">
              {copied && w.copiedNote}
            </p>
          </div>
        ) : (
          <PageNote color="warning" className="mt-2">
            {w.noWebsite}
          </PageNote>
        )}
        <DialogFooter>
          <DialogClose>
            <Button type="button" variant="ghost" color="neutral">{t.common.close}</Button>
          </DialogClose>
          {url && (
            <>
              <Button render={<a href={url} target="_blank" rel="noopener noreferrer" />}>
                <ExternalLink aria-hidden className="size-4" />
                {w.openForm}
              </Button>
              <Button color="primary" onClick={copy}>
                {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
                {copied ? w.copied : w.copy}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
