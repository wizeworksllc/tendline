import { cache } from "react";
import { notFound } from "next/navigation";
import { BOOKABLE_ROLES, roleCan } from "@tendline/contracts";
import { getPersonDays } from "@/app/time/data";
import { recentLogs } from "@/components/record-lists/data";
import { recentPeople } from "@/components/record-people/record-people";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { getChecklists, getStaff, getStaffDocuments } from "../data";

/**
 * STAFF-01, D-161: one person's record as this reader may see it. A list the reader may not open is null, and has no
 * tab: files and joining steps are the office's (Owner, Operations), time is for whoever approves it.
 */
export const staffFrame = cache(async (id: string) => {
  const [person, can, user] = await Promise.all([getStaff(id), rights(), currentUser()]);
  if (!person) notFound();
  const roles = user?.roles ?? [];
  const delivers = person.active && person.roles.some((r) => (BOOKABLE_ROLES as readonly string[]).includes(r));
  // STAFF-01: anyone who works with clients (BCBA or a visit role) has an Individuals list, even when it is empty.
  const works = (person.active && (person.roles.includes("bcba") || delivers)) || person.clients.length > 0;
  const [people, logs, time, documents, checklists] = await Promise.all([
    works && roleCan(roles, "client_details", "read") ? recentPeople({ of: "staff", id }) : null,
    can.see.visits ? recentLogs({ of: "staff", id }) : null,
    roleCan(roles, "staff_time", "approve") ? getPersonDays(id) : null,
    can.staff ? getStaffDocuments(id) : null,
    can.staff ? getChecklists(id) : null,
  ]);
  return { person, can, user, delivers, people, logs, time, documents, checklists, invite: roleCan(roles, "user_management", "write") };
});
