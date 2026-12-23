/** The page of a long list, from the address (`?page=`): 1 when it is missing or not a number. */
export const pageOf = (page: string | undefined) => Math.max(1, Number.parseInt(page ?? "1", 10) || 1);
