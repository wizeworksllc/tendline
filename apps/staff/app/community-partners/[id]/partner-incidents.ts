import { cache } from "react";
import { listIncidents } from "@/app/incidents/data";
import { ONE_PAGE } from "@/components/record-lists/record-lists";

/** QA-02: the newest incidents about the individuals here, and how many there are. Asked once: the first tab and the tab's number read the same list. */
export const partnerIncidents = cache((facility: string) => listIncidents({ facility, view: "all", sort: "-when", size: String(ONE_PAGE) }));
