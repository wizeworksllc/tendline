// A main screen's padding and a reading page's width. Kept apart from the top
// bar, which reads the server, so a client component can use them too.

/** A main screen's padding: clear of the dock under 1024 px, wider on a tablet or computer. */
export const PAGE = "px-5 pt-4 pb-28 md:px-8 md:pt-6 lg:pb-12 lg:px-10";

/**
 * A reading page's width (Home, a plan, signing, a news item, Help): from
 * 1536 px the heading and the page stop at 80rem and sit in the middle of the
 * panel, so a one-line card never runs 1,600 px wide. Pass it to TopBar and to
 * the page's main. Lists and tables (Documents, Training) use the width.
 */
export const READING = "2xl:mx-auto 2xl:w-full 2xl:max-w-[80rem]";

/**
 * A news or guide item: one column of prose, so from 1280 px the heading and
 * the text stop at 60rem and sit in the middle, the way a printed page would.
 */
export const ARTICLE = "xl:mx-auto xl:w-full xl:max-w-[60rem]";
