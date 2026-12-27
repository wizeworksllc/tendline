import Link from "next/link";
import type { CenterPage } from "@tendline/contracts";
import { TabLede } from "@/components/tab-lede";
import { getWords } from "@/lib/lang";
import { centerForm } from "./centers";

/** The Services and rates tab's first line, with its Add service at the end for whoever may. */
export async function AddServiceLink({ center: c, canEdit, line }: { center: CenterPage; canEdit: boolean; line: string }) {
  const w = (await getWords()).t.office.centers.form;
  return <TabLede text={line}>{canEdit && c.active && <Link href={centerForm.newService(c.id)} className="btn">{w.addService}</Link>}</TabLede>;
}
