// D-102 part 2: the written special incident report's answers. They start
// from the incident (where, what happened, what was done, and the kinds the
// reporter's answers point to) and keep the office's changes on the report,
// never on the incident. The PDF and the answers to copy are in English, the
// language the Regional Center works in, in the order Title 17 §54327 lists.
import {
  SIR_INJURIES,
  SIR_KINDS,
  SIR_WITNESSES_MAX,
  SIR_WRITTEN_MAX,
  type LocalTime,
  type SirAnswer,
  type SirCopyLine,
  type SirKind,
  type SirSent,
  type SirWitness,
  type SirWritten,
  type SpecialReportEntry,
  sirMissing,
} from "@tendline/contracts";
import { terms } from "@tendline/i18n";
import type { SirPdfSection } from "@tendline/documents";
import { UUID } from "./http.ts";
import { Invalid, isoDate, oneOf, optionalText } from "./parse.ts";

/** What the incident already says. */
export interface IncidentFacts {
  place: string;
  whatHappened: string;
  actionTaken: string | null;
  sirAnswers: readonly SirAnswer[] | null;
}

/** The kind each answer on the incident points to. Police called alone is no kind: it goes with missing or a crime. */
const KIND_OF: Partial<Record<SirAnswer, SirKind>> = { missing: "missing", abuse: "abuse", medication: "medication", hospital: "hospital", treated: "injury" };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The answers before the office saves: from the incident. */
export function startingAnswers(i: IncidentFacts): SirWritten {
  const kinds = SIR_KINDS.filter((k) => (i.sirAnswers ?? []).some((a) => KIND_OF[a] === k));
  return {
    kinds,
    injury: null,
    place: i.place,
    whatHappened: i.whatHappened,
    treatment: "",
    others: "",
    perpetrator: "",
    witnesses: [],
    noWitnesses: false,
    actions: i.actionTaken ?? "",
    family: null,
    noFamily: false,
  };
}

/** The saved answers, or the starting ones when nothing is saved yet. */
export function answersOf(stored: Partial<SirWritten> | null | undefined, i: IncidentFacts): SirWritten {
  return stored && Array.isArray(stored.kinds) ? { ...startingAnswers(i), ...stored } : startingAnswers(i);
}

/** The parts still to answer (the same rule the form shows). */
export const missingOf = sirMissing;

const textOf = (v: unknown, label: string, max: number = SIR_WRITTEN_MAX.text) => optionalText(v, label, max) ?? "";

/** The answers as sent. A part left blank is saved blank: the report may be saved half done. */
export function parseWritten(b: Record<string, unknown>): SirWritten {
  if (!Array.isArray(b.kinds)) throw new Invalid("Kinds must be a list");
  const kinds = SIR_KINDS.filter((k) => (b.kinds as unknown[]).includes(k));
  if (kinds.length !== new Set(b.kinds).size) throw new Invalid(`Kinds must be from: ${SIR_KINDS.join(", ")}`);
  const injury = kinds.includes("injury") && b.injury !== null && b.injury !== undefined && b.injury !== "" ? oneOf(b.injury, SIR_INJURIES, "Which serious injury") : null;
  if (b.witnesses !== undefined && !Array.isArray(b.witnesses)) throw new Invalid("Witnesses must be a list");
  const witnesses = ((b.witnesses as unknown[] | undefined) ?? [])
    .map((w): SirWitness => {
      const o = (w && typeof w === "object" ? w : {}) as Record<string, unknown>;
      return { name: textOf(o.name, "Witness name", SIR_WRITTEN_MAX.name), contact: textOf(o.contact, "Witness phone or address", SIR_WRITTEN_MAX.contact) };
    })
    .filter((w) => w.name || w.contact);
  if (witnesses.length > SIR_WITNESSES_MAX) throw new Invalid(`List ${SIR_WITNESSES_MAX} witnesses at most`);
  if (witnesses.some((w) => !w.name)) throw new Invalid("Give each witness a name");
  let family: SirWritten["family"] = null;
  if (b.family !== null && b.family !== undefined) {
    const f = (typeof b.family === "object" ? b.family : {}) as Record<string, unknown>;
    if (typeof f.contactId !== "string" || !UUID.test(f.contactId)) throw new Invalid("Choose who in the family was told");
    const on = isoDate(f.on, "Day the family was told");
    if (typeof f.time !== "string" || !TIME.test(f.time)) throw new Invalid("Enter the time the family was told");
    if (typeof f.byId !== "string" || !UUID.test(f.byId)) throw new Invalid("Choose who told the family");
    family = { contactId: f.contactId, on, time: f.time, byId: f.byId };
  }
  return {
    kinds,
    injury,
    place: textOf(b.place, "Where"),
    whatHappened: textOf(b.whatHappened, "What happened"),
    treatment: textOf(b.treatment, "Treatment given"),
    others: textOf(b.others, "Other individuals served who were involved"),
    perpetrator: textOf(b.perpetrator, "The alleged perpetrator"),
    witnesses,
    noWitnesses: !witnesses.length && b.noWitnesses === true,
    actions: textOf(b.actions, "What was done"),
    family,
    noFamily: !family && b.noFamily === true,
  };
}

// ---- In English, for the PDF and the answers to copy ----

