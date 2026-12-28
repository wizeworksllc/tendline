import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";

// D-131 (components.md, Overlays): a dialog is 460 px and asks "Discard changes?" before it closes on typed work;
// D-152: a form that adds or changes something is a modal over the page; its address opens it too.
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
    // A new wide dialog is a choice: add it here with its reason, or make it a long modal (D-152).
    const ROOM = {
      table: "shows a table beside its one choice",
      grid: "a week grid of hours, a day to a row",
      rows: "an editor of rows, each with several controls across",
      preview: "a live preview of the logo at the height typed",
    };
    const wide = Object.fromEntries(formDialogs().filter((d) => /size="(lg|xl)"/.test(d.tag)).map((d) => [`${d.file} ${d.title}`, true]));
    const why: Record<string, string> = {
      // A shift a row: who is on call, from a day and time, to a day and time, and remove, across one line.
      "app/crisis/dialogs.tsx t.office.crisis.roster(weekLabel(week.week, lang))": ROOM.rows,
      "app/plans/dialogs.tsx w.signersTitle": ROOM.rows,
      "app/settings/branding/dialogs.tsx w.editSignIn": ROOM.preview,
      "app/settings/holidays/dialogs.tsx w.copyTitle(from, page.year)": ROOM.table,
      "app/settings/plan-templates/dialogs.tsx t.settings.editNamed(template.name)": ROOM.rows,
      "app/settings/plan-templates/dialogs.tsx w.newTitle": ROOM.rows,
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

describe("adding and changing open a modal (CLIENT-01, QA-01, TASK-01, D-152)", () => {
  it("CLIENT-01 Add individual is a modal, and the list links to it", () => {
    const page = read("app/individuals/new/page.tsx");
    expect(page).toContain("<PageModal");
    expect(page).toContain("<AddClientForm");
    expect(page).toMatch(/if \(!roleCan\(roles, "referrals", "write"\)\) notFound\(\);/);
    expect(read("app/individuals/new/add-form.tsx")).toContain("<PageForm action={createClient}");
    const list = read("app/individuals/page.tsx");
    expect(list).toContain('<Link href="/individuals/new" className="btn btn-primary">');
    expect(read("app/individuals/dialogs.tsx")).not.toContain("AddClientDialog");
  });

  it("QA-01 reporting and changing an incident are modals; every way in links to them", () => {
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

  it("TASK-01 adding and changing a task are modals; a crisis call follow-up keeps its three-field dialog", () => {
    expect(read("app/tasks/new/page.tsx")).toContain("<TaskForm");
    expect(read("app/tasks/[id]/edit/page.tsx")).toContain("task.fromCrisisCall) notFound();");
    expect(read("app/tasks/screen.tsx")).toContain("<Link href={`/tasks/new${query ? `?${query}` : \"\"}`} className=\"btn btn-primary\">");
    const panel = read("app/tasks/task-panel.tsx");
    expect(panel).toContain("<CrisisTaskDialog task={task} options={options} open={editing} onOpenChange={setEditing} />");
    expect(panel).toContain("/tasks/${task.id}/edit");
    expect(read("app/tasks/dialogs.tsx")).not.toMatch(/export function TaskDialog\b/);
  });

  it("TASK-01 the list's address goes along by its known keys only", () => {
    expect(read("app/tasks/list-query.ts")).toContain("TASK_LIST_QUERY.flatMap");
  });

  it.each(["en", "es"] as const)("QA-01 TASK-01 %s: the form pages' section headings", (lang) => {
    const w = staffWords(lang);
    for (const word of [w.quality.incidents.whenSection, w.quality.incidents.whoSection, w.quality.incidents.whatSection, w.work.tasks.whatSection, w.work.tasks.whoSection]) {
      expect(word.length).toBeGreaterThan(3);
    }
  });
});

describe("more forms that open in a modal (STAFF-01, CONTENT-09, WEB-07, REF-02, D-152)", () => {
  it("STAFF-01 Add staff is a page; Staff and Settings: Users and roles link to it", () => {
    const page = read("app/staff/new/page.tsx");
    expect(page).toContain("if (!can.staff) notFound();");
    expect(page).toContain('const settings = from === "users";');
    expect(read("app/staff/dialogs.tsx")).toContain("<PageForm action={createStaff}");
    expect(read("app/staff/dialogs.tsx")).not.toContain("AddStaffDialog");
    expect(read("app/staff/page.tsx")).toContain('<Link href="/staff/new" className="btn btn-primary">');
    expect(read("app/settings/users/page.tsx")).toContain('<Link href="/staff/new?from=users" className="btn btn-primary">');
  });

  it("CONTENT-09 adding and changing an event are modals; the address holds the month and the event's ID only", () => {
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

  it.each(["en", "es"] as const)("CONTENT-09 WEB-07 %s: the new words, and Save never alone", (lang) => {
    const w = staffWords(lang);
    for (const word of [w.calendar.addLede, w.calendar.editLede, w.calendar.eventSection, w.calendar.whenSection, w.settings.website.footerLede, w.settings.website.footerReach, w.settings.website.footerAbout, w.settings.website.phoneHoursHintEs]) {
      expect(word.length).toBeGreaterThan(3);
    }
    expect(w.calendar.save.split(" ").length).toBeGreaterThan(1);
  });
});

describe("the longest forms open in a modal too (BILL-07, VISIT-10, REF-03, PLAT-07, VISIT-01, D-152)", () => {
  it("BILL-07 Add customer is a page for billing; the Customers list links to it", () => {
    expect(read("app/billing/private-pay/customers/new/page.tsx")).toContain("if (!can.billing) notFound();");
    expect(read("app/billing/private-pay/dialogs.tsx")).toContain("<PageForm action={createCustomer}");
    expect(read("app/billing/private-pay/dialogs.tsx")).not.toContain("AddCustomerDialog");
    expect(read("app/billing/private-pay/customers/page.tsx")).toContain("<Link href={`${BASE}/customers/new`} className=\"btn btn-primary\">");
  });

  it("VISIT-10 Add partner and a partner's Schedule, Change and Fix session are modals; the address holds ids only", () => {
    expect(read("app/community-partners/new/page.tsx")).toContain("if (!can.settings) notFound();");
    expect(read("app/community-partners/page.tsx")).toContain('<Link href="/community-partners/new" className="btn btn-primary">');
    const record = read("app/community-partners/record-tables.tsx");
    expect(read("app/community-partners/[id]/(record)/layout.tsx")).toContain("href: `${partnerPage(f.id)}/sessions/new`");
    expect(record).toContain("const opens = sessionOpens(s, canEdit);");
    expect(record).toContain("<Link href={opens} scroll={false}");
    expect(record).not.toContain("FixSessionDialog");
    // To do's Fix session goes to the page, not to a dialog opened by the address.
    expect(read("app/community-partners/partners.ts")).toContain('href: sessionForm(p.id, s.id, "fix")');
    expect(read("app/community-partners/[id]/(record)/sessions/data.ts")).toContain("if (!can.settings || !can.see.visits) notFound();");
    expect(read("app/community-partners/[id]/(record)/sessions/new/page.tsx")).toContain("if (!f.active) notFound();");
    expect(read("app/community-partners/[id]/(record)/sessions/[sessionId]/edit/page.tsx")).toContain('if (s.status !== "scheduled" || s.overdue) notFound();');
    expect(read("app/community-partners/[id]/(record)/sessions/[sessionId]/fix/page.tsx")).toContain("if (!s.overdue) redirect(");
    const sessions = read("app/community-partners/session-dialogs.tsx");
    for (const name of ["ScheduleSessionForm", "MoveSessionForm", "FixSessionForm"]) expect(sessions).toContain(`export function ${name}(`);
    expect(sessions).toContain("export function CancelSessionDialog(");
  });

  it("REF-03 Add referral is a page for intake that still sends its PDF; an old ?open=add link goes there", () => {
    expect(read("app/referrals/new/page.tsx")).toContain("if (!can.intake) notFound();");
    const form = read("app/referrals/add-dialog.tsx");
    expect(form).toContain("<PageForm action={send}");
    expect(form).toContain("postForm<");
    const list = read("app/referrals/page.tsx");
    expect(list).toContain('<Link href="/referrals/new" className="btn btn-primary">');
    expect(list).toContain('if (raw.open === "add") redirect("/referrals/new");');
  });

  it("PLAT-07 Add Regional Center is a page; the list links to it", () => {
    expect(read("app/regional-centers/new/page.tsx")).toContain("if (!can.settings) notFound();");
    expect(read("app/regional-centers/dialogs.tsx")).toContain("<PageForm action={createRegionalCenter}");
    expect(read("app/regional-centers/page.tsx")).toContain('<Link href="/regional-centers/new" className="btn btn-primary">');
  });

  it("VISIT-01 VISIT-36 D-169 Add visit is one modal for a visit to come or one that happened; every button links with ids and fixed words only", () => {
    const page = read("app/visits/new/add-visit.tsx");
    expect(page).toContain("if (!can.schedule) notFound();");
    // What the address names is checked against the lists: an unknown id starts the form empty.
    expect(page).toContain("options.clients.some((c) => c.id === asked.client)");
    expect(page).toContain("options.staff.some((s) => s.id === asked.staff)");
    const form = read("app/visits/new/add-visit-form.tsx");
    for (const half of ["<BookVisitForm", "<PastVisitForm", "<SelectableCard"]) expect(form).toContain(half);
    expect(read("app/visits/[id]/move/page.tsx")).toContain('if (!visit || visit.status !== "scheduled") notFound();');
    const ways = {
      "app/individuals/[id]/(record)/layout.tsx": "<AddVisitLink start={{ client: client.id }} />",
      "app/community-partners/[id]/(record)/layout.tsx": "<AddVisitLink start={{ facility: f.id }} />",
      "app/regional-centers/[id]/(record)/layout.tsx": "<AddVisitLink start={{ center: c.id }} />",
      "app/today/page.tsx": '<AddVisitLink start={{ from: "today" }} />',
      "app/visits/page.tsx": '<AddVisitLink start={{ day, staff: f.staff, from: "day" }} />',
      "app/visits/~/list/page.tsx": '<AddVisitLink start={{ staff: f.staff, from: "list" }} />',
      "app/visits/~/map/page.tsx": '<AddVisitLink start={{ day, staff: f.staff, from: "map" }} />',
      "app/visits/~/week/page.tsx": '<AddVisitLink start={{ day: week === thisWeek ? undefined : week, staff, from: "week" }} />',
    };
    for (const [file, link] of Object.entries(ways)) expect(read(file), file).toContain(link);
  });

  it.each(["en", "es"] as const)("VISIT-01 VISIT-10 REF-03 PLAT-07 %s: the new section words", (lang) => {
    const w = staffWords(lang);
    const d = w.visits.dialogs;
    for (const word of [d.whoSection, d.whenSection, d.whereSection, w.office.partners.fixing.details, w.office.records.partner.whoPays, w.clients.referrals.addCame, w.office.centers.form.aboutCenter]) {
      expect(word.length).toBeGreaterThan(2);
    }
  });
});

describe("the branding and website editors open in a modal (TEN-04, WEB-10, WEB-11, WEB-13, WEB-15, CONTENT-10, D-152)", () => {
  const forms = [
    { page: "app/settings/branding/words/page.tsx", form: "app/settings/branding/dialogs.tsx", uses: "<WordsForm", list: "app/settings/branding/page.tsx", link: 'href="/settings/branding/words"' },
    { page: "app/settings/website/sections/[kind]/page.tsx", form: "app/settings/website/blocks.tsx", uses: "<SectionForm", list: "app/settings/website/blocks.tsx", link: "href={`/settings/website/sections/${b.kind}`}" },
    { page: "app/settings/website/services/[kind]/page.tsx", form: "app/settings/website/services.tsx", uses: "<ServiceForm", list: "app/settings/website/services.tsx", link: "href={`/settings/website/services/${service.kind}`}" },
    { page: "app/settings/website/roles/new/page.tsx", form: "app/settings/website/roles.tsx", uses: "<RoleForm role={null}", list: "app/settings/website/roles.tsx", link: 'href="/settings/website/roles/new"' },
    { page: "app/settings/website/roles/[id]/edit/page.tsx", form: "app/settings/website/roles.tsx", uses: "<RoleForm role={role}", list: "app/settings/website/roles.tsx", link: "href={`/settings/website/roles/${encodeURIComponent(role.id)}/edit`}" },
    { page: "app/settings/website/testimonials/new/page.tsx", form: "app/settings/website/testimonials.tsx", uses: "<TestimonialForm quote={null}", list: "app/settings/website/testimonials.tsx", link: 'href="/settings/website/testimonials/new"' },
    {
      page: "app/settings/website/testimonials/[id]/edit/page.tsx",
      form: "app/settings/website/testimonials.tsx",
      uses: "<TestimonialForm quote={quote}",
      list: "app/settings/website/testimonials.tsx",
      link: "href={`/settings/website/testimonials/${encodeURIComponent(quote.id)}/edit`}",
    },
  ];

  it.each(forms)("TEN-04 WEB-10 WEB-11 WEB-13 WEB-15 $page is a modal, and its list links to it", ({ page, form, uses, list, link }) => {
    const src = read(page);
    expect(src).toContain("<PageModal");
    expect(src).toContain(uses);
    expect(read(form)).toContain("<PageForm");
    expect(read(list)).toContain(link);
  });

  it("TEN-04 WEB-10 WEB-11 WEB-13 WEB-15 the dialogs they replace are gone", () => {
    expect(read("app/settings/branding/dialogs.tsx")).not.toContain("EditWordsDialog");
    for (const file of ["blocks", "services", "roles", "testimonials"]) expect(read(`app/settings/website/${file}.tsx`)).not.toContain("<FormDialog");
  });

  it("WEB-10 WEB-13 a section or service in the address is one from the list, else not found", () => {
    expect(read("app/settings/website/sections/[kind]/page.tsx")).toContain("if (!kind || !Object.values(BLOCK_FIELDS[kind]).some(Boolean)) notFound();");
    expect(read("app/settings/website/services/[kind]/page.tsx")).toContain("(CLIENT_SERVICES as readonly string[]).includes(kind)");
  });

  it("WEB-11 WEB-15 a new role or quote is not offered once the website holds as many as it can", () => {
    expect(read("app/settings/website/roles/new/page.tsx")).toContain("if (website.roles.length >= MAX_JOB_OPENINGS) notFound();");
    expect(read("app/settings/website/testimonials/new/page.tsx")).toContain("if (website.testimonials.length >= MAX_TESTIMONIALS) notFound();");
  });

  it("CONTENT-10 the answer is one field, so its dialog is the 460 px default", () => {
    const answer = formDialogs().find((d) => d.file === "app/library/questions/dialogs.tsx" && d.title === "t.answerTitle");
    expect(answer?.tag).not.toMatch(/size=/);
  });

  it.each(["en", "es"] as const)("TEN-04 WEB-10 WEB-11 WEB-13 WEB-15 %s: every main job names what it saves", (lang) => {
    const w = staffWords(lang).settings;
    const b = w.branding;
    const site = w.website;
    for (const label of [b.saveContact, b.saveSignIn, b.saveColors, b.saveWords, site.block.save, site.role.save, site.services.save, site.testimonials.save]) {
      expect(label.split(" ").length).toBeGreaterThan(1);
    }
    for (const word of [site.block.wordsSection, site.role.roleSection, site.role.applySection, site.role.editText, site.services.whoPays, site.services.wordsSection, site.services.editText, site.testimonials.personSection, site.testimonials.editText]) {
      expect(word.length).toBeGreaterThan(3);
    }
  });
});
