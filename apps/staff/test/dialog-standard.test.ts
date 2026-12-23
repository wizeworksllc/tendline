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

/** Every `<FormDialog …>` opening tag in the app, with the file it is in. `tag` keeps only its own props, not what is inside `{…}`. */
const formDialogs = () =>
  sources("app").concat(sources("components")).flatMap((file) => {
    const src = read(file);
    const tags: { file: string; tag: string }[] = [];
    for (let i = src.indexOf("<FormDialog"); i >= 0; i = src.indexOf("<FormDialog", i + 1)) {
      let depth = 0;
      let own = "";
      for (let j = i; j < src.length; j++) {
        const c = src[j];
        if (c === "{") depth++;
        else if (c === "}") depth--;
        else if (c === ">" && depth === 0) break;
        else if (depth === 0) own += c;
      }
      tags.push({ file, tag: own });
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

  it("PLAT-08 every dialog wider than 460 px is listed here", () => {
    // A new wide dialog is a choice: add it here, or make it a page (5+ fields).
    const wide: Record<string, number> = {};
    for (const d of formDialogs()) {
      if (!/size="(lg|xl)"/.test(d.tag)) continue;
      const file = d.file.replace(/\\/g, "/");
      wide[file] = (wide[file] ?? 0) + 1;
    }
    // Left for a follow-up (D-131): the long ones become pages, the rest drop to 460 px unless a table, a grid or a preview needs the room.
    expect(wide).toEqual({
      "app/billing/private-pay/dialogs.tsx": 2,
      "app/calendar/dialogs.tsx": 1,
      "app/community-partners/dialogs.tsx": 1,
      "app/community-partners/session-dialogs.tsx": 3,
      "app/crisis/dialogs.tsx": 1,
      "app/library/questions/dialogs.tsx": 1,
      "app/plans/dialogs.tsx": 1,
      "app/referrals/add-dialog.tsx": 1,
      "app/referrals/decision-dialogs.tsx": 1,
      "app/referrals/detail-dialogs.tsx": 1,
      "app/regional-centers/dialogs.tsx": 1,
      "app/settings/branding/dialogs.tsx": 2,
      "app/settings/holidays/dialogs.tsx": 1,
      "app/settings/note-templates/dialogs.tsx": 2,
      "app/settings/plan-templates/dialogs.tsx": 2,
      "app/settings/website/blocks.tsx": 1,
      "app/settings/website/dialogs.tsx": 1,
      "app/settings/website/roles.tsx": 2,
      "app/settings/website/services.tsx": 1,
      "app/settings/website/testimonials.tsx": 2,
      "app/staff/dialogs.tsx": 1,
      "app/visits/dialogs.tsx": 2,
      "components/week-hours.tsx": 1,
    });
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