const en = terms("en");
const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export const dayEn = (iso: string) => shortDay.format(new Date(`${iso}T00:00:00Z`));
export function timeEn(t: LocalTime): string {
  const [h, m] = t.time.split(":").map(Number) as [number, number];
  return `${dayEn(t.day)}, ${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
const HOW: Record<SirSent["how"], string> = { phone: "By phone", fax: "By fax", online: "Through the online form", other: "Another way" };
const AGENCY: Record<NonNullable<SpecialReportEntry["agency"]>, string> = {
  police: "Police",
  aps: "Adult Protective Services",
  cps: "Child Protective Services",
  ccl: "Community Care Licensing",
  ombudsman: "Long-term care ombudsman",
  other: "Other",
};

/** Everything the PDF and the copy list say. */
export interface SirEnglishInput {
  answers: SirWritten;
  agency: { name: string; address: string | null; phone: string | null };
  vendorNumbers: { center: string; number: string }[];
  client: { name: string; dob: string; uci: string | null; center: string };
  occurredAt: LocalTime;
  learnedAt: LocalTime;
  first: SirSent | null;
  agencies: SpecialReportEntry[];
  family: { name: string; relationship: string; at: LocalTime; by: string } | null;
  reportedBy: string;
  preparedBy: string;
}

/** The report's parts, in English: sections for the PDF, and the answers to copy in Title 17's order. */
export function inEnglish(x: SirEnglishInput): { sections: SirPdfSection[]; copy: SirCopyLine[] } {
  const a = x.answers;
  const none = (s: string) => s.trim() || "None";
  const kinds = a.kinds.map((k) => (k === "injury" && a.injury ? `${en.sirKind[k]}: ${en.sirInjury[a.injury]}` : en.sirKind[k])).join("; ");
  const vendorNo = x.vendorNumbers.map((v) => `${v.number} (${v.center})`).join("; ");
  const witnesses = a.witnesses.length ? a.witnesses.map((w) => (w.contact ? `${w.name}, ${w.contact}` : w.name)).join("\n") : a.noWitnesses ? "No witnesses" : "";
  const agencies = x.agencies
    .map((e) => [e.agency === "other" ? e.office : `${AGENCY[e.agency!]}${e.office ? `, ${e.office}` : ""}`, timeEn(e.at), `by ${e.by.name}`, e.number && `report ${e.number}`].filter(Boolean).join(", "))
    .join("\n");
  const center = x.first ? `${HOW[x.first.how]}, ${timeEn(x.first.at)}, by ${x.first.by.name}${x.first.ref ? ` (${x.first.ref})` : ""}` : "Not yet";
  const family = x.family ? `${x.family.name}, ${x.family.relationship}, told ${timeEn(x.family.at)} by ${x.family.by}` : a.noFamily ? "No family member or representative was told" : "";
  const sections: SirPdfSection[] = [
    {
      heading: "Vendor",
      rows: [
        ["Name", x.agency.name],
        ["Address", x.agency.address ?? ""],
        ["Phone", x.agency.phone ?? ""],
        ["Vendor number", vendorNo],
      ],
    },
    {
      heading: "Individual",
      rows: [
        ["Name", x.client.name],
        ["Date of birth", dayEn(x.client.dob)],
        ["UCI", x.client.uci ?? ""],
        ["Regional Center", x.client.center],
      ],
    },
    {
      heading: "Incident",
      rows: [
        ["Kind of special incident", kinds],
        ["Date and time", timeEn(x.occurredAt)],
        ["Location", a.place],
        ["The agency learned of it", timeEn(x.learnedAt)],
      ],
    },
    {
      heading: "What happened",
      rows: [
        ["Description", a.whatHappened],
        ["Alleged perpetrator", none(a.perpetrator)],
        ["Other individuals served who were involved", none(a.others)],
        ["Witnesses", witnesses],
      ],
    },
    {
      heading: "Response",
      rows: [
        ["Treatment provided", a.treatment],
        ["Action taken, and by whom", a.actions],
        ["Regional Center told", center],
        ["Agencies notified", agencies || "None"],
        ["Family member or representative told", family],
      ],
    },
    {
      heading: "Prepared by",
      rows: [
        ["Reported to the agency by", x.reportedBy],
        ["Report prepared by", x.preparedBy],
      ],
    },
  ];
  const copy: SirCopyLine[] = [
    { name: "Vendor name", value: x.agency.name },
    { name: "Vendor address", value: x.agency.address ?? "" },
    { name: "Vendor phone", value: x.agency.phone ?? "" },
    { name: "Vendor number", value: vendorNo },
    { name: "Date and time of the incident", value: timeEn(x.occurredAt) },
    { name: "Location", value: a.place },
    { name: "Individual's name", value: x.client.name },
    { name: "Date of birth", value: dayEn(x.client.dob) },
    { name: "UCI", value: x.client.uci ?? "" },
    { name: "Kind of special incident", value: kinds },
    { name: "Description of the incident", value: a.whatHappened },
    { name: "Alleged perpetrator", value: none(a.perpetrator) },
    { name: "Treatment provided", value: a.treatment },
    { name: "Witnesses", value: witnesses },
    { name: "Other individuals served who were involved", value: none(a.others) },
    { name: "Action taken, and by whom", value: a.actions },
    { name: "Agencies notified", value: agencies || "None" },
    { name: "Family member or representative told", value: family },
  ];
  return { sections, copy };
}
