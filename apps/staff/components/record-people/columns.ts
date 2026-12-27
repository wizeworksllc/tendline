import type { ClientSort } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";
import { clientColumns } from "@/app/individuals/filters";

/** What the individuals inside a record sort by, with the words of the Individuals page. */
export const peopleColumns = (t: StaffWords): Record<ClientSort, SortColumn<ClientSort>> => clientColumns(t);
