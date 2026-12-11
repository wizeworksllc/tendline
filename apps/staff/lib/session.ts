// Who is signed in to the staff app (PLAT-01).
import { cache } from "react";
import type { Me, SupportAccess } from "@tendline/contracts";
import { apiRaw } from "./api";
import type { Role } from "./nav";

export interface SessionUser {
  /** The staff member, or null for the sign-in-off dev Owner. */
  id: string | null;
  name: string;
  roles: readonly Role[];
  /** TEN-10: the support operator's title, shown in place of roles. The sidebar names a staff member's roles in the reader's language. */
  title: string | null;
  /** TEN-10: set when this is Tendline support, let in by a running grant. */
  support: SupportAccess | null;
}

const devNoAuth = process.env.NODE_ENV !== "production" && process.env.TENDLINE_DEV_NO_AUTH === "1";

// Local dev with sign-in off acts as an Owner.
const devUser: SessionUser = { id: null, name: "Local Developer", roles: ["owner"], title: null, support: null };

/**
 * The signed-in person, or null when nobody is, or when they still have to
 * turn on two-step sign-in. Asked once per request.
 */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  if (devNoAuth) return devUser;
  const res = await apiRaw("/me");
  if (!res.ok) return null;
  const me = (await res.json()) as Me;
  if (me.support) return { id: me.id, name: me.name, roles: me.roles, title: me.title, support: me.support };
  return { id: me.id, name: me.name, roles: me.roles, title: null, support: null };
});
