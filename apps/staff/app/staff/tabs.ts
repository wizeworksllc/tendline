import type { StaffTab } from "@tendline/contracts";

export const staffPage = (id: string) => `/staff/${id}`;
/** D-161: a tab's own address. */
export const staffTab = (id: string, tab: StaffTab) => (tab === "overview" ? staffPage(id) : `${staffPage(id)}/${tab}`);
/** STAFF-06: their joining and leaving steps, beside the record. */
export const staffLists = (id: string) => `${staffPage(id)}/checklists`;
