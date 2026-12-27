// VISIT-18 (D-91): who works with a Regional Center or community partner. The
// office assigns a person to a place; being on a client's team never does. A
// person's own list also holds the places of the clients they are on now.
import type { FacilitySession, FacilityType, LocalTime, VisitSummary } from "./index.ts";

/** The three records a place can be: a Regional Center, a facility, or a customer billed directly. */
export const PLACE_KINDS = ["center", "facility", "customer"] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

/** A person the office assigned to a place, until it ends the assignment. */
export interface PlaceStaff {
  /** The assignment. */
  id: string;
  staff: { id: string; name: string; title: string };
  /** The day it started. */
  since: string;
}

/** GET /api/v1/place-assignments?kind=&place=: who is assigned now, and who could be. */
export interface PlaceStaffList {
  items: PlaceStaff[];
  /** Active staff not assigned here yet. */
  choices: PlaceStaff["staff"][];
}

/** POST /api/v1/place-assignments */
export interface PlaceAssignmentInput {
  kind: PlaceKind;
  placeId: string;
  staffId: string;
}

/** D-131: the Why filter of the consultant's place lists (?why=): the office assigned them, or their individuals are there. */
export const PLACE_WHYS = ["assigned", "through"] as const;
export type PlaceWhy = (typeof PLACE_WHYS)[number];

/** D-159: what the two lists sort by: the place, its counties or kind and city, and the person's own individuals there. */
export const PLACE_SORTS = ["name", "detail", "mine"] as const;
export type PlaceSort = (typeof PLACE_SORTS)[number];

/** Why a place is on a person's list. Either or both. */
export interface WhyMine {
  /** The office assigned them to the place. */
  assigned: boolean;
  /** Their own clients there: on the team now, or their BCBA. */
  mine: number;
}

export interface MyCenterRow extends WhyMine {
  id: string;
  name: string;
  shortName: string | null;
  counties: string[];
}

export interface MyPartnerRow extends WhyMine {
  id: string;
  name: string;
  /** PLAT-12: a facility's photo; null for one with none and for a customer billed directly. */
  photoId: string | null;
  /** Null for a customer billed directly with no place of its own. */
  type: FacilityType | null;
  /** Billed directly: a customer, or a place linked to one. */
  privatePay: boolean;
  city: string | null;
  phone: string | null;
}

/** GET /api/v1/me/places */
export interface MyPlaces {
  centers: MyCenterRow[];
  partners: MyPartnerRow[];
}

/** One of the person's own clients at a place. */
export interface PlaceClient {
  id: string;
  firstName: string;
  lastName: string;
  city: string | null;
  /** The reader's own last and next visit with them. */
  lastVisit: LocalTime | null;
  nextVisit: LocalTime | null;
}

/** D-161: what the individuals of a place sort by. */
export const PLACE_CLIENT_SORTS = ["name", "last", "next"] as const;
export type PlaceClientSort = (typeof PLACE_CLIENT_SORTS)[number];
/** D-161: one place's page, under its header. A customer billed directly with no place of its own has no tabs. */
export const MY_PLACE_TABS = ["overview", "individuals", "service-logs", "notes"] as const;
export type MyPlaceTab = (typeof MY_PLACE_TABS)[number];

/** The clients at a place: the person's own in full, everyone else by initials only (CLIENT-01). */
export interface PlaceClients {
  mine: PlaceClient[];
  /** "A.S.", at most PLACE_OTHERS_SHOWN of them, in order. */
  others: string[];
  othersTotal: number;
}
export const PLACE_OTHERS_SHOWN = 60;

/** GET /api/v1/me/places/centers/:id */
export interface MyCenter extends MyCenterRow {
  today: string;
  contact: { name: string | null; phone: string | null };
  /** The Service Coordinators of the person's own clients there. */
  coordinators: { name: string; phone: string | null; email: string | null }[];
  clients: PlaceClients;
}

/** GET /api/v1/me/places/partners/:id */
export interface MyPartner extends MyPartnerRow {
  today: string;
  addressLine: string | null;
  /** Where it is on the map, for directions; null when the address was not found. */
  point: { lat: number; lng: number } | null;
  state: string | null;
  zip: string | null;
  /** Who to ask for, when the office wrote it down. */
  contactName: string | null;
  clients: PlaceClients;
  /** The person's own next visits and sessions there. */
  visits: VisitSummary[];
  sessions: FacilitySession[];
}
