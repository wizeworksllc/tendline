// VISIT-22: the checks as short facts, each with a line under it. Before
// check-in the phone works them out itself, by the same rule the server uses,
// so they are right with no signal too; the server still decides. At check-out
// they come from what the server recorded. Pure, so the tests check it
// without a page.
import { VISIT_CHECK_FLAGS, type LocalTime, type MyVisit, type PlaceCheck, type ServiceUnit, type VisitCheck, type VisitFlag } from "@tendline/contracts";
import { locationFlags, unitsFor } from "@tendline/domain";
import type { FieldFormat, FieldWords, Terms } from "@tendline/i18n";
import { placeState, type Located } from "./geo";
import type { Permission } from "./permission";

export interface CheckRow {
  key: string;
  /** "wait": not known yet, so neither passed nor to review. */
  tone: "ok" | "warning" | "wait";
  title: string;
  text?: string;
  /** Reading the location again may change the answer. */
  retry?: boolean;
}
interface Words {
  t: FieldWords;
  f: FieldFormat;
}

/** Who reviews what, for "You can still check in, and your supervisor reviews the visit." */
export interface PlaceSay {
  act: string;
  who: string;
  what: string;
}

export const addressLine = (a: { line: string; city: string | null } | null) => a && [a.line, a.city].filter(Boolean).join(", ");

/** Where the phone is, against the address and the saved places. */
export function placeRow(
  { located, permission, check, accuracyLimit, address, moved = false, say }: { located: Located | null; permission: Permission; check: PlaceCheck; accuracyLimit: number; address: string | null; moved?: boolean; say?: PlaceSay },
  { t, f }: Words,
): CheckRow {
  const w = t.checkin.before.place;
  const still = say ? w.still(say.act, say.who, say.what) : w.still(w.act, w.who, w.what);
  const row = (tone: CheckRow["tone"], title: string, ...text: (string | false | null)[]): CheckRow => ({ key: "place", tone, title, text: text.filter(Boolean).join(" ") });
  switch (placeState(located, permission, accuracyLimit)) {
    case "finding":
      return row("wait", t.checkin.findingLocation, w.findingText);
    case "asking":
      // The browser's question was closed without an answer: asking again opens it again.
      return { ...row("wait", w.asking, w.askingText), retry: located !== null };
    case "blocked":
      return { ...row("warning", w.blocked, w.blockedText, still), retry: true };
    case "notFound":
      return { ...row("warning", w.notFound, w.notFoundText, still), retry: true };
  }
  const point = located!.point!;
  const [flag] = locationFlags(point, check.address, { radiusMeters: check.radiusMeters, gpsAccuracyMeters: accuracyLimit }, check.places);
  switch (flag?.code) {
    case undefined:
      return row("ok", w.right, moved && address ? `${address}. ${w.moved}` : (address ?? w.onFile));
    case "LOW_GPS_ACCURACY":
      return { ...row("warning", w.rough, w.roughText(f.distance(point.accuracyMeters)), still), retry: true };
    case "OUTSIDE_RADIUS":
      return { ...row("warning", w.away(f.distance(flag.meters!)), address ? w.from(address) : w.fromFile, still), retry: true };
    default:
      return row("warning", w.notOnMap, still);
  }
}

const HALF_DAY = 12 * 60;

/** The time against the booking. `late`: as Today says it (VISIT-01), which may be before the agency's own window ends. */
export function timeRow({ minutesFromStart: off, booked, windowMinutes, late = false }: { minutesFromStart: number; booked: LocalTime; windowMinutes: number; late?: boolean }, { t, f }: Words): CheckRow {
  const w = t.checkin.before.time;
  const at = f.clock(booked.time);
  if (off > 0 && (late || off > windowMinutes)) return { key: "time", tone: "warning", title: w.late(f.duration(off)), text: w.wasDue(at) };
  // More than half a day ahead, the day says more than the hours do.
  if (-off > HALF_DAY) return { key: "time", tone: "warning", title: w.tooSoon, text: f.label(`${f.shortDay(booked.day)}, ${at}`) };
  if (-off > windowMinutes) return { key: "time", tone: "warning", title: w.early(f.duration(-off)), text: w.bookedFor(at) };
  return { key: "time", tone: "ok", title: w.onTime, text: off < 0 ? w.startsIn(f.duration(-off), at) : w.bookedFor(at) };
}

