// D-132: the address of a home with every To do job shown. Pure, so the test can hold it.

/** "See all N" on To do opens the same home with every job shown, keeping the home's other choices. */
export const todoAll = (path: string, params: Record<string, string | undefined> = {}) => {
  const q = new URLSearchParams(Object.entries({ ...params, todo: "all" }).filter((e): e is [string, string] => !!e[1]));
  return `${path}?${q}`;
};
