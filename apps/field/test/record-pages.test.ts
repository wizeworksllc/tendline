// D-131, the record page standard, on the consultant app: an individual
// (VISIT-23), a goal (GOAL-03), a plan (VISIT-15), a note (VISIT-20), a place
// (VISIT-18), an article and a question (CONTENT-03, CONTENT-10), and the
// visit's bars (VISIT-21, VISIT-22). Read from the source.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const RECORDS = [
  "app/individuals/[id]/(record)/layout.tsx",
  "app/individuals/[id]/goals/[goalId]/page.tsx",
  "app/plans/[id]/page.tsx",
  "app/notes/[id]/page.tsx",
  "app/community-partners/[id]/page.tsx",
  "app/regional-centers/[id]/page.tsx",
  "app/library/[id]/page.tsx",
  "app/library/questions/[id]/page.tsx",
];

describe("D-131 the consultant app's record frame", () => {
  const parts = read("components/record-parts.tsx");

  it("D-131 wraps the shared parts once with the app's link", () => {
    expect(parts).toContain('from "@tendline/ui/record-parts"');
    expect(parts).toContain("<Parts.PageCrumbs {...props} link={Link} />");
    expect(parts).toContain("<Parts.RecordSection {...props} link={Link} />");
  });

  it("D-131 a record is an article named by its header, gap-page, with the breadcrumb from 1024 px", () => {
    expect(parts).toContain('<article aria-labelledby={titleId} className="flex flex-col gap-page">');
    expect(parts).toContain('<div className="max-lg:hidden">');
  });

  it("D-131 the phone bar of a record has the way back and no heading: the header holds the h1", () => {
    const bar = parts.slice(parts.indexOf("export function RecordBar"), parts.indexOf("export function RecordPage"));
    expect(bar).toContain("lg:hidden");
    expect(bar).toContain("<SyncState />");
    expect(bar).not.toContain("Heading");
  });

  it.each(RECORDS)("D-131 %s is a record page with its own header", (file) => {
    const page = read(file);
    expect(page).toContain("<RecordPage");
    expect(page).toContain("<RecordHeader");
    expect(page).not.toMatch(/md:gap-5/);
  });
});

describe("D-131 the individual's record", () => {
  const layout = read("app/individuals/[id]/(record)/layout.tsx");

  it("VISIT-23 CLIENT-01 shows the individual by initials only, never a photo", () => {
    expect(layout).toContain('<PersonAvatar name={name} size="lg" label={false} />');
    expect(layout).not.toContain("photoId");
  });

  it("VISIT-23 keeps Crisis plan, Report incident and the crisis line on every tab, and the tabs under the header", () => {
    const actions = read("components/individual/person-bar.tsx");
    expect(actions).toContain("t.home.crisisPlan");
    expect(actions).toContain("t.home.reportIncident");
    expect(actions).toContain('<CrisisLine number={crisisLine} label={t.home.crisisLine} className="max-lg:hidden" />');
    expect(layout).toContain("bar={<CrisisLine");
    expect(layout.indexOf("<RecordHeader")).toBeLessThan(layout.indexOf("<PersonTabs"));
  });

  it("VISIT-23 each tab is the record's columns, the side column after the main one", () => {
    expect(read("components/individual/record-grid.tsx")).toContain("<RecordColumns main={children} side={side} />");
    const overview = read("app/individuals/[id]/(record)/page.tsx");
    expect(overview).toContain("<RecordColumns");
    expect(overview.indexOf("<NextVisitCard")).toBeLessThan(overview.indexOf("side={"));
  });
});

describe("D-131 places and plans put their side column first on a phone", () => {
  it.each(["app/community-partners/[id]/page.tsx", "app/regional-centers/[id]/page.tsx", "app/plans/[id]/page.tsx"])("VISIT-18 VISIT-15 %s", (file) => {
    expect(read(file)).toMatch(/<RecordColumns\s+sideFirst/);
  });

  it("VISIT-18 a place shows initials in a rounded square", () => {
    for (const file of ["app/community-partners/[id]/page.tsx", "app/regional-centers/[id]/page.tsx"]) {
      expect(read(file)).toContain('size="lg" shape="rounded" label={false}');
    }
  });

  it("D-131 sideFirst is the shared part's, and only reorders one column", () => {
    const shared = readFileSync(new URL("../../../packages/ui/src/components/record-parts/record-parts.tsx", import.meta.url), "utf8");
    expect(shared).toContain('sideFirst ? "@max-5xl:order-2" : ""');
  });
});

describe("D-131 the visit's steps keep their main job in reach", () => {
  it("VISIT-21 VISIT-22 the visit and step bars have the breadcrumb from 1024 px", () => {
    for (const file of ["components/visit/visit-bar.tsx", "components/visit/step-bar.tsx"]) {
      const bar = read(file);
      expect(bar).toContain("<PageCrumbs items=");
      expect(bar).toContain('className="max-lg:hidden"');
    }
  });

  it("VISIT-21 Check in, End visit and Submit visit stay in the footer", () => {
    expect(read("app/visits/[id]/page.tsx")).toMatch(/<ActionFooter>[\s\S]*\/check-in/);
    expect(read("components/visit/running-visit.tsx")).toMatch(/<ActionFooter>[\s\S]*<EndVisit/);
    expect(read("app/visits/[id]/service-log/page.tsx")).toContain("<SubmitVisit visit={v} />");
  });

  it("VISIT-21 the service log and the note are the record's columns, the note first", () => {
    expect(read("app/visits/[id]/service-log/page.tsx")).toContain("<RecordColumns");
    expect(read("app/visits/[id]/note/page.tsx")).toContain("main={<NoteForm");
  });

  it("D-131 the visit's pages stack at gap-page", () => {
    for (const file of ["app/visits/[id]/page.tsx", "app/visits/[id]/check-out/page.tsx", "components/visit/running-visit.tsx", "app/visits/[id]/check-in/scanner.tsx", "app/visits/[id]/check-in/site-check-in.tsx", "app/visits/[id]/check-in/manual/hand-screen.tsx"]) {
      expect(read(file)).not.toMatch(/gap-5/);
    }
  });
});
