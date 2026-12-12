// CLIENT-03, PLAT-07: the rules a plan template must keep when staff change it
// on Settings: Plan templates.
import {
  PLAN_SECTION_KINDS,
  PLAN_TEMPLATE_LIMITS as L,
  SIGNER_ROLES,
  type PlanSectionKind,
  type PlanSectionTemplate,
  type SignerRole,
} from "@tendline/contracts";

const KEY = /^[a-z][a-z0-9_]{0,39}$/;

/** Optional text: trimmed, or undefined when blank. Throws when it is not text or too long. */
function optional(v: unknown, max: number, what: string): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "string") throw new Error(`${what} must be text`);
  const t = v.trim();
  if (t.length > max) throw new Error(`${what} must be ${max} characters or fewer`);
  return t || undefined;
}

/**
 * A template's sections, cleaned: text trimmed, blank hints dropped, the card
 * count only on steps and target behaviors only on rows. `before` is the template
 * as it is now: a section that keeps its key keeps its kind, because plans
 * already hold answers in it. Throws an Error that says what to fix.
 */
export function cleanPlanSections(raw: unknown, before: PlanSectionTemplate[] = []): PlanSectionTemplate[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new Error("Add at least one section");
  if (raw.length > L.sections) throw new Error(`A template can have up to ${L.sections} sections`);
  const kindWas = new Map(before.map((s) => [s.key, s.kind]));
  const keys = new Set<string>();
  const titles = new Set<string>();
  let targets = 0;
  return raw.map((x: unknown, i): PlanSectionTemplate => {
    const at = `Section ${i + 1}`;
    if (!x || typeof x !== "object") throw new Error(`${at} is not a section`);
    const { key, title, kind, hint, required, onCard, targets: hasTargets, es } = x as Record<string, unknown>;
    if (typeof key !== "string" || !KEY.test(key)) throw new Error(`${at} has no usable key`);
    if (keys.has(key)) throw new Error(`${at} has the same key as another section`);
    keys.add(key);
    const name = optional(title, L.title, `${at}: the title`);
    if (!name) throw new Error(`${at} needs a title`);
    if (titles.has(name.toLowerCase())) throw new Error(`Two sections are called "${name}"`);
    titles.add(name.toLowerCase());
    if (!PLAN_SECTION_KINDS.includes(kind as PlanSectionKind)) throw new Error(`${name} needs a kind`);
    const was = kindWas.get(key);
    if (was && was !== kind) throw new Error(`${name}: the kind cannot change, because plans already hold answers in it. Add a new section instead`);
    const out: PlanSectionTemplate = { key, title: name, kind: kind as PlanSectionKind };
    const h = optional(hint, L.hint, `${name}: the hint`);
    if (h) out.hint = h;
    if (required === true) out.required = true;
    if (onCard !== undefined && onCard !== null) {
      if (out.kind !== "steps") throw new Error(`${name}: only a steps section can print on the card`);
      if (!Number.isInteger(onCard) || (onCard as number) < 1 || (onCard as number) > L.onCard) throw new Error(`${name}: print 1 to ${L.onCard} steps on the card`);
      out.onCard = onCard as number;
    }
    if (hasTargets === true) {
      if (out.kind !== "rows") throw new Error(`${name}: only a table section can hold the target behaviors`);
      if (++targets > 1) throw new Error("Only one section can hold the target behaviors");
      out.targets = true;
    }
    if (es !== undefined && es !== null) {
      if (typeof es !== "object") throw new Error(`${name}: the Spanish words are not readable`);
      const e = es as Record<string, unknown>;
      const esTitle = optional(e.title, L.title, `${name}: the Spanish title`);
      const esHint = optional(e.hint, L.hint, `${name}: the Spanish hint`);
      if (esHint && !esTitle) throw new Error(`${name}: add the Spanish title with the Spanish hint`);
      if (esTitle) out.es = esHint ? { title: esTitle, hint: esHint } : { title: esTitle };
    }
    return out;
  });
}

/** Signer roles in signing order, each once. */
export function cleanSignerRoles(raw: unknown): SignerRole[] {
  if (!Array.isArray(raw)) throw new Error("Choose who signs");
  const out: SignerRole[] = [];
  for (const r of raw) {
    if (!SIGNER_ROLES.includes(r as SignerRole)) throw new Error("A signer role is not known");
    if (!out.includes(r as SignerRole)) out.push(r as SignerRole);
  }
  return out;
}

/** The parts of a template a save compares, so a save that changes nothing is refused. */
export interface PlanTemplateParts {
  name: string;
  nameEs: string | null;
  sections: PlanSectionTemplate[];
  signerRoles: SignerRole[];
  reviewMonths: number | null;
}

/** True when the two are the same. Each section is written out in one fixed order, since the database returns JSON keys in its own. */
export function samePlanTemplate(a: PlanTemplateParts, b: PlanTemplateParts): boolean {
  const text = (t: PlanTemplateParts) =>
    JSON.stringify([
      t.name,
      t.nameEs ?? "",
      t.signerRoles,
      t.reviewMonths ?? 0,
      t.sections.map((s) => [s.key, s.title, s.kind, s.hint ?? "", s.required === true, s.onCard ?? 0, s.targets === true, s.es?.title ?? "", s.es?.hint ?? ""]),
    ]);
  return text(a) === text(b);
}
