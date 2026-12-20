// EXP-01: where the trip to a visit started, in words: "Home to Adrian S.".
import type { VisitTrip } from "@tendline/contracts";
import type { FieldWords } from "@tendline/i18n";
import { clientName } from "./format";

export function tripRoute(trip: VisitTrip, to: string, w: FieldWords["checkout"]["trip"]): string {
  if (trip.from === "home") return w.fromHome(to);
  if (trip.from === "visit" && trip.fromClient) return w.fromVisit(clientName(trip.fromClient), to);
  if (trip.from === "session" && trip.fromFacility) return w.fromVisit(trip.fromFacility, to);
  return w.to(to);
}
