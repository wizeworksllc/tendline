// D-147: what the search palette can do, not only where it can go. One typed
// list: the page that does it, and the right that page asks for, so nobody
// finds an action that would only refuse them. Words are in t.shared.actions.
import type { StaffWords } from "@tendline/i18n";
import type { Rights } from "./rights";

export type ActionId = keyof StaffWords["shared"]["actions"];

export interface PaletteAction {
  id: ActionId;
  href: string;
  /** The same right the page checks. None: every staff member. */
  need?: "settings" | "intake" | "schedule" | "staff" | "crisisLog" | "billing" | "authorizations";
}

export const PALETTE_ACTIONS: readonly PaletteAction[] = [
  { id: "addService", href: "/services/new", need: "settings" },
  { id: "addCenter", href: "/regional-centers/new", need: "settings" },
  { id: "addPartner", href: "/community-partners/new", need: "settings" },
  { id: "addReferral", href: "/referrals/new", need: "intake" },
  { id: "addIndividual", href: "/individuals/new", need: "intake" },
  { id: "addAuthorization", href: "/authorizations/new", need: "authorizations" },
  { id: "addVisit", href: "/visits/new", need: "schedule" },
  { id: "addStaff", href: "/staff/new", need: "staff" },
  { id: "addTask", href: "/tasks/new" },
  { id: "reportIncident", href: "/incidents/new" },
  { id: "logCall", href: "/crisis/new", need: "crisisLog" },
  { id: "addCustomer", href: "/billing/private-pay/customers/new", need: "billing" },
];

/** The actions this reader may take (NAV-02). */
export const actionsFor = (can: Pick<Rights, NonNullable<PaletteAction["need"]>>) => PALETTE_ACTIONS.filter((a) => !a.need || can[a.need]);
