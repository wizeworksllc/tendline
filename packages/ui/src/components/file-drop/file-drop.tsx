"use client";

import { useState } from "react";
import { FieldStatus, FileUpload, type FileUploadProps } from "@wizeworks/silicaui-react";
import { fileDropWords, type Lang } from "@tendline/i18n";

/**
 * Silica's FileUpload, saying in the reader's language why a file was refused.
 * Its own note ("photo.jpg — unsupported type") is English only (P09, issue 052).
 * Use this for every file box (components.md).
 */
export function FileDrop({ lang, onReject, onFilesChange, ...rest }: Omit<FileUploadProps, "showRejections"> & { lang: Lang }) {
  const [refused, setRefused] = useState<string | null>(null);
  const w = fileDropWords(lang);
  return (
    <div className="flex flex-col gap-1.5">
      <FileUpload
        {...rest}
        showRejections={false}
        onReject={(rejections) => {
          const first = rejections[0];
          setRefused(first ? (first.reason === "size" ? w.size(first.file.name) : w.type(first.file.name)) : null);
          onReject?.(rejections);
        }}
        onFilesChange={(files) => {
          setRefused(null);
          onFilesChange?.(files);
        }}
      />
      {refused && (
        <FieldStatus status="error" attached={false} role="alert">
          {refused}
        </FieldStatus>
      )}
    </div>
  );
}
