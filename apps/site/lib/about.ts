import type { PublicSite } from "@tendline/contracts";

/** WEB-14: the about page has something to show: words the agency wrote, or its team. */
export const hasAbout = (site: Pick<PublicSite, "website">) => {
  const { about, team } = site.website;
  return Boolean(about.story || about.mission || about.values.length || about.different.length || team.length);
};
