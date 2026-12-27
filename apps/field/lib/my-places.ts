import { cache } from "react";
import type { MyCenter, MyPartner } from "@tendline/contracts";
import { readOne } from "./read";

/** VISIT-18: one place on the reader's list, asked once a page: the frame and the tab in it both need it. */
export const myCenter = cache((id: string) => readOne<MyCenter>(`/me/places/centers/${encodeURIComponent(id)}`));
export const myPartner = cache((id: string) => readOne<MyPartner>(`/me/places/partners/${encodeURIComponent(id)}`));
