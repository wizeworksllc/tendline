"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Bold } from "../../icons";

/**
 * CONTENT-05: a text block's words with bold shown as bold, never as asterisks.
 * The stored form stays the same: "**word**" for bold, "\n" for a new line, as
 * ContentBody draws it for readers. Only bold is offered; links are their own block.
 * The frame is Silica's rich-text-editor chrome; the field is a plain editable box,
 * so pasted text arrives as plain text and nothing but bold can get in.
 */

/** One run of words, bold or not. */
type Run = { text: string; bold: boolean };

/** "a **b** c" as runs. An unpaired "**" is kept as typed, the way ContentBody shows it. */
export function toRuns(stored: string): Run[] {
  const parts = stored.split("**");
  const runs: Run[] = [];
  parts.forEach((p, n) => {
    const paired = n % 2 === 1 && n < parts.length - 1;
    const text = n % 2 === 1 && !paired ? `**${p}` : p;
    if (text) runs.push({ text, bold: paired });
  });
  return runs;
}

/** Runs back to the stored form. Bold never spans a line break, so a paragraph split never breaks a pair. */
export function fromRuns(runs: Run[]): string {
  const merged: Run[] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && last.bold === r.bold) last.text += r.text;
    else if (r.text) merged.push({ ...r });
  }
  return merged
    .map((r) =>
      r.bold
        ? r.text
            .split("\n")
            .map((line) => {
              // Spaces stay outside the markers, so "** word**" never happens.
              const words = line.trim();
              if (!words) return line;
              const at = line.indexOf(words);
              return `${line.slice(0, at)}**${words}**${line.slice(at + words.length)}`;
            })
            .join("\n")
        : r.text,
    )
    .join("");
}

const isBold = (el: HTMLElement) => el.tagName === "B" || el.tagName === "STRONG" || Number(el.style.fontWeight) >= 600 || el.style.fontWeight === "bold";

/** Reads the field's DOM as runs: text, <b>/<strong> (and a bold style), <br> and the blocks a browser adds on a new line. */
function readRuns(root: HTMLElement): Run[] {
  const runs: Run[] = [];
  const walk = (node: Node, bold: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      runs.push({ text: (node.textContent ?? "").replaceAll(" ", " "), bold });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.tagName === "BR") {
      // The last <br> in the field only holds an empty last line open.
      if (node !== root.lastChild) runs.push({ text: "\n", bold: false });
      return;
    }
    const block = node.tagName === "DIV" || node.tagName === "P";
    if (block && runs.length) runs.push({ text: "\n", bold: false });
    const b = bold || isBold(node);
    node.childNodes.forEach((c) => walk(c, b));
  };
  root.childNodes.forEach((c) => walk(c, false));
  return runs;
}

/** Draws the stored form into the field, as text nodes and <strong>, never as HTML. */
function draw(root: HTMLElement, stored: string) {
  root.replaceChildren();
  for (const r of toRuns(stored)) {
    const lines = r.text.split("\n");
    lines.forEach((line, n) => {
      if (n > 0) root.append(document.createElement("br"));
      if (!line) return;
      if (r.bold) {
        const s = document.createElement("strong");
        s.textContent = line;
        root.append(s);
      } else root.append(document.createTextNode(line));
    });
  }
  // A last empty line needs a <br> after it to show.
  if (stored.endsWith("\n")) root.append(document.createElement("br"));
}

export function BoldText({
  value,
  onChange,
  maxLength,
  lang,
  labelId,
  describedBy,
  boldLabel,
  boldTitle,
}: {
  value: string;
  onChange: (next: string) => void;
  maxLength: number;
  lang: string;
  labelId: string;
  describedBy?: string;
  /** "Make the selected words in Text 2 bold" */
  boldLabel: string;
  /** "Bold" */
  boldTitle: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  // What the field last said, so a change from outside redraws it and typing never does.
  const shown = useRef<string | null>(null);
  const [active, setActive] = useState(false);

  useLayoutEffect(() => {
    if (!box.current || shown.current === value) return;
    draw(box.current, value);
    shown.current = value;
  }, [value]);

  // The Bold button shows pressed when the caret is in bold words.
  useEffect(() => {
    const check = () => {
      const sel = document.getSelection();
      if (!box.current || !sel?.anchorNode || !box.current.contains(sel.anchorNode)) return;
      setActive(document.queryCommandState("bold"));
    };
    document.addEventListener("selectionchange", check);
    return () => document.removeEventListener("selectionchange", check);
  }, []);

  const changed = () => {
    if (!box.current) return;
    const next = fromRuns(readRuns(box.current));
    if (next.length > maxLength) {
      draw(box.current, shown.current ?? "");
      return;
    }
    shown.current = next;
    onChange(next);
  };

  const bold = () => {
    box.current?.focus();
    document.execCommand("bold");
    setActive(document.queryCommandState("bold"));
    changed();
  };

  return (
    <div className="rich-text-editor">
      <div className="rich-text-editor-toolbar" role="toolbar" aria-labelledby={labelId}>
        <button
          type="button"
          className="rich-text-editor-btn gap-1.5 max-sm:min-h-11 max-sm:min-w-11"
          aria-label={boldLabel}
          aria-pressed={active}
          data-active={active ? "" : undefined}
          // Keep the selection in the field while the button is pressed.
          onMouseDown={(e) => e.preventDefault()}
          onClick={bold}
        >
          <Bold aria-hidden className="size-4" />
          <span aria-hidden className="text-sm">{boldTitle}</span>
        </button>
      </div>
      {/* Grows with the words, from two lines. */}
      <div className="rich-text-editor-content min-h-0 py-2.5">
        <div
          ref={box}
          role="textbox"
          aria-multiline="true"
          aria-labelledby={labelId}
          aria-describedby={describedBy}
          contentEditable
          suppressContentEditableWarning
          lang={lang}
          spellCheck
          className="min-h-13 whitespace-pre-wrap break-words outline-none"
          onInput={changed}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              document.execCommand("insertLineBreak");
              changed();
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
              e.preventDefault();
              bold();
            }
          }}
          onPaste={(e) => {
            // Plain text only: no fonts, colours or links from elsewhere.
            e.preventDefault();
            const text = e.clipboardData.getData("text/plain").replaceAll("\r\n", "\n");
            text.split("\n").forEach((line, n) => {
              if (n > 0) document.execCommand("insertLineBreak");
              if (line) document.execCommand("insertText", false, line);
            });
            changed();
          }}
          onDrop={(e) => e.preventDefault()}
        />
      </div>
    </div>
  );
}
