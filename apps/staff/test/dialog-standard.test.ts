import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";

// D-131 (components.md, Overlays): a dialog is 460 px and asks "Discard changes?" before it closes on typed work;
// a form of five fields or more is a page of its own, and every way in links to it.
const root = fileURLToPath(new URL("../", import.meta.url));
const read = (path: string) => readFileSync(join(root, path), "utf8");

const sources = (dir: string): string[] =>
  readdirSync(join(root, dir)).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (statSync(join(root, path)).isDirectory()) return sources(path);
    return path.endsWith(".tsx") ? [path] : [];
  });

/**
 * Every `<FormDialog …>` opening tag in the app, with the file it is in. `tag` keeps only its own props, not what
 * is inside `{…}`; `title` is the expression of its title prop, to name it.
 */
const formDialogs = () =>
  sources("app").concat(sources("components")).flatMap((file) => {
    const src = read(file);
    const tags: { file: string; tag: string; title: string }[] = [];
    for (let i = src.indexOf("<FormDialog"); i >= 0; i = src.indexOf("<FormDialog", i + 1)) {
      let depth = 0;
      let own = "";
      let title = "";
      let inTitle = false;
      for (let j = i; j < src.length; j++) {
        const c = src[j];
        if (c === "{") {
          if (depth === 0 && own.endsWith("title=")) inTitle = true;
          else if (inTitle) title += c;
          depth++;
        } else if (c === "}") {
          depth--;
          if (depth === 0) inTitle = false;
          else if (inTitle) title += c;
        } else if (c === ">" && depth === 0) break;
        else if (depth === 0) own += c;
        else if (inTitle) title += c;
      }
      tags.push({ file: file.replace(/\\/g, "/"), tag: own, title });
    }
    return tags;
  });

describe("the office's FormDialog (PLAT-08, D-131)", () => {
  const src = read("components/form-dialog.tsx");

  it("PLAT-08 a dialog is 460 px unless it asks for more", () => {
    expect(src).toContain('const WIDTH = { sm: "max-w-[460px]", md: "max-w-[460px]", lg: "sm:max-w-2xl", xl: "sm:max-w-5xl" };');
    expect(src).toMatch(/size = "md"/);
    expect(src).toContain("className={`w-full ${WIDTH[size]}`}");
  });

  it("PLAT-08 every dialog wider than 460 px is listed here, with why", () => {
    // A new wide dialog is a choice: add it here with its reason, or make it a page (five fields or more).
    const PAGE_NEXT = "five fields or more: becomes a form page next (D-131)";
    const ROOM = {
      table: "shows a table beside its one choice",
      grid: "a week grid of hours, a day to a row",
      rows: "an editor of rows, each with several controls across",
      preview: "a live preview of the logo at the height typed",
      notMine: "not touched here: library and crisis are in #402",
    };
    const wide = Object.fromEntries(formDialogs().filter((d) => /size="(lg|xl)"/.test(d.tag)).map((d) => [`${d.file} ${d.title}`, true]));
    const why: Record<string, string> = {
      "app/billing/private-pay/dialogs.tsx w.addCustomer": PAGE_NEXT,
      "app/community-partners/dialogs.tsx w.add": PAGE_NEXT,
      "app/community-partners/session-dialogs.tsx w.scheduleTitle(facility.name)": PAGE_NEXT,
      "app/community-partners/session-dialogs.tsx w.changeTitle": PAGE_NEXT,
      "app/community-partners/session-dialogs.tsx w.fixing.title": PAGE_NEXT,
      "app/crisis/dialogs.tsx t.office.crisis.roster(weekLabel(week.week, lang))": ROOM.notMine,
      "app/library/questions/dialogs.tsx t.answerTitle": ROOM.notMine,
      "app/plans/dialogs.tsx w.signersTitle": ROOM.rows,
      "app/referrals/add-dialog.tsx w.add": PAGE_NEXT,
      "app/regional-centers/dialogs.tsx w.add": PAGE_NEXT,
      "app/settings/branding/dialogs.tsx w.editSignIn": ROOM.preview,
      "app/settings/branding/dialogs.tsx w.editWords": PAGE_NEXT,
      "app/settings/holidays/dialogs.tsx w.copyTitle(from, page.year)": ROOM.table,
      "app/settings/note-templates/dialogs.tsx t.settings.editNamed(template.name)": ROOM.rows,
      "app/settings/note-templates/dialogs.tsx w.newTitle": ROOM.rows,
      "app/settings/plan-templates/dialogs.tsx t.settings.editNamed(template.name)": ROOM.rows,
      "app/settings/plan-templates/dialogs.tsx w.newTitle": ROOM.rows,
      "app/settings/website/blocks.tsx w.editTitle(name)": PAGE_NEXT,
      "app/settings/website/roles.tsx s.editNamed(title)": PAGE_NEXT,
      "app/settings/website/roles.tsx w.add": PAGE_NEXT,
      "app/settings/website/services.tsx w.edit(name)": PAGE_NEXT,
      "app/settings/website/testimonials.tsx s.editNamed(w.title(who))": PAGE_NEXT,
      "app/settings/website/testimonials.tsx w.add": PAGE_NEXT,
      "app/visits/dialogs.tsx t.scheduleTitle": PAGE_NEXT,
      "app/visits/dialogs.tsx t.moveTitle": PAGE_NEXT,
      "components/week-hours.tsx w.editTitle": ROOM.grid,
    };
    expect(Object.keys(wide).sort()).toEqual(Object.keys(why).sort());
  });

  it("PLAT-08 Escape, the X and Cancel all ask before typed work is lost, inside the same dialog", () => {
    expect(src).toContain("onOpenChange={(next) => (next ? setOpen(true) : leave())}");
    expect(src).toMatch(/aria-label=\{t\.common\.close\} onClick=\{leave\}/);
    expect(src).toContain('<Button type="button" onClick={onCancel}>{closeLabel}</Button>');
    expect(src).toContain("<AlertTitle>{w.discardAsk}</AlertTitle>");
    // It asks only when what the form would send has changed since it opened.
    expect(src).toContain("sent(form.current) !== start.current");
    // Keep editing takes the focus, so Enter never throws the work away.
    expect(src).toContain("requestAnimationFrame(() => keep.current?.focus())");
    expect(src).toMatch(/<Button ref=\{keep\}.*\{w\.keepEditing\}<\/Button>/);
    expect(src).not.toMatch(/<DialogClose>\s*<Button type="button" variant="ghost"/);
  });

  it("PLAT-08 focus starts on the first field", () => {
    expect(src).toContain("initialFocus={firstField(body)}");
  });

  it.each(["en", "es"] as const)("PLAT-08 %s: the discard words", (lang) => {
    const w = staffWords(lang).shared.form;
    for (const word of [w.discardAsk, w.discardText, w.discard, w.keepEditing, w.loading]) expect(word.length).toBeGreaterThan(3);
  });
});