/** The units left against what the booked time comes to. */
export function unitsRow({ left, bookedMinutes, unit }: { left: number; bookedMinutes: number; unit: ServiceUnit }, { t, f }: Words): CheckRow {
  const w = t.checkin.before.units;
  if (left <= 0) return { key: "units", tone: "warning", title: w.none, text: w.noneText };
  const takes = unitsFor(bookedMinutes, unit);
  const enough = left >= takes;
  return { key: "units", tone: enough ? "ok" : "warning", title: w.left(f.units(left, unit)), text: enough ? w.enough : w.short(f.units(takes, unit)) };
}

type Visit = MyVisit["visit"];
/** What the check-out rows read of the visit. */
export type CheckOutFacts = Pick<MyVisit, "unitsLeft" | "unitsSoFar"> & {
  address: Parameters<typeof addressLine>[0];
  visit: Pick<Visit, "flags" | "checkIn" | "scheduledStart" | "checkInMethod"> & { service: Pick<Visit["service"], "unit">; client: Pick<Visit["client"], "firstName"> };
};

/** At check-out: each check that passed, and every flag the visit has, with the number behind it. */
export function checkOutRows(mine: CheckOutFacts, words: Words & { terms: Terms }): CheckRow[] {
  const { t, f } = words;
  const w = t.checkout.checks;
  const v = mine.visit;
  const address = addressLine(mine.address);
  const at = f.clock(v.checkIn!.time);
  const unit = v.service.unit;
  const used = mine.unitsSoFar ?? 0;
  const passed: Record<VisitCheck, Omit<CheckRow, "key">> = {
    location: { tone: "ok", title: w.place, text: address ?? w.placeOnFile },
    time: { tone: "ok", title: w.onTime, text: w.checkedInAt(at) },
    card: { tone: "ok", title: v.checkInMethod === "site" ? w.noCard : w.card, text: v.checkInMethod === "site" ? w.noCardText : w.cardText(v.client.firstName) },
    // Check-out raises this flag itself, so until then it is worked out here.
    authorization:
      used > mine.unitsLeft
        ? { tone: "warning", title: w.over, text: w.overText(f.units(used, unit), f.units(mine.unitsLeft, unit)) }
        : { tone: "ok", title: unit === "hour" ? w.enoughHours : w.enoughUnits, text: w.enoughText },
  };
  const rows = (Object.keys(passed) as VisitCheck[]).flatMap((check): CheckRow[] => {
    const flags = v.flags.filter((x) => VISIT_CHECK_FLAGS[check].includes(x.code));
    if (v.checkInMethod === "typed" && !flags.length && (check === "card" || check === "location")) return [];
    return flags.length ? flags.map((flag) => ({ key: flag.code, tone: "warning", ...flagged(flag, { address, booked: v.scheduledStart.time, at }, words) })) : [{ key: check, ...passed[check] }];
  });
  // What a flag means is said once, under the first one.
  const first = rows.find((r) => r.tone === "warning");
  if (first) first.text = [first.text, w.reviewed].filter(Boolean).join(" ");
  return rows;
}

function flagged(flag: VisitFlag, { address, booked, at }: { address: string | null; booked: string; at: string }, { t, terms, f }: Words & { terms: Terms }): Pick<CheckRow, "title" | "text"> {
  const w = t.checkout.checks;
  switch (flag.code) {
    case "OUTSIDE_RADIUS":
      return { title: flag.meters ? w.away(f.distance(flag.meters)) : terms.visitFlag.OUTSIDE_RADIUS, text: address ? w.from(address) : undefined };
    case "OFF_SCHEDULE":
      if (!flag.minutes) return { title: terms.visitFlag.OFF_SCHEDULE };
      return { title: flag.minutes > 0 ? w.late(f.duration(flag.minutes)) : w.early(f.duration(-flag.minutes)), text: `${w.checkedInAt(at)}. ${w.bookedFor(f.clock(booked))}` };
    case "MANUAL_CHECKIN":
      return { title: w.byHand };
    default:
      return { title: terms.visitFlag[flag.code] };
  }
}
