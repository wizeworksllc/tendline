// VISIT-32, PLAT-08 (D-158): one pill, one look for toasts, and a white note in the page.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { listPageWords } from "@tendline/i18n";
import { NoticePill, type NoticeGroup } from "../src/components/notice-pill/notice-pill";
import { PageNote } from "../src/components/page-note/page-note";

const words = listPageWords("en").pill;
const pill = (groups: NoticeGroup[]) => renderToStaticMarkup(<NoticePill groups={groups} words={words} link="a" onDismiss={() => {}} />);
const group = (key: string, ids: string[]): NoticeGroup => ({ key, tone: "warning", ids, items: ids.map((id) => ({ id, title: id, text: "" })) });
const css = readFileSync(new URL("../src/tokens/tendline.css", import.meta.url), "utf8");

describe("PLAT-08 the alert pill", () => {
  it("PLAT-08 counts everything in it when no words are given, and offers it as one or as many", () => {
    expect(pill([group("a", ["1"])])).toContain(words.look(1));
    expect(pill([group("a", ["1"])])).toContain(words.showIt);
    const two = pill([group("a", ["1", "2"]), group("b", ["3"])]);
    expect(two).toContain(words.look(3));
    expect(two).toContain(words.showThem);
  });

  it("PLAT-08 keeps toasts in the bottom right corner, and at the top on a phone", () => {
    expect(css).toMatch(/\.toast-viewport \{[^}]*inset-inline-end: 1\.5rem/);
    expect(css).toMatch(/@media \(width < 40rem\) \{\s*:root \.toast-viewport \{[^}]*safe-area-inset-top/);
  });
});

describe("PLAT-08 a note in the page", () => {
  it("PLAT-08 brings the icon of its colour, or the one it is given", () => {
    const error = renderToStaticMarkup(<PageNote color="error" role="alert">No</PageNote>);
    expect(error).toContain('data-tone="error"');
    expect(error).toContain('role="alert"');
    expect(error).toContain("<svg");
    expect(renderToStaticMarkup(<PageNote icon={<i />}>No</PageNote>)).not.toContain("<svg");
  });
});
