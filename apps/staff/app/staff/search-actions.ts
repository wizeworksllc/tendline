"use server";

import type { StaffList, StaffListQuery } from "@tendline/contracts";
import { listStaffPage } from "./data";

/**
 * STAFF-01, D-131: the staff list's search by name or email, under the filters on screen. The browser sends
 * the words here, never in its address bar or history; one page of matches comes back.
 */
export async function findStaff(f: StaffListQuery): Promise<StaffList> {
  const q = f.q?.trim().slice(0, 100);
  return listStaffPage({ status: f.status, role: f.role, attention: f.attention, sort: f.sort, size: f.size, page: f.page, q: q || undefined });
}
