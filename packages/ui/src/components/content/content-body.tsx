// CONTENT-05: a news or library item's words, drawn the same way in every app.
// The blocks are data, never HTML: a heading, text (with **bold**), a list, a
// link, a picture or a PDF. Text is put on the page as text, so nothing in it
// can run. Each app says where its pictures and files are sent from.
import type { ContentBlock } from "@tendline/contracts";
import { Heading } from "@wizeworks/silicaui-react";
import { ExternalLink, FileText } from "../../icons";

/** "**bold**" pairs as <strong>; everything else as plain text. */
function Inline({ text }: { text: string }) {
  const parts = text.split("**");
  return (
    <>
      {parts.map((p, n) => (n % 2 === 1 && n < parts.length - 1 ? <strong key={n}>{p}</strong> : <span key={n}>{n % 2 === 1 ? `**${p}` : p}</span>))}
    </>
  );
}

/** Paragraphs keep the author's line breaks. */
function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n{2,}/).map((para, n) => (
        <p key={n} className="whitespace-pre-line">
          <Inline text={para} />
        </p>
      ))}
    </>
  );
}

const external = (href: string) => /^https?:\/\//i.test(href);

/**
 * media: where this app sends an upload of the item from, and the reader's locale
 * for a file's size. Without it, pictures and files are left out.
 */
export interface ContentMediaLinks {
  href: (mediaId: string) => string;
  locale: string;
}

/** "PDF, 1.2 MB": megabytes in the reader's number format; under one, kilobytes. */
const sizeOf = (bytes: number, locale: string) => {
  const n = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return bytes >= 1024 * 1024 ? `PDF, ${n.format(bytes / 1024 / 1024)} MB` : `PDF, ${n.format(Math.max(1, Math.round(bytes / 1024)))} KB`;
};

export function ContentBody({ blocks, media, className = "" }: { blocks: ContentBlock[]; media?: ContentMediaLinks; className?: string }) {
  return (
    <div className={`flex max-w-prose flex-col gap-3 text-base leading-relaxed ${className}`}>
      {blocks.map((b, n) => {
        switch (b.kind) {
          case "heading":
            return (
              <Heading key={n} level={2} size={5} className="mt-2">
                {b.text}
              </Heading>
            );
          case "list":
            return (
              <ul key={n} className="list-disc ps-6">
                {b.items.map((item, i) => (
                  <li key={i}>
                    <Inline text={item} />
                  </li>
                ))}
              </ul>
            );
          case "link":
            return (
              <p key={n}>
                <a href={b.href} className="link inline-flex items-center gap-1" {...(external(b.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {b.text}
                  {external(b.href) && <ExternalLink aria-hidden className="size-4" />}
                </a>
              </p>
            );
          case "image":
            return media ? (
              // A picture as tall as its width allows; its stored size keeps its place while it loads.
              <img key={n} src={media.href(b.mediaId)} alt={b.alt} width={b.width} height={b.height} loading="lazy" decoding="async" className="h-auto w-full rounded-box" />
            ) : null;
          case "file":
            return media ? (
              <p key={n}>
                <a href={media.href(b.mediaId)} className="link inline-flex items-center gap-1.5" target="_blank" rel="noopener">
                  <FileText aria-hidden className="size-4 shrink-0" />
                  <span>
                    {b.text} <span className="text-secondary">({sizeOf(b.bytes, media.locale)})</span>
                  </span>
                </a>
              </p>
            ) : null;
          default:
            return <Paragraphs key={n} text={b.text} />;
        }
      })}
    </div>
  );
}
