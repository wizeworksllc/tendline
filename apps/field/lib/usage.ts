// VISIT-31 (D-153): the month's usage: its addresses. Ids and fixed words only, never a name.

const LIST = "/service-logs";
/** One authorization's address: a side panel beside whichever page the link is on (D-152). */
export const openUsageHref = (id: string, month: string) => `${LIST}/usage/${id}?${new URLSearchParams({ month })}`;
/** The list in the Usage view: where closing goes when the panel was opened by its own address. */
export const usageListHref = (month: string | undefined) => `${LIST}?${new URLSearchParams({ show: "usage", ...(month ? { month } : {}) })}`;
