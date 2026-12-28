// CONTENT-04 PLAT-08: an article keeps the phone dock, and its confirm footer sits above the dock in the article's column.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ActionFooter } from "@/components/action-footer";
import { dockShows } from "@/lib/places";

function classes(html: string, tag: string): string[] {
  const found = new RegExp(`<${tag}[^>]*class="([^"]*)"`).exec(html);
  if (!found) throw new Error(`no <${tag}> with a class in ${html}`);
  return found[1]!.split(" ");
}

describe("article footer and the dock", () => {
  it("PLAT-08 a News and library article and Waiting to send keep the dock, like a client or a plan", () => {
    for (const path of ["/library", "/library/6b1f0c2e-1d1a-4f57-9a43-0a9b8c7d6e5f", "/individuals/c1", "/plans/p1", "/", "/outbox", "/crisis", "/crisis/calls"]) {
      expect(dockShows(path), path).toBe(true);
    }
  });

  it("PLAT-08 task screens still trade the dock for their footer action", () => {
    for (const path of ["/visits/v1/run", "/visits/v1/note", "/sessions/s1", "/crisis/new"]) {
      expect(dockShows(path), path).toBe(false);
    }
  });

  it("CONTENT-04 a footer that keeps the dock sticks just above it, in the page's flow", () => {
    const footer = classes(renderToStaticMarkup(<ActionFooter dock>Confirm</ActionFooter>), "footer");
    expect(footer).toContain("sticky");
    expect(footer).toContain("bottom-(--dock-h)");
    expect(footer).toContain("mb-(--dock-h)");
    expect(footer).not.toContain("fixed");
  });

  it("CONTENT-04 a task screen's footer stays fixed where the dock would be", () => {
    const footer = classes(renderToStaticMarkup(<ActionFooter>Check out</ActionFooter>), "footer");
    expect(footer).toContain("fixed");
    expect(footer).toContain("bottom-0");
  });

  it("CONTENT-04 a prose footer lines its contents up with the article column", () => {
    const html = renderToStaticMarkup(
      <ActionFooter dock prose>
        <p>Confirm you&apos;ve read this</p>
      </ActionFooter>,
    );
    expect(classes(html, "div")).toContain("max-w-prose");
    expect(html).toMatch(/<div[^>]*max-w-prose[^>]*><p>/);
  });
});