describe("five fields or more is a form page (CLIENT-01, QA-01, TASK-01, D-131)", () => {
  it("CLIENT-01 Add individual is a page, and the list links to it", () => {
    const page = read("app/individuals/new/page.tsx");
    expect(page).toContain("<PageCrumbs");
    expect(page).toContain("<AddClientForm");
    expect(page).toMatch(/if \(!roleCan\(roles, "referrals", "write"\)\) notFound\(\);/);
    expect(read("app/individuals/new/add-form.tsx")).toContain("<PageForm action={createClient}");
    const list = read("app/individuals/page.tsx");
    expect(list).toContain('<Link href="/individuals/new" className="btn btn-primary">');
    expect(read("app/individuals/dialogs.tsx")).not.toContain("AddClientDialog");
  });

  it("QA-01 reporting and changing an incident are pages; every way in links to them", () => {
    expect(read("app/incidents/new/page.tsx")).toContain("<IncidentForm");
    expect(read("app/incidents/[id]/edit/page.tsx")).toMatch(/if \(!incident \|\| !incident\.can\.edit\) notFound\(\);/);
    expect(read("app/incidents/incident-form.tsx")).toContain("<PageForm");
    expect(read("app/incidents/page.tsx")).toContain('<Link href="/incidents/new" className="btn btn-primary">');
    expect(read("app/incidents/[id]/page.tsx")).toContain("href={`/incidents/${incident.id}/edit`}");
    // From an individual's tab the address holds their ID only, never a name.
    expect(read("app/individuals/[id]/(record)/incidents/page.tsx")).toContain("href={`/incidents/new?client=${encodeURIComponent(id)}`}");
    expect(read("app/incidents/dialogs.tsx")).not.toContain("IncidentDialog");
  });

  it("QA-01 a client asked for in the address is used only when the reader may report on them", () => {
    const page = read("app/incidents/new/page.tsx");
    expect(page).toContain("options.clients.some((c) => c.id === asked)");
  });

  it("TASK-01 adding and changing a task are pages; a crisis call follow-up keeps its three-field dialog", () => {
    expect(read("app/tasks/new/page.tsx")).toContain("<TaskForm");
    expect(read("app/tasks/[id]/edit/page.tsx")).toContain("task.fromCrisisCall) notFound();");
    expect(read("app/tasks/screen.tsx")).toContain("<Link href={`/tasks/new${filters ? `?${filters}` : \"\"}`} className=\"btn btn-primary\">");
    const panel = read("app/tasks/task-panel.tsx");
    expect(panel).toContain("<CrisisTaskDialog task={task} options={options} />");
    expect(panel).toContain("/tasks/${task.id}/edit");
    expect(read("app/tasks/dialogs.tsx")).not.toMatch(/export function TaskDialog\b/);
  });

  it("TASK-01 the list's address goes along by its known keys only", () => {
    expect(read("app/tasks/list-query.ts")).toContain("TASK_QUERY.flatMap");
  });

  it("CLIENT-01 QA-01 TASK-01 each form page has a form-shaped loading screen", () => {
    for (const dir of ["app/individuals/new", "app/incidents/new", "app/incidents/[id]/edit", "app/tasks/new", "app/tasks/[id]/edit", "app/individuals/[id]/(forms)"]) {
      expect(existsSync(join(root, dir, "loading.tsx"))).toBe(true);
      expect(read(`${dir}/loading.tsx`)).toContain("FormPageLoading");
    }
  });

  it.each(["en", "es"] as const)("QA-01 TASK-01 %s: the form pages' section headings", (lang) => {
    const w = staffWords(lang);
    for (const word of [w.quality.incidents.whenSection, w.quality.incidents.whoSection, w.quality.incidents.whatSection, w.work.tasks.whatSection, w.work.tasks.whoSection]) {
      expect(word.length).toBeGreaterThan(3);
    }
  });
});

