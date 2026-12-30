/** D-161: the tabs of a Regional Center, a community partner, a staff member and a private pay customer. Each is its own address under the record's. */
export const CENTER_TABS = ["overview", "individuals", "service-logs", "notes", "authorizations", "services", "invoices"] as const;
export const PARTNER_TABS = ["overview", "individuals", "service-logs", "notes", "authorizations", "services", "incidents", "sessions"] as const;
export const STAFF_TABS = ["overview", "individuals", "service-logs", "time", "credentials", "documents"] as const;
export const CUSTOMER_TABS = ["overview", "invoices", "service-logs"] as const;
export type CenterTab = (typeof CENTER_TABS)[number];
export type PartnerTab = (typeof PARTNER_TABS)[number];
export type StaffTab = (typeof STAFF_TABS)[number];
export type CustomerTab = (typeof CUSTOMER_TABS)[number];

/** D-161: what the lists inside a community partner's record sort by, and how each starts ("-" is backwards). */
export const PARTNER_PERSON_SORTS = ["name", "consultant", "last", "next"] as const;
export type PartnerPersonSort = (typeof PARTNER_PERSON_SORTS)[number];
export const PARTNER_PERSON_SORT_START = "name";
export const SESSION_SORTS = ["when", "what", "who", "state"] as const;
export type SessionSort = (typeof SESSION_SORTS)[number];
export const SESSION_SORT_START = "-when";

/** D-161: what the invoices of one private pay customer sort by. */
export const CUSTOMER_INVOICE_SORTS = ["invoice", "issued", "total", "owed", "state"] as const;
export type CustomerInvoiceSort = (typeof CUSTOMER_INVOICE_SORTS)[number];
export const CUSTOMER_INVOICE_SORT_START = "-issued";

/** D-161: what the lines of one pay period, and the people in one course, sort by. */
export const PAY_LINE_SORTS = ["date", "member", "code", "visits", "hours", "miles", "mileage", "expenses"] as const;
export type PayLineSort = (typeof PAY_LINE_SORTS)[number];
export const PAY_LINE_SORT_START = "date";
export const COURSE_PEOPLE_SORTS = ["person", "client", "progress", "given"] as const;
export type CoursePeopleSort = (typeof COURSE_PEOPLE_SORTS)[number];
export const COURSE_PEOPLE_SORT_START = "-given";

/** D-161: what a staff member's credentials and files sort by. */
export const CREDENTIAL_SORTS = ["name", "number", "ends"] as const;
export type CredentialSort = (typeof CREDENTIAL_SORTS)[number];
export const CREDENTIAL_SORT_START = "ends";
export const STAFF_DOCUMENT_SORTS = ["name", "added", "by"] as const;
export type StaffDocumentSort = (typeof STAFF_DOCUMENT_SORTS)[number];
export const STAFF_DOCUMENT_SORT_START = "-added";
