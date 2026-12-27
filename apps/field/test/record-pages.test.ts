// D-131, the record page standard, on the consultant app: an individual
// (VISIT-23), a goal (GOAL-03), a plan (VISIT-15), a place
// (VISIT-18), an article (CONTENT-03), and the
// visit's bars (VISIT-21, VISIT-22). Read from the source.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MY_CLIENT_TABS, MY_PLACE_TABS } from "@tendline/contracts";

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const RECORDS = [
  "app/individuals/[id]/(record)/layout.tsx",
  "app/individuals/[id]/goals/[goalId]/page.tsx",
  "app/plans/[id]/page.tsx",
  "components/place-record.tsx",
  "app/library/[id]/page.tsx",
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
    expect(layout.indexOf("<RecordHeader")).toBeLessThan(layout.indexOf("<PageTabs"));
  });

  it("VISIT-23 D-161 Overview has the coming visits, then the newest of each list, with the side column after them", () => {
    const overview = read("app/individuals/[id]/(record)/page.tsx");
    expect(overview).toContain("<RecordColumns");
    const order = ["<ComingVisits", "<RecentLogs", "<RecentNotes", "<GoalsTable", "<PersonIncidents", "side={", "<HoursLeft", "<WhereToFind", "<CallsSection", "<PlansTable"].map((x) => overview.indexOf(x));
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    expect(order[0]).toBeGreaterThan(0);
  });

  it("D-161 has a tab for each list and none for visits; the old address goes to Service logs", () => {
    expect(MY_CLIENT_TABS).toEqual(["overview", "service-logs", "notes", "goals", "plans", "incidents", "profile"]);
    for (const tab of MY_CLIENT_TABS.slice(1)) expect(read(`app/individuals/[id]/(record)/${tab}/page.tsx`)).toContain("export default");
    expect(read("app/individuals/[id]/(record)/visits/page.tsx")).toContain("/service-logs`);");
    expect(read("components/individual/coming-visits.tsx")).toContain("/coming-visits`, label: seeAll }");
    expect(read("app/individuals/[id]/(record)/coming-visits/page.tsx")).toContain("<ListFoot");
  });

  it("D-161 the same lists are on an individual, a Regional Center and a community partner", () => {
    expect(read("components/place-record.tsx")).toContain("<RecentLogs scope={at.scope}");
    for (const place of ["community-partners", "regional-centers"])
      for (const tab of MY_PLACE_TABS.slice(1)) expect(read(`app/${place}/[id]/(record)/${tab}/page.tsx`)).toMatch(/<(RecordLogs|RecordNotes|PlacePeopleTab) /);
  });
});

describe("D-131 places and plans put their side column first on a phone", () => {
  it.each(["app/community-partners/[id]/(record)/page.tsx", "app/regional-centers/[id]/(record)/page.tsx", "app/plans/[id]/page.tsx"])("VISIT-18 VISIT-15 %s", (file) => {
    expect(read(file)).toMatch(/<RecordColumns\s+sideFirst/);
  });

  it("VISIT-18 a place shows initials in a rounded square", () => {
    expect(read("components/place-record.tsx")).toContain('size="lg" shape="rounded" label={false}');
  });

  it("D-131 sideFirst is the shared part's, and only reorders one column", () => {
    const shared = readFileSync(new URL("../../../packages/ui/src/components/record-parts/record-parts.tsx", import.meta.url), "utf8");
    expect(shared).toContain('sideFirst ? "@max-[62rem]:order-2" : ""');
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
    expect(read("app/visits/[id]/(view)/page.tsx")).toMatch(/<SidePanelFoot[\s\S]*\/check-in/);
    expect(read("components/visit/running-visit.tsx")).toMatch(/<ActionFooter>[\s\S]*<EndVisit/);
    expect(read("components/service-logs/open-log.tsx")).toContain("<SubmitVisit visit={v} ready={ready} />");
    expect(read("components/visit/submit-visit.tsx")).toContain("<SidePanelFoot");
  });

  it("VISIT-21 the note is the record's first column", () => {
    expect(read("app/visits/[id]/note/page.tsx")).toContain("main={<NoteForm");
  });

  it("D-131 the visit's pages stack at gap-page", () => {
    for (const file of ["app/visits/[id]/(view)/page.tsx", "app/visits/[id]/check-out/page.tsx", "components/visit/running-visit.tsx", "app/visits/[id]/check-in/scanner.tsx", "app/visits/[id]/check-in/site-check-in.tsx", "app/visits/[id]/check-in/manual/hand-screen.tsx"]) {
      expect(read(file)).not.toMatch(/gap-5/);
    }
  });
});