describe("more long dialogs are form pages (STAFF-01, CONTENT-09, WEB-07, REF-02, D-131)", () => {
  it("STAFF-01 Add staff is a page; Staff and Settings: Users and roles link to it", () => {
    const page = read("app/staff/new/page.tsx");
    expect(page).toContain("if (!can.staff) notFound();");
    expect(page).toContain('const settings = from === "users";');
    expect(read("app/staff/dialogs.tsx")).toContain("<PageForm action={createStaff}");
    expect(read("app/staff/dialogs.tsx")).not.toContain("AddStaffDialog");
    expect(read("app/staff/page.tsx")).toContain('<Link href="/staff/new" className="btn btn-primary">');
    expect(read("app/settings/users/page.tsx")).toContain('<Link href="/staff/new?from=users" className="btn btn-primary">');
  });

  it("CONTENT-09 adding and changing an event are pages; the address holds the month and the event's ID only", () => {
    expect(read("app/calendar/new/page.tsx")).toContain("if (!cal.canEdit) notFound();");
    expect(read("app/calendar/[eventId]/edit/page.tsx")).toContain("if (!cal.canEdit || !event) notFound();");
    const list = read("app/calendar/page.tsx");
    expect(list).toContain("<Link href={`/calendar/new${month}`} className=\"btn\">{w.add}</Link>");
    expect(list).toContain("href={`/calendar/${r.event.id}/edit${month}`}");
    expect(read("app/calendar/dialogs.tsx")).not.toContain("EventDialog");
  });

  it("WEB-07 the website footer is a page, and its Spanish example is in the words", () => {
    expect(read("app/settings/website/footer/page.tsx")).toContain("<WebsiteFooterForm website={website} />");
    expect(read("app/settings/website/page.tsx")).toContain('<Link href="/settings/website/footer"');
    expect(read("app/settings/website/dialogs.tsx")).not.toContain("Por ejemplo");
  });

  it("REF-02 fixing a referral's details is a page, for intake while the referral is open", () => {
    expect(read("app/referrals/[id]/edit/page.tsx")).toContain("if (!r || !can.intake || !isOpen(r)) notFound();");
    expect(read("app/referrals/[id]/page.tsx")).toContain("href={`/referrals/${r.id}/edit`}");
    expect(read("app/referrals/detail-dialogs.tsx")).not.toContain("EditDetailsDialog");
  });

  it("STAFF-01 CONTENT-09 WEB-07 REF-02 each new form page has a form-shaped loading screen", () => {
    for (const dir of ["app/staff/new", "app/staff/[id]/edit", "app/calendar/new", "app/calendar/[eventId]/edit", "app/settings/website/footer", "app/referrals/[id]/edit"]) {
      expect(read(`${dir}/loading.tsx`)).toContain("FormPageLoading");
    }
  });

  it.each(["en", "es"] as const)("CONTENT-09 WEB-07 %s: the new words, and Save never alone", (lang) => {
    const w = staffWords(lang);
    for (const word of [w.calendar.addLede, w.calendar.editLede, w.calendar.eventSection, w.calendar.whenSection, w.settings.website.footerLede, w.settings.website.footerReach, w.settings.website.footerAbout, w.settings.website.phoneHoursHintEs]) {
      expect(word.length).toBeGreaterThan(3);
    }
    expect(w.calendar.save.split(" ").length).toBeGreaterThan(1);
  });
});
