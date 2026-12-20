"use client";

import { useRef, useState, type ChangeEvent, type RefObject } from "react";
import { Button, FieldStatus, List, ListRow } from "@wizeworks/silicaui-react";
import { RECEIPT_MAX_BYTES } from "@tendline/contracts";
import { fileDropWords } from "@tendline/i18n";
import { FileDrop } from "@tendline/ui/file-drop";
import { Camera, FileText, Upload, X } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { usePhone } from "@/lib/use-phone";

const ACCEPT = "image/*,application/pdf,.heic";
const MB = Math.round(RECEIPT_MAX_BYTES / 1024 / 1024);
const isReceipt = (f: File) => f.type.startsWith("image/") || f.type === "application/pdf" || /\.heic$/i.test(f.name);

/**
 * EXP-03: the receipt. A phone has two buttons, because a photo is the usual
 * way and there is nothing to drag; wider, the same file box as everywhere.
 */
export function ReceiptPick({ file, onPick }: { file: File | null; onPick: (file: File | null) => void }) {
  const { lang, t } = useWords();
  const w = t.checkout.expenses;
  const phone = usePhone();
  const camera = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const [refused, setRefused] = useState<string | null>(null);

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const next = e.target.files?.[0];
    // The same file again is a change too.
    e.target.value = "";
    if (!next) return;
    const say = fileDropWords(lang);
    const why = !isReceipt(next) ? say.type(next.name) : next.size > RECEIPT_MAX_BYTES ? say.size(next.name) : null;
    setRefused(why);
    if (!why) onPick(next);
  }
  const input = (ref: RefObject<HTMLInputElement | null>, name: string, photo: boolean) => (
    <input ref={ref} type="file" hidden aria-label={name} accept={photo ? "image/*" : ACCEPT} {...(photo ? { capture: "environment" as const } : {})} onChange={pick} />
  );

  return (
    <div role="group" aria-labelledby="receipt-pick" className="flex flex-col gap-2">
      <span id="receipt-pick" className="font-semibold">
        {w.receipt} <OptionalMark />
      </span>
      {!phone ? (
        <FileDrop lang={lang} accept={ACCEPT} multiple={false} maxSize={RECEIPT_MAX_BYTES} value={file ? [file] : []} onFilesChange={(next: File[]) => onPick(next.at(-1) ?? null)} title={w.uploadTitle} hint={w.receiptHint(MB)} />
      ) : file ? (
        <List>
          <ListRow className="items-center gap-2 px-0 py-1">
            <FileText aria-hidden className="size-5 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <Button variant="ghost" shape="square" aria-label={w.removeOne(file.name)} onClick={() => onPick(null)}>
              <X aria-hidden />
            </Button>
          </ListRow>
        </List>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button size="lg" className="flex-auto px-2 text-base" onClick={() => camera.current?.click()}>
              <Camera aria-hidden />
              {w.takePhoto}
            </Button>
            <Button size="lg" className="flex-auto px-2 text-base" onClick={() => files.current?.click()}>
              <Upload aria-hidden />
              {w.chooseFile}
            </Button>
          </div>
          <span className="text-sm text-secondary">{w.receiptHint(MB)}</span>
          {input(camera, w.takePhoto, true)}
          {input(files, w.chooseFile, false)}
        </>
      )}
      {refused && (
        <FieldStatus status="error" attached={false} role="alert">
          {refused}
        </FieldStatus>
      )}
    </div>
  );
}
