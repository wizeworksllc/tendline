import { ChevronRight } from "@tendline/ui/icons";

/**
 * D-159: the chevron at the end of a row that opens, also where the row is a card on a phone. The row's own link does
 * the work. `ROW_ROOM` on the row leaves it room.
 */
export const RowOpen = () => (
  <td aria-hidden className="w-px @max-xl:absolute @max-xl:end-4 @max-xl:top-1/2 @max-xl:-translate-y-1/2 @max-xl:p-0">
    <ChevronRight className="size-4 text-secondary" />
  </td>
);
export const ROW_ROOM = "@max-xl:pe-10";
export const RowOpenHead = ({ label }: { label: string }) => <th scope="col" className="w-px"><span className="sr-only">{label}</span></th>;
