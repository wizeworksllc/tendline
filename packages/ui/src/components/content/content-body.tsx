// CONTENT-05: a news or library item's words, drawn the same way in every app.
// The blocks are data, never HTML: a heading, text (with **bold**), a list, a
// link. Text is put on the page as text, so nothing in it can run.
import type { ContentBlock } from "@tendline/contracts";
import { Heading } from "@wizeworks/silicaui-react";
import { ExternalLink } from "../../icons";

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

export function ContentBody({ blocks, className = "" }: { blocks: ContentBlock[]; className?: string }) {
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
          default:
            return <Paragraphs key={n} text={b.text} />;
        }
      })}
    </div>
  );
}
